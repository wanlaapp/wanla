/* ตรวจ "ลบ/แก้เที่ยวบินแล้วต้องไม่มีสนามบิน/เส้นบิน/ป้ายนับค้าง" (ข้อมูลสมมติทั้งหมด) · ใช้: node scripts/check-flight-sync.mjs
   รันฟังก์ชันจริงจาก flights.js / app.js / wizard.js ใน vm (ไม่ใช่สำเนาโค้ดในเกณฑ์) · FLIGHTS_FILE/APP_FILE/WIZ_FILE ใช้ให้ตัวรันมิวเทชันสลับไฟล์ */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const rd = (env, f) => fs.readFileSync(process.env[env] || path.join(root, f), "utf8");
const FL = rd("FLIGHTS_FILE", "flights.js"), APP = rd("APP_FILE", "app.js"), WIZ = rd("WIZ_FILE", "wizard.js"), SH = rd("SHARED_FILE", "shared-core.js"), MEM = rd("MEMBERS_FILE", "members.js");
let fail = 0, total = 0; const ok = (n, c, x) => { total++; if (!c) { fail++; console.log("FAIL " + n + (x ? " · " + x : "")); } };
/* ดึงซอร์สของ const/function ตามชื่อ (นับวงเล็บให้ครบ) */
function grab(src, name, opt) {
  const re = new RegExp("(^|\\n)(const " + name + "\\b|function " + name + "\\b)"), m = re.exec(src); if (!m) { if (!opt) ok("หาซอร์ส " + name, false); return ""; }
  let i = m.index + m[1].length, depth = 0, started = false, q = null;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "{" || c === "[" || c === "(") { depth++; started = true; } else if (c === "}" || c === "]" || c === ")") depth--;
    else if (c === ";" && depth === 0) { i++; break; }
    else if (c === "\n" && depth === 0 && started && src[m.index + m[1].length] === "f") { break; }
    if (depth === 0 && started && src[m.index + m[1].length] === "f" && c === "}") { i++; break; }
  }
  return src.slice(m.index + m[1].length, i) + "\n";
}
const code = [["AIRPORTS", FL], ["apInfo", FL], ["apName", FL], ["AP_JP", FL], ["apCountry", FL], ["apLL", FL], ["flSort", FL], ["flightsForDay", FL], ["flLegText", FL], ["flDayOf", FL], ["flId", FL, 1], ["flMine", FL, 1], ["flMark", FL, 1], ["flFindLeg", FL], ["flUnplace", FL], ["flApply", FL], ["flRemove", FL], ["addFlightsToDays", FL], ["flImportPicked", FL], ["aiqAddTicket", MEM],
  ["wizLeg", WIZ], ["wizDay", WIZ], ["wizUnplace", WIZ], ["airportCodesForDay", APP], ["stClone", SH], ["stIsHotel", SH], ["stStripHotels", SH], ["stRouteOnly", SH], ["stPointLists", SH], ["ST_CAR_RE", SH], ["ST_PUB_KEYS", SH], ["stPubBack", SH], ["ST_DAY_KEYS", SH], ["stSafeDay", SH], ["stReinjectHotels", SH]].map(([n, s, o]) => grab(s, n, o)).join("\n");
const mkCtx = () => {
  const S = { start: "2027-01-01", flights: [], days: Array.from({ length: 6 }, (_, i) => ({ no: i + 1, title: "วันที่ " + (i + 1), points: [] })) };
  const c = vm.createContext({ S, GEO: { wgs2gcj: x => x }, tripISO: i => { const d = new Date(Date.UTC(2027, 0, 1 + i)); return d.toISOString().slice(0, 10); }, dmyOf: x => x, brSaveHotel: () => 0, TK_TYPE: {}, tripCountry: () => "cn", cityOf: () => "x", activeTrip: () => ({}) });
  vm.runInContext(code + "\n;globalThis.__api = { flApply, flRemove, addFlightsToDays, flImportPicked, aiqAddTicket, airportCodesForDay, flightsForDay, wizUnplace, flLegText, stSafeDay, stReinjectHotels };", c); return { c, S, A: c.__api };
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
/* 12-19 จุดสนามบินที่ผู้ใช้ปักเองต้องไม่ถูกลบจากการลบ/แก้เที่ยวบิน (ต้องมีเครื่องหมายที่มา ไม่ใช่เดาจากรูปแบบ) */
const user = (code, extra) => Object.assign({ kind: "air", code, name: "user-" + code }, extra);   // จุดที่ผู้ใช้ปักเอง: ไม่มี syn
const userCount = (S, code, di = LAST) => pts(S, di).filter(p => p.kind === "air" && p.code === code && !p.syn).length;
{ const x = mkCtx(); x.S.days[LAST].points.push(user("TFU")); const f = Object.assign({}, F.b); x.S.flights.push(f); x.A.addFlightsToDays([f]);   // 12a ผู้ใช้ปัก TFU ท้ายวัน แล้วมีเที่ยว TFU→BKK ต่อจากนั้น
  x.A.flRemove(0); ok("12a จุด TFU ของผู้ใช้ (ท้ายวัน ต่อกับเที่ยว) อยู่รอดหลังลบเที่ยวบิน", userCount(x.S, "TFU") === 1, codesOf(x.S).join(",")); ok("12a จุดปลายทางที่ซิงก์ (BKK) ออกแล้ว", !codesOf(x.S).includes("BKK") && legsOf(x.S) === 0, codesOf(x.S).join(",")); }
{ const x = mkCtx(); x.S.days[LAST].points.push(user("TFU"), { kind: "stop", no: 1, name: "ร้านสมมติ" }); const f = Object.assign({}, F.b); x.S.flights.push(f); x.A.addFlightsToDays([f]);   // 12b มีจุดอื่นคั่น: ต้นทางซิงก์ซ้ำ TFU ต้องออก แต่ของผู้ใช้อยู่
  ok("12b ก่อนลบ: TFU 2 จุด (ผู้ใช้ + ซิงก์)", codesOf(x.S).filter(c => c === "TFU").length === 2, codesOf(x.S).join(",")); x.A.flRemove(0);
  ok("12b ลบแล้ว: เหลือ TFU ของผู้ใช้ 1 จุด และไม่มี BKK ซิงก์", userCount(x.S, "TFU") === 1 && codesOf(x.S).join() === "TFU", codesOf(x.S).join(",")); ok("12b จุดร้านของผู้ใช้ยังอยู่", pts(x.S).some(p => p.kind === "stop")); }
{ const x = mkCtx(); x.S.days[LAST].points.push(user("BKK")); const f = Object.assign({}, F.a); x.S.flights.push(f); x.A.addFlightsToDays([f]);   // 12c สนามบินปลายทางเดียวกันที่ผู้ใช้ใส่ไว้ก่อน
  x.A.flRemove(0); ok("12c BKK ของผู้ใช้ (ก่อนเที่ยวบิน) อยู่รอด 1 จุด ไม่มี SZX ค้าง", codesOf(x.S).join() === "BKK" && userCount(x.S, "BKK") === 1, codesOf(x.S).join(",")); }
{ const x = mkCtx(); const f = Object.assign({}, F.a); x.S.flights.push(f); x.A.addFlightsToDays([f]); x.S.days[LAST].points.push(user("BKK"));   // 12d ผู้ใช้ปักหลังเที่ยวบิน
  x.A.flRemove(0); ok("12d BKK ของผู้ใช้ (หลังเที่ยวบิน) อยู่รอด และของซิงก์ออก", codesOf(x.S).join() === "BKK" && userCount(x.S, "BKK") === 1, codesOf(x.S).join(",")); }
{ const x = mkCtx(); x.S.days[LAST].points.push(user("TFU")); const f = Object.assign({}, F.b); x.S.flights.push(f); x.A.addFlightsToDays([f]);   // 13 แก้เที่ยวบินเปลี่ยนสนามบินต้นทาง: จุดผู้ใช้ TFU ต้องอยู่
  x.A.flApply(f, Object.assign({}, f, { from: "CTU" })); ok("13 แก้ต้นทาง TFU→CTU: TFU ของผู้ใช้ยังอยู่ 1 จุด", userCount(x.S, "TFU") === 1, codesOf(x.S).join(",")); ok("13 CTU มาใหม่ และป้ายนับ = 1", codesOf(x.S).includes("CTU") && legsOf(x.S) === 1, codesOf(x.S).join(",") + " legs " + legsOf(x.S)); }
{ const x = mkCtx(); x.S.days[LAST].points.push(user("SZX"), user("TFU"), user("CNX")); x.S.flights.push(...[F.a, F.b, F.c].map(f => Object.assign({}, f))); x.A.addFlightsToDays(x.S.flights);   // 14 ลบหลายเที่ยวติดกัน
  while (x.S.flights.length) x.A.flRemove(0); ok("14 ลบหมดหลายเที่ยวติดกัน: เหลือแต่จุดผู้ใช้ SZX,TFU,CNX", codesOf(x.S).join() === "SZX,TFU,CNX" && legsOf(x.S) === 0 && pts(x.S).every(p => !p.syn), codesOf(x.S).join(",")); }
{ const x = mkCtx(); x.S.days[LAST].points.push({ kind: "air", code: "SZX", name: "legacy", desc: "ออก 09:10" }, { kind: "air", code: "BKK", name: "legacy", desc: "ถึง 11:10", leg: "flight", legText: "XX100 · SZX → BKK" });   // 15 ทริปเก่า: จุดซิงก์ไว้ก่อนมีเครื่องหมาย ห้ามเดาลบ
  x.S.flights.push(Object.assign({}, F.a)); const before = JSON.stringify(pts(x.S)); x.A.flRemove(0);
  ok("15 ข้อมูลเก่าไม่มีเครื่องหมาย: ไม่เดาลบจุด (คงไว้ ให้ผู้ใช้ลบเอง)", JSON.stringify(pts(x.S)) === before, codesOf(x.S).join(",")); ok("15 ข้อมูลเก่า: รายการเที่ยวบินลบแล้ว", x.S.flights.length === 0); }
{ const { S, A } = setup([F.a, F.c]); A.flRemove(S.flights.findIndex(f => f.no === "XX100")); const kept = pts(S).filter(p => p.code === "BKK");   // 16 จุดต่อเครื่องสองเที่ยวอ้างร่วม: ลบเที่ยวหนึ่งจุดอยู่ ลบอีกเที่ยวจุดหายหมด (ทั้งสองลำดับ)
  ok("16a ลบเที่ยวแรก: BKK ยังอยู่เพราะเที่ยวต่อยังอ้างอิง", kept.length === 1 && !kept[0].leg, codesOf(S).join(",")); A.flRemove(0); ok("16a ลบเที่ยวต่อด้วย: ไม่เหลือสนามบิน", codesOf(S).length === 0, codesOf(S).join(",")); }
{ const { S, A } = setup([F.a, F.c]); A.flRemove(S.flights.findIndex(f => f.no === "ZZ300")); ok("16b ลบเที่ยวต่อก่อน: SZX, BKK ของเที่ยวแรกอยู่", codesOf(S).join() === "SZX,BKK" && legsOf(S) === 1, codesOf(S).join(",")); A.flRemove(0); ok("16b ลบเที่ยวแรกด้วย: ไม่เหลือสนามบิน", codesOf(S).length === 0, codesOf(S).join(",")); }
{ const x = mkCtx(); x.S.days[LAST].points.push(user("TFU")); const f = Object.assign({}, F.b); x.S.flights.push(f); x.A.addFlightsToDays([f]);   // 17 บันทึก/โหลดกลับ (JSON): เครื่องหมายต้องไม่หลุด และจุดผู้ใช้ยังไม่มีเครื่องหมาย
  const re = JSON.parse(JSON.stringify(x.S)); Object.assign(x.S, re); ok("17 หลังโหลด: เที่ยวบินมี id และจุดที่ซิงก์มี syn ตรงกัน", !!x.S.flights[0].id && pts(x.S).filter(p => p.syn).every(p => p.syn.includes(x.S.flights[0].id)) && pts(x.S).some(p => !p.syn), JSON.stringify(pts(x.S).map(p => p.syn))); x.A.flRemove(0); ok("17 โหลดแล้วลบ: จุดผู้ใช้อยู่รอด จุดซิงก์ออก", codesOf(x.S).join() === "TFU" && userCount(x.S, "TFU") === 1, codesOf(x.S).join(",")); }
{ const x = mkCtx(); x.S.days[LAST].points.push(user("TFU"), { kind: "stop", no: 1, name: "ร้านสมมติ" }); const f = Object.assign({}, F.b); x.S.flights.push(f); x.A.addFlightsToDays([f]);   // 18 ส่ง/รับทริปร่วม: ไม่ส่งรหัสเที่ยวบินออก และรับกลับแล้วเครื่องหมายคืน
  const local = JSON.parse(JSON.stringify(x.S.days[LAST])), safe = x.A.stSafeDay(local); ok("18 ข้อมูลที่ส่ง: ไม่มี syn/รหัสเที่ยวบิน", !JSON.stringify(safe).includes("syn") && !JSON.stringify(safe).includes(f.id), JSON.stringify(safe.points.map(p => p.syn)));
  const back = x.A.stReinjectHotels(x.S.days[LAST], JSON.parse(JSON.stringify(safe))); x.S.days[LAST] = back; ok("18 รับกลับ: จุดซิงก์ได้ syn คืน จุดผู้ใช้ยังไม่มี", back.points.filter(p => p.syn).length === 2 && back.points.filter(p => p.kind === "air" && !p.syn).length === 1, JSON.stringify(back.points.map(p => p.syn))); x.A.flRemove(0); ok("18 รับกลับแล้วลบเที่ยวบิน: จุดผู้ใช้อยู่ จุดซิงก์ออก", codesOf(x.S).join() === "TFU", codesOf(x.S).join(",")); }
{ const g1 = { no: "XX810", date: "2027-01-06", from: "CNX", to: "BKK", dep: "08:00", arr: "09:30" }, g2 = { no: "XX820", date: "2027-01-06", from: "BKK", to: "CTU", dep: "11:00", arr: "14:30" };   // 20 ขาเข้าต่อเครื่อง (inbound ใช้จุดเดิมเป็นต้นทาง): ลบเที่ยวแรกแล้ว BKK ต้องอยู่ต่อ
  const { S, A } = setup([g1, g2]); ok("20 ก่อนลบ: CNX,BKK,CTU ไม่ซ้ำ", codesOf(S).join() === "CNX,BKK,CTU", codesOf(S).join(",")); A.flRemove(S.flights.findIndex(f => f.no === "XX810"));
  ok("20 ลบเที่ยวแรก: BKK ต่อเครื่องยังอยู่เป็นต้นทางของเที่ยวต่อ", codesOf(S).join() === "BKK,CTU" && !pts(S)[0].leg, codesOf(S).join(",")); A.flRemove(0); ok("20 ลบเที่ยวต่อด้วย: ไม่เหลือสนามบิน", codesOf(S).length === 0, codesOf(S).join(",")); }
{ const g1 = { no: "XX810", date: "2027-01-06", from: "CNX", to: "BKK", dep: "08:00", arr: "09:30" }, g2 = { no: "XX820", date: "2027-01-06", from: "BKK", to: "CTU", dep: "11:00", arr: "14:30" };   // 20b ขาเข้า: ต้นวันมีสนามบินต่อเครื่อง แต่มีจุดอื่นอยู่ท้ายวันแล้ว (ไม่ใช่ต่อเครื่องท้ายวัน)
  const x = mkCtx(); const f1 = Object.assign({}, g1), f2 = Object.assign({}, g2); x.S.flights.push(f1); x.A.addFlightsToDays([f1]); x.S.days[LAST].points.push({ kind: "stop", no: 1, name: "ร้านสมมติ" }); x.S.flights.push(f2); x.A.addFlightsToDays([f2]);
  ok("20b ก่อนลบ: BKK ใช้ร่วมกัน 1 จุด", codesOf(x.S).join() === "CNX,BKK,CTU", codesOf(x.S).join(",")); x.A.flRemove(0); ok("20b ลบเที่ยวแรก: BKK ยังอยู่เพราะเที่ยวต่อยังอ้างอิง", codesOf(x.S).join() === "BKK,CTU" && !pts(x.S)[0].leg, codesOf(x.S).join(",")); }
/* 21 ต่อเครื่องเพิ่มไม่เรียงลำดับ (GPT รอบ 3): B→C เพิ่มก่อน แล้วค่อยเพิ่ม A→B ต้องผูก B เดิม ไม่สร้างซ้ำ ลบเมื่อไม่มีเที่ยวใดอ้างเท่านั้น */
const H1 = { no: "XX700", date: "2027-01-06", from: "SZX", to: "TFU", dep: "08:00", arr: "10:00" }, H2 = { no: "XX710", date: "2027-01-06", from: "TFU", to: "CTU", dep: "12:00", arr: "14:00" };
const addOne = (x, f, between) => { const o = Object.assign({}, f); x.S.flights.push(o); if (between) between(x); x.A.addFlightsToDays([o]); return o; };
const cnt = (S, c) => pts(S).filter(p => p.kind === "air" && p.code === c).length;
for (const [label, order, stop] of [["21a B→C ก่อน A→B", [H2, H1], false], ["21b A→B ก่อน B→C", [H1, H2], false], ["21c B→C ก่อน A→B มีจุดคั่น", [H2, H1], true]]) {
  const mk2 = () => { const x = mkCtx(); order.forEach((f, k) => addOne(x, f, k === 1 && stop ? (y => y.S.days[LAST].points.splice(1, 0, { kind: "stop", no: 1, name: "ร้านสมมติ" })) : null)); return x; };
  { const x = mk2(); ok(label + ": TFU ไม่ซ้ำ (จุดเดียวใช้ร่วม)", cnt(x.S, "TFU") === 1 && cnt(x.S, "SZX") === 1 && cnt(x.S, "CTU") === 1, codesOf(x.S).join(","));
    ok(label + ": ลำดับ SZX,TFU,CTU และมี 2 เที่ยวบนแผนที่", codesOf(x.S).join() === "SZX,TFU,CTU" && legsOf(x.S) === 2, codesOf(x.S).join(",") + " legs " + legsOf(x.S));
    ok(label + ": TFU อ้างถึงทั้งสองเที่ยว", pts(x.S).find(p => p.code === "TFU").syn.length === 2); }
  { const x = mk2(); x.A.flRemove(x.S.flights.findIndex(f => f.no === "XX700")); ok(label + " ลบ A→B: เหลือ TFU,CTU (TFU ไม่หาย ไม่มีขา)", codesOf(x.S).join() === "TFU,CTU" && legsOf(x.S) === 1 && !pts(x.S).find(p => p.code === "TFU").leg, codesOf(x.S).join(",") + " legs " + legsOf(x.S));
    x.A.flRemove(0); ok(label + " ลบเที่ยวที่เหลือ: ไม่มีสนามบินค้าง", codesOf(x.S).length === 0, codesOf(x.S).join(",")); }
  { const x = mk2(); x.A.flRemove(x.S.flights.findIndex(f => f.no === "XX710")); ok(label + " ลบ B→C: เหลือ SZX,TFU (TFU ยังเป็นปลายทางของ A→B)", codesOf(x.S).join() === "SZX,TFU" && legsOf(x.S) === 1 && pts(x.S).find(p => p.code === "TFU").leg === "flight", codesOf(x.S).join(",") + " legs " + legsOf(x.S));
    x.A.flRemove(0); ok(label + " ลบเที่ยวที่เหลือ: ไม่มีสนามบินค้าง", codesOf(x.S).length === 0, codesOf(x.S).join(",")); }
}
{ const x = mkCtx(); x.S.days[LAST].points.push(user("TFU")); addOne(x, H2); addOne(x, H1);   // 21d จุดผู้ใช้ TFU ไม่รับ syn และไม่ถูกลบ
  ok("21d จุดผู้ใช้ TFU ไม่ติด syn", pts(x.S).filter(p => p.code === "TFU" && !p.syn).length >= 1 && pts(x.S).filter(p => p.code === "TFU" && !p.syn).every(p => !p.leg), pts(x.S).map(p => p.code + ":" + (p.syn ? "S" : "u")).join(","));
  x.A.flRemove(0); x.A.flRemove(0); ok("21d ลบเที่ยวทั้งหมด: เหลือเฉพาะ TFU ของผู้ใช้", codesOf(x.S).join() === "TFU" && userCount(x.S, "TFU") === 1, codesOf(x.S).join(",")); }
{ const x = mkCtx(); addOne(x, H2); x.S.days[LAST].points.unshift(user("SZX")); addOne(x, H1);   // 21e ผู้ใช้ปัก SZX ไว้ต้นวัน ต้นทาง A ที่ซิงก์ก็ SZX: ลบเที่ยวแล้วจุดผู้ใช้อยู่
  x.A.flRemove(x.S.flights.findIndex(f => f.no === "XX700")); ok("21e ลบ A→B: SZX ของผู้ใช้อยู่ TFU ยังอยู่เพราะ B→C", codesOf(x.S).join() === "SZX,TFU,CTU" && userCount(x.S, "SZX") === 1, codesOf(x.S).join(",")); }
{ const x = mkCtx(); addOne(x, H1); x.S.days[LAST].points.push({ kind: "stop", no: 1, name: "ร้านสมมติ" }); addOne(x, H2);   // 21f A→B ก่อน มีจุดคั่นท้ายวัน แล้ว B→C: B ไม่ใช่จุดสุดท้าย ต้องผูก B เดิมไม่ซ้ำ
  ok("21f มีจุดคั่น: TFU ไม่ซ้ำ ผูกสองเที่ยว", cnt(x.S, "TFU") === 1 && pts(x.S).find(p => p.code === "TFU").syn.length === 2 && codesOf(x.S).join() === "SZX,TFU,CTU", codesOf(x.S).join(","));
  x.A.flRemove(0); ok("21f ลบ A→B: TFU ยังอยู่เพราะ B→C", codesOf(x.S).join() === "TFU,CTU", codesOf(x.S).join(",")); x.A.flRemove(0); ok("21f ลบหมด: ไม่มีสนามบินค้าง จุดคั่นอยู่", codesOf(x.S).length === 0 && pts(x.S).length === 1); }
/* 22 แชร์/รับทริป: คืน syn เฉพาะจุดที่ซิงก์ (มีธง sy) จุดผู้ใช้ที่รหัส/เส้นทางเดียวกัน ทั้งก่อนและหลังจุดซิงก์ ห้ามรับ syn */
for (const [label, build] of [
  ["22a ผู้ใช้ TFU ก่อนจุดซิงก์", (x, f) => { x.S.days[LAST].points.push(user("TFU"), { kind: "stop", no: 1, name: "ร้านสมมติ" }); addOne(x, f); }],
  ["22b ผู้ใช้ TFU หลังจุดซิงก์", (x, f) => { addOne(x, f); x.S.days[LAST].points.push(user("TFU")); }],
  ["22c ผู้ใช้ TFU ทั้งก่อนและหลัง", (x, f) => { x.S.days[LAST].points.push(user("TFU"), { kind: "stop", no: 1, name: "ร้านสมมติ" }); addOne(x, f); x.S.days[LAST].points.push({ kind: "stop", no: 2, name: "ร้านสมมติ2" }, user("TFU")); }],
]) {
  const x = mkCtx(); build(x, F.b);
  const safe = x.A.stSafeDay(JSON.parse(JSON.stringify(x.S.days[LAST]))), back = x.A.stReinjectHotels(x.S.days[LAST], JSON.parse(JSON.stringify(safe)));
  const src = JSON.parse(JSON.stringify(x.S.days[LAST])); const nUser = pts(x.S).filter(p => p.kind === "air" && !p.syn).length, nSyn = pts(x.S).filter(p => p.syn).length;
  ok(label + ": รับกลับแล้วจุดผู้ใช้ไม่มี syn จุดซิงก์ได้ syn ครบ", back.points.length === x.S.days[LAST].points.length && back.points.every((p, i) => !!p.syn === !!x.S.days[LAST].points[i].syn && (!p.syn || JSON.stringify(p.syn) === JSON.stringify(x.S.days[LAST].points[i].syn))) && !JSON.stringify(back).includes('"sy"'), JSON.stringify(back.points.map(p => p.code + ":" + (p.syn ? "S" : "u"))));
  x.S.days[LAST] = back; x.A.flRemove(0); ok(label + ": ลบเที่ยวบินหลังรับ จุดผู้ใช้อยู่ครบ จุดซิงก์ออก", codesOf(x.S).length === nUser && userCount(x.S, "TFU") === nUser, codesOf(x.S).join(","));
  const remoteOnly = x.A.stReinjectHotels(undefined, JSON.parse(JSON.stringify(safe))); ok(label + ": รับทริปที่ไม่มีวันในเครื่อง ไม่มีรหัสเที่ยวบินของคนอื่น", !JSON.stringify(remoteOnly).includes('"syn"'));
  /* v153: เพื่อนรับแล้วส่งกลับโดยไม่แก้อะไร เครื่องเจ้าของต้องได้ syn คืนครบ ไม่งั้นย้าย/ลบเที่ยวบินแล้วแผนไม่ตาม */
  const echo = x.A.stSafeDay(JSON.parse(JSON.stringify(remoteOnly))), home = x.A.stReinjectHotels(src, JSON.parse(JSON.stringify(echo)));
  ok(label + ": ผ่านเครื่องเพื่อนไปกลับ syn ยังครบ", JSON.stringify(echo) === JSON.stringify(safe) && home.points.filter(p => p.syn).length === nSyn && nSyn > 0);
}
/* 23 จับคู่ปลายทางของเที่ยวบิน (dd): ผูกซ้ำเฉพาะจุดซิงก์ที่เป็นต้นทางของเที่ยวอื่นที่บินต่อจริง (ออกหลังเวลาถึง มีขาบินตามหลัง) · ขากลับ/เที่ยวที่ออกก่อนถึง/จุดซิงก์ที่ไม่มีเที่ยวใดอ้าง ห้ามถูกยึดหรือเขียนทับ */
const K1 = { no: "XX810", date: "2027-01-06", from: "SZX", to: "TFU", dep: "08:00", arr: "10:00" }, K2 = { no: "XX820", date: "2027-01-06", from: "TFU", to: "CTU", dep: "07:00", arr: "09:00" };
const R1 = { no: "XX830", date: "2027-01-06", from: "SZX", to: "TFU", dep: "08:00", arr: "10:00" }, R2 = { no: "XX840", date: "2027-01-06", from: "TFU", to: "SZX", dep: "18:00", arr: "20:00" };
const legTxt = (S, c) => pts(S).filter(q => q.kind === "air" && q.code === c && q.leg).map(q => q.legText.split(" ")[0]).join();
{ const x = mkCtx(); const k2 = addOne(x, K2), k1 = addOne(x, K1);   // 23a K2 ออกก่อน K1 ถึง = คนละช่วง ห้ามผูกจุดต้นทางของ K2
  const t2 = pts(x.S).find(q => q.syn && q.syn.includes(k2.id) && !q.leg), t1 = pts(x.S).find(q => q.syn && q.syn.includes(k1.id) && q.code === "TFU");
  ok("23a เที่ยวออกก่อนถึง: TFU แยก 2 จุด", cnt(x.S, "TFU") === 2 && t1 !== t2, codesOf(x.S).join(","));
  ok("23a จุดต้นทางของ K2 ไม่ถูกยึด (ไม่มีขา ไม่มี id K1)", !!t2 && !t2.leg && !t2.legText && t2.syn.join() === k2.id, JSON.stringify(t2));
  ok("23a ป้ายขาบินถูกคนละอัน", legTxt(x.S, "TFU") === "XX810" && legTxt(x.S, "CTU") === "XX820" && legsOf(x.S) === 2, legTxt(x.S, "TFU") + "|" + legTxt(x.S, "CTU"));
  chk("23a", x.S, x.A); x.A.flRemove(1); ok("23a ลบ K1: K2 ครบ", codesOf(x.S).join() === "TFU,CTU" && legTxt(x.S, "CTU") === "XX820" && legsOf(x.S) === 1, codesOf(x.S).join(",")); chk("23a ลบ K1", x.S, x.A);
  x.A.flRemove(0); ok("23a ลบหมดไม่ค้าง", codesOf(x.S).length === 0 && legsOf(x.S) === 0, codesOf(x.S).join(",")); }
{ const x = mkCtx(); addOne(x, K2); addOne(x, K1); x.A.flRemove(0);   // 23a2 ลบ K2 ก่อน: K1 ครบ
  ok("23a2 ลบ K2 ก่อน: K1 ยังครบ SZX,TFU", codesOf(x.S).join() === "SZX,TFU" && legTxt(x.S, "TFU") === "XX810" && legsOf(x.S) === 1, codesOf(x.S).join(",")); chk("23a2", x.S, x.A); }
for (const [label, order] of [["23b ไปแล้วกลับ", [R1, R2]], ["23b กลับแล้วไป", [R2, R1]]]) {   // A→B แล้ว B→A วันเดียวกัน ลบทีละเที่ยว
  for (const del of [0, 1]) {
    const x = mkCtx(); order.forEach(f => addOne(x, f));
    ok(label + ": ขาบิน 2 ป้ายถูก", legsOf(x.S) === 2 && ["XX830", "XX840"].every(n => pts(x.S).some(q => q.leg && q.legText.startsWith(n))), codesOf(x.S).join(","));
    x.A.flRemove(del); const left = x.S.flights[0].no; chk(label + " ลบ " + del, x.S, x.A); ok(label + " ลบ " + del + ": เหลือขาของ " + left + " เท่านั้น", legsOf(x.S) === 1 && pts(x.S).filter(q => q.leg).every(q => q.legText.startsWith(left)), codesOf(x.S).join(","));
    x.A.flRemove(0); ok(label + " ลบ " + del + ": ลบหมดไม่ค้าง", codesOf(x.S).length === 0, codesOf(x.S).join(","));
  }
}
{ const x = mkCtx(); x.S.days[LAST].points.push({ kind: "air", code: "TFU", name: "stale", syn: ["gone"] }); const k1 = addOne(x, K1);   // 23c จุดซิงก์ที่ไม่มีเที่ยวใดอ้างอิง (id เก่า) ห้ามถูกยึด
  const st = pts(x.S).find(q => q.name === "stale");
  ok("23c จุด syn ของเที่ยวที่ไม่มีแล้ว ไม่ถูกยึด/ไม่ถูกเติมขา", st.syn.join() === "gone" && !st.leg && cnt(x.S, "TFU") === 2 && legTxt(x.S, "TFU") === "XX810", JSON.stringify(st)); }
{ const x = mkCtx(); const k2 = addOne(x, K2), k1 = addOne(x, K1); x.A.flApply(k1, Object.assign({}, K1, { no: "XX811", to: "CTU" }));   // 23d แก้ K1 เปลี่ยนปลายทาง: ต้นทาง K2 ต้องไม่ถูกแตะ
  const t2 = pts(x.S).find(q => q.syn && q.syn.includes(k2.id) && !q.leg);
  ok("23d แก้เที่ยวบิน: จุดต้นทาง K2 เหมือนเดิม", !!t2 && t2.code === "TFU" && t2.syn.join() === k2.id && !t2.leg, JSON.stringify(t2));
  ok("23d แก้เที่ยวบิน: ป้ายขาถูก 2 ขา", legsOf(x.S) === 2 && ["XX811", "XX820"].every(n => pts(x.S).some(q => q.leg && q.legText.startsWith(n))), pts(x.S).map(q => q.code + ":" + (q.legText || "")).join(","));
  x.A.flRemove(0); ok("23d ลบ K2 (index 0): เหลือขา XX811 ตัวเดียว", legsOf(x.S) === 1 && pts(x.S).filter(q => q.leg).every(q => q.legText.startsWith("XX811")) && codesOf(x.S).join() === "SZX,CTU", codesOf(x.S).join(",")); chk("23d ลบ K2", x.S, x.A);
}
{ const x = mkCtx(); const k2 = addOne(x, K2); x.S.days[LAST].points = x.S.days[LAST].points.filter(q => !q.leg);   // 23e ต้นทางของ K2 อยู่ แต่ขาบินของ K2 ถูกลบออกจากวันแล้ว: ไม่ใช่ต่อเครื่องจริง ห้ามผูก
  addOne(x, { no: "XX850", date: "2027-01-06", from: "SZX", to: "TFU", dep: "04:00", arr: "05:00" });
  const t2 = pts(x.S).find(q => q.syn && q.syn.includes(k2.id));
  ok("23e ไม่มีขาของเที่ยวต่อ: ไม่ผูก TFU เดิม", cnt(x.S, "TFU") === 2 && t2.syn.join() === k2.id && !t2.leg, codesOf(x.S).join(",") + JSON.stringify(t2)); }
{ const x = mkCtx(); const kx = { id: "kx", no: "XX860", date: "2027-01-06", from: "SZX", to: "CTU", dep: "09:00", arr: "11:00" }; x.S.flights.push(kx);   // 23f จุดซิงก์ TFU ที่เป็นของเที่ยว SZX→CTU (ต้นทางไม่ใช่ TFU) ห้ามถูกยึดเป็นปลายทางของเที่ยวอื่น
  x.S.days[LAST].points.push({ kind: "air", code: "TFU", name: "x", syn: ["kx"] }, { kind: "air", code: "CTU", name: "y", leg: "flight", legText: "XX860 · SZX → CTU", syn: ["kx"] });
  addOne(x, { no: "XX850", date: "2027-01-06", from: "BKK", to: "TFU", dep: "04:00", arr: "05:00" });
  const t = pts(x.S).find(q => q.name === "x");
  ok("23f จุดของเที่ยวอื่นที่ต้นทางไม่ใช่ TFU ไม่ถูกยึด", t.syn.join() === "kx" && !t.leg && cnt(x.S, "TFU") === 2, JSON.stringify(t)); }
{ const x = mkCtx(); const g = addOne(x, { no: "XX870", date: "2027-01-06", from: "TFU", to: "CTU", dep: "21:00", arr: "22:00" });   // 23g ต่อเครื่องที่อยู่ก่อนต้นทางของเที่ยวใหม่ (CTU→TFU) ห้ามย้อนไปยึดจุดก่อนหน้า
  addOne(x, { no: "XX880", date: "2027-01-06", from: "CTU", to: "TFU", dep: "09:00", arr: "10:00" });
  const t = pts(x.S).find(q => q.syn && q.syn.includes(g.id) && q.code === "TFU");
  ok("23g จุดก่อนต้นทางไม่ถูกยึด (ไม่ย้อนกลับ)", cnt(x.S, "TFU") === 2 && !t.leg && legTxt(x.S, "TFU") === "XX880", codesOf(x.S).join(",") + JSON.stringify(t)); }
/* 24 นำเข้าตั๋ว: ลงวันด้วยเที่ยวบินตัวจริงใน S.flights (ไม่ใช่สำเนา) และเปลี่ยนเส้นทางผ่าน flApply · 24a/24b = ตัวอ่านตั๋วข้อความ (flImportPicked) · 24c/24d = ตัวอ่านตั๋ว AI (aiqAddTicket ใน members.js) */
const IP = { no: "XX900", date: "2027-01-06", from: "SZX", to: "TFU", dep: "08:00", arr: "10:00" };
{ const x = mkCtx(); x.A.flImportPicked([Object.assign({}, IP)], true);   // 24a เที่ยวใหม่ ยังไม่เคยลงวัน
  const f = x.S.flights[0], mine = pts(x.S).filter(q => q.syn && q.syn.includes(f.id)).length;
  ok("24a นำเข้าตั๋ว: จุดสนามบินผูกกับ id ของเที่ยวใน S.flights", x.S.flights.length === 1 && !!f.id && mine === 2, "mine=" + mine + " codes=" + codesOf(x.S).join(","));
  x.A.flRemove(0); ok("24a ลบเที่ยวที่นำเข้า: ไม่มีสนามบินค้าง", codesOf(x.S).length === 0 && legsOf(x.S) === 0, codesOf(x.S).join(",")); }
{ const x = mkCtx(); addOne(x, IP); x.A.flImportPicked([Object.assign({}, IP, { to: "CTU", arr: "11:00" })], true);   // 24b เที่ยวเดิม เปลี่ยนเส้นทางตอนนำเข้า
  ok("24b นำเข้าทับเที่ยวเดิม: สนามบินเก่า (TFU) ไม่ค้าง", codesOf(x.S).join() === "SZX,CTU" && x.S.flights.length === 1 && legsOf(x.S) === 1, codesOf(x.S).join(",")); chk("24b", x.S, x.A);
  x.A.flRemove(0); ok("24b ลบแล้วไม่ค้าง", codesOf(x.S).length === 0, codesOf(x.S).join(",")); }
{ const x = mkCtx(); x.A.aiqAddTicket({ type: "flight", number: "xx 900", date: "2027-01-06", from: "szx", to: "tfu", time: "08:00", end_time: "10:00" });   // 24c ตัวอ่านตั๋ว AI เที่ยวใหม่
  const f = x.S.flights[0], mine = pts(x.S).filter(q => q.syn && q.syn.includes(f.id)).length;
  ok("24c ตั๋ว AI: จุดสนามบินผูกกับ id ของเที่ยวใน S.flights", !!f.id && mine === 2, "mine=" + mine + " codes=" + codesOf(x.S).join(","));
  x.A.flRemove(0); ok("24c ลบเที่ยวจากตั๋ว AI: ไม่มีสนามบินค้าง", codesOf(x.S).length === 0 && legsOf(x.S) === 0, codesOf(x.S).join(",")); }
{ const x = mkCtx(); addOne(x, IP); x.A.aiqAddTicket({ type: "flight", number: "XX900", date: "2027-01-06", from: "SZX", to: "CTU", time: "08:00", end_time: "11:00" });   // 24d ตั๋ว AI เที่ยวเดิม เปลี่ยนเส้นทาง
  ok("24d ตั๋ว AI ทับเที่ยวเดิมเส้นทางใหม่: สนามบินเก่า (TFU) ไม่ค้าง", codesOf(x.S).join() === "SZX,CTU" && x.S.flights.length === 1 && x.S.flights[0].to === "CTU" && legsOf(x.S) === 1, codesOf(x.S).join(",")); chk("24d", x.S, x.A);
  x.A.flRemove(0); ok("24d ลบแล้วไม่ค้าง", codesOf(x.S).length === 0, codesOf(x.S).join(",")); }
for (const [label, run] of [["24f ตั๋วข้อความ", x => x.A.flImportPicked([Object.assign({}, IP, { arr: "10:30" })], true)], ["24g ตั๋ว AI", x => x.A.aiqAddTicket({ type: "flight", number: "XX900", date: "2027-01-06", from: "SZX", to: "TFU", time: "08:00", end_time: "10:30" })]]) {
  const x = mkCtx(); x.S.flights.push(Object.assign({}, IP)); run(x);   // เที่ยวเดิมอยู่ใน S.flights แต่ยังไม่เคยลงวัน: ต้องผูกกับ id ของเที่ยวตัวจริง ไม่ใช่สำเนา
  const f = x.S.flights[0], mine = pts(x.S).filter(q => q.syn && q.syn.includes(f.id)).length, all = pts(x.S).filter(q => q.syn).length;
  ok(label + ": เที่ยวเดิมยังไม่ลงวัน จุดผูกกับ id ใน S.flights", x.S.flights.length === 1 && mine === 2 && all === 2, "mine=" + mine + " all=" + all);
  x.A.flRemove(0); ok(label + ": ลบเที่ยวแล้วไม่มีสนามบินค้าง", codesOf(x.S).length === 0 && legsOf(x.S) === 0, codesOf(x.S).join(","));
}
ok("24e ซอร์ส: ตัวอ่านตั๋ว (ข้อความ/AI) ไม่เขียนทับเที่ยวเดิมตรงๆ และส่งเที่ยวตัวจริงเข้า addFlightsToDays", /flImportPicked\(picked,/.test(FL) && !/addFlightsToDays\(picked\)/.test(FL) && /flApply\(old, m\)/.test(MEM.slice(MEM.indexOf("function aiqAddTicket"), MEM.indexOf("function aiqAddTicket") + 1500)) && /addFlightsToDays\(\[old \|\| n\]\)/.test(MEM));
ok("19 ซอร์ส: ไม่อนุมานจากรูปแบบจุด (ต้องผ่าน flMine/syn เท่านั้น)", !/pre\.code === f\.from|!pre\.leg/.test(FL) && /flMine\(p, f\)/.test(FL.slice(FL.indexOf("function flUnplace"), FL.indexOf("function flApply"))));
/* 11 ซอร์ส: ปุ่มลบเที่ยวบินเรียกตัวซิงก์ ไม่ splice ตรงๆ */
ok("11 ซอร์ส: ปุ่มลบเรียก flRemove", /fl-del"\)\.onclick[^\n]*flightRemoveAsk\(i\)/.test(FL) && /function flightRemoveAsk[\s\S]*?flRemove\(i\)/.test(FL) && !/fl-del"\)\.onclick[^\n]*S\.flights\.splice/.test(FL));
ok("11 ซอร์ส: ฟอร์มแก้ไขเรียก flApply", /if \(editing\) flApply\(S\.flights\[i\], n\)/.test(FL));
/* 25 v141: ต่อเครื่องขาเข้า (BKK→CAN แล้ว CAN→CTU) วันที่มีที่เที่ยวอยู่แล้ว ต้องวาง BKK,CAN,CTU ก่อนที่เที่ยว ไม่ซ้ำ "ต่อเครื่อง" + aiqAddTicket legs[] */
{
  const x = mkCtx();
  x.S.days[0].points.push({ kind: "stop", no: 1, name: "ที่เที่ยวสมมติ" });
  const g1 = { no: "CZ9001", date: "2027-01-01", from: "BKK", to: "CAN", dep: "15:05", arr: "19:00" };
  const g2 = { no: "CZ9002", date: "2027-01-01", from: "CAN", to: "CTU", dep: "21:30", arr: "23:55" };
  x.A.flImportPicked([Object.assign({}, g1), Object.assign({}, g2)], true);
  const p0 = x.S.days[0].points;
  const order = p0.map(p => p.code || "STOP").join(",");
  const canDesc = (p0.find(p => p.code === "CAN") || {}).desc || "";
  ok("25a ต่อเครื่องขาเข้ากับวันที่มีที่เที่ยว: ลำดับ BKK,CAN,CTU,STOP", order === "BKK,CAN,CTU,STOP", order);
  ok("25b ต่อเครื่องขาเข้า: ไม่ใส่ข้อความ ต่อเครื่อง ซ้ำ", (canDesc.match(/ต่อเครื่อง/g) || []).length === 1, canDesc);
  x.A.flRemove(0); x.A.flRemove(0);
  ok("25c ลบทั้งสองขา: เหลือแต่ STOP", x.S.days[0].points.length === 1 && x.S.days[0].points[0].kind === "stop");
}
{
  const x = mkCtx();
  vm.runInContext(grab(MEM, "aiqAddFlightLegs"), x.c);
  x.A.aiqAddTicket({ type: "flight", date: "2027-01-01", ref: "PNR1", legs: [
    { number: "CZ9001", date: "2027-01-01", from: "BKK", to: "CAN", time: "15:05", end_time: "19:00" },
    { number: "CZ9002", date: "2027-01-01", from: "CAN", to: "CTU", time: "21:30", end_time: "23:55" }
  ] });
  ok("25d aiqAddTicket multi-leg legs[]: เพิ่มครบ 2 ขา และต่อเครื่อง BKK,CAN,CTU", x.S.flights.length === 2 && codesOf(x.S, 0).join(",") === "BKK,CAN,CTU", codesOf(x.S, 0).join(","));
  x.A.flRemove(0); x.A.flRemove(0);
  ok("25e ลบ multi-leg ทั้งคู่: ไม่มีสนามบินค้าง", codesOf(x.S, 0).length === 0);
}
console.log(fail ? fail + " จาก " + total + " ข้อไม่ผ่าน" : "ซิงก์เที่ยวบิน/สนามบินผ่านทุกข้อ (" + total + " เกณฑ์)"); process.exit(fail ? 1 : 0);
