// คัดไฟล์เว็บแอปไปไว้ที่ www/ สำหรับห่อเป็นแอปด้วย Capacitor (รวมแผนที่ออฟไลน์และข้อมูลร้านทุกเมือง)
// ใช้: node scripts/build-www.mjs
import { readFileSync, rmSync, mkdirSync, cpSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "www");
const sw = readFileSync(join(root, "sw.js"), "utf8");
const files = JSON.parse("[" + sw.match(/FILES = \[(.*?)\]/s)[1] + "]").filter(f => f !== "./");
// แผนที่ออฟไลน์ที่ติดมากับแอป = เมืองที่ตั้ง bundled: true ใน cities.js (เมืองอื่นโหลดจากเว็บของแอป)
const citiesSrc = readFileSync(join(root, "cities.js"), "utf8");
const extra = [...citiesSrc.matchAll(/file:\s*"([^"]+\.pmtiles)"[^}]*bundled:\s*true/g)].map(m => m[1]);
void readdirSync;
const dirs = ["food", "audio", "data", "img/spots"];   // audio = เสียงอ่านประโยคจีน (tools/tts)

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
let n = 0;
for (const f of [...files, ...extra]) {
  const src = join(root, f);
  if (!existsSync(src)) { console.error("missing", f); process.exitCode = 1; continue; }
  mkdirSync(dirname(join(out, f)), { recursive: true });
  cpSync(src, join(out, f)); n++;
}
for (const d of dirs) { cpSync(join(root, d), join(out, d), { recursive: true }); n++; }
console.log(`www: ${n} items (${extra.join(", ")})`);
