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
  const extra = await page.evaluate(() => ({ tab: !!document.querySelector('[data-v="community"],#v-community'), st: !!document.querySelector('[data-st]'), tabs: document.querySelectorAll('.tabbar .tab').length }));
  if (extra.tab || extra.st || extra.tabs !== 3) { errors.push("แฟล็กทดลองปิดอยู่แต่พบแท็บชุมชน/ปุ่มชวนเพื่อน: " + JSON.stringify(extra)); }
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
  if (!sxr.has || sxr.chips.length !== 3 || sxr.chips.some(u => !u.startsWith("https://www.xiaohongshu.com/search_result?keyword="))) errors.push("กล่องก่อนไปผิด: " + JSON.stringify(sxr));
  if (!sxr.img || sxr.warn < 2 || sxr.over) errors.push("กล่องก่อนไปไม่ครบ/ล้นจอ: " + JSON.stringify(sxr));
  if (!sxr.none || !sxr.jp) errors.push("กล่องก่อนไปโผล่ในที่ที่ไม่ควรมี: " + JSON.stringify(sxr));
  for (const w of warnings) console.log(`  ::warning::[${scheme}] console: ${w}`);
  for (const e of errors) console.log(`  ::error::[${scheme}] ${e}`);
  crashes += errors.length;
  await ctx.close();
}
await browser.close();
server.close();
if (crashes) { console.error(`พบ ${crashes} error`); process.exit(1); }
console.log("เปิดแอปได้ ไม่มี error ที่ทำให้สคริปต์พัง");
