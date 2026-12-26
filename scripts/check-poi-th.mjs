/* ตรวจ poi-th.js: ชื่อจีนต้องมีจริงในข้อมูลเมืองนั้น, ชื่อไทยเป็นไทยไม่มีจีนปน, ไม่ซ้ำ */
import { readFileSync, readdirSync } from "node:fs";
const rd = f => readFileSync(f, "utf8");
const { POI, SRC } = new Function(rd("poi.js") + "\n" + rd("poi-extra.js") + "\n" + rd("poi-th.js") + "\nreturn { POI, SRC: POI_TH_SRC }")();
let n = 0; const bad = [];
for (const [c, txt] of Object.entries(SRC)) {
  const cur = readdirSync(".").filter(f => /^spots-/.test(f) && (f.includes(c) || f.startsWith("spots-th-"))).map(rd).join("\n");
  const zhs = new Set((POI[c] || []).map(r => r[2])), seen = new Set();
  if (!POI[c]) bad.push(`ไม่มีเมือง ${c}`);
  for (const l of txt.trim().split("\n")) {
    const i = l.indexOf("="), zh = l.slice(0, i), th = l.slice(i + 1); n++;
    if (i < 1 || l !== l.trim()) bad.push(`${c}: รูปแบบผิด "${l}"`);
    else if (seen.has(zh)) bad.push(`${c}: ซ้ำ ${zh}`);
    else if (!zhs.has(zh) && !cur.includes(`"${zh}"`)) bad.push(`${c}: ไม่มีในข้อมูล ${zh}`);
    else if (!/[\u0E00-\u0E7F]/.test(th) || /[\u3400-\u9fff]/.test(th) || th.length > 60) bad.push(`${c}: ชื่อไทยผิด ${zh}=${th}`);
    seen.add(zh);
  }
}
if (bad.length) { bad.slice(0, 20).forEach(b => console.log("FAIL " + b)); console.log(`${bad.length} ล้มเหลว`); process.exit(1); }
console.log(`poi-th ผ่าน ${n} ชื่อ`);
