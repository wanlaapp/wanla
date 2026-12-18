// เปิดแอปจริงใน Chromium ขนาดมือถือ (ธีมสว่าง + มืด) แล้วล้มถ้ามี error ที่ทำให้สคริปต์พัง
// ใช้: npm i --no-save playwright && npx playwright install chromium && node scripts/smoke.mjs
// ภาพหน้าจออยู่ที่ smoke/ (GitHub Actions แนบไว้ใน Artifacts)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "smoke");
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".pmtiles": "application/octet-stream" };

// เซิร์ฟเวอร์ไฟล์นิ่งแบบรองรับ Range (แผนที่ .pmtiles อ่านทีละช่วง)
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(root, url === "/" ? "index.html" : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (m) {
    const start = m[1] ? +m[1] : size - +m[2];
    const end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1, "Accept-Ranges": "bytes" });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
let crashes = 0;
for (const scheme of ["light", "dark"]) {
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    colorScheme: scheme, locale: "th-TH", timezoneId: "Asia/Bangkok", serviceWorkers: "block",
  });
  const page = await ctx.newPage();
  const errors = [], warnings = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", msg => { if (msg.type() === "error") warnings.push(msg.text()); });
  page.on("requestfailed", r => { if (r.url().startsWith(base)) warnings.push("โหลดไม่ได้: " + r.url().slice(base.length)); });
  page.on("response", r => { if (r.url().startsWith(base) && r.status() === 404) errors.push("ไม่มีไฟล์: " + r.url().slice(base.length)); });
  await page.goto(base, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(outDir, `home-${scheme}.png`) });
  console.log(`[${scheme}] title: ${await page.title()}`);
  // v116: แฟล็กทดลองปิดอยู่ (ค่าเริ่มต้น) = ไม่มีแท็บชุมชน ไม่มีปุ่มชวนเพื่อน แอปเดิมเหมือนเดิม
  const extra = await page.evaluate(() => ({ cm: !!(window.WANLA_CFG && window.WANLA_CFG.communityOn), tab: !!document.querySelector('[data-v="community"],#v-community'), st: !!document.querySelector('[data-st]'), tabs: document.querySelectorAll('.tabbar .tab').length }));
  // communityOn เปิดได้เฉพาะสาขาทดลอง (feat/quest-2d): ต้องมีแท็บชุมชนครบ 4 แท็บ; ปิด = 3 แท็บเหมือนเดิม
  if (extra.st || extra.tab !== extra.cm || extra.tabs !== (extra.cm ? 4 : 3)) { errors.push("แท็บชุมชนไม่ตรงกับแฟล็ก communityOn: " + JSON.stringify(extra)); }
  // v117: กล่อง "ก่อนไป" ของที่เที่ยวจีน: มีเฉพาะที่มีข้อมูล + เป็นจีน, ปุ่ม 小红书 เป็นลิงก์ค้นหาเท่านั้น, ไม่ล้นจอ
  const sxr = await page.evaluate(async () => {
    const open = (zh, ll) => { SHEETS = [{ p: { name: "ทดสอบ", zh, ll }, prev: null, i: 0, k: "stop", isExtra: true }]; openSheet(0); return document.querySelector("#dlg .sx"); };
    const out = {};
    const b = open("故宫博物院", [116.3908, 39.9164]);
    out.has = !!b; out.chips = b ? [...b.querySelectorAll(".sx-chip.xhs")].map(a => a.href) : [];
    out.warn = b ? b.querySelectorAll(".sx-w").length : 0; out.img = b ? !!b.querySelector("img.sx-img[width][height][alt]") : false;
    out.over = document.documentElement.scrollWidth > innerWidth + 1;
    $("#dlg").close();
    out.none = !open("ที่ไม่มีข้อมูลเสริม", [104.0469, 30.6488]); $("#dlg").close();
    out.jp = !open("故宫博物院", [139.7671, 35.6812]); $("#dlg").close();
    return out;
  });
  if (!sxr.has || sxr.chips.length !== 3 || sxr.chips.some(u => !u.startsWith("https://www.xiaohongshu.com/search_result?keyword="))) errors.push("กล่องข้อมูลน่ารู้ผิด: " + JSON.stringify(sxr));
  if (!sxr.img || sxr.warn < 2 || sxr.over) errors.push("กล่องข้อมูลน่ารู้ไม่ครบ/ล้นจอ: " + JSON.stringify(sxr));
  if (!sxr.none || !sxr.jp) errors.push("กล่องข้อมูลน่ารู้โผล่ในที่ที่ไม่ควรมี: " + JSON.stringify(sxr));
  // v124: กล่อง "ข้อมูลน่ารู้" เปิด/ปิดได้ไม่จำกัด (เดิมผู้ใช้แจ้งว่าแตะรอบสองแล้วค้าง) + ปุ่มปิดท้ายกล่อง + ไม่มีคำเดิม "ก่อนไป" เป็นหัวกล่อง
  const tg = await page.evaluate(async () => {
    const o = { bad: 0, n: 0 }; try {
      if (!hasTrips()) addSampleTrip();
      show("days"); addPlaceDialog(); await new Promise(r => setTimeout(r, 1500));
      const d = document.querySelector("#dlg .sx-det"); if (!d) return { none: true };
      const sm = d.querySelector("summary"); o.label = sm.textContent;
      for (let i = 0; i < 40; i++) { sm.click(); o.n++; if (d.open !== (i % 2 === 0)) o.bad++; }
      d.open = true; d.querySelector(".sx-close").click(); if (d.open) o.bad++;
      o.oldLabel = [...document.querySelectorAll("#dlg .sx-det summary")].some(x => /ก่อนไป/.test(x.textContent));
    } finally { const dl = document.getElementById("dlg"); if (dl.open) dl.close(); }
    return o;
  });
  if (tg.none || tg.err || (tg.bad || tg.oldLabel || !/ข้อมูลน่ารู้/.test(tg.label || ""))) errors.push("กล่องข้อมูลน่ารู้เปิด/ปิดไม่ครบ: " + JSON.stringify(tg));
  // v124: หน้าการจอง: เปิดได้ เพิ่ม/ลบได้ และเก็บแยกจากข้อมูลทริปที่ซิงก์ (ไม่อยู่ใน ALL / localStorage ของทริป)
  const rv = await page.evaluate(() => {
    const o = {}; try {
      show("rsv"); o.page = !!document.querySelector("#v-rsv .rv-priv");
      const before = JSON.stringify(ALL);
      rsvSave([{ id: "t1", type: "hotel", status: "ok", title: "SMOKE-RSV", code: "SECRET-CODE-123", phone: "+86 1", date: "2099-01-01" }]); renderRsv();
      o.card = !!document.querySelector('#v-rsv [data-rid="t1"]');
      o.notInTrips = JSON.stringify(ALL) === before && !JSON.stringify(ALL).includes("SECRET-CODE-123") && !localStorage.getItem(acctKey("cd-trips-v1")).includes("SECRET-CODE-123");
      o.notInPayload = typeof stPayload !== "function" || !JSON.stringify(stPayload(activeTrip(), { bookings: true, flights: true, hotels: true, expenses: true, notes: true }) || "").includes("SECRET-CODE-123");
      rsvSave([]); renderRsv(); o.gone = !document.querySelector('#v-rsv [data-rid="t1"]');
    } catch (e) { o.err = String(e); } return o;
  });
  if (!rv.page || !rv.card || !rv.notInTrips || !rv.notInPayload || !rv.gone || rv.err) errors.push("หน้าการจองผิด/รั่วออกนอกเครื่อง: " + JSON.stringify(rv));
  // v125: ความสนใจสมาชิก (เก็บในเครื่อง ต่อบัญชี) + การ์ดจัดช่วงแสงถ่ายรูป
  const v5 = await page.evaluate(() => {
    const o = {}; try {
      localStorage.setItem(intKey(), JSON.stringify(["cafe", "bogus", "hotpot"]));
      o.load = JSON.stringify(intLoad());
      o.card = typeof interestCardHTML === "function";
      o.perAcct = intKey().startsWith("cd-int-v1");
      localStorage.removeItem(intKey());
      o.pt = typeof ptCardHTML === "function" && /จัดให้ถ่ายรูปสวย/.test(ptCardHTML()) && /ไม่เดา/.test(ptCardHTML());
      o.cnt = typeof ptCount === "function" ? ptCount(SX_DATA).any : -1;
    } catch (e) { o.err = String(e); } return o;
  });
  if (v5.err || v5.load !== '["cafe","hotpot"]' || !v5.card || !v5.perAcct || !v5.pt || !(v5.cnt > 0)) errors.push("ความสนใจ/จัดช่วงแสงผิด: " + JSON.stringify(v5));
  await page.evaluate(() => show("days"));
  for (const w of warnings) console.log(`  ::warning::[${scheme}] console: ${w}`);
  for (const e of errors) console.log(`  ::error::[${scheme}] ${e}`);
  crashes += errors.length;
  await ctx.close();
}
await browser.close();
server.close();
if (crashes) { console.error(`พบ ${crashes} error`); process.exit(1); }
console.log("เปิดแอปได้ ไม่มี error ที่ทำให้สคริปต์พัง");
