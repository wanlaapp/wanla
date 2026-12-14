/* ตรวจ "ลบ/แก้เที่ยวบินแล้วต้องไม่มีสนามบิน/เส้นบิน/ป้ายนับค้าง" (ข้อมูลสมมติทั้งหมด) · ใช้: node scripts/check-flight-sync.mjs
   รันฟังก์ชันจริงจาก flights.js / app.js / wizard.js ใน vm (ไม่ใช่สำเนาโค้ดในเกณฑ์) · FLIGHTS_FILE/APP_FILE/WIZ_FILE ใช้ให้ตัวรันมิวเทชันสลับไฟล์ */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (env, f) => fs.readFileSync(process.env[env] || path.join(root, f), "utf8");
const FL = rd("FLIGHTS_FILE", "flights.js"), APP = rd("APP_FILE", "app.js"), WIZ = rd("WIZ_FILE", "wizard.js");
let fail = 0, total = 0; const ok = (n, c, x) => { total++; if (!c) { fail++; console.log("FAIL " + n + (x ? " · " + x : "")); } };
/* ดึงซอร์สของ const/function ตามชื่อ (นับวงเล็บให้ครบ) */
function grab(src, name) {
  const re = new RegExp("(^|\\n)(const " + name + "\\b|function " + name + "\\b)"), m = re.exec(src); if (!m) { ok("หาซอร์ส " + name, false); return ""; }
  let i = m.index + m[1].length, depth = 0, started = false, q = null;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "{" || c === "[" || c === "(") { depth++; started = true; } else if (c === "}" || c === "]" || c === ")") depth--;
    else if (c === ";" && depth === 0 && started) { i++; break; }
    else if (c === "\n" && depth === 0 && started && src[m.index + m[1].length] === "f") { break; }
    if (depth === 0 && started && src[m.index + m[1].length] === "f" && c === "}") { i++; break; }
  }
  return src.slice(m.index + m[1].length, i) + "\n";
}
const code = [["AIRPORTS", FL], ["apInfo", FL], ["apName", FL], ["AP_JP", FL], ["apCountry", FL], ["apLL", FL], ["flSort", FL], ["flightsForDay", FL], ["flLegText", FL], ["flDayOf", FL], ["flFindLeg", FL], ["flUnplace", FL], ["flApply", FL], ["flRemove", FL], ["addFlightsToDays", FL],
  ["wizLeg", WIZ], ["wizDay", WIZ], ["wizUnplace", WIZ], ["airportCodesForDay", APP]].map(([n, s]) => grab(s, n)).join("\n");
const mkCtx = () => {
  const S = { start: "2027-01-01", flights: [], days: Array.from({ length: 6 }, (_, i) => ({ no: i + 1, title: "วันที่ " + (i + 1), points: [] })) };
  const c = vm.createContext({ S, GEO: { wgs2gcj: x => x }, tripISO: i => { const d = new Date(Date.UTC(2027, 0, 1 + i)); return d.toISOString().slice(0, 10); }, tripCountry: () => "cn", cityOf: () => "x", activeTrip: () => ({}) });
  vm.runInContext(code + "\n;globalThis.__api = { flApply, flRemove, addFlightsToDays, airportCodesForDay, flightsForDay, wizUnplace, flLegText };", c); return { c, S, A: c.__api };
};
const LAST = 5;   // วันสุดท้าย = 6 ม.ค. (index 5) ใช้วันที่สมมติ ไม่ใช่ทริปจริง
const F = { a: { no: "XX100", date: "2027-01-06", from: "SZX", to: "BKK", dep: "09:10", arr: "11:10" }, b: { no: "YY200", date: "2027-01-06", from: "TFU", to: "BKK", dep: "13:22", arr: "16:00" }, c: { no: "ZZ300", date: "2027-01-06", from: "BKK", to: "CNX", dep: "18:00", arr: "19:10" } };
const pts = (S, di = LAST) => S.days[di].points;
const legsOf = (S, di = LAST) => pts(S, di).filter(p => p.leg === "flight").length;   // ป้าย "N เที่ยวบิน" บนแผนที่ = จำนวนจุด leg flight (computeSummary ใน app.js)
const codesOf = (S, di = LAST) => pts(S, di).filter(p => p.kind === "air").map(p => p.code);
const chk = (name, S, A, di = LAST) => {   // ทุกส่วนต้องตรงกับเที่ยวบินที่เหลือจริง
  const fl = S.flights.filter(f => f.date === S.days.length && false || f.date === ["2027-01-0" + (di + 1)][0]), allowed = new Set(); fl.forEach(f => { allowed.add(f.from); allowed.add(f.to); });
  ok(name + ": ป้ายนับ = จำนวนเที่ยวบินที่เหลือ", legsOf(S, di) === fl.length, legsOf(S, di) + " vs " + fl.length);
  ok(name + ": ไม่มีสนามบินค้างบนแผนที่นอกเที่ยวที่เหลือ", codesOf(S, di).every(c => allowed.has(c)), codesOf(S, di).join(",") + " vs " + [...allowed].join(","));
  ok(name + ": การ์ดล่างแผนที่ไม่มีเลขไฟลต์ที่ลบแล้ว", pts(S, di).filter(p => p.legText).every(p => fl.some(f => f.no && p.legText.startsWith(f.no))), pts(S, di).map(p => p.legText).filter(Boolean).join("|"));
  const bar = A.airportCodesForDay(di); const expect = fl.length ? [...new Set(fl.map(f => di === S.days.length - 1 ? f.from : f.to))] : null;
  if (expect) ok(name + ": แถบสนามบินคำนวณจากเที่ยวบินที่เหลือ", JSON.stringify(bar) === JSON.stringify(expect), bar.join(",") + " vs " + expect.join(","));
};
const setup = (list) => { const x = mkCtx(); list.forEach(f => { const o = Object.assign({}, f); x.S.flights.push(o); }); x.A.addFlightsToDays(x.S.flights); return x; };
/* 1 ลบเที่ยวเดียวจากสองเที่ยวคนละสนามบิน (อาการที่ผู้ใช้เจอ) */
{ const { S, A } = setup([F.a, F.b]);
  ok("1 ก่อนลบ: มี 2 เที่ยวบนแผนที่และสนามบิน 3 แห่งในแถบ... (ต้นทางวันสุดท้าย 2 แห่ง)", legsOf(S) === 2 && A.airportCodesForDay(LAST).length === 2, legsOf(S) + "/" + A.airportCodesForDay(LAST).join(","));
  A.flRemove(S.flights.findIndex(f => f.no === "YY200")); chk("1 ลบ YY200", S, A);
  ok("1 ไม่มีหมุด TFU ค้าง", !codesOf(S).includes("TFU"), codesOf(S).join(",")); }
/* 2 ลบเที่ยวแรก (ลบอีกลำดับ) */
{ const { S, A } = setup([F.a, F.b]); A.flRemove(S.flights.findIndex(f => f.no === "XX100")); chk("2 ลบ XX100", S, A); ok("2 ไม่มี SZX ค้าง", !codesOf(S).includes("SZX")); }
/* 3 ลบทั้งหมด */
{ const { S, A } = setup([F.a, F.b]); A.flRemove(0); A.flRemove(0); chk("3 ลบหมด", S, A); ok("3 ลบหมดแล้วไม่มีจุดสนามบินเหลือ", codesOf(S).length === 0 && legsOf(S) === 0, codesOf(S).join(",")); }
/* 4 ลบ แล้วเพิ่มใหม่ */
{ const { S, A } = setup([F.a, F.b]); A.flRemove(S.flights.findIndex(f => f.no === "YY200")); const n = Object.assign({}, F.b); S.flights.push(n); A.addFlightsToDays([n]); chk("4 ลบแล้วเพิ่มใหม่", S, A); ok("4 เพิ่มใหม่ไม่ซ้ำ", codesOf(S).filter(c => c === "TFU").length === 1 && legsOf(S) === 2, codesOf(S).join(",")); }
/* 5 ลบ แล้วรีโหลด (เก็บ JSON แล้วอ่านกลับ) */
{ const { S, A, c } = setup([F.a, F.b]); A.flRemove(S.flights.findIndex(f => f.no === "YY200")); const re = JSON.parse(JSON.stringify(S)); Object.assign(S, re); chk("5 หลังรีโหลด", S, A); }
/* 6 ต่อเครื่อง: ลบเที่ยวกลางทาง ต้นทางต่อเครื่องไม่หลุด/ไม่ค้าง */
{ const { S, A } = setup([F.a, F.c]); chk("6a ต่อเครื่องก่อนลบ", S, A); A.flRemove(S.flights.findIndex(f => f.no === "ZZ300")); chk("6b ลบเที่ยวต่อ", S, A); ok("6 ไม่มี CNX ค้าง", !codesOf(S).includes("CNX")); }
/* 6c ลบเที่ยวแรกของการต่อเครื่อง: สนามบินต่อเครื่องต้องอยู่เป็นต้นทางของเที่ยวต่อ (ไม่หาย) */
{ const { S, A } = setup([F.a, F.c]); A.flRemove(S.flights.findIndex(f => f.no === "XX100")); chk("6c ลบเที่ยวแรกของต่อเครื่อง", S, A);
  ok("6c BKK ยังอยู่เป็นสนามบินธรรมดา + CNX อยู่", codesOf(S).join() === "BKK,CNX" && !pts(S)[0].leg, codesOf(S).join() + " leg=" + (pts(S)[0] || {}).leg); }
/* 6d เลขไฟลต์เดียวกันบิน 2 ช่วง: ลบช่วงหลัง ต้องไม่ไปลบจุดของช่วงแรก */
{ const g1 = { no: "XX700", date: "2027-01-06", from: "SZX", to: "BKK", dep: "08:00" }, g2 = { no: "XX700", date: "2027-01-06", from: "BKK", to: "CNX", dep: "10:00" };
  const { S, A } = setup([g1, g2]); A.flRemove(S.flights.findIndex(f => f.to === "CNX")); chk("6d เลขไฟลต์ซ้ำ ลบช่วงหลัง", S, A); ok("6d ช่วงแรก (SZX→BKK) ยังอยู่", codesOf(S).join() === "SZX,BKK", codesOf(S).join()); }
/* 7 แก้เที่ยวบิน: เปลี่ยนเส้นทาง/วัน จุดเก่าต้องไม่ค้าง */
{ const { S, A } = setup([F.a, F.b]); const f = S.flights.find(x => x.no === "YY200"); A.flApply(f, Object.assign({}, f, { from: "CTU" })); chk("7a แก้ต้นทาง TFU→CTU", S, A); ok("7a TFU หาย CTU มา", !codesOf(S).includes("TFU") && codesOf(S).includes("CTU"), codesOf(S).join(","));
  A.flApply(f, Object.assign({}, f, { no: "YY999" })); chk("7b เปลี่ยนเลขไฟลต์อย่างเดียว", S, A); ok("7b ไม่เพิ่มสนามบินซ้ำ", legsOf(S) === 2, "legs " + legsOf(S));
  A.flApply(f, Object.assign({}, f, { date: "2027-01-05" })); ok("7c ย้ายวันบิน: วันเก่าไม่ค้าง", legsOf(S) === 1 && !codesOf(S).includes("CTU"), codesOf(S).join(",")); ok("7c วันใหม่มีจุดบิน", legsOf(S, 4) === 1, legsOf(S, 4)); }
/* 8 แก้เที่ยวบินที่ไม่เคยลงวัน: ไม่ลงเองโดยผู้ใช้ไม่ได้สั่ง */
{ const x = mkCtx(); const f = Object.assign({}, F.a); x.S.flights.push(f); x.A.flApply(f, Object.assign({}, f, { to: "CNX" })); ok("8 เที่ยวที่ไม่เคยลงวัน: แก้แล้วยังไม่ลงวันเอง", pts(x.S).length === 0); }
/* 9 วันที่ไม่มีเที่ยวบินเลย: ใช้สนามบินที่ผู้ใช้ปักเองได้ (ไม่ทำให้แถบว่างผิด) */
{ const x = mkCtx(); x.S.days[LAST].points.push({ kind: "air", code: "BKK", name: "สุวรรณภูมิ" }); ok("9 ไม่มีเที่ยวบิน: แถบแสดงสนามบินที่ปักเอง", x.A.airportCodesForDay(LAST).join() === "BKK", x.A.airportCodesForDay(LAST).join()); }
/* 10 ตัวช่วยของวิซาร์ด (wizUnplace) ใช้ทางเดียวกัน */
{ const { S, A } = setup([F.a, F.b]); const f = S.flights.find(x => x.no === "YY200"); A.wizUnplace(f, A.flLegText(f)); ok("10 wizUnplace เอาจุดออกเหมือนกัน", !codesOf(S).includes("TFU") && legsOf(S) === 1, codesOf(S).join(",")); }
/* 11 ซอร์ส: ปุ่มลบเที่ยวบินเรียกตัวซิงก์ ไม่ splice ตรงๆ */
ok("11 ซอร์ส: ปุ่มลบเรียก flRemove", /fl-del"\)\.onclick[^\n]*flRemove\(i\)/.test(FL) && !/fl-del"\)\.onclick[^\n]*S\.flights\.splice/.test(FL));
ok("11 ซอร์ส: ฟอร์มแก้ไขเรียก flApply", /if \(editing\) flApply\(S\.flights\[i\], n\)/.test(FL));
console.log(fail ? fail + " จาก " + total + " ข้อไม่ผ่าน" : "ซิงก์เที่ยวบิน/สนามบินผ่านทุกข้อ (" + total + " เกณฑ์)"); process.exit(fail ? 1 : 0);
