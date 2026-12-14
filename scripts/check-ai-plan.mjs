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
/* ข้อ 13 วันย้ายเมือง/วันที่ไม่มีเวลาเที่ยว: ไม่มีข้อความ "แผนแน่น จบราว" หลอก และจุดค้างบอกแยกชัด */
{
  const hotelFar = { name: "Hotel Faraway", ll: off(CA, 7, 0), approx: "" };   // ห่าง ~700 กม. → เวลาเดินทางเกินวัน
  const days = mkDays(3, { 0: [sa(0), sa(1), sa(2, "eat")] });
  const inp = { days, stays: [hotelA, hotelFar, null], flights: [], pace: "normal" };
  const r = A.plan(inp); common("13 ย้ายเมืองไกล", inp, r);
  ok("13 วันย้ายเมืองที่ไม่มีจุด ไม่ขึ้น 'แผนแน่น จบราว'", r.days.every(d => d.items.length > 0 || !/แผนแน่น|จบราว/.test(d.tips.join("|"))), r.days.map(d => d.tips.join("|")).join(" // "));
  ok("13 วันย้ายเมืองบอกเวลาเดินทางแทน (ไม่ใช่เวลาจบแผน)", /ย้ายที่พักไป/.test(tipsOf(r, 1)) && /เดินทางราว/.test(tipsOf(r, 1)), tipsOf(r, 1));
  ok("13 ไม่มีเวลา HH:MM ของ 'จบแผน' ในวันที่ไม่มีจุด", r.days.every(d => d.items.length > 0 || !/จบ.*\d\d:\d\d/.test(d.tips.join("|"))));
  /* วันถึงดึก + วันสุดท้ายบินเช้า: ไม่มีวันไหนเที่ยวได้ → จุดทั้งหมดค้าง และต้องบอกว่า "ค้าง" ไม่ใช่แผน */
  const d2 = mkDays(2, { 0: [sa(0), sa(1), sa(2), sa(3)] });
  const inp2 = { days: d2, stays: [hotelA, null], flights: [flight(0, tm("15:05"), tm("23:00"), false, true), flight(1, tm("09:10"), tm("13:00"), true, false)], pace: "normal" };
  const r2 = A.plan(inp2); common("13 วันถึงดึก+บินเช้า", inp2, r2);
  ok("13 วันถึงดึก: blocked = จริง และไม่มีจุดในแผน", r2.days[0].blocked === true && r2.days[0].items.length === 0);
  ok("13 จุดค้าง (kept) = จุดที่อยู่ใน unplaced ของวันนั้น ทั้งหมด", r2.days[0].kept.length === 4 && r2.days[0].kept.every(id => r2.unplaced.some(u => u.id === id && u.from === 0)), JSON.stringify(r2.days[0].kept));
  ok("13 เคล็ดลับวันถึงดึก แยกชัด 'ค้างอยู่ ... ไม่ได้อยู่ในแผน' และไม่เขียนว่า 'ไม่นับเป็นแผนที่จัดแล้ว' (ข้อความของวันปกติ)", /ค้างอยู่ที่วันนี้ แต่วันนี้ไม่มีเวลาเที่ยว ไม่ได้อยู่ในแผน/.test(tipsOf(r2, 0)) && !/คงไว้ที่วันนี้ ไม่นับเป็นแผนที่จัดแล้ว/.test(tipsOf(r2, 0)), tipsOf(r2, 0));
  /* วันปกติที่มีเวลาแต่ยัดไม่หมด: ไม่ใช่ blocked */
  const d3 = mkDays(1, { 0: Array.from({ length: 12 }, (_, i) => sa(i)) }), r3 = A.plan({ days: d3, stays: [null], flights: [], pace: "slow" });
  ok("13 วันที่มีเวลาแต่ล้น: blocked = false และจุดค้างบอกข้อความของวันปกติ", r3.days[0].blocked === false && r3.days[0].kept.length > 0 && /คงไว้ที่วันนี้ ไม่นับเป็นแผนที่จัดแล้ว/.test(tipsOf(r3, 0)), tipsOf(r3, 0));
  /* หน้าพรีวิวจริง (members.js): ส่วน 'ค้างไว้' แยกจากรายการแผน และบอกวันที่ไม่มีเวลาเที่ยว (Playwright ตรวจในหน้าจริงอีกชั้น) */
  const mem = fs.readFileSync((process.env.MEMBERS_FILE || path.join(root, "members.js")), "utf8");
  ok("13 พรีวิวแสดงส่วน 'ค้างไว้ ... ไม่ใช่แผนของวันนี้' และ 'แผนของวันนี้ 0 จุด' แยกกัน", /ค้างไว้ \$\{keepN\} จุด \(ยังไม่มีวันลง ไม่ใช่แผนของวันนี้\)/.test(mem) && /แผนของวันนี้ 0 จุด/.test(mem) && /blocked: !d\.win/.test(mem));
}

/* ====== เติมทริปให้เอง (AIPLAN.fill): ข้อมูลสมมติทั้งหมด ====== */
let pk = 0;
const sp = (city, c0, n, tag, sub, extra = {}) => Object.assign({ key: city + "#" + (pk++), city, tag, sub, ll: off(c0, (n % 7) * 0.01 - 0.03, Math.floor(n / 7) * 0.012 + n * 0.0015), name: city + "-" + tag + n, zh: city + tag + n + "区", day: 0, th: 0, tr: 0, photo: 0, ps: 0, hr: n % 3 === 0 ? "09:00-18:00" : "" }, extra);
const mkPool = () => {
  pk = 0;   // คีย์คงที่ทุกครั้ง (ชุดข้อมูลเดียวกัน = key เดียวกัน)
  const P = [];
  for (let i = 0; i < 14; i++) P.push(sp("A", CA, i, "see", ["historic", "park", "viewpoint", "temple", "museum", "attraction"][i % 6], Object.assign(i % 4 === 0 ? { photo: 1 } : {}, i % 5 === 1 ? { th: 1 } : {})));
  for (let i = 14; i < 26; i++) P.push(sp("A", CA, i, "eat", ["hotpot", "noodle", "restaurant_general"][i % 3], i % 5 === 0 ? { th: 1 } : {}));
  for (let i = 26; i < 34; i++) P.push(sp("A", CA, i, "cafe", "cafe"));
  for (let i = 34; i < 38; i++) P.push(sp("A", CA, i, "shop", ["mall", "market"][i % 2]));
  for (let i = 0; i < 6; i++) P.push(sp("B", CB, i, "see", ["mountain", "viewpoint"][i % 2]));
  for (let i = 6; i < 10; i++) P.push(sp("B", CB, i, "eat", "restaurant_general"));
  P.push(sp("A", off(CA, 0.9, 0.3), 1, "see", "attraction", { day: 90 }), sp("A", off(CA, -0.8, 0.5), 2, "see", "mountain", { day: 80 }));   // ทริปนอกเมือง ~90 กม.
  return P;
};
const fillIn = (n, o = {}) => Object.assign({ days: mkDays(n, {}), stays: Array.from({ length: n }, (_, i) => i === n - 1 ? null : hotelA), flights: [], pace: "normal", pool: mkPool(), styles: ["food", "photo"], fillDays: Array(n).fill(true), dayCity: Array(n).fill("A"), used: [] }, o);
/* INVARIANT: ถ้า fill throw ต้องนับเป็น FAIL ของเกณฑ์นั้น (ไม่ทำให้ทั้งชุดหยุด ชุด mutation จะได้รันต่อจนจบ) แล้วคืนผลว่างให้เกณฑ์ที่เหลือตรวจต่อ */
const FILL = inp => { try { return A.fill(inp); } catch (e) { ok("fill ไม่ควร throw: " + String(e.message).slice(0, 120), false); return { picks: inp.days.map(() => []), skipped: [], notes: [], cap: inp.days.map(() => 0), load: inp.days.map(() => 0), cnt: inp.days.map(() => 0), max: 0, wins: [], locs: inp.days.map(() => ({ c: null })) }; } };
const flat = fr => fr.picks.flatMap((a, d) => a.map(p => Object.assign({ d }, p)));
const poolBy = (pool, key) => pool.find(c => c.key === key);
/* INVARIANT รวมของ fill: ใช้กับข้อ 14 และสุ่มข้อ 15 (คืนข้อความเหตุผลที่ผิด หรือ "") */
function fillWhy(inp, fr) {
  const P = inp.pool, max = A.PACE[inp.pace || "normal"].max, all = flat(fr), seenK = new Set(), seenN = new Set((inp.used || []).map(s => s.toLowerCase().replace(/\s/g, "")));
  for (const p of all) {
    const c = poolBy(P, p.key); if (!c) return "เลือกจุดที่ไม่มีในข้อมูล " + p.key;
    if (!Array.isArray(c.ll) || c.ll.length !== 2 || !isFinite(c.ll[0]) || !isFinite(c.ll[1])) return "เลือกจุดไม่มีพิกัด " + p.key;
    if (c.hidden) return "เลือกจุดที่ซ่อนอยู่ " + p.key;
    if (c.status && c.status !== "open") return "เลือกจุดที่ปิด " + p.key;
    if (seenK.has(p.key)) return "เลือกซ้ำ " + p.key; seenK.add(p.key);
    const nz = c.zh.toLowerCase().replace(/\s/g, ""); if (seenN.has(nz)) return "ชื่อซ้ำ (กับของที่มีอยู่หรือที่เลือกแล้ว) " + c.zh; seenN.add(nz);
    const anchor = fr.locs[p.d].c;
    if (c.city !== inp.dayCity[p.d]) return "ผิดเมือง " + c.zh + " (" + c.city + " ไม่ใช่ " + inp.dayCity[p.d] + ") วัน " + (p.d + 1);   // ทุกจุดต้องตรงเมืองของวันนั้น ไม่ว่ารู้ที่พักหรือไม่
    if (c.day > 0) {
      if (!inp.styles.includes("daytrip")) return "ทริปนอกเมืองโดยไม่ได้เลือกสไตล์";
      if (!anchor) return "ทริปนอกเมืองโดยไม่รู้ที่พัก (บอกระยะไม่ได้)";
      const kk = A.km(anchor, c.ll); if (kk > 150) return "ทริปวันเที่ยวไกลเกินเพดาน 150 กม. (" + Math.ceil(kk) + ")"; if (kk <= 45) return "ทริปวันเที่ยวไกลที่ห่างไม่เกิน 45 กม. ไม่ควรถูกเลือกเป็นทริปวันเที่ยวไกล";
      if (p.far !== Math.ceil(kk) || !new RegExp("ทริปวันเที่ยวไกล: ห่างที่พักราว " + Math.ceil(kk) + " กม\\.").test(p.why)) return "ทริปวันเที่ยวไกลไม่มีป้ายระยะที่ตรงจริง (" + p.far + " / " + p.why + ")";
    } else {
      if (anchor && A.km(anchor, c.ll) > 45) return "จุดปกติห่างที่พักเกิน 45 กม. " + c.zh + " วัน " + (p.d + 1);
      if (p.far || /ทริปวันเที่ยวไกล/.test(p.why)) return "จุดปกติมีป้ายทริปวันเที่ยวไกล";
    }
    if (!inp.fillDays[p.d]) return "เติมวันที่ไม่ได้เลือก " + (p.d + 1);
    if (fr.cap[p.d] <= 0) return "เติมวันที่ไม่มีเวลาเที่ยว " + (p.d + 1);
    if (!c.hr && !new RegExp(NA).test(p.why)) return "จุดที่ไม่มีเวลาเปิด-ปิดไม่บอกว่า " + NA;
    if (c.hr && new RegExp(NA).test(p.why)) return "จุดที่มีเวลาเปิด-ปิดแต่บอกว่าไม่มีข้อมูล";
  }
  for (let d = 0; d < inp.days.length; d++) {
    const n = inp.days[d].sights.length + fr.picks[d].length; if (fr.picks[d].length && n > max) return `วัน ${d + 1} เกินเพดานจังหวะ ${n}>${max}`;
    if (fr.picks[d].filter(p => poolBy(P, p.key).day > 0).length > 1) return "ทริปนอกเมืองเกิน 1 ต่อวัน วัน " + (d + 1);
    if (fr.picks[d].length && fr.load[d] > fr.cap[d] + 0.5) return `วัน ${d + 1} เกินเวลาที่ใช้ได้`;
  }
  return "";
}
/* ท่อเต็ม: fill → ผนวกจุดใหม่ → plan → ไม่มีจุดเดิมหาย (จุดใหม่จะไปอยู่ในแผนหรือค้างก็ได้ แต่ไม่หาย/ซ้ำ) */
function pipeline(inp) {
  const fr = FILL(inp), days = inp.days.map(d => ({ iso: d.iso, start: d.start, sights: d.sights.slice() })); let k = 0;
  fr.picks.forEach((arr, d) => arr.forEach(p => { const c = poolBy(inp.pool, p.key); days[d].sights.push({ id: "F" + (k++), pi: 1000 + k, ll: c.ll, tag: c.tag, stay: null, at: null, isNew: true }); }));
  const pin = { days, stays: inp.stays, flights: inp.flights, pace: inp.pace }, r = A.plan(pin);
  return { fr, pin, r, k };
}

/* ข้อ 14.1 ทริปว่าง: เติมทุกวัน ไม่เกินเพดาน ใกล้ที่พัก ไม่ซ้ำ */
for (const pace of ["slow", "normal", "fast"]) {
  const inp = fillIn(3, { pace }), fr = FILL(inp), all = flat(fr);
  ok("14.1 ทริปว่าง จังหวะ " + pace + ": เติมได้จริงทุกวัน", fr.picks.every(a => a.length > 0), fr.picks.map(a => a.length).join(","));
  ok("14.1 ทริปว่าง จังหวะ " + pace + ": จำนวนต่อวัน = เป้าของจังหวะ", fr.picks.every(a => a.length === Math.min(A.FILL_N[pace], A.PACE[pace].max)), fr.picks.map(a => a.length).join(","));
  const why = fillWhy(inp, fr); ok("14.1 ทริปว่าง จังหวะ " + pace + ": กฎรวมผ่าน", why === "", why);
  ok("14.1 ไม่ซ้ำกันเองข้ามวัน", new Set(all.map(p => p.key)).size === all.length);
  const pl = pipeline(inp); common("14.1 ท่อเต็ม " + pace, pl.pin, pl.r);
  ok("14.1 จุดที่เติมไม่หายไม่ซ้ำหลังจัดแผน (จัดแล้ว + ค้าง = เติม)", pl.r.days.reduce((s, d) => s + d.items.filter(i => /^F/.test(i.id)).length, 0) + pl.r.unplaced.filter(u => /^F/.test(u.id)).length === pl.k, String(pl.k));
}
/* ข้อ 14.2 ทริปที่มีจุดอยู่แล้ว: ไม่ลบ ไม่ซ้ำ ไม่เกินเพดาน */
{
  const have = [sa(0), sa(1, "eat")], base = fillIn(3, { pace: "normal" });
  base.days = mkDays(3, { 0: have, 1: [sa(2), sa(3), sa(4), sa(5), sa(6)] });
  base.used = [base.pool[0].zh, base.pool[14].name];   // ชื่อซ้ำกับที่ผู้ใช้ใส่เอง (ชื่อจีน/ชื่อไทย) ห้ามถูกเติมซ้ำ
  const pl = pipeline(base), fr = pl.fr, all = flat(fr);
  ok("14.2 ไม่เกินเพดาน: วันที่มี 5 จุดแล้ว (ปกติ) ไม่เติมเพิ่ม", fr.picks[1].length === 0);
  ok("14.2 วันที่มี 2 จุดเติมเพิ่มได้ไม่เกินเพดานรวม", fr.picks[0].length === A.FILL_N.normal - 2, String(fr.picks[0].length));
  ok("14.2 ไม่เติมซ้ำชื่อที่มีอยู่", !all.some(p => p.key === base.pool[0].key || p.key === base.pool[14].key));
  const why = fillWhy(base, fr); ok("14.2 กฎรวมผ่าน", why === "", why);
  const want = allIds(pl.pin.days.map(d => ({ sights: d.sights.filter(s => !s.isNew) }))).sort(), got = pl.r.days.flatMap(d => d.items.map(i => i.id)).concat(pl.r.unplaced.map(u => u.id)).filter(id => !/^F/.test(id)).sort();
  ok("14.2 จุดเดิมทุกจุดยังอยู่ (จัดแล้ว หรือค้าง) ไม่ถูกลบ", want.join() === got.join(), want.length + " vs " + got.length);
  const slow = fillIn(2, { pace: "slow" }); slow.days = mkDays(2, { 0: [sa(0), sa(1)] });
  ok("14.2 จังหวะสบายๆ มีอยู่ 2 จุด เติมได้อีก 1", FILL(slow).picks[0].length === 1);
  const full = fillIn(1, { pace: "slow" }); full.days = mkDays(1, { 0: [sa(0), sa(1), sa(2), sa(3)] });
  ok("14.2 เต็มเกินเป้าแล้ว ไม่เติม ไม่ลบ", FILL(full).picks[0].length === 0);
}
/* ข้อ 14.3 หลายเมือง: ที่พักคืนไหนเมืองนั้น */
{
  const inp = fillIn(5, { stays: [hotelA, hotelA, hotelB, hotelB, null], dayCity: ["A", "A", "B", "B", "B"] }), fr = FILL(inp);
  const why = fillWhy(inp, fr); ok("14.3 หลายเมือง: กฎรวมผ่าน", why === "", why);
  flat(fr).forEach(p => { const c = poolBy(inp.pool, p.key), hotel = p.d < 2 ? hotelA : hotelB; ok("14.3 วัน " + (p.d + 1) + " จุดอยู่ใกล้ที่พักคืนนั้น (" + c.city + ")", A.km(hotel.ll, c.ll) <= 45 && c.city === (p.d < 2 ? "A" : "B")); });
  ok("14.3 วันที่เมือง B ได้จุดจากเมือง B", fr.picks[2].length > 0 && fr.picks[3].length > 0);
  const nb = fillIn(2, { stays: [null, null], dayCity: ["B", "B"] }), fb = FILL(nb);
  ok("14.3 ไม่ทราบที่พัก: ใช้เมืองของวัน (B) เท่านั้น", fb.picks.every(a => a.length > 0) && flat(fb).every(p => poolBy(nb.pool, p.key).city === "B"), JSON.stringify(fb.picks.map(a => a.length)));
  const nc = fillIn(2, { stays: [null, null], dayCity: [null, null] }), fc = FILL(nc);
  ok("14.3 ไม่ทราบทั้งที่พักและเมือง: ไม่เดา ไม่เติม + บอก 'ยังไม่มีข้อมูลยืนยัน'", flat(fc).length === 0 && fc.skipped.filter(s => new RegExp("ไม่ทราบที่พัก/เมือง.*" + NA).test(s.why)).length === 2, JSON.stringify(fc.skipped));
}
/* ข้อ 14.4 ไม่มีพิกัด/ซ่อน/ปิด: ห้ามเลือก */
{
  const P = mkPool(); P.forEach((c, i) => { if (i % 3 === 0) c.ll = null; else if (i % 3 === 1) c.hidden = true; });
  P.push(sp("A", CA, 90, "see", "park", { ll: [0, 0] }), sp("A", CA, 91, "see", "park", { ll: [NaN, 30] }), sp("A", CA, 92, "eat", "noodle", { status: "temp_closed" }), sp("A", CA, 93, "eat", "noodle", { status: "closed" }));
  const inp = fillIn(3, { pool: P }), fr = FILL(inp), why = fillWhy(inp, fr);
  ok("14.4 ไม่เลือกจุดไม่มีพิกัด/พิกัด 0,0/NaN/ซ่อน/ปิด", why === "" && flat(fr).length > 0, why);
  const none = fillIn(2, { pool: mkPool().map(c => Object.assign(c, { ll: null })) }), fn = FILL(none);
  ok("14.4 ทุกจุดไม่มีพิกัด: ไม่เติมอะไร ไม่เดาพิกัด และบอก 'ยังไม่มีข้อมูลยืนยัน'", flat(fn).length === 0 && fn.skipped.some(s => new RegExp(NA).test(s.why)), JSON.stringify(fn.skipped));
  const hid = fillIn(2, { pool: mkPool().map(c => Object.assign(c, { hidden: true })) });
  ok("14.4 ทุกจุดอยู่ในหมวดที่ซ่อน (เช่น ญี่ปุ่น): ไม่เติม", flat(FILL(hid)).length === 0);
}
/* ข้อ 14.4b คีย์ซ้ำ / ร้านอาหารล้วน: ห้ามเลือกคีย์เดียวกันสองครั้ง ห้ามเกินเพดานมื้อต่อวัน */
{
  const P = mkPool().slice(0, 4).map((c, i) => Object.assign(c, { key: "DUP", zh: "ชื่อไม่ซ้ำ" + i + "区", name: "ไม่ซ้ำ" + i }));
  const inp = fillIn(1, { pool: P, pace: "fast" }), fr = FILL(inp);
  ok("14.4b จุดที่คีย์เดียวกันถูกเลือกได้ครั้งเดียว", flat(fr).length === 1, String(flat(fr).length));
  const E = mkPool().filter(c => c.tag === "eat"), eatDay = st => FILL(fillIn(1, { pool: E, pace: "fast", styles: st })).picks[0].length;
  ok("14.4b ร้านอาหารล้วน: ไม่เกิน 2 ร้านต่อวัน ทั้งสไตล์กินและไม่ใช่สไตล์กิน", eatDay(["thai"]) === 2 && eatDay(["food"]) === 2, eatDay(["thai"]) + "," + eatDay(["food"]));
}
/* ข้อ 14.5 สไตล์ต่างกัน ผลต่างกัน + ตรงสไตล์จริง + ผลคงที่ */
{
  const run = st => flat(FILL(fillIn(3, { styles: st, pace: "normal" })));
  const food = run(["food"]), shop = run(["shop"]), nature = run(["nature"]), cafe = run(["cafe"]), photo = run(["photo"]), cult = run(["culture"]), thai = run(["thai"]), P = mkPool();
  const sig = a => a.map(p => p.key).sort().join(",");
  const sigs = [food, shop, nature, cafe, photo, cult, thai].map(sig);
  ok("14.5 สไตล์ 7 แบบ ได้ชุดที่เลือกต่างกันทุกแบบ", new Set(sigs).size === 7, sigs.map(s => s.length).join(","));
  const cnt = (a, f) => a.filter(p => f(poolBy(P, p.key))).length;
  ok("14.5 กิน: ทุกวันได้ร้านอาหารเต็มโควตา 2 ร้าน (กลางวัน+เย็น) และมากกว่าสไตล์ถ่ายรูป", [0, 1, 2].every(d => food.filter(p => p.d === d && poolBy(P, p.key).tag === "eat").length === 2) && cnt(food, c => c.tag === "eat") > cnt(photo, c => c.tag === "eat"), cnt(food, c => c.tag === "eat") + "/" + food.length);
  ok("14.5 ช้อป: มีร้านช้อปมากกว่าสไตล์กิน", cnt(shop, c => c.tag === "shop") > cnt(food, c => c.tag === "shop"));
  ok("14.5 ธรรมชาติ: มีสวน/ภูเขามากกว่าสไตล์กิน", cnt(nature, c => c.sub === "park" || c.sub === "mountain") > cnt(food, c => c.sub === "park" || c.sub === "mountain"));
  ok("14.5 คาเฟ่: มีคาเฟ่มากกว่าสไตล์กิน", cnt(cafe, c => c.tag === "cafe") > cnt(food, c => c.tag === "cafe"));
  ok("14.5 ถ่ายรูป: มีจุดถ่ายรูปมากกว่าสไตล์กิน", cnt(photo, c => c.photo || c.sub === "viewpoint") > cnt(food, c => c.photo || c.sub === "viewpoint"));
  ok("14.5 ฮิตในหมู่คนไทย: เลือกจุดฮิตก่อน", cnt(thai, c => c.th) > cnt(food, c => c.th));
  ok("14.5 ผลคงที่ (ข้อมูลเดิม → ผลเดิม)", sig(run(["food", "photo"])) === sig(run(["food", "photo"])));
  ok("14.5 ทุกวันมีมื้ออาหารอย่างน้อย 1 (สไตล์ถ่ายรูป)", [0, 1, 2].every(d => photo.some(p => p.d === d && poolBy(P, p.key).tag === "eat")));
}
/* ข้อ 14.6 ข้อมูลไม่ครบ เลือกหลังจุดที่ครบ */
{
  const a = sp("A", CA, 1, "see", "attraction", { hr: "" }), b = sp("A", CA, 1, "see", "attraction", { hr: "08:00-17:00", zh: "ครบถ้วน区", name: "complete-spot" }); b.key = "A#z-complete"; a.key = "A#a-partial";   // คีย์ของจุดไม่ครบเรียงก่อน เพื่อให้แยกจากการตัดสินด้วยคีย์
  const inp = fillIn(1, { pool: [a, b], styles: ["culture"], pace: "slow" }), p = flat(FILL(inp));
  ok("14.6 ข้อมูลเท่ากัน จุดที่มีเวลาเปิด-ปิดมาก่อน", p.length === 2 && p[0].key === "A#z-complete", JSON.stringify(p.map(x => x.key)));
  ok("14.6 จุดที่ไม่มีเวลาเปิด-ปิดบอก 'ยังไม่มีข้อมูลยืนยัน'", /ยังไม่มีข้อมูลยืนยัน/.test(p.find(x => x.key === "A#a-partial").why) && !/ยังไม่มีข้อมูลยืนยัน/.test(p.find(x => x.key === "A#z-complete").why));
}
/* ข้อ 14.7 วันที่ไม่ควรเติม */
{
  const inp = fillIn(3, { days: mkDays(3, {}), stays: [hotelA, hotelA, null], flights: [flight(0, tm("15:05"), tm("23:00"), false, true)], fillDays: [true, false, true] }), fr = FILL(inp);
  ok("14.7 วันถึงดึก (ไม่มีเวลา) ไม่เติม พร้อมเหตุผล", fr.picks[0].length === 0 && fr.skipped.some(s => s.day === 0 && /ไม่มีเวลาเที่ยว/.test(s.why)), JSON.stringify(fr.skipped));
  ok("14.7 วันที่ไม่ได้เลือก ไม่เติม", fr.picks[1].length === 0 && fr.skipped.some(s => s.day === 1 && /ไม่ได้เลือก/.test(s.why)));
  ok("14.7 วันที่เลือกและมีเวลา เติมตามปกติ", fr.picks[2].length > 0);
  const f2 = fillIn(2, { flights: [{ iso: iso(0), dep: null, arr: null, arrIso: iso(0), from: "XXX", to: "YYY", fromIn: true, toIn: true, intl: false }] }), r2 = FILL(f2);
  ok("14.7 เที่ยวบินไม่มีเวลา: ไม่เติมวันบิน (ไม่เดาเวลา)", r2.picks[0].length === 0 && r2.picks[1].length > 0);
}
/* ข้อ 14.8 ทริปนอกเมือง */
{
  const far200 = sp("A", off(CA, 1.6, 0), 3, "see", "mountain", { day: 153 }), a = fillIn(3, { styles: ["food"] }), b = fillIn(3, { styles: ["daytrip"] }); b.pool.push(far200); const ra = FILL(a), rb = FILL(b);
  ok("14.8 ทริปนอกเมืองไกลเกิน 150 กม. (~153 กม. ที่เวลายังพอ) ไม่ถูกเลือก (แม้เลือกสไตล์)", !flat(rb).some(p => p.key === far200.key) && A.km(hotelA.ll, far200.ll) > 150);
  ok("14.8 วันที่ไปทริปนอกเมือง = ทริปนั้นจุดเดียว (ใช้เวลาทั้งวัน ไม่เติมอย่างอื่นพ่วง)", rb.picks.every(arr => !arr.some(p => poolBy(b.pool, p.key).day > 0) || arr.length === 1));
  ok("14.8 ไม่เลือกสไตล์ทริปนอกเมือง = ไม่เลือกทริปนอกเมือง", !flat(ra).some(p => poolBy(a.pool, p.key).day > 0));
  ok("14.8 เลือกสไตล์ทริปนอกเมือง = มีทริปนอกเมือง ไม่เกิน 1 ต่อวัน", flat(rb).some(p => poolBy(b.pool, p.key).day > 0) && rb.picks.every(arr => arr.filter(p => poolBy(b.pool, p.key).day > 0).length <= 1));
  const w = fillWhy(b, rb); ok("14.8 กฎรวมผ่าน", w === "", w);
  const pl = pipeline(b); common("14.8 ท่อเต็มทริปนอกเมือง", pl.pin, pl.r);
}
/* ข้อ 14.9 กติกาเดียวกันทั้งโค้ด/UI/เกณฑ์: ระยะ 45 กม. เมืองตรงกัน ทริปวันเที่ยวไกลมีเพดานและป้าย + ค่าที่ไม่ถูกต้องต้องไม่ถูกกลบเงียบ */
{
  ok("14.9 ค่าคงที่: จุดปกติ ≤ 45 กม., ทริปวันเที่ยวไกล ≤ 150 กม.", A.NEAR_KM === 45 && A.DAYTRIP_KM === 150, A.NEAR_KM + "/" + A.DAYTRIP_KM);
  const ui = fs.readFileSync((process.env.MEMBERS_FILE || path.join(root, "members.js")), "utf8");
  ok("14.9 ข้อความ UI บอกเพดาน 45 กม. และ 150 กม. ตรงกับค่าคงที่", ui.includes("ห่างที่พักไม่เกิน " + A.NEAR_KM + " กม.") && ui.includes("ไม่เกิน " + A.DAYTRIP_KM + " กม. วันละ 1 จุด"));
  ok("14.9 พูลของการเติมไม่ดึงเมืองข้างเคียงตามระยะอีก (เมืองต้องตรงวันเท่านั้น)", !/CITIES\[k\]\.center/.test(ui.slice(ui.indexOf("async function aiFillStart"), ui.indexOf("function aiTipsHTML"))));
  /* เมืองข้างเคียง: จุดเมือง C อยู่ห่างที่พัก A แค่ ~3 กม. แต่คนละเมือง ต้องไม่ถูกเลือก */
  const P = mkPool(); for (let i = 0; i < 12; i++) P.push(sp("C", off(hotelA.ll, 0.01, 0.01), i, i % 2 ? "eat" : "see", "park", { th: 1, photo: 1 }));
  const inp = fillIn(3, { pool: P, pace: "fast", styles: ["food", "photo", "thai", "nature"] }), fr = FILL(inp);
  ok("14.9 มีจุดเมืองอื่นใกล้ที่พัก (<45 กม.) ก็ไม่เลือก", A.km(hotelA.ll, P[P.length - 1].ll) < 10 && flat(fr).length > 0 && !flat(fr).some(p => poolBy(P, p.key).city === "C") && fillWhy(inp, fr) === "", fillWhy(inp, fr));
  const onlyC = fillIn(2, { pool: P.filter(c => c.city === "C") }), fC = FILL(onlyC);
  ok("14.9 มีแต่จุดเมืองอื่น: ไม่เติมอะไร (ไม่ใช้ระยะอย่างเดียวแทนเมือง)", flat(fC).length === 0);
  /* รู้ที่พักแต่ไม่รู้เมืองของวัน: ไม่เติม ไม่เดาเมืองจากที่พัก */
  const nc = fillIn(2, { dayCity: [null, null] }), fn = FILL(nc);
  ok("14.9 รู้ที่พักแต่ไม่รู้เมืองของวัน: ไม่เติม + บอก 'ยังไม่มีข้อมูลยืนยัน'", flat(fn).length === 0 && fn.skipped.filter(s => new RegExp("ไม่ทราบที่พัก/เมือง.*" + NA).test(s.why)).length === 2, JSON.stringify(fn.skipped));
  /* ทริปวันเที่ยวไกล: ป้ายระยะตรงจริง */
  const d2 = fillIn(3, { styles: ["daytrip"] }), r2 = FILL(d2), dt = flat(r2).filter(p => poolBy(d2.pool, p.key).day > 0);
  ok("14.9 ทริปวันเที่ยวไกลมีป้ายระยะจากที่พักที่ตรงจริงและอยู่ในช่วง (45,150]", dt.length > 0 && dt.every(p => { const kk = Math.ceil(A.km(hotelA.ll, poolBy(d2.pool, p.key).ll)); return p.far === kk && kk > 45 && kk <= 150 && p.why.includes("ทริปวันเที่ยวไกล: ห่างที่พักราว " + kk + " กม."); }), JSON.stringify(dt));
  ok("14.9 ทริปวันเที่ยวไกลในเมืองอื่น (คนละเมืองกับวัน) ไม่ถูกเลือก", (() => { const x = fillIn(3, { styles: ["daytrip"] }); x.pool.forEach(c => { if (c.day > 0) c.city = "C"; }); return flat(FILL(x)).every(p => !(poolBy(x.pool, p.key).day > 0)); })());
  ok("14.9 ทริปวันเที่ยวไกลที่ไม่รู้ที่พัก ไม่ถูกเลือก (บอกระยะไม่ได้)", (() => { const x = fillIn(3, { styles: ["daytrip"], stays: [null, null, null] }); return flat(FILL(x)).every(p => !(poolBy(x.pool, p.key).day > 0)); })());
  /* ค่าที่ไม่ถูกต้องต้อง throw ไม่ถูกกลบด้วยค่าเริ่มต้นเงียบๆ */
  const thr = (f, re) => { try { f(); return false; } catch (e) { return re.test(String(e.message)); } };   // ต้อง throw ด้วยข้อความที่ถูกต้อง (ไม่ใช่พังเพราะเรื่องอื่น)
  ok("14.9 จังหวะที่ไม่รู้จัก: throw (ไม่กลบเป็นปกติ)", thr(() => A.fill(fillIn(1, { pace: "turbo" })), /จังหวะไม่ถูกต้อง/) && thr(() => A.fill(fillIn(1, { pace: undefined })), /จังหวะไม่ถูกต้อง/));
  ok("14.9 สไตล์ที่ไม่รู้จัก: throw (ไม่ข้ามเงียบ)", thr(() => A.fill(fillIn(1, { styles: ["food", "nope"] })), /สไตล์ไม่ถูกต้อง/));
}
/* ข้อ 15 สุ่มเติมทริป 400 ทริป (ค่าเริ่มคงที่): กฎรวมต้องจริงทุกทริป + ท่อเต็มไม่ทำจุดหาย/ซ้ำ/เกินเพดาน */
{
  let seed = 777; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296, ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const ST = ["food", "cafe", "photo", "nature", "culture", "shop", "daytrip", "thai"]; let bad = 0, first = "", filled = 0, picksTotal = 0, nTrips = 0;
  for (let k = 0; k < 400; k++) {
    const n = ri(1, 7), byDay = {}, pile = rnd() < 0.3, ns = ri(0, 8);
    for (let i = 0; i < ns; i++) { const s = rnd() < 0.15 ? sb(ri(0, 5)) : sa(ri(0, 14), ["see", "eat", "cafe", "shop"][ri(0, 3)]); const d = pile ? 0 : ri(0, n - 1); (byDay[d] = byDay[d] || []).push(s); }
    const P = mkPool(); P.forEach(c => { const r0 = rnd(); if (r0 < 0.08) c.ll = null; else if (r0 < 0.14) c.hidden = true; else if (r0 < 0.18) c.status = "temp_closed"; else if (r0 < 0.22) c.hr = ""; });
    const stays = Array.from({ length: n }, (_, i) => i === n - 1 ? null : rnd() < 0.12 ? null : rnd() < 0.3 ? hotelB : hotelA), flights = [];
    if (rnd() < 0.6) flights.push(flight(0, ri(300, 1200), ri(300, 1430), false, true)); if (rnd() < 0.5) flights.push(flight(ri(0, n - 1), ri(300, 1200), ri(300, 1430), true, rnd() < 0.5));
    if (rnd() < 0.12) flights.push(Object.assign(flight(ri(0, n - 1), 0, 0, true, true), { dep: null, arr: null }));
    const dayCity = stays.map((h, i) => h === hotelB ? "B" : rnd() < 0.1 ? null : "A"), styles = (x => x.length ? x : ["food"])(ST.filter(() => rnd() < 0.35));
    const used = rnd() < 0.4 ? P.slice(0, ri(1, 6)).map(c => c.zh) : [];
    const inp = { days: mkDays(n, byDay), stays, flights, pace: ["slow", "normal", "fast"][ri(0, 2)], pool: P, styles, fillDays: Array.from({ length: n }, () => rnd() < 0.8), dayCity, used };
    nTrips++; let why = ""; try { const fr = FILL(inp); why = fillWhy(inp, fr); picksTotal += flat(fr).length; if (flat(fr).length) filled++;
      const pl = pipeline(inp), want = allIds(pl.pin.days).sort(), got = pl.r.days.flatMap(d => d.items.map(i => i.id)).concat(pl.r.unplaced.map(u => u.id)).sort(); if (want.join() !== got.join()) why = why || "ท่อเต็ม: จุดหาย/ซ้ำ";
      const max = A.PACE[inp.pace].max; pl.r.days.forEach((d, i) => { if (d.items.length > max) why = why || "ท่อเต็มเกินเพดาน วัน " + (i + 1); if (!d.win && d.items.length) why = why || "ท่อเต็ม: วันไม่มีเวลามีจุด"; });
    } catch (e) { why = "พัง: " + e; }
    if (why) { bad++; first += (first ? " ; " : "") + "ทริป " + k + ": " + why; }
  }
  ok("15 สุ่มเติมทริป " + nTrips + " ทริป ผ่านกฎทุกทริป", bad === 0, bad + " ทริปไม่ผ่าน · " + first.slice(0, 600));
  ok("15 การสุ่มเติมจริงหลายทริป (ไม่ใช่ผ่านเพราะไม่เติมอะไร)", filled >= 250 && picksTotal >= 1000, filled + " ทริป " + picksTotal + " จุด");
}
/* ข้อ 16 เส้นทาง UI จริง (members.js aiFillStart รันใน vm จากซอร์สจริง): ค่าไม่ถูกต้องต้องหยุด+แจ้ง ห้ามกรอง/กลบเงียบแล้วเติมต่อ */
{
  const src = fs.readFileSync((process.env.MEMBERS_FILE || path.join(root, "members.js")), "utf8");
  const cut = (re, what) => { const m = src.match(re); if (!m) { ok("16 หาซอร์ส " + what + " ใน members.js", false); return ""; } return m[0]; };
  const code = [cut(/const FILL_STYLES = .*\n/, "FILL_STYLES"), cut(/function aiPrefs\(\) \{.*\n/, "aiPrefs"), cut(/let AI_PREF_RESET = .*\n/, "AI_PREF_RESET"), cut(/let AI_FILL = .*\n/, "AI_FILL"), cut(/let AI_FILL_BUSY = false;\nasync function aiFillStart\(\) \{[\s\S]*?\n\}\n/, "aiFillStart")].join("\n");
  const mk = (over = {}) => {
    const log = { toasts: [], fill: 0, render: 0, saved: 0 }, days = [0, 1, 2].map(i => ({ no: i + 1, points: [] }));
    const c = vm.createContext(Object.assign({ log, ALL: {}, S: { days }, gated: () => false, show() {}, toast: m => log.toasts.push(String(m)), save: () => { log.saved++; }, renderAI: () => { log.render++; },
      dayCity: di => "A", cityShown: () => true, SUGGEST: { A: [{}] }, cnPending: () => false, loadCnSpots: async () => {}, aiStaysOf: () => [], aiTripPayload: () => ({ ids: {} }), aiFillPool: () => [{}], aiBuildInput: () => ({}),
      AIPLAN: { PACE: A.PACE, fill: () => { log.fill++; return { picks: [[], [], []], skipped: [] }; } }, autoPlan: () => ({}), aiCheckPlan: () => ({ days: [] }), aiPlanPreview() {}, CITIES: {} }, over));
    vm.runInContext(code + "\n;globalThis.__go = aiFillStart; globalThis.__prefs = aiPrefs; globalThis.__F = () => AI_FILL;", c); return { c, log };
  };
  const run = async (setup) => { const { c, log } = mk(); c.__prefs(); setup(c, c.__prefs()); await c.__go(); return { c, log, p: c.ALL.aiPrefs }; };
  (async () => {
    let r = await run((c, p) => { p.fillStyles = ["food", "oldstyle"]; });
    ok("16.1 UI: สไตล์ไม่รู้จัก 1 ตัวปนสไตล์ถูก: หยุด ไม่เติมต่อ", r.log.fill === 0, "fill=" + r.log.fill);
    ok("16.1 UI: แจ้งผู้ใช้ชัด ระบุชื่อสไตล์ที่ไม่รู้จัก", r.log.toasts.length === 1 && /ไม่รู้จัก/.test(r.log.toasts[0]) && r.log.toasts[0].includes("oldstyle"), r.log.toasts.join("|"));
    ok("16.1 UI: ลบสไตล์เก่าออกจากค่าที่บันทึกอย่างเปิดเผย (เหลือแต่สไตล์ถูก) + บันทึก + วาดการ์ดใหม่", JSON.stringify(r.p.fillStyles) === '["food"]' && r.log.saved >= 1 && r.log.render >= 1, JSON.stringify(r.p.fillStyles));
    r = await run((c, p) => { p.fillStyles = ["nope"]; });
    ok("16.2 UI: มีแต่สไตล์ไม่รู้จัก: หยุด แจ้ง และเคลียร์ค่าเสีย", r.log.fill === 0 && /ไม่รู้จัก/.test(r.log.toasts[0] || "") && r.p.fillStyles.length === 0, r.log.toasts.join("|"));
    r = await run((c, p) => { p.fillStyles = ["food", "oldA", "oldB"]; });
    ok("16.3 UI: สไตล์ไม่รู้จักหลายตัว: แจ้งทุกตัว", r.log.fill === 0 && r.log.toasts[0].includes("oldA") && r.log.toasts[0].includes("oldB"), r.log.toasts.join("|"));
    r = await run((c, p) => { p.fillStyles = ["food", "oldstyle"]; }); await r.c.__go();
    ok("16.4 UI: กดซ้ำหลังลบแล้ว: เติมต่อได้ตามปกติ (ไม่ค้าง)", r.log.fill === 1, "fill=" + r.log.fill);
    r = await run((c, p) => { p.fillStyles = ["food", "photo"]; });
    ok("16.5 UI: สไตล์ถูกทั้งหมด: เติมตามปกติ ไม่มีการแจ้งสไตล์ผิด", r.log.fill === 1 && !r.log.toasts.some(t => /ไม่รู้จัก/.test(t)), r.log.toasts.join("|"));
    r = await run((c, p) => { p.fillStyles = []; });
    ok("16.6 UI: ไม่เลือกสไตล์เลย: หยุด+แจ้ง", r.log.fill === 0 && /อย่างน้อย 1/.test(r.log.toasts[0] || ""), r.log.toasts.join("|"));
    r = await run((c, p) => { p.pace = "turbo"; });
    ok("16.7 UI: จังหวะไม่ถูกต้อง: หยุด+แจ้ง (ไม่กลบเป็นปกติ)", r.log.fill === 0 && /จังหวะไม่ถูกต้อง/.test(r.log.toasts[0] || ""), r.log.toasts.join("|"));
    r = await run((c, p) => { c.ALL.aiPrefs.fillStyles = "oops"; });
    ok("16.8 UI: ค่าสไตล์ที่บันทึกเสีย (ไม่ใช่รายการ): ไม่รีเซ็ตเงียบ แจ้ง+หยุด", r.log.fill === 0 && /เสีย/.test(r.log.toasts[0] || ""), r.log.toasts.join("|"));
    { const { c, log } = mk(); c.__prefs(); c.ALL.aiPrefs.fillStyles = undefined; const p = c.__prefs(); await c.__go();
      ok("16.9 UI: ผู้ใช้เก่าที่ยังไม่เคยเลือกสไตล์ (ไม่มีค่า): ใช้ค่าเริ่มต้นได้ ไม่ถือเป็นค่าเสีย", log.fill === 1 && JSON.stringify(p.fillStyles) === '["food","photo"]', log.toasts.join("|")); }
    { const { c, log } = mk(); c.__prefs(); const af = c.__F(); af.from = 5; await c.__go();
      ok("16.10 UI: ช่วงวันเกินจำนวนวันของทริป: หยุด+แจ้ง+รีเซ็ตช่วงวัน (ไม่ปรับเงียบ)", log.fill === 0 && /ช่วงวันที่/.test(log.toasts[0] || "") && af.from === null, log.toasts.join("|") + " from=" + af.from); }
    { const { c, log } = mk(); c.__prefs(); const af = c.__F(); af.to = 1.5; await c.__go();
      ok("16.11 UI: วันที่ไม่ใช่จำนวนเต็ม: หยุด+แจ้ง", log.fill === 0 && /ช่วงวันที่/.test(log.toasts[0] || ""), log.toasts.join("|")); }
    { const { c, log } = mk(); c.__prefs(); const af = c.__F(); af.city = "Z"; await c.__go();
      ok("16.12 UI: เมืองที่เลือกไม่อยู่ในทริปแล้ว: หยุด+แจ้ง+รีเซ็ตเมือง", log.fill === 0 && /เมืองที่เลือกไม่อยู่ในทริป/.test(log.toasts[0] || "") && af.city === "", log.toasts.join("|")); }
    { const { c, log } = mk({ SUGGEST: {} }); c.__prefs(); await c.__go();
      ok("16.13 UI: เมืองของวันที่เติมไม่มีข้อมูลที่เที่ยวในแอป: บอกตรงๆ (ไม่ใช่ 'ทริปเต็มแล้ว')", log.fill === 0 && /ยังไม่มีข้อมูลที่เที่ยว/.test(log.toasts[0] || ""), log.toasts.join("|")); }
    { const { c, log } = mk({ cityShown: () => false }); c.__prefs(); await c.__go();
      ok("16.14 UI: เมืองถูกซ่อน: บอกตรงๆ ไม่เติม", log.fill === 0 && /ถูกซ่อน/.test(log.toasts[0] || ""), log.toasts.join("|")); }
    { const { c, log } = mk(); c.__prefs(); const sv = c.S.days; await c.__go(); const first = log.fill;
      ok("16.15 UI: ล็อกกดซ้ำปล่อยคืนหลังจบ (เติมซ้ำได้)", first === 1 && (await c.__go(), log.fill === 2), "fill=" + log.fill); }
    /* aiplan.js: ข้อมูลเข้าไม่ครบต้อง throw ไม่กลบเป็นค่าว่าง */
    const thr2 = (f, re) => { try { f(); return false; } catch (e) { return re.test(String(e.message)); } };
    ok("16.16 fill: ไม่มี styles/รายการว่าง throw ด้วยข้อความที่ถูก", thr2(() => A.fill(fillIn(1, { styles: [] })), /ต้องเลือกสไตล์/) && thr2(() => A.fill(fillIn(1, { styles: undefined })), /ต้องเลือกสไตล์/));
    ok("16.17 fill: fillDays/dayCity/pool ขาดหรือความยาวไม่ครบ throw", thr2(() => A.fill(fillIn(2, { fillDays: undefined })), /fillDays/) && thr2(() => A.fill(fillIn(2, { fillDays: [true] })), /fillDays/) && thr2(() => A.fill(fillIn(2, { dayCity: ["A"] })), /dayCity/) && thr2(() => A.fill(fillIn(2, { dayCity: undefined })), /dayCity/) && thr2(() => A.fill(fillIn(1, { pool: undefined })), /pool/));
    ok("16.18 plan: จังหวะไม่รู้จัก throw (ไม่กลบเป็นปกติ)", thr2(() => A.plan({ days: mkDays(1, {}), stays: [null], flights: [], pace: "turbo" }), /จังหวะไม่ถูกต้อง/) && thr2(() => A.plan({ days: mkDays(1, {}), stays: [null], flights: [] }), /จังหวะไม่ถูกต้อง/));
    ok("16.19 UI ซอร์ส: aiPlanStart ตรวจจังหวะก่อนจัดแผน (ไม่ปล่อยให้ throw ดิบ)", /function aiPlanStart\(\) \{[\s\S]*?PACE\[aiPrefs\(\)\.pace\][\s\S]*?จังหวะไม่ถูกต้อง[\s\S]*?aiTripPayload/.test(src));
    ok("16.20 UI ซอร์ส: aiFillStart ไม่มี .filter ทิ้งสไตล์เงียบๆ", !/styles = p\.fillStyles\.filter/.test(src));
    console.log(fail ? fail + " จาก " + total + " ข้อไม่ผ่าน" : "AI จัดแผนผ่านทุกข้อ (" + total + " เกณฑ์ใน 16 โจทย์)"); process.exit(fail ? 1 : 0);
  })();
}
