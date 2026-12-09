// แปลงไฟล์งานวิจัย (cn-spots-research.json) เป็นรูปแบบ SX_DATA แล้วพิมพ์ออกหน้าจอ เพื่อตรวจ/ย้ายเข้า spot-extras.js
// รูป (img) ไม่ถูกใส่ให้: ต้องดาวน์โหลด+ย่อ WebP ≤640px ลง img/spots/ แล้วเติม author/license/page เอง
// ใช้: node scripts/import-spot-extras.mjs <path/to/cn-spots-research.json>
import fs from "node:fs";
import { loadSX } from "./sx-lib.mjs";
const f = process.argv[2];
if (!f) { console.error("ใช้: node scripts/import-spot-extras.mjs <ไฟล์.json>"); process.exit(1); }
const raw = JSON.parse(fs.readFileSync(f, "utf8"));
const rows = Array.isArray(raw) ? raw : (raw.spots || raw.items || []);
console.log(JSON.stringify(loadSX().sxFromResearch(rows), null, 2));
