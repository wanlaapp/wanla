// ข้อความจุดขึ้นรถ ~1,200 แบบที่ผู้ทดสอบ 3 คนเขียนไว้ (pickup-texts.json) · รันทุกครั้งที่แก้ pinstn.js
// ใช้: node scripts/pickup-texts.mjs [--strict] [--miss]   (ต้องมี playwright เหมือน smoke.mjs)
// "=สถานี/ทางออก" ต้องปักได้ · "~สถานี" ปักที่นี่หรือไม่ปักก็ได้ · "-" ห้ามปักเอง · ปักผิด = ล้ม · อ่านไม่ออก (พลาด) = แค่รายงาน
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), strict = process.argv.includes("--strict");
const data = JSON.parse(fs.readFileSync(path.join(root, "scripts/pickup-texts.json"), "utf8"));
const TITLE = "Test Day Tour - 07:30 - Exit E, Chunxi Road Metro Station";
/* โน้ตที่บอกให้ไปเจอที่อื่น ทั้งที่ชื่อแพ็กเกจบอก 春熙路 ทางออก E = ต้องไม่ปักเอง (v164 ยังไม่ผ่านบางข้อ ดู docs/handoff-antigravity.md) */
const BLOCK = ["请到宽窄巷子东门集合", "The tour will now depart from People's Park main entrance", "春熙路上车点今日停用，请到人民公园上车", "ให้ไปเจอไกด์ที่หน้าวัดเหวินซูแทน", "Pickup from your guesthouse lobby", "The Chunxi Road stop has been cancelled", "Please meet us at Starbucks in Taikoo Li",
  "集合地点改为宽窄巷子东门", "เปลี่ยนจุดนัดเป็นโรงแรมทดสอบ", "New meeting point: People's Park north gate", "จุดนัดพบใหม่ หน้าสวนประชาชน", "07:30 民宿楼下接"];
/* โน้ตธรรมดา = ต้องยังปักให้ */
const ALLOW = ["Free cancellation up to 24 hours before pick-up", "ยกเลิกฟรีก่อนขึ้นรถ 24 ชม.", "请带护照", "กรุณามาถึงก่อนเวลา 10 นาที", "Bring warm clothes and water"];

const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "Content-Type": { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json" }[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch(), page = await (await browser.newContext({ serviceWorkers: "block" })).newPage(), base = `http://127.0.0.1:${server.address().port}/`;
await page.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
await page.goto(base); await page.waitForFunction(() => typeof stnBook === "function" && typeof METRO_DATA !== "undefined");
const got = await page.evaluate(d => Object.entries(d).flatMap(([c, l]) => l.map(([t, e]) => { const r = stnFind(t, c); return [c, t, e, r.hit ? r.hit.z : "", r.exit]; })), data);
const hit = await page.evaluate(([title, l]) => l.map(note => { const b = stnBook({ title, note, time: "07:30" }, "chengdu"); return !!(b && b.hit); }), [TITLE, [...BLOCK, ...ALLOW]]);
await browser.close(); server.close();

const wrong = [], miss = []; let clear = 0;
for (const [c, t, e, z, x] of got) {
  if (e[0] === "=") { clear++; const [ez, ex] = e.slice(1).split("/"); if (!z) miss.push([c, t, e]); else if (z !== ez || (ex && ex !== x)) wrong.push([c, t, e, z, x]); }
  else if (z && (e === "-" || !e.slice(1).split(",").includes(z))) wrong.push([c, t, e, z, x]);
}
const open = BLOCK.filter((_, i) => hit[i]), lost = ALLOW.filter((_, i) => !hit[BLOCK.length + i]);
wrong.forEach(x => console.log("ผิด  ", x.join(" | "))); if (process.argv.includes("--miss")) miss.forEach(x => console.log("พลาด", x.join(" | ")));
open.forEach(x => console.log("ค้าง ", "โน้ตบอกที่อื่นแต่ยังปักตามชื่อแพ็กเกจ:", x)); lost.forEach(x => console.log("พลาด", "โน้ตธรรมดาทำให้ไม่ปัก:", x));
console.log(`ข้อความ ${got.length} · ปักผิด ${wrong.length} · อ่านไม่ออก ${miss.length}/${clear} · โน้ตขัดกันที่ยังปัก ${open.length}/${BLOCK.length} · โน้ตธรรมดาที่ไม่ปัก ${lost.length}/${ALLOW.length}`);
process.exit(wrong.length || (strict && (open.length || lost.length)) ? 1 : 0);
