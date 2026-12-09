// แปลงไฟล์งานวิจัย (จีน: แถวมี zh · ญี่ปุ่น: แถวมี ja แทน zh) เป็นรูปแบบ SX_DATA
// ใช้:
//   node scripts/import-spot-extras.mjs <research.json>                       พิมพ์ผลแปลงออกหน้าจอเพื่อตรวจ
//   node scripts/import-spot-extras.mjs <research.json> --apply <result.json> เติมรายการใหม่ท้าย SX_DATA ใน spot-extras.js
// result.json = รายการ {i, status:"ok", file, page, author, lic, w, h, why} ของรูปที่ผ่านตรวจสัญญาอนุญาต+ย่อ WebP แล้ว
//   (i = ลำดับแถวในไฟล์งานวิจัย · ใส่เฉพาะรูปที่มีไฟล์จริงใน img/spots/) ที่ไม่ผ่านจะไม่มี img (เว้นว่าง)
// รูปไม่ถูกดาวน์โหลดที่นี่: ต้องมีไฟล์ใน img/spots/ ก่อน · ที่มีอยู่แล้วใน SX_DATA จะไม่ถูกเขียนทับ
import fs from "node:fs";
import path from "node:path";
import { loadSX, rd, root } from "./sx-lib.mjs";
const a = process.argv.slice(2);
const f = a[0];
if (!f) { console.error("ใช้: node scripts/import-spot-extras.mjs <ไฟล์.json> [--apply result.json]"); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(f, "utf8"));
const rows = Array.isArray(raw) ? raw : (raw.spots || raw.items || []);
const { sxFromResearch, SX_DATA } = loadSX();
const out = sxFromResearch(rows);
const ai = a.indexOf("--apply");
if (ai < 0) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }
const res = JSON.parse(fs.readFileSync(a[ai + 1], "utf8"));
const byI = new Map((Array.isArray(res) ? res : res.records || []).map(r => [r.i, r]));
const lines = [];
rows.forEach((r, i) => {
  const key = r.zh || r.ja;
  if (!key || SX_DATA[key]) return;
  const e = out[key] || {};
  const rec = byI.get(i);
  if (rec && rec.status === "ok" && fs.existsSync(path.join(root, "img/spots", rec.file))) {
    e.img = { file: rec.file, w: rec.w, h: rec.h, author: rec.author, license: rec.lic, page: rec.page, alt: r.th || key, why: rec.why };
  }
  if (!Object.keys(e).length) return;
  lines.push(`  ${JSON.stringify(key)}: ${JSON.stringify(e)}`);
});
const p = path.join(root, "spot-extras.js");
let s = rd("spot-extras.js");
const end = s.indexOf("\n};\n\n/* แปลงรูปแบบไฟล์งานวิจัย");
if (end < 0 || !lines.length) { console.error("ไม่พบจุดแทรก หรือไม่มีรายการใหม่"); process.exit(1); }
s = s.slice(0, end).replace(/\s*$/, "") + ",\n" + lines.join(",\n") + s.slice(end);
fs.writeFileSync(p, s);
console.log(`เติม ${lines.length} รายการใน spot-extras.js`);
