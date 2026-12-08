// ช่วงที่ควรไป/สวยที่สุด (season.js): ครบ 120/120 จับคู่กับสถานที่ในแอปได้ เดือนอยู่ใน 1-12 ฟิลด์ครบ และป้ายทำงานถูก
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const rd = f => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0; const fail = m => { console.error("✗ " + m); bad++; };
const EXPECT = 120;
const ctx = vm.createContext({ esc: x => String(x == null ? "" : x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), document: { addEventListener() { } }, tripISO: i => globalThis.__iso[i] });
globalThis.__iso = {};
vm.runInContext(rd("suggest.js") + "\n" + rd("spots.js") + "\n" + rd("japan.js") + "\n" + rd("season.js") + "\n" + rd("season-ui.js") + "\n;this.SEASON=SEASON;this.SUGGEST=SUGGEST;this.seasonOf=seasonOf;this.seasonHTML=seasonHTML;this.seasonSrcOK=seasonSrcOK;", ctx);
const { SEASON, SUGGEST, seasonOf, seasonHTML } = ctx;
const keys = Object.keys(SEASON);
if (keys.length !== EXPECT) fail("จำนวนสถานที่ " + keys.length + " ไม่ใช่ " + EXPECT);
const byEn = new Map();
for (const c of Object.keys(SUGGEST)) for (const s of SUGGEST[c]) if (s.en) byEn.set(s.en, (byEn.get(s.en) || []).concat(s));
let matched = 0;
for (const k of keys) {
  const hit = byEn.get(k);
  if (!hit) { fail("ไม่พบสถานที่ในแอปชื่อ en = " + k); continue; }
  if (hit.length > 1) fail("en ซ้ำในแอป: " + k);
  if (seasonOf({ zh: hit[0].zh, name: hit[0].name }) !== SEASON[k]) fail("seasonOf จับคู่ไม่ถูก: " + k); else matched++;
  const v = SEASON[k];
  for (const f of ["m", "w", "s", "why", "av", "am", "ind", "c", "k", "src", "at"]) if (v[f] === undefined) fail(k + " ขาดฟิลด์ " + f);
  for (const n of [...v.m, ...v.am]) if (!Number.isInteger(n) || n < 1 || n > 12) fail(k + " มีเดือนนอก 1-12: " + n);
  if (!v.m.length) fail(k + " ไม่มี m");
  if (v.am.some(n => v.m.includes(n))) fail(k + " am ซ้อนกับ m");
  if (!["h", "m", "l"].includes(v.c)) fail(k + " c ไม่ถูก");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.at)) fail(k + " at ไม่ใช่วันที่");
  if (/[ก-๙]\s*ส\.อ\./.test(v.av)) fail(k + " av มีคำพิมพ์ผิด ส.อ.");
}
console.log(`จับคู่ได้ ${matched}/${EXPECT}`);
/* ป้าย: ใช้เดือนของวันนั้นในทริป */
const t = (en, iso, extra = {}) => { globalThis.__iso = { 0: iso }; const s = byEn.get(en)[0]; return seasonHTML(Object.assign({ zh: s.zh, name: s.name, kind: "stop" }, extra), 0, "d1"); };
const chk = (cond, m) => { if (!cond) fail(m); };
chk(t("Shinjuku Gyoen", "2027-04-02").includes("ช่วงสวยพอดี"), "ชินจูกุเกียวเอ็น เม.ย. ต้องขึ้น ช่วงสวยพอดี");
chk(!t("Shinjuku Gyoen", "2027-08-02").includes("ช่วงสวยพอดี"), "ชินจูกุเกียวเอ็น ส.ค. ห้ามขึ้น ช่วงสวยพอดี");
chk(t("Ueno Park", "2027-07-20").includes("ช่วงนี้ไม่ค่อยเหมาะ"), "อุเอโนะ ก.ค. ต้องมีป้ายเตือน");
chk(!t("Senso-ji", "2027-04-02").includes("ช่วงสวยพอดี"), "ความมั่นใจต่ำ ห้ามขึ้น ช่วงสวยพอดี");
chk(t("Senso-ji", "2027-04-02").includes("(ประมาณ)"), "ความมั่นใจต่ำ ต้องบอกว่าประมาณ");
chk(!t("Guangdong Museum", "2027-06-02").includes("ช่วงสวยพอดี"), "พิพิธภัณฑ์ในร่ม ห้ามขึ้น ช่วงสวยพอดี");
globalThis.__iso = {}; chk(!seasonHTML({ zh: byEn.get("Senso-ji")[0].zh, kind: "stop" }, 0, "d1").includes("ช่วงสวยพอดี"), "ไม่มีวันที่ ห้ามขึ้นป้าย");
chk(seasonHTML({ zh: "x", kind: "hotel" }, 0, "d1") === "", "ที่พักต้องไม่มีบรรทัดนี้");
if (bad) process.exit(1);
console.log("season ผ่านทั้งหมด");
