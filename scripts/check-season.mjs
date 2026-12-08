// ช่วงที่ควรไป/สวยที่สุด (season.js): ครบ 120/120 จับคู่กับสถานที่ในแอปได้ เดือนอยู่ใน 1-12 ฟิลด์ครบ และป้ายทำงานถูก
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const rd = f => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0; const fail = m => { console.error("✗ " + m); bad++; };
const EXPECT = 120;
const ctx = vm.createContext({ URL, esc: x => String(x == null ? "" : x).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), document: { addEventListener() { } }, tripISO: i => globalThis.__iso[i] });
globalThis.__iso = {};
vm.runInContext(rd("suggest.js") + "\n" + rd("spots.js") + "\n" + rd("japan.js") + "\n" + rd("season.js") + "\n" + rd("season-ui.js") + "\n;this.SEASON=SEASON;this.SUGGEST=SUGGEST;this.seasonOf=seasonOf;this.seasonHTML=seasonHTML;this.seasonSrcOK=seasonSrcOK;this.SEASON_OPEN=SEASON_OPEN;", ctx);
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
  for (const f of ["w", "why", "av", "ind", "s"]) if (/20\d\d/.test(v[f])) fail(k + " " + f + " มีปี (ต้องอยู่ใน ev เท่านั้น)");
  if (v.ev && ![].concat(v.ev.y).every(y => y >= 2024 && y <= 2030)) fail(k + " ev.y ไม่ถูก");
  if (v.v && !(v.n >= 2)) fail(k + " มี v แต่ n < 2");
  for (const u of v.src2 || []) if (!/^https?:\/\//.test(u)) fail(k + " src2 ไม่ใช่ลิงก์");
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
/* v109: อู่หลงฤดูร้อนเป็นช่วงยอดนิยม ไม่ใช่ช่วงเลี่ยง */
const wl = SEASON["Wulong Three Natural Bridges"]; chk(wl.m.includes(7) && wl.m.includes(8) && !wl.am.includes(7) && !wl.am.includes(8), "อู่หลง ก.ค.–ส.ค. ต้องไม่ใช่ช่วงเลี่ยง");
chk(!t("Wulong Three Natural Bridges", "2027-07-15").includes("ช่วงนี้ไม่ค่อยเหมาะ"), "อู่หลง ก.ค. ห้ามขึ้นป้ายเตือน");
/* ev แสดงเฉพาะปีที่ตรง (รวมหลายปี) · verified/แหล่งที่ 2 */
const yb = (iso, open = true) => { globalThis.__iso = { 0: iso }; const s = byEn.get("Yabuli Ski Resort")[0]; ctx.SEASON_OPEN.add("d1|" + s.zh); const h = seasonHTML({ zh: s.zh, kind: "stop" }, 0, "d1"); ctx.SEASON_OPEN.clear(); return h; };
chk(yb("2027-02-01").includes("ข้อมูลเฉพาะปี 2026–2027"), "ยาปู้ลี่ ก.พ. 2027 ต้องเห็นข้อมูลเฉพาะปี");
chk(!yb("2028-02-01").includes("ข้อมูลเฉพาะปี"), "ปี 2028 ห้ามเห็นข้อมูลเฉพาะปี 2026");
chk(yb("2027-02-01").includes("แหล่งที่สองยืนยัน:"), "ต้องแสดง verified_th เมื่อมี");
chk(yb("2027-02-01").includes("แหล่งอ้างอิง"), "ต้องมีลิงก์ src2 เฉพาะหน้าเฉพาะจุด");
chk(!yb("2027-02-01").includes('href="https://www.travelchina.org.cn/"'), "ห้ามแสดงลิงก์หน้าแรก");
globalThis.__iso = { 0: "2027-04-02" }; { const s = byEn.get("Qinglong Temple")[0]; ctx.SEASON_OPEN.add("d1|" + s.zh); const h = seasonHTML({ zh: s.zh, kind: "stop" }, 0, "d1"); ctx.SEASON_OPEN.clear(); chk(h.includes("อ้างอิง 2 แหล่ง"), "ความมั่นใจกลาง+2 แหล่งต้องใช้ข้อความอ้างอิง 2 แหล่ง"); chk(!h.includes("ข้อมูลเฉพาะปี"), "ปี 2027 ห้ามเห็นข้อมูลปี 2026"); }

if (bad) process.exit(1);
console.log("season ผ่านทั้งหมด");
