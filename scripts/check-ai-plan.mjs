/* โจทย์ทดสอบ "AI จัดแผนทริปเอง" (aiplan.js) ข้อมูลทั้งหมดสมมติ (ชื่อ/พิกัด/เที่ยวบินไม่ใช่ของใคร) แต่เวลาเป็นรูปแบบเดียวกับทริปจริง
   ทุกข้อมีเกณฑ์ผ่านที่โค้ดตรวจเองได้ · ใช้: node scripts/check-ai-plan.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(process.env.AIPLAN_FILE || path.join(root, "aiplan.js"), "utf8") + "\n;globalThis.__A = AIPLAN;", ctx);
const A = ctx.__A; let fail = 0, total = 0; const NA = "ยังไม่มีข้อมูลยืนยัน";
const ok = (name, cond, extra) => { total++; if (!cond) { fail++; console.log("FAIL " + name + (extra ? " · " + extra : "")); } };

/* ---- ข้อมูลสมมติ: เมือง A (ใหญ่) กับเมือง B (เมืองบนเขา ห่าง ~130 กม.) ---- */
const CA = [104.06, 30.66], CB = [102.92, 31.3];
const off = (c, dx, dy) => [+(c[0] + dx).toFixed(5), +(c[1] + dy).toFixed(5)];
let uid = 0;
const sa = (n, tag = "see", extra = {}) => Object.assign({ id: "A" + n + "_" + (uid++), ll: off(CA, (n % 5) * 0.012 - 0.02, Math.floor(n / 5) * 0.011 + n * 0.002), tag, stay: null, at: null }, extra);
const sb = (n, extra = {}) => Object.assign({ id: "B" + n + "_" + (uid++), ll: off(CB, n * 0.01, n * 0.006), tag: "see", stay: null, at: null }, extra);
const hotelA = { name: "Hotel Alpha", ll: off(CA, 0.004, 0.003), approx: "" }, hotelB = { name: "Hotel Bravo (mountain)", ll: off(CB, 0.002, 0), approx: "ชื่อที่พัก (ใกล้ Bravo Valley)" };
const iso = i => "2030-01-" + String(10 + i).padStart(2, "0");
const mkDays = (n, byDay) => Array.from({ length: n }, (_, i) => ({ iso: iso(i), start: null, sights: (byDay[i] || []).map((s, k) => Object.assign({ pi: k }, s)) }));
const flight = (i, dep, arr, fromIn, toIn, arrDay = i) => ({ iso: iso(i), dep, arr, arrIso: iso(arrDay), from: "XXX", to: "YYY", fromIn, toIn, intl: fromIn !== toIn });
const tm = s => { const m = s.split(":"); return +m[0] * 60 + +m[1]; };
const allIds = days => days.flatMap(d => d.sights.map(s => s.id));

/* ตรวจร่วมทุกข้อ: ไม่มีจุดหายหรือซ้ำ · วันที่ไม่มีช่วงเวลาไม่มีจุด · จบไม่เลยช่วงเวลา */
function common(name, inp, res) {
  const want = allIds(inp.days).sort(), placed = res.days.flatMap(d => d.items.map(i => i.id)), un = res.unplaced.map(u => u.id), got = placed.concat(un).sort();
  ok(name + ": ไม่หาย/ไม่ซ้ำ (จัดแล้ว + ยังไม่มีวันลง = ทั้งหมด)", want.length === got.length && want.every((x, i) => x === got[i]), want.length + " vs " + got.length);
  ok(name + ": จุดที่ยังไม่มีวันลงไม่ปนในแผนที่จัดแล้ว", !un.some(id => placed.includes(id)));
  ok(name + ": จุดที่ยังไม่มีวันลงมีเหตุผลและวันเดิมที่ถูกต้อง", res.unplaced.every(u => u.why && inp.days[u.from] && inp.days[u.from].sights.some(s => s.id === u.id)));
  const max = A.PACE[inp.pace || "normal"].max;
  res.days.forEach(d => {
    ok(name + ": วัน " + (d.day + 1) + " ไม่เกินเพดานจังหวะ " + max, d.items.length <= max, d.items.length + " จุด");
    ok(name + ": วัน " + (d.day + 1) + " ภาระเวลาไม่เกินเวลาที่ใช้ได้", res.load[d.day] <= res.cap[d.day] + 0.5, Math.round(res.load[d.day]) + " > " + Math.round(res.cap[d.day]));
    if (!d.win) ok(name + ": วัน " + (d.day + 1) + " ไม่มีช่วงเวลา → ไม่มีจุด", d.items.length === 0, d.items.length + " จุด");
    else if (d.end != null) ok(name + ": วัน " + (d.day + 1) + " จบก่อนช่วงเวลา", d.end <= d.win.e + 1, A.hhmm(d.end) + " > " + A.hhmm(d.win.e));
  });
  res.moves.forEach(mv => ok(name + ": ย้ายจุดมีเหตุผลและไปวันที่จัดจริง", mv.why && dayOf(res, mv.id) === mv.to && mv.from !== mv.to));
}
const dayOf = (res, id) => res.days.findIndex(d => d.items.some(i => i.id === id));
const tipsOf = (res, d) => res.days[d].tips.join(" | ");

/* ข้อ 1 ถึงคืนวันแรก 23:00 (มาจากต่างประเทศ): วันแรกไม่มีจุดเที่ยว */
{
  const sights = [sa(0), sa(1), sa(2, "eat"), sa(3)], days = mkDays(3, { 0: sights });
  const inp = { days, stays: [hotelA, hotelA, null], flights: [flight(0, tm("15:05"), tm("23:00"), false, true)], pace: "normal" };
  const r = A.plan(inp); common("1 ถึง 23:00", inp, r);
  ok("1 วันแรกไม่มีจุดเที่ยว", r.days[0].items.length === 0 && !r.days[0].win);
  ok("1 บอกเหตุผลในวันแรก", /ไม่มีเวลาเที่ยว/.test(tipsOf(r, 0)) && /23:00/.test(tipsOf(r, 0)), tipsOf(r, 0));
  ok("1 บอกเวลาถึง 23:00 ชัด", /ถึงที่หมาย 23:00/.test(tipsOf(r, 0)), tipsOf(r, 0));
  ok("1 จุดที่ย้ายมีเหตุผล", r.moves.length === 4 && r.days[1].items.concat(r.days[2].items).every(i => /ย้ายจาก DAY 1/.test(i.why)));
}
/* ข้อ 2 บินเย็น 19:35 (ในประเทศ ถึง 22:10): จบก่อนไปสนามบิน */
{
  const days = mkDays(3, { 2: [sa(0), sa(1), sa(2, "eat"), sa(3), sa(4), sa(5)], 0: [sa(6)] });
  const inp = { days, stays: [hotelA, hotelA, null], flights: [flight(2, tm("19:35"), tm("22:10"), true, true)], pace: "fast" };
  const r = A.plan(inp); common("2 บินเย็น", inp, r);
  const w = r.days[2].win; ok("2 ช่วงเที่ยววันบินจบ ≤ 16:35", w && w.e <= tm("16:35"), w && A.hhmm(w.e));
  ok("2 วันบินมีจุดเที่ยว และจบ ≤ 16:35", r.days[2].items.length > 0 && r.days[2].end <= tm("16:35") + 1, A.hhmm(r.days[2].end));
  ok("2 บอกเวลาไปสนามบินในเคล็ดลับ", /19:35/.test(tipsOf(r, 2)) && /ประมาณ/.test(tipsOf(r, 2)), tipsOf(r, 2));
}
/* ข้อ 3 บินเช้า 09:10 วันสุดท้าย (ออกนอกประเทศ): วันสุดท้ายไม่มีจุด */
{
  const days = mkDays(3, { 2: [sa(0), sa(1), sa(2)], 1: [sa(3)] });
  const inp = { days, stays: [hotelA, hotelA, null], flights: [flight(2, tm("09:10"), tm("11:10"), true, false)], pace: "normal" };
  const r = A.plan(inp); common("3 บินเช้า", inp, r);
  ok("3 วันสุดท้ายไม่มีจุด", r.days[2].items.length === 0 && !r.days[2].win);
  ok("3 จุดทั้งหมดไปวันก่อนหน้า", r.days[0].items.length + r.days[1].items.length === 4);
}
/* ข้อ 4 ย้ายไปเมือง B คืนเดียวแล้วกลับ: จุดของ B อยู่วันที่พักที่ B, จุดของ A ไม่อยู่วันนั้, มีเวลาเดินทาง ไม่เดาเวลารถ */
{
  const b1 = sb(0), b2 = sb(1), a = [sa(0), sa(1), sa(2), sa(3)];
  const days = mkDays(4, { 0: [...a, b1, b2] });
  const inp = { days, stays: [hotelA, hotelB, hotelA, null], flights: [flight(0, tm("11:00"), tm("13:00"), false, true)], pace: "normal" };
  const r = A.plan(inp); common("4 ย้ายเมือง", inp, r);
  ok("4 จุดของ B อยู่วันที่ 2 (คืนนั้นพักที่ B)", dayOf(r, b1.id) === 1 && dayOf(r, b2.id) === 1, dayOf(r, b1.id) + "," + dayOf(r, b2.id));
  ok("4 จุดของ A ไม่ไปวันที่ 2", a.every(s => dayOf(r, s.id) !== 1));
  ok("4 วันย้ายเมืองมีเวลาเดินทาง (เริ่มช้ากว่า 09:00)", r.days[1].win && r.days[1].items.length > 0 && r.locs[1].move >= 60, r.locs[1].move);
  ok("4 เวลาเดินทางเป็นค่าประมาณ ไม่เดาเวลารถ/ราคา", /ประมาณ/.test(tipsOf(r, 1)) && tipsOf(r, 1).includes(NA), tipsOf(r, 1));
  ok("4 วันกลับเมือง A (วันที่ 3) ก็มีเวลาเดินทางกลับ", r.locs[2].move >= 60);
  ok("4 จบก่อน 22:00 ทุกวัน", r.days.every(d => d.end == null || d.end <= 1322));
  const h = A.plan(Object.assign({}, inp, { hint: ll => ({ min: 180, txt: "ราว 3 ชม. (ไม่ยืนยัน)" }) }));
  const hm = A.plan(Object.assign({}, inp, { hint: ll => A.km(ll, CB) < 15 ? { min: 180, txt: "ราว 3 ชม. (ไม่ยืนยัน)" } : null }));
  ok("4 เวลาจากข้อมูลของแอปใช้ได้ทั้งขาไปและขากลับ (ที่พัก B ฝั่งใดก็ได้)", hm.locs[1].move === 180 && hm.locs[2].move === 180, hm.locs[1].move + "," + hm.locs[2].move);
  ok("4 ใช้เวลาจากข้อมูลของแอปเมื่อมี (180 นาที) และบอกแหล่งที่มา", h.locs[1].move === 180 && /ตามข้อมูลของแอป/.test(h.days[1].tips.join("|")));
}
/* ข้อ 5 จุดที่ไม่มีพิกัด: ไม่หาย ไม่เดาพิกัด ไม่เดาเวลาเปิด */
{
  const nl = sa(9, "see", { ll: null }), days = mkDays(2, { 0: [sa(0), nl, sa(1)] });
  const inp = { days, stays: [hotelA, null], flights: [], pace: "normal" };
  const r = A.plan(inp); common("5 ไม่มีพิกัด", inp, r);
  const it = r.days.flatMap(d => d.items).find(i => i.id === nl.id);
  ok("5 จุดไม่มีพิกัดยังอยู่ และบอกว่าไม่มีข้อมูลยืนยัน", it && it.why.includes(NA), it && it.why);
  ok("5 ไม่ใส่เวลาถึง/เวลาเปิดให้จุดที่ไม่มีพิกัด", it && it.end === null && !/\d{2}:\d{2}/.test(it.why), it && it.why);
  ok("5 เคล็ดลับวันนั้นนับจุดไม่มีพิกัด", /1 จุดยังไม่มีพิกัด/.test(tipsOf(r, dayOf(r, nl.id))));
  ok("5 ข้อมูลเข้าไม่ถูกแก้ (ll ยัง null)", nl.ll === null);
}
/* ข้อ 6 ทริปมีจุดน้อยกว่า 2 จุด: ไม่พัง ไม่มีของหาย */
{
  const one = mkDays(2, { 0: [sa(0)] }), zero = mkDays(2, {});
  let r1, r0, err = ""; try { r1 = A.plan({ days: one, stays: [hotelA, null], flights: [], pace: "normal" }); r0 = A.plan({ days: zero, stays: [hotelA, null], flights: [], pace: "normal" }); } catch (e) { err = String(e); }
  ok("6 ไม่พังเมื่อมี 1 หรือ 0 จุด", !err, err);
  if (!err) { common("6 มี 1 จุด", { days: one }, r1); ok("6 จุดเดียวอยู่วันเดิม", dayOf(r1, one[0].sights[0].id) === 0); ok("6 ไม่มีจุดเลยก็ไม่ย้ายอะไร", r0.moves.length === 0 && r0.days.every(d => d.items.length === 0)); }
}
/* ข้อ 7 จังหวะ ช้า/ปกติ/เร็ว: จำนวนจุดต่อวันไม่เกินเพดาน และจังหวะช้าไม่แน่นกว่าเร็ว */
{
  const mk = () => mkDays(4, { 0: Array.from({ length: 14 }, (_, i) => sa(i, i % 5 === 2 ? "eat" : "see")) });
  const maxOf = r => Math.max(...r.days.map(d => d.items.length)), res = {};
  ["slow", "normal", "fast"].forEach(p => {
    const days = mk(), inp = { days, stays: [hotelA, hotelA, hotelA, null], flights: [], pace: p }, r = A.plan(inp); res[p] = r;
    common("7 " + p, inp, r);
    ok("7 " + p + " ไม่เกินเพดานต่อวันเด็ดขาด", maxOf(r) <= A.PACE[p].max, "max " + maxOf(r));
  });
  const placedN = r => r.days.reduce((a, d) => a + d.items.length, 0);
  ok("7 ช้า: จัดได้ 12 จุด (เพดาน 3/วัน × 4 วัน) ที่เหลือ 2 จุดเป็น 'ยังไม่มีวันลง' ไม่ถูกยัดเกิน", placedN(res.slow) === 12 && res.slow.unplaced.length === 2 && maxOf(res.slow) === 3, placedN(res.slow) + "/" + res.slow.unplaced.length);
  ok("7 ช้า: จุดที่ยังไม่มีวันลงมีป้ายเตือนที่วันเดิม + บอกให้เลือกจังหวะเร็วขึ้นหรือเพิ่มวัน", res.slow.unplaced.every(u => /ยังไม่มีวันลง/.test(tipsOf(res.slow, u.from)) && /เพิ่มวัน/.test(tipsOf(res.slow, u.from))), tipsOf(res.slow, 0));
  ok("7 เร็วใส่ได้มากกว่าช้า", placedN(res.fast) > placedN(res.slow));
  ok("7 ปกติ/เร็วจัดครบ 14 จุด ไม่มีจุดค้าง", res.fast.unplaced.length === 0 && placedN(res.fast) === 14 && res.normal.unplaced.length === 0);
}
/* ข้อ 8 ไม่มีข้อมูลที่พัก: แจ้งเตือนทุกคืน ไม่เดาที่พัก แต่ยังจัดที่เที่ยวให้ */
{
  const days = mkDays(3, { 0: [sa(0), sa(1), sa(2)], 2: [sa(3)] });
  const inp = { days, stays: [null, null, null], flights: [], pace: "normal" }, r = A.plan(inp); common("8 ไม่มีที่พัก", inp, r);
  ok("8 วัน 1-2 เตือน ยังไม่มีข้อมูลที่พัก", /ยังไม่มีข้อมูลที่พัก/.test(tipsOf(r, 0)) && /ยังไม่มีข้อมูลที่พัก/.test(tipsOf(r, 1)));
  ok("8 วันสุดท้ายไม่มีคืนให้เตือน", !/ยังไม่มีข้อมูลที่พัก/.test(tipsOf(r, 2)));
  ok("8 ไม่มีชื่อที่พักที่แต่งขึ้น", !r.days.some(d => d.tips.some(t => /Hotel|โรงแรม/.test(t))));
  ok("8 จุดยังอยู่วันเดิม (ไม่มีเหตุผลย้าย)", r.moves.length === 0);
}
/* ข้อ 9 พักที่เดิมหลายคืน: ไม่นับว่าย้าย ไม่เสียเวลาเดินทาง */
{
  const days = mkDays(4, { 1: [sa(0), sa(1), sa(2)] }), inp = { days, stays: [hotelA, hotelA, hotelA, null], flights: [], pace: "normal" }, r = A.plan(inp);
  common("9 พักเดิม", inp, r);
  ok("9 ไม่มีเวลาเดินทางย้ายเมืองทุกวัน", r.locs.every(l => l.move === 0));
  ok("9 ไม่มีเคล็ดลับย้ายที่พัก", !r.days.some(d => d.tips.some(t => /ย้ายที่พัก/.test(t))));
  ok("9 จุดอยู่วันเดิม (ไม่ย้ายโดยไม่จำเป็น)", r.moves.length === 0 && r.days[1].items.length === 3);
}
/* ข้อ 10 ทริปครบวง (แบบทริปจริง): ถึง 23:00 · ย้ายเมืองหนึ่งคืน · บินเย็น · คืนสุดท้ายไม่มีที่พัก · บินเช้าวันสุดท้าย · จุดกองรวมวันเดียว */
{
  const b = [sb(0), sb(1)], a = [sa(0), sa(1), sa(2, "eat"), sa(3), sa(4), sa(5)];
  const days = mkDays(6, { 0: [...a, ...b] });
  const inp = { days, stays: [hotelA, hotelA, hotelB, hotelA, null, null], pace: "normal",
    flights: [flight(0, tm("15:05"), tm("19:00"), false, true), flight(0, tm("20:30"), tm("23:00"), true, true), flight(4, tm("19:35"), tm("22:10"), true, true), flight(5, tm("09:10"), tm("11:10"), true, false)] };
  const r = A.plan(inp); common("10 ทริปครบวง", inp, r);
  ok("10 วันถึงดึก (วัน 1) ไม่มีจุด", r.days[0].items.length === 0);
  ok("10 วันบินเช้าสุดท้าย (วัน 6) ไม่มีจุด", r.days[5].items.length === 0);
  ok("10 จุดของ B อยู่วัน 3 (คืนพักที่ B)", b.every(s => dayOf(r, s.id) === 2), b.map(s => dayOf(r, s.id)).join());
  ok("10 จุดของ A ไม่อยู่วัน 3", a.every(s => dayOf(r, s.id) !== 2));
  ok("10 จุดของ A อยู่วันที่คืนนั้นพักที่ A เท่านั้น (วัน 2, 4, 5)", a.every(s => [1, 3, 4].includes(dayOf(r, s.id))), a.map(s => dayOf(r, s.id)).join());
  ok("10 วันบินเย็น (วัน 5) จบก่อน 16:35", r.days[4].end == null || r.days[4].end <= tm("16:35") + 1);
  ok("10 วัน 5 เตือนคืนนี้ยังไม่มีข้อมูลที่พัก", /ยังไม่มีข้อมูลที่พัก/.test(tipsOf(r, 4)));
  ok("10 วันย้ายเมืองบอกเวลาเดินทางเป็นค่าประมาณ", /ประมาณ/.test(tipsOf(r, 2)));
}
/* ข้อ 11 ที่พักไม่มีพิกัด + เที่ยวบินไม่มีเวลา: ไม่พัง ไม่เดา */
{
  const hn = { name: "Hotel Noloc", ll: null, approx: "" }, days = mkDays(2, { 0: [sa(0), sa(1)] });
  const inp = { days, stays: [hn, null], flights: [{ iso: iso(0), dep: null, arr: null, arrIso: iso(0), from: "XXX", to: "YYY", fromIn: true, toIn: true, intl: false }], pace: "normal" };
  let r, err = ""; try { r = A.plan(inp); } catch (e) { err = String(e); }
  ok("11 ไม่พังเมื่อไม่ทราบพิกัดที่พัก/เวลาบิน", !err, err);
  if (!err) {
    common("11", inp, r);
    ok("11 เที่ยวบินมีวันแต่ไม่มีเวลา = ไม่รู้เวลา → วันบินไม่จัดที่เที่ยว", r.days[0].win === null && r.days[0].items.length === 0, JSON.stringify(r.days[0].win));
    ok("11 เตือน 'ยังไม่มีเวลาบิน' และไม่แต่งเวลาขึ้นเอง (ไม่มี HH:MM ในเคล็ดลับวันบิน)", /ยังไม่มีเวลาบิน/.test(tipsOf(r, 0)) && !/\d{2}:\d{2}/.test(tipsOf(r, 0)), tipsOf(r, 0));
    ok("11 จุดจากวันบินถูกย้ายไปวันที่มีเวลา พร้อมเหตุผล", r.days[1].items.length === 2 && r.moves.length === 2 && r.days[1].items.every(i => /ย้ายจาก DAY 1/.test(i.why)));
    /* รู้เวลาออกอย่างเดียว/เวลาถึงอย่างเดียว: ส่วนที่ไม่รู้ต้องไม่โผล่เป็น 00:00 */
    const half = A.plan(Object.assign({}, inp, { days: mkDays(2, { 0: [sa(0)] }), flights: [{ iso: iso(0), dep: tm("19:00"), arr: null, arrIso: iso(0), from: "XXX", to: "YYY", fromIn: true, toIn: true, intl: false }, { iso: iso(1), dep: null, arr: tm("20:00"), arrIso: iso(1), from: "XXX", to: "YYY", fromIn: false, toIn: true, intl: true }] }));
    ok("11 รู้เวลาไม่ครบ: ไม่แต่ง 00:00 และไม่จัดที่เที่ยวเกินที่รู้", !half.days.some(d => /00:00/.test(d.tips.join("|"))) && half.days[1].items.length === 0 && half.days[1].win === null && half.days[0].win && half.days[0].win.e <= tm("19:00") - 180 + 1 && half.days[0].items.length === 1, half.days.map(d => d.tips.join("|")).join(" // "));
    const half2 = A.plan(Object.assign({}, inp, { days: mkDays(2, { 0: [sa(0)] }), flights: [{ iso: iso(0), dep: null, arr: tm("10:00"), arrIso: iso(0), from: "XXX", to: "YYY", fromIn: true, toIn: true, intl: false }] }));
    ok("11 ไม่รู้เวลาออก แต่รู้เวลาถึง: เตือน 'ยังไม่มีเวลาบินออก' ไม่แต่งเวลา และเที่ยวได้หลังถึงเท่านั้น", /ยังไม่มีเวลาบินออก/.test(tipsOf(half2, 0)) && !/00:00/.test(tipsOf(half2, 0)) && half2.days[0].win && half2.days[0].win.s >= tm("10:45"), tipsOf(half2, 0));
    const hn2 = A.plan(Object.assign({}, inp, { skippedFlights: 2 }));
    ok("11 เที่ยวบินที่ไม่มีวัน/ต้นทาง ถูกแจ้งในสรุป ไม่ข้ามเงียบ", hn2.notes.length === 1 && /2 เที่ยว/.test(hn2.notes[0]));
  }
}
/* ข้อ 12 สุ่ม 300 ทริป (ค่าเริ่มคงที่ ได้ผลเดิมทุกครั้ง): กฎหลักต้องจริงทุกทริป */
{
  let seed = 12345; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  let bad = 0, nTrips = 0, firstBad = "";
  for (let k = 0; k < 300; k++) {
    const n = ri(3, 8), byDay = {}, pile = rnd() < 0.5, ns = ri(2, 14);
    for (let i = 0; i < ns; i++) { const s = rnd() < 0.2 ? sb(ri(0, 5)) : sa(ri(0, 14), ["see", "eat", "cafe", "shop"][ri(0, 3)], rnd() < 0.1 ? { ll: null } : {}); const d = pile ? 0 : ri(0, n - 1); (byDay[d] = byDay[d] || []).push(s); }
    const days = mkDays(n, byDay), stays = Array.from({ length: n }, (_, i) => i === n - 1 ? null : rnd() < 0.15 ? null : rnd() < 0.25 ? hotelB : hotelA), flights = [];
    if (rnd() < 0.8) flights.push(flight(0, ri(300, 1200), ri(300, 1430), false, true)); if (rnd() < 0.6) flights.push(flight(ri(1, n - 1), ri(300, 1200), ri(300, 1430), true, rnd() < 0.5));
    if (rnd() < 0.15) flights.push(Object.assign(flight(ri(0, n - 1), 0, 0, true, true), { dep: null, arr: null }));   // มีวันแต่ไม่มีเวลา
    const inp = { days, stays, flights, pace: ["slow", "normal", "fast"][ri(0, 2)] }, r = A.plan(inp); nTrips++;
    const want = allIds(days).sort(), got = r.days.flatMap(d => d.items.map(i => i.id)).concat(r.unplaced.map(u => u.id)).sort(); let why = "";
    if (want.join() !== got.join()) why = "หาย/ซ้ำ";
    const pmax = A.PACE[inp.pace].max;
    r.days.forEach((d, i) => {
      if (!d.win && d.items.length) why = why || "วันไม่มีเวลามีจุด วัน " + (i + 1);
      if (d.items.length > pmax) why = why || "เกินเพดานจังหวะ วัน " + (i + 1) + " " + d.items.length + ">" + pmax;
      if (r.load[i] > r.cap[i] + 0.5) why = why || "ภาระเกินเวลาที่ใช้ได้ วัน " + (i + 1);
      if (d.win && d.end != null && d.end > d.win.e + 1) why = why || "จบเลยช่วงเวลา วัน " + (i + 1) + " " + A.hhmm(d.end) + ">" + A.hhmm(d.win.e);
      /* จุดที่ไม่ใช่เมืองที่พักคืนนั้น (>45 กม. จากที่พัก) ต้องมีก็ต่อเมื่อไม่มีวันไหนที่พักใกล้จุดนั้นเลย (ทริปไปกลับ) */
      d.items.forEach(it => { const sgt = days.flatMap(x => x.sights).find(x => x.id === it.id), c = r.locs[i].c; if (sgt.ll && c && A.km(c, sgt.ll) > 45) { const anyNear = r.locs.some((l, j) => r.cap[j] > 0 && l.c && A.km(l.c, sgt.ll) <= 45); if (anyNear) why = why || "จุดอยู่ผิดเมือง วัน " + (i + 1); } });
    });
    r.unplaced.forEach(u => { if (!u.why) why = why || "จุดค้างไม่มีเหตุผล"; });
     if (why) { bad++; firstBad += (firstBad ? " ; " : "") + "ทริป " + k + ": " + why + " [" + r.days.map(d => d.win ? A.hhmm(d.win.s) + "-" + A.hhmm(d.win.e) + ":" + d.items.length : "x").join(" ") + " unplaced " + r.unplaced.length + " pace " + inp.pace + "]"; }
  }
  ok("12 สุ่ม " + nTrips + " ทริป ผ่านกฎทุกทริป", bad === 0, bad + " ทริปไม่ผ่าน · " + firstBad);
}
console.log(fail ? fail + " จาก " + total + " ข้อไม่ผ่าน" : "AI จัดแผนผ่านทุกข้อ (" + total + " เกณฑ์ใน 12 โจทย์)");
process.exit(fail ? 1 : 0);
