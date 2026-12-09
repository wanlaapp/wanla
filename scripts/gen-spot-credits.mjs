// สร้างรายการเครดิตรูปของ "ข้อมูลน่ารู้" ใส่ใน credits.html / credits-en.html (ระหว่างเครื่องหมาย sx-credits) จาก spot-extras.js
// ใช้: node scripts/gen-spot-credits.mjs
import fs from "node:fs";
import path from "node:path";
import { loadSX, rd, root, creditsBlock, applyCredits } from "./sx-lib.mjs";
const { SX_DATA } = loadSX();
for (const [f, lang] of [["credits.html", "th"], ["credits-en.html", "en"]]) {
  const out = applyCredits(rd(f), creditsBlock(SX_DATA, lang));
  if (out == null) { console.error("ไม่พบเครื่องหมาย sx-credits ใน " + f); process.exit(1); }
  fs.writeFileSync(path.join(root, f), out);
  console.log("updated " + f);
}
