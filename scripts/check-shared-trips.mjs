/* ตรวจทริปร่วมหลายบัญชี (v116): รวมรายวัน · หมวดส่วนตัวไม่ถูกส่งเมื่อปิด · ปิดแฟล็กแล้วแอปเดิมไม่เปลี่ยน
   รัน: node scripts/check-shared-trips.mjs  (ไม่ใช้เครือข่าย ไม่แตะ Supabase) */
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error("FAIL " + m); } else console.log("ok   " + m); };
const load = (files, ctx) => { vm.createContext(ctx); files.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), "utf8") + "\n;", ctx, { filename: f })); return ctx; };
const names = "stMerge stMoveTicks stPayload stSame stNewCode stCodeOK stCodeFromHash stReinjectHotels stStripHotels stShareOf ST_CATS ST_CAT_FIELD stSafeDay stCleanRemote stCrewClean stCrewSlot stCrewMine stSameP stMergeDay stPtKey";
const core = load(["shared-core.js"], {});
const X = vm.runInContext("({" + names.split(" ").join(",") + "})", core);
const day = (id, title, extra) => Object.assign({ id, title, points: [], extra: [] }, extra);
const mk = days => ({ meta: { name: "T", start: "2027-01-01", city: "chengdu" }, days });

/* 1 รวมรายวัน */
const base = mk([day("a", "A0"), day("b", "B0"), day("c", "C0")]);
let loc = mk([day("a", "A-me"), day("b", "B0"), day("c", "C0")]), rem = mk([day("a", "A0"), day("b", "B-you"), day("c", "C0")]);
let r = X.stMerge(base, loc, rem, { role: "editor", localAt: 2000, remoteAt: 1000 });
ok(r.merged.days.map(d => d.title).join() === "A-me,B-you,C0" && !r.conflicts.length, "คนละวัน: รวมครบทั้งสองฝั่ง ไม่ชนกัน");
loc = mk([day("a", "A-me"), day("b", "B0"), day("c", "C0")]); rem = mk([day("a", "A-you"), day("b", "B0"), day("c", "C0")]);
r = X.stMerge(base, loc, rem, { role: "editor", localAt: 1000, remoteAt: 2000 });
ok(r.merged.days[0].title === "A-you" && r.conflicts.length === 1 && r.conflicts[0].lost.title === "A-me", "วันเดียวกัน: คนที่แก้ทีหลัง (เซิร์ฟเวอร์) ชนะ และวันที่แพ้ถูกเก็บไว้");
r = X.stMerge(base, loc, rem, { role: "editor", localAt: 3000, remoteAt: 2000 });
ok(r.merged.days[0].title === "A-me" && r.conflicts[0].lost.title === "A-you", "วันเดียวกัน: ถ้าเราแก้ทีหลัง ของเราชนะ ของเพื่อนถูกเก็บไว้");
ok(r.needPush === true, "ผลรวมที่ต่างจากเซิร์ฟเวอร์ต้องส่งขึ้น");
r = X.stMerge(base, mk([day("a", "A0"), day("c", "C0")]), mk([day("a", "A0"), day("b", "B-you"), day("c", "C0")]), { role: "editor", localAt: 2000, remoteAt: 1000 });
ok(r.merged.days.some(d => d.id === "b" && d.title === "B-you"), "เราลบวัน แต่เพื่อนแก้วันนั้น: เก็บวันไว้ ข้อมูลไม่หาย");
r = X.stMerge(base, mk([day("a", "A0"), day("b", "B0"), day("c", "C0"), day("n1", "new-me")]), mk([day("a", "A0"), day("b", "B0"), day("c", "C0"), day("n2", "new-you")]), { role: "editor", localAt: 2, remoteAt: 1 });
ok(r.merged.days.length === 5 && r.merged.days.some(d => d.id === "n1") && r.merged.days.some(d => d.id === "n2"), "ต่างคนเพิ่มวันใหม่: อยู่ครบ");
r = X.stMerge(base, mk([day("a", "A-me"), day("b", "B0"), day("c", "C0")]), rem = mk([day("a", "A-you"), day("b", "B0"), day("c", "C0")]), { role: "viewer", localAt: 9, remoteAt: 1 });
ok(r.needPush === false, "ผู้ดูอย่างเดียวไม่ส่งอะไรขึ้นเซิร์ฟเวอร์");
const lm = Object.assign(mk([day("a", "A0")]), { meta: { name: "ของฉัน", start: "2027-01-01", city: "chengdu" } });
r = X.stMerge(mk([day("a", "A0")]), lm, mk([day("a", "A0")]), { role: "editor", localAt: 2, remoteAt: 1 });
ok(r.merged.meta.name === "ของฉัน", "เปลี่ยนชื่อทริปฝั่งเดียว: ใช้ชื่อที่เปลี่ยน");
const st = JSON.stringify(r.merged); ok(!r.conflicts.length && st.length > 0, "ไม่มีการชนเมื่อแก้คนละส่วน");

/* 2 (v171) ค่าเริ่มต้นแชร์ครบทุกหมวด · ปิดแยกหมวดได้ */
const trip = { name: "T", start: "2027-01-01", city: "chengdu", data: { days: [day("a", "A", { start: { kind: "hotel", zh: "酒店", name: "โรงแรม" }, after: [{ kind: "hotel", zh: "酒店2" }, { zh: "ร้าน" }] })], notes: { a: "โน้ต" }, expenses: [{ amt: 99999 }], bookings: [{ ref: "ABC123" }], flights: [{ no: "CA421" }], checks: { x: 1 }, emg: "081-EMG", shows: [{ n: "show" }], rsv: [{ id: "r1", type: "hotel", title: "Hotel", code: "CODE1", status: "ok" }], ins: { company: "InsCo", policy: "POL1", phone: "+662", start: "2027-01-01", end: "2027-01-05" } } };
const onAll = X.stPayload(trip), onStr = JSON.stringify(onAll);
ok(/โน้ต/.test(onStr) && /99999/.test(onStr) && /ABC123/.test(onStr) && /CA421/.test(onStr) && /081-EMG/.test(onStr) && /酒店/.test(onStr) && /CODE1/.test(onStr) && /POL1/.test(onStr), "v171 ค่าเริ่มต้น: แชร์ครบทุกหมวดรวมโรงแรม ใบจอง เลขใบจอง ประกัน เที่ยวบิน เบอร์ฉุกเฉิน");
ok(onAll.v === 2 && onAll.days[0].start.zh === "酒店" && onAll.days[0].after.length === 2, "v171: คงที่พักใน start/after ครบ");
const legacyOff = X.stPayload(trip, { expenses: false, notes: false });
ok(legacyOff.v === 2 && legacyOff.share.rsv === true && legacyOff.share.ins === true && legacyOff.share.expenses === true && legacyOff.share.notes === true && legacyOff.share.emg === true, "v171: ทริปร่วมรุ่นเก่า (ไม่มี v:2/rsv/ins) อัปเกรดเป็นแชร์ทั้งหมดอัตโนมัติ");
const off = X.stPayload(trip, { v: 2, rsv: false, ins: false, expenses: false, notes: false, emg: false }), offStr = JSON.stringify(off);
ok(!/โน้ต|99999|ABC123|CA421|081-EMG|CODE1|POL1/.test(offStr) && !("rsv" in off) && !("ins" in off) && !("expenses" in off) && !("notes" in off) && !("emg" in off), "v171: ปิดทุกหมวด (v:2) แล้วไม่ส่งหมวดที่ปิด (คงที่พักในแผนรายวัน)");
ok(JSON.stringify(X.ST_CATS) === '["rsv","ins","expenses","notes","emg"]', "v171: ST_CATS ครบ 5 หมวด");
const only = X.stPayload(trip, { v: 2, rsv: false, ins: false, expenses: true, notes: false, emg: false });
ok(only.expenses && !("rsv" in only) && !("ins" in only) && !("bookings" in only) && !("flights" in only) && !("notes" in only), "v171: เปิดเฉพาะค่าใช้จ่าย = ส่งเฉพาะค่าใช้จ่าย");
const loc2 = { id: "a", after: [{ kind: "hotel", zh: "酒店2" }] }, d2 = { id: "a", after: [{ kind: "hotel", zh: "酒店2" }] };
ok(X.stReinjectHotels(loc2, d2, true).after.length === 1, "ใส่โรงแรมคืน (legacy) แล้วไม่ซ้ำ");
ok(!X.stReinjectHotels({ id: "a", start: { kind: "hotel", zh: "OLD" } }, { id: "a" }, false).start, "v171 (legacy=false): ที่พักที่ลบแล้วไม่คืนชีพ");

/* 2b เที่ยวบินของเพื่อน (v151–v153) */
{
  const fl = (no, s, x) => Object.assign({ no, date: "2027-01-01", from: "BKK", to: "CTU", dep: "09:00", arr: "13:00", p: [{ n: "ก", s }] }, x), slot = (...f) => ({ f });
  const st2 = { name: "T", start: "2027-01-01", city: "chengdu", shared: { uid: "u1", role: "editor", me: "ก" }, data: { days: [], flights: [{ no: "XX1", date: "2027-01-01", from: "BKK", to: "CTU", seat: "1A", pnr: "SECPNR", gate: "SECGATE", note: "SECNOTE", termD: "SECT", id: "SECID", rsv: "SECRSV", pax: [{ id: "SECPAX", n: "ก", s: "1A", code: "SECCODE" }] }] } };
  const j = JSON.stringify(X.stPayload(st2, {}).crew); ok(/XX1/.test(j) && /1A/.test(j) && !/SEC/.test(j), "crew: ส่งแค่ชื่อเล่น เที่ยวบิน ที่นั่ง ไม่มีรหัสจอง/เกต/โน้ต/รหัสภายใน");
  const a1 = X.stCrewSlot(slot(fl("XX1", "1A")), slot(fl("XX1", "1A")), slot(fl("XX1", "1A"), fl("XX2", "2B")), false); ok(a1.f.length === 2, "บัญชีเดียวสองเครื่อง: เครื่องที่ไม่ได้แก้ ไม่ลบของอีกเครื่อง");
  const a2 = X.stCrewSlot(slot(fl("XX1", "1A")), slot(fl("XX1", "9C")), slot(fl("XX1", "1A"), fl("XX2", "2B")), false); ok(a2.f.length === 2 && a2.f.some(f => f.p[0].s === "9C"), "เครื่องที่แก้ ส่งเฉพาะเที่ยวที่แก้");
  ok(X.stCrewSlot(slot(fl("XX1", "1A")), null, slot(fl("XX1", "1A")), false) === null && X.stCrewSlot(null, slot(fl("XX1", "1A")), slot(fl("XX1", "1A")), true) === null, "ลบเที่ยวบิน/ปิดการแชร์: ช่องว่าง");
  const two = X.stCrewSlot(null, slot(fl("XX1", "2B", { p: [{ n: "ข", s: "2B" }] })), slot(fl("XX1", "1A")), false); ok(two.f.length === 1 && two.f[0].p.length === 2, "สองเครื่อง คนละคนในเที่ยวเดียวกัน: เพื่อนเห็นครบ");
  const rm = X.stCrewSlot(slot(fl("XX1", "2B", { p: [{ n: "ข", s: "2B" }] })), null, two, false); ok(rm.f.length === 1 && rm.f[0].p.map(p => p.s).join() === "1A", "เครื่องหนึ่งลบคนของตัวเอง: อีกคนยังอยู่");
  const syA = mk([day("a", "A", { points: [{ kind: "air", code: "BKK", sy: 1 }] })]), syB = mk([day("a", "A", { points: [{ kind: "air", code: "BKK" }] })]), sm = X.stMerge(syA, syA, syB, { role: "editor", localAt: 1, remoteAt: 2 });
  ok(!sm.needPush && !sm.changedLocal && sm.merged.days[0].points[0].sy === 1, "แอปรุ่นเก่าตัดธง sy: ไม่ส่งแก้กลับไปมา และเก็บธงไว้ในเครื่อง");
  const bad = X.stCrewClean(JSON.parse('{"constructor":{"f":[{"no":"A","date":"2027-01-01","p":[{"n":"x"}]}]},"__proto__":{"f":[]},"u2":{"f":[{"no":"A","date":"soon","p":[{"n":"x"}]},{"no":"B","date":"2027-02-31","p":[{"n":"x"}]},{"no":"C","date":"2027-01-01","dep":"<b>","p":[{"n":"<img>","s":{}}]}]}}'));
  ok(Object.keys(bad).join() === "u2" && bad.u2.f.length === 1 && bad.u2.f[0].dep === "" && !/[<>]/.test(JSON.stringify(bad)), "crew: ข้อมูลผิดรูปแบบจากเซิร์ฟเวอร์ถูกคัดทิ้ง");
  const mb = Object.assign(mk([]), { crew: { u2: slot(fl("XX1", "1A")) } }), mr = X.stMerge(mb, mk([]), mb, { role: "owner", uid: "u1", localAt: 2, remoteAt: 1 }); ok(!mr.merged.crew, "เจ้าของลบสมาชิก: เที่ยวบินของคนนั้นหายจากทริป");
}
/* 2c สองคนแก้วันเดียวกัน (v156): รวมทีละจุด */
{
  const P = (zh, x) => Object.assign({ zh, name: zh }, x), D = (pts, x) => mk([day("a", "A", Object.assign({ points: pts }, x))]), go = (b, l, r, lw) => X.stMerge(b, l, r, { role: "editor", localAt: lw ? 2 : 1, remoteAt: lw ? 1 : 2 }), z = m => m.merged.days[0].points.map(p => p.zh).join("");
  const b = D([P("甲"), P("乙")]);
  let m = go(b, D([P("甲"), P("乙"), P("丙")]), D([P("甲"), P("乙"), P("丁")]), true); ok(z(m).length === 4 && /丙/.test(z(m)) && /丁/.test(z(m)) && !m.conflicts.length, "ต่างคนเพิ่มสถานที่ในวันเดียวกัน: อยู่ครบทั้งคู่ ไม่นับว่าชน");
  m = go(b, D([P("乙")]), D([P("甲"), P("乙"), P("丁")]), false); ok(z(m) === "乙丁", "คนหนึ่งลบ อีกคนเพิ่ม: ลบตามและของใหม่อยู่");
  m = go(b, D([P("乙"), P("甲")]), D([P("甲"), P("丁"), P("乙")]), false); ok(z(m).replace("丁", "") === "乙甲" && /丁/.test(z(m)), "คนหนึ่งสลับลำดับ อีกคนเพิ่ม: ลำดับใหม่และของใหม่อยู่");
  m = go(b, D([P("甲", { at: "09:00" }), P("乙")]), D([P("甲", { stay: 90 }), P("乙")]), true); ok(m.merged.days[0].points[0].at === "09:00" && m.merged.days[0].points[0].stay === 90 && !m.conflicts.length, "จุดเดียวกันคนละช่อง: รวมทั้งสองช่อง");
  m = go(b, D([P("甲", { at: "09:00" }), P("乙")]), D([P("甲", { at: "10:00" }), P("乙"), P("丁")]), false); ok(m.merged.days[0].points[0].at === "10:00" && /丁/.test(z(m)) && m.conflicts.length === 1, "ช่องเดียวกันแก้ชนกัน: ใช้ที่แก้ทีหลัง เก็บอีกแบบไว้");
  m = go(b, D([P("甲")]), D([P("甲"), P("乙", { at: "10:00" })]), true); ok(z(m) === "甲乙", "คนหนึ่งลบ แต่อีกคนเพิ่งแก้จุดนั้น: เก็บไว้");
  m = go(b, D([P("甲"), P("乙"), P("丙")]), D([P("甲"), P("乙"), P("丙")]), true); ok(z(m) === "甲乙丙", "เพิ่มที่เดียวกันพร้อมกัน: ไม่ซ้ำ");
  m = go(D([P("甲"), P("甲")]), D([P("甲"), P("甲"), P("丙")]), D([P("甲")]), true); ok(z(m) === "甲丙", "ที่เดียวกันสองครั้งในวันเดียว: ลบหนึ่งเหลือหนึ่ง");
  const fl = (a, c) => [{ kind: "air", code: a, sy: 1 }, { kind: "air", code: c, leg: "flight", legText: a + " → " + c, sy: 1 }], tt = (t, p) => mk([day("a", t, { points: p })]);
  m = go(tt("วันที่ 1", []), tt("✈ ก → ข", fl("BKK", "CTU")), tt("✈ ค → ข", fl("DMK", "CTU")), true); ok(m.merged.days[0].points.length === 4 && !m.conflicts.length, "ต่างคนใส่เที่ยวบินคนละเที่ยวในวันเดียวกัน: สนามบินครบทั้งสองเที่ยว");
  m = go(tt("วันที่ 1", []), tt("✈ ก → ข", fl("BKK", "CTU")), tt("วันพักผ่อน", [P("丁")]), true); ok(m.merged.days[0].title === "วันพักผ่อน" && m.merged.days[0].points.length === 3, "ชื่อวันที่คนตั้ง ชนะชื่อที่แอปตั้ง");
  /* สุ่ม 400 รอบ: สองเครื่อง + เซิร์ฟเวอร์ ไม่มีของที่ไม่มีใครลบหายไป และจบด้วยข้อมูลตรงกัน */
  let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n; let lost = 0, diff = 0;
  for (let t = 0; t < 400; t++) {
    let srv = { v: 1, d: D([P("0"), P("1")]), at: 1 }, clock = 2, n = 0; const live = new Set(["0", "1"]), gone = new Set(), C = [0, 1].map(() => ({ base: srv.d, d: JSON.parse(JSON.stringify(srv.d)), v: 1, at: 0 }));
    const sync = c => { const m2 = X.stMerge(c.base, c.d, srv.d, { role: "editor", localAt: c.at, remoteAt: srv.at }); c.d = JSON.parse(JSON.stringify(m2.merged)); if (m2.needPush) srv = { v: srv.v + 1, d: JSON.parse(JSON.stringify(m2.merged)), at: clock++ }; c.base = JSON.parse(JSON.stringify(m2.merged)); c.at = 0; };
    for (let s = 0; s < 14; s++) { const c = C[rnd(2)], pts = c.d.days[0].points, k = rnd(6); if (k < 3) { const id = "n" + t + "_" + n++; pts.splice(rnd(pts.length + 1), 0, P(id)); live.add(id); c.at = clock++; } else if (k === 3 && pts.length) { const x = pts.splice(rnd(pts.length), 1)[0]; gone.add(x.zh); c.at = clock++; } else if (k === 4 && pts.length > 1) { pts.push(pts.shift()); c.at = clock++; } else sync(c); }
    [0, 1, 0, 1].forEach(i => sync(C[i])); const got = srv.d.days[0].points.map(p => p.zh); live.forEach(id => { if (!gone.has(id) && !got.includes(id)) lost++; }); if (new Set(got).size !== got.length || !X.stSame(C[0].d, C[1].d) || !X.stSame(C[0].d, srv.d)) diff++;
  }
  ok(lost === 0 && diff === 0, "สุ่มแก้วันเดียวกันสองเครื่อง 400 รอบ: ไม่มีของหาย ไม่ซ้ำ จบตรงกัน (หาย " + lost + " ต่าง " + diff + ")");
}
/* 2d v157: เลขวัน ลำดับวัน รถไฟคนละขบวน */
{
  const lab = (st, i) => { const d = new Date(st + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + i); return { short: d.toISOString().slice(5, 10), date: d.toISOString().slice(0, 10) }; }, S0 = "2099-01-01";
  const dy = (id, i, x) => Object.assign({ id, no: String(i + 1), title: "วันที่ " + (i + 1), points: [] }, lab(S0, i), x), T = (days, st) => ({ meta: { name: "T", start: st || S0 }, days }), go = (b, l, r, o) => X.stMerge(b, l, r, Object.assign({ role: "editor", localAt: 1, remoteAt: 2, label: lab }, o)).merged;
  const b = T([dy("a", 0), dy("b", 1), dy("c", 2)]), nos = m => m.days.map(d => d.id + d.no + d.date.slice(8)).join(" ");
  let m = go(b, T([...b.days, dy("x", 3)]), T([...b.days, dy("y", 3)])); ok(m.days.length === 5 && /^a101 b202 c303 [xy]404 [xy]505$/.test(nos(m)) && m.days[4].title === "วันที่ 5", "สองคนเพิ่มวันพร้อมกัน: เลขวันและวันที่ไม่ซ้ำ");
  m = go(b, T([dy("a", 0), dy("c", 1)]), T([dy("a", 0), dy("b", 1, { points: [{ zh: "甲", name: "甲" }] }), dy("c", 2)])); ok(nos(m) === "a101 b202 c303", "คนหนึ่งลบวัน อีกคนเพิ่งใส่สถานที่ในวันนั้น: วันกลับเข้าที่เดิม ไม่ไปท้ายทริป");
  m = go(b, T([0, 1, 2].map(i => Object.assign(dy("abc"[i], i), lab("2099-01-03", i))), "2099-01-03"), T([...b.days, dy("y", 3)])); ok(m.meta.start === "2099-01-03" && nos(m) === "a103 b204 c305 y406", "คนหนึ่งเลื่อนวันเริ่ม อีกคนเพิ่มวัน: วันที่เลื่อนครบทุกวัน");
  const tr = (n, at, x) => Object.assign({ name: "🚆 " + n + " 成都 → 乐山", zh: "成都", at, tag: "see" }, x), d1 = p => T([dy("a", 0, { points: p })]);
  let r = X.stMerge(d1([]), d1([tr("G1", "16:00", { rsv: "1" })]), d1([tr("G2", "08:00", { rsv: "2" })]), { role: "editor", localAt: 1, remoteAt: 2, label: lab }); ok(r.merged.days[0].points.map(p => p.at).join() === "08:00,16:00" && !r.conflicts.length, "รถไฟคนละขบวนจากสถานีเดียวกัน: อยู่ครบสองขบวน เรียงตามเวลา");
  r = X.stMerge(d1([]), d1([tr("G1", "16:00", { rsv: "1" })]), d1([tr("G1", "16:00", { rsv: "2" })]), { role: "editor", localAt: 1, remoteAt: 2, label: lab, quiet: ["rsv", "rsvOwn"] }); ok(r.merged.days[0].points.length === 1 && !r.conflicts.length, "ขบวนเดียวกันจองคนละใบ: จุดเดียว ไม่แจ้งว่าแก้ชนกัน");
  r = X.stMerge(d1([]), d1([tr("รถไฟ", "09:00")]), d1([tr("รถไฟ", "11:00")]), { role: "editor", localAt: 1, remoteAt: 2, label: lab }); ok(r.merged.days[0].points.length === 2, "รถไฟไม่มีเลขขบวน คนละเวลา: คนละจุด");
}
/* 2e v159: เพื่อนเลื่อนวันเริ่มอย่างเดียว ไม่นับว่าแก้วันนั้น วันที่เราลบไม่กลับมา */
{
  const lab = (st, i) => ({ date: st + "+" + i, short: st + "." + i }), dy = (id, i, st, x) => Object.assign({ id, no: String(i + 1), title: "วันที่ " + (i + 1), points: [] }, lab(st, i), x), T = (st, days) => ({ meta: { start: st }, days }), b = T("2099-01-01", ["a", "b", "c"].map((d, i) => dy(d, i, "2099-01-01")));
  const go = r => X.stMerge(b, T("2099-01-01", [dy("a", 0, "2099-01-01"), dy("c", 1, "2099-01-01")]), r, { role: "editor", localAt: 1, remoteAt: 2, label: lab }).merged.days.map(d => d.id + d.no).join();
  ok(go(T("2099-01-02", ["a", "b", "c"].map((d, i) => dy(d, i, "2099-01-02")))) === "a1,c2" && go(T("2099-01-02", ["a", "b", "c"].map((d, i) => dy(d, i, "2099-01-02", d === "b" ? { points: [{ zh: "甲" }] } : {})))) === "a1,b2,c3", "ลบวัน + เพื่อนเลื่อนวันเริ่ม: วันที่ลบไม่กลับมา เว้นแต่เพื่อนใส่ของในวันนั้น");
}
/* 2f (v171): จุดรถส่งรายละเอียดครบให้เพื่อนในทริปเห็น · กรณีแอปรุ่นเก่าตัดเหลือป้ายกลางยังมี stRestorePub คืนให้ */
{
  const priv = { name: "🚕 รถรับส่ง: HOTEL → B", zh: "ZH", en: "EN Hotel", desc: "DRIVER", ll: [104.1234, 30.1234] }, p = Object.assign({ tag: "see", at: "09:00", stay: 15, pub: "🚕 รถรับส่ง", pk: "xa", rsv: "x", rsvPart: "a", bkOn: "2099-01-01", bkAt: "09:00" }, priv), day = { id: "a", no: "1", points: [p], extra: [], after: [Object.assign({}, p)] };
  const out = X.stSafeDay(day), txt = JSON.stringify(out); ok(/HOTEL/.test(txt) && /104\.1234/.test(txt) && out.points[0].name === priv.name && out.points[0].at === "09:00", "v171 จุดรถ: ส่งชื่อจุดรับ-ส่ง ชื่ออังกฤษ โน้ต หมุด ครบให้เพื่อน");
  const stripped = { id: "a", no: "1", points: [{ kind: undefined, tag: "see", pub: "🚕 รถรับส่ง", pk: "xa", name: "🚕 รถรับส่ง", zh: "🚕 รถรับส่ง", at: "09:00" }], extra: [], after: [] };
  const back = X.stReinjectHotels(day, stripped, true).points[0]; ok(Object.keys(priv).every(k => JSON.stringify(back[k]) === JSON.stringify(priv[k])), "v171 จุดรถ: กรณีแอปรุ่นเก่าส่งป้ายกลาง คืนรายละเอียดเดิมได้ครบ");
}
/* 2g v162: วันส่งเฉพาะช่องที่อนุญาต · คำแนะนำจากตัวจัดแผน (aiTips) ไม่ออกจากเครื่อง และไม่หายจากเครื่องตัวเอง */
{
  const d = { id: "a", no: "1", title: "T", sum: "s", city: "chengdu", startTime: "08:00", points: [], extra: [], aiTips: ["ย้ายที่พักไป H"], unknown: "X" }, out = X.stSafeDay(d);
  ok(!/aiTips|"unknown"/.test(JSON.stringify(out)) && out.city === "chengdu" && out.startTime === "08:00" && out.sum === "s", "วัน: ช่องนอก ST_DAY_KEYS (aiTips/unknown) ไม่ถูกส่งให้เพื่อน");
  ok(X.stReinjectHotels(d, JSON.parse(JSON.stringify(out)), false).aiTips[0] === d.aiTips[0], "วัน: คำแนะนำยังอยู่ในเครื่องเจ้าของหลังรับของเพื่อน");
}
/* 2h v165: ย้ายสถานที่ข้ามวัน ขณะที่อีกเครื่องแก้/ย้ายที่เดียวกัน = เหลือใบเดียว */
{
  const P = (zh, x) => Object.assign({ zh, name: zh }, x), T = (...d) => mk(d.map((p, i) => day("abc"[i], "T" + i, { points: p }))), go = (b, l, r, lw) => X.stMerge(b, l, r, { role: "editor", localAt: lw ? 2 : 1, remoteAt: lw ? 1 : 2 }), z = m => m.merged.days.map(d => d.points.map(p => p.zh).join("")).join("|");
  const b = T([P("甲"), P("乙")], [P("丙")], []), pin = { ll: [104.05, 30.65], llAuto: [104.05, 30.65, "name"] };
  for (const lw of [true, false]) {
    let m = go(b, T([P("乙")], [P("甲"), P("丙")], []), T([P("甲", pin), P("乙")], [P("丙")], []), lw); ok(z(m) === "乙|甲丙|" && m.merged.days[1].points[0].ll && m.needPush && m.changedLocal && !m.conflicts.length, "ย้ายวัน + อีกเครื่องเพิ่งปักหมุดให้: ใบเดียวในวันใหม่ หมุดตามไป");
    m = go(b, T([P("甲", { desc: "x" }), P("乙")], [P("丙")], []), T([P("乙")], [P("丙"), P("甲", { stay: 30 })], []), lw); ok(z(m) === "乙|丙甲|" && m.merged.days[1].points[1].desc === "x" && m.merged.days[1].points[1].stay === 30, "อีกเครื่องย้ายวัน + เครื่องนี้แก้โน้ต: ใบเดียว ได้ทั้งสองอย่าง");
    m = go(b, T([P("乙")], [P("丙"), P("甲")], []), T([P("乙")], [P("丙")], [P("甲")]), lw); ok(z(m) === (lw ? "乙|丙甲|" : "乙|丙|甲"), "ย้ายไปคนละวันพร้อมกัน: ใช้ของคนที่ย้ายทีหลัง ไม่ซ้ำสองวัน");
    m = go(b, T([P("乙")], [P("丙"), P("甲")], []), T([P("乙")], [P("甲"), P("丙")], []), lw); ok(z(m).replace(/[丙甲]{2}/, "##") === "乙|##|", "ย้ายไปวันเดียวกันพร้อมกัน: ใบเดียว");
    m = go(b, T([P("乙")], [P("丙"), P("甲")], []), T([P("乙")], [P("丙")], []), lw); ok(z(m) === "乙|丙甲|", "คนหนึ่งย้าย อีกคนลบ: ที่ที่ย้ายยังอยู่");
  }
  { /* ย้ายออกแล้วลบวันเดิม ขณะที่อีกเครื่องแก้วันนั้น: วันกลับมาได้ แต่ใบที่ย้ายไปแล้วไม่กลับมาซ้ำ */
    const D = o => mk(Object.entries(o).map(([id, p]) => day(id, "T" + id, { points: p }))), zz = m => m.merged.days.map(d => d.id + d.points.map(p => p.zh).join("")).join("|"), b0 = D({ a: [P("甲"), P("乙")], b: [P("丙")], c: [] }), A = D({ b: [P("丙")], c: [P("甲")] });
    for (const lw of [true, false]) {
      ok(zz(go(b0, A, D({ a: [P("甲"), P("乙", { desc: "x" })], b: [P("丙")], c: [] }), lw)) === "a乙|b丙|c甲", "ย้ายออก+ลบวัน + อีกเครื่องแก้ที่อื่นในวันนั้น: ไม่ซ้ำ");
      ok(zz(go(b0, A, D({ a: [P("甲", { desc: "n" }), P("乙")], b: [P("丙")], c: [] }), lw)) === "b丙|c甲" , "ย้ายออก+ลบวัน + อีกเครื่องแก้แค่ใบที่ย้าย: วันที่ลบไม่กลับมา");
      ok(zz(go(b0, A, b0, lw)) === "b丙|c甲", "ย้ายออก+ลบวัน อีกเครื่องไม่ได้แก้: ลบตาม");
    }
    const H = x => Object.assign({ kind: "hotel", name: "H", zh: "酒" }, x), hd = h => mk([day("a", "A", { points: [], end: h })]); for (const lw of [true, false]) { const m = go(hd(H()), hd(H({ ll: [104, 30] })), hd(H({ desc: "เช็กอิน 14:00" })), lw), e = m.merged.days[0].end; ok(e.ll && e.desc && !m.conflicts.length, "ปักหมุดที่พัก + อีกเครื่องแก้เวลาในใบ: ได้ทั้งสองอย่าง"); }
    const dt = { done: { "a|甲": 9, "a|乙": 1 } }; X.stMoveTicks(dt, b0.days, D({ a: [P("乙")], b: [P("丙")], c: [P("甲")] }).days); ok(dt.done["c|甲"] === 9 && !dt.done["a|甲"] && dt.done["a|乙"] === 1, "เครื่องหมายไปแล้วตามที่ที่ย้ายวันไป");
  }
  const B2 = T([P("甲"), P("乙")], [P("甲")], []), m = go(B2, T([P("乙")], [P("甲")], [P("甲")]), T([P("甲", { desc: "x" }), P("乙")], [P("甲")], []), true); ok(m.merged.days.flatMap(d => d.points).filter(p => p.zh === "甲").length >= 2, "ที่เดียวกันหลายวันอยู่แล้ว: ไม่เดาว่าย้ายใบไหน ไม่มีของหาย");
  /* สุ่ม: สองเครื่อง สามวัน เพิ่ม ย้าย แก้ ซิงก์สลับกัน ต้องเหลือใบเดียวและจบตรงกัน */
  let seed = 11, dup = 0, lost = 0, diff = 0, dup2 = 0, diff2 = 0; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff, (seed >> 8) % n);
  for (let t = 0; t < 1200; t++) {
    const dz = t >= 400; let nd = 0;   // 400 รอบแรกไม่แตะวัน ที่เหลือเพิ่ม/ลบ/สลับวันไปพร้อมกัน
    let srv = { d: T([P("0"), P("1")], [P("2")], []), at: 1 }, clock = 2, n = 0; const live = new Set(["0", "1", "2"]), C = [0, 1].map(() => ({ base: srv.d, d: JSON.parse(JSON.stringify(srv.d)), at: 0 }));
    const sync = c => { const r = X.stMerge(c.base, c.d, srv.d, { role: "editor", localAt: c.at, remoteAt: srv.at }); c.d = JSON.parse(JSON.stringify(r.merged)); if (r.needPush) srv = { d: JSON.parse(JSON.stringify(r.merged)), at: clock++ }; c.base = JSON.parse(JSON.stringify(r.merged)); c.at = 0; };
    for (let s = 0; s < 16; s++) { const c = C[rnd(2)], D = c.d.days; if (dz && !rnd(5)) { const j = rnd(3); if (!j) D.splice(rnd(D.length + 1), 0, day("x" + t + "_" + nd++, "X", { points: [] })); else if (j === 1 && D.length > 2) D.splice(rnd(D.length), 1); else D.push(D.shift()); c.at = clock++; continue; } const a = D[rnd(D.length)].points, k = rnd(7); if (k < 1) { const id = "n" + t + "_" + n++; a.push(P(id)); live.add(id); c.at = clock++; } else if (k < 4 && a.length) { const p = a.splice(rnd(a.length), 1)[0], d = D[rnd(D.length)].points; d.splice(rnd(d.length + 1), 0, p); c.at = clock++; } else if (k === 4 && a.length) { a[rnd(a.length)].desc = "e" + s; c.at = clock++; } else sync(c); }
    [0, 1, 0, 1].forEach(i => sync(C[i])); const got = srv.d.days.flatMap(d => d.points.map(p => p.zh)); const D2 = new Set(got).size !== got.length, F2 = !X.stSame(C[0].d, C[1].d) || !X.stSame(C[0].d, srv.d); if (dz) { dup2 += D2; diff2 += F2; continue; } dup += D2; diff += F2; live.forEach(id => { if (!got.includes(id)) lost++; });
  }
  ok(!dup2 && !diff2, "สุ่มย้ายข้ามวันพร้อมเพิ่ม/ลบ/สลับวัน 800 รอบ: ไม่ซ้ำ จบตรงกัน (ซ้ำ " + dup2 + " ต่าง " + diff2 + ")");
  ok(!dup && !lost && !diff, "สุ่มย้ายข้ามวันสองเครื่อง 400 รอบ: ไม่ซ้ำ ไม่หาย จบตรงกัน (ซ้ำ " + dup + " หาย " + lost + " ต่าง " + diff + ")");
}
/* 3 รหัสเชิญ */
const code = X.stNewCode(new Uint8Array(20).map((_, i) => i * 7));
ok(X.stCodeOK(code) && code.length === 20, "รหัสเชิญ 20 ตัว ไม่มีตัวอักษรสับสน");
ok(X.stCodeFromHash("#join=" + code) === code && X.stCodeFromHash("#join=short") === "" && X.stCodeFromHash("#x=1") === "", "อ่านรหัสจากลิงก์ #join= ได้ ลิงก์เพี้ยนถูกปฏิเสธ");

/* 4 ปิดแฟล็ก: แอปเดิมไม่เปลี่ยน */
const calls = []; const ctx = { CFG: { sharedTripsOn: false }, cloudOn: () => true, ACCT: { id: "u", name: "x" }, document: { addEventListener() { calls.push("doc"); } }, window: { addEventListener() { calls.push("win"); } }, sb: () => { calls.push("net"); }, acctToken: async () => "t", location: { hash: "#join=" + code }, localStorage: { setItem() { calls.push("ls"); }, getItem: () => null }, history: {}, setInterval() { calls.push("int"); }, setTimeout() { calls.push("to"); }, toast() { }, $: () => null, ALL: { trips: [], active: "" }, save() { }, S: {}, view: "days" };
load(["shared-core.js", "shared.js"], ctx);
const vv = vm.runInContext("({on:stFlag(), card:stCardHTML({id:'t',shared:{role:'owner'}}), tag:stTagHTML({shared:{}}), save:(stOnSave(),1)})", ctx);
ok(vv.on === false && vv.card === "" && vv.tag === "", "แฟล็กปิด: ไม่มีปุ่ม ไม่มีป้ายในการ์ดทริป");
ok(!calls.includes("net") && !calls.includes("int") && !calls.includes("to"), "แฟล็กปิด: ไม่เรียกเครือข่าย ไม่ตั้งเวลา");
const cfg = fs.readFileSync(path.join(root, "config.js"), "utf8");
ok(/sharedTripsOn:\s*true/.test(cfg) && /communityOn:\s*false/.test(cfg), "config.js: แชร์ทริปเปิด (v142 เจ้าของสั่ง) · คอมมูนิตี้ยังปิด");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
ok(/"shared-core\.js"/.test(sw) && /"shared\.js"/.test(sw), "sw.js FILES มีไฟล์ใหม่ (ใช้ออฟไลน์ได้)");

/* v122: ลบ/ออกจากทริปร่วมได้แม้แฟล็กปิดภายหลัง · ไม่ทิ้งวันที่ถูกแทนที่เงียบๆ */
const sjs = fs.readFileSync(path.join(root, "shared.js"), "utf8"), tjs = fs.readFileSync(path.join(root, "trips.js"), "utf8");
ok(tjs.includes('t.shared && typeof stDeleteTrip === "function"') && !tjs.includes("stFlag() && t.shared"), "trips.js: ลบทริปร่วมเรียก stDeleteTrip โดยไม่ขึ้นกับแฟล็ก");
const sdt = (sjs.split("async function stDeleteTrip")[1] || "").split("\n}\n")[0];
ok(sjs.includes("const stCanRemote") && sdt.includes("stCanRemote()") && !sdt.includes("stOn()") && !sdt.includes("stFlag()"), "stDeleteTrip: ตัดสินจากบัญชี/คลาวด์ ไม่ใช่แฟล็ก");
ok(!/sh\.lost\s*=\s*sh\.lost\.slice/.test(sjs) && sjs.includes("data-lx") && sjs.includes("wanla-lost-days.json"), "ไม่ตัดรายการวันที่ถูกแทนที่ทิ้ง + มีปุ่มส่งออกสำรอง");

/* v123: จำลอง localStorage เต็ม: เก็บวันที่แพ้ไม่ได้ = ไม่รวม/ไม่ทับ ไม่เสียรายการ แจ้งผู้ใช้ครั้งเดียว · ปกติบันทึกได้ */
{
  const toasts = []; let full = true, written = 0;
  const c2 = { CFG: { sharedTripsOn: true }, cloudOn: () => true, ACCT: { id: "u", name: "x" }, document: { addEventListener() { } }, window: { addEventListener() { } }, sb: () => { }, acctToken: async () => "t", location: { hash: "" }, localStorage: { setItem() { if (full) throw new Error("QuotaExceededError"); written++; }, getItem: () => null }, history: {}, setInterval() { }, setTimeout() { }, toast: m => toasts.push(m), $: () => null, KEY2: "k", save() { }, S: {}, view: "days" };
  c2.ALL = { trips: [], active: "" }; load(["shared-core.js", "shared.js"], c2);
  const t = { id: "t", shared: { lost: [{ at: 1, dayId: "old" }] } }, cf = [{ id: "a", lost: { no: "1", title: "A" }, lostFrom: "remote" }];
  c2.t = t; c2.cf = cf;
  const r1 = vm.runInContext("stLose(t, cf)", c2), r1b = vm.runInContext("stLose(t, cf)", c2);
  ok(r1 === false && r1b === false && t.shared.lost.length === 1 && t.shared.lost[0].dayId === "old", "ที่เก็บเต็ม: stLose คืน false และไม่เหลือรายการค้างในหน่วยความจำ (ไม่รวม/ไม่ทับ)");
  ok(toasts.length === 1 && /เต็ม/.test(toasts[0]), "ที่เก็บเต็ม: แจ้งผู้ใช้ชัดเจนครั้งเดียว");
  full = false; const r2 = vm.runInContext("stLose(t, cf)", c2);
  ok(r2 === true && t.shared.lost.length === 2 && written === 1 && t.shared.lostBlocked === false, "บันทึกได้แล้ว: เก็บวันที่แพ้ลงเครื่องก่อน แล้วรวมต่อได้");
  ok(sjs.includes("res.conflicts.length && !stLose(t, res.conflicts)") && sjs.indexOf("!stLose(t, res.conflicts)") < sjs.indexOf("stApply(t, res.merged, crew0"), "stSyncTrip: เก็บสำรองไม่ได้ = หยุดก่อน stApply/stPush");
}

/* 6 (v124) รายการจอง: ข้อมูลส่วนตัว ต้องไม่ออกจากเครื่อง — ไม่เข้าทริปร่วม ไม่เข้าซิงก์บัญชี ไม่เข้าคอมมูนิตี้ */
{
  const R = load(["rsv-core.js"], {});
  const Y = vm.runInContext("({RSV_TYPES,RSV_TYPE_ORDER,rsvSort,rsvSoon,rsvText,rsvTextAll,rsvTitle,rsvValid,rsvClean,rsvDaysTo})", R);
  const SECRET = "PNR-SECRET-9Z", PHONE = "+86 138 0000 0000";
  const items = [
    { id: "3", type: "hotel", title: "โรงแรม X", date: "2027-01-02", time: "14:00", code: SECRET, phone: PHONE, freeCancel: "2027-01-01", status: "ok" },
    { id: "1", type: "flight", no: "TG614", from: "BKK", to: "CTU", date: "2027-01-01", time: "09:40", endTime: "13:55", code: SECRET, bag: "20 กก.", status: "ok" },
    { id: "2", type: "transfer", title: "รถรับ", pickup: "สนามบิน", date: "2027-01-01", time: "15:00", driver: "คุณ A", phone: PHONE, status: "wait" },
    { id: "4", type: "ticket", title: "ตั๋ว", status: "ok" },
    { id: "5", type: "doc", kind: "eSIM", date: "2027-01-01", status: "cancel" }
  ];
  ok(Y.RSV_TYPE_ORDER.length === 7 && Y.RSV_TYPE_ORDER.every(t => Y.RSV_TYPES[t]), "รายการจอง: ครบ 7 ประเภท (ไฟลต์ ที่พัก รถรับส่ง รถไฟ/บัส ตั๋ว ประกัน/วีซ่า/eSIM บันทึกอื่น)");
  ok(Y.rsvSort(items).map(i => i.id).join() === "1,2,5,3,4", "รายการจอง: เรียงตามวัน+เวลา (ไม่มีเวลาไว้ท้ายวัน ไม่มีวันที่ไว้ท้ายสุด)");
  const soon = Y.rsvSoon(items, "2027-01-01", 3);
  ok(soon.some(s => s.it.id === "1" && s.kind === "day" && s.left === 0) && soon.some(s => s.it.id === "3" && s.kind === "checkin" && s.left === 1) && soon.some(s => s.it.id === "3" && s.kind === "cancel" && s.left === 0), "รายการจอง: เตือนใกล้ถึง/เช็กอิน/ยกเลิกฟรีใกล้หมดเขต");
  ok(!soon.some(s => s.it.id === "5"), "รายการจอง: รายการที่ยกเลิกแล้วไม่เตือน");
  ok(Y.rsvDaysTo("2027-03-01", "2027-02-27") === 2 && Y.rsvDaysTo("2027-01-01", "2026-12-31") === 1, "รายการจอง: นับจำนวนวันข้ามเดือน/ปีถูก");
  ok(Y.rsvText(items[1]).includes("TG614 · BKK → CTU") && Y.rsvText(items[1]).includes(SECRET) && Y.rsvTextAll(items).split("\n\n").length === 5, "รายการจอง: คัดลอกเป็นข้อความได้ครบ (ผู้ใช้วางเอง)");
  ok(!Y.rsvValid({ type: "hotel" }) && Y.rsvValid({ type: "flight", no: "TG1" }) && !Y.rsvValid({ type: "zzz", title: "x" }), "รายการจอง: ตรวจว่ากรอกพอบันทึก");
  ok(Y.rsvClean([{ type: "hotel", title: "ok", evil: "x", code: 5 }, { type: "bad" }, null]).length === 1 && !("evil" in Y.rsvClean([{ type: "hotel", title: "a", evil: 1 }])[0]), "รายการจอง: อ่านกลับจากเครื่องแล้วตัดฟิลด์แปลก/ชนิดไม่รู้จัก");
  /* v171: รายการจองเข้า payload ทริปร่วมเมื่อเปิดหมวด rsv (ค่าเริ่มต้น) · ไม่ส่งเมื่อปิดหมวด rsv · ไม่เข้าคอมมูนิตี้ */
  const trip = { id: "t", name: "T", start: "2027-01-01", city: "chengdu", data: { days: [day("a", "A")], bookings: [], flights: [], expenses: [], notes: {}, rsv: items, reservations: items } };
  const pjOn = JSON.stringify(X.stPayload(trip));
  ok(pjOn.includes(SECRET) && pjOn.includes(PHONE), "v171 รายการจอง: ค่าเริ่มต้นเข้าข้อมูลทริปร่วมครบ");
  const pjOff = JSON.stringify(X.stPayload(trip, { v: 2, rsv: false, ins: false, expenses: false, notes: false, emg: false }));
  ok(!pjOff.includes(SECRET) && !pjOff.includes(PHONE), "v171 รายการจอง: ปิดหมวด rsv แล้วไม่ส่งเข้าข้อมูลทริปร่วม");
  /* ที่เก็บ: คนละคีย์กับทริป และไฟล์ rsv.js/rsv-core.js ยังไม่มีโค้ดส่งข้อมูลออก/ไม่เขียนลง ALL หรือ S (sync bridge อยู่ใน rsv-plan.js) */
  const rs = fs.readFileSync(path.join(root, "rsv.js"), "utf8") + fs.readFileSync(path.join(root, "rsv-core.js"), "utf8");
  ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|\bsb\s*\(|cloudSync|\bsave\s*\(\)|\bALL\b|\bS\.\w+\s*=/.test(rs.replace(/\/\*[\s\S]*?\*\//g, "")), "รายการจอง: โค้ด rsv.js/rsv-core.js ไม่มี fetch/ซิงก์/เขียนลง ALL หรือ S");
  ok(/RSV_KEY = "cd-rsv-v1"/.test(rs) && !/cd-trips-v1/.test(rs), "รายการจอง: เก็บใน localStorage คีย์แยก cd-rsv-v1 (ไม่ใช่ที่เก็บทริป)");
  const acc = fs.readFileSync(path.join(root, "accounts.js"), "utf8"); ok(acc.includes('"cd-rsv-v1:u:"'), "รายการจอง: ลบบัญชีแล้วลบรายการจองในเครื่องด้วย");
  ok(!/rsv|cd-rsv/i.test(fs.readFileSync(path.join(root, "community-core.js"), "utf8")), "รายการจอง: คอมมูนิตี้ (สาธารณะ) ไม่อ้างถึงรายการจอง");
}

/* 7 (v171) แชร์ครบทุกหมวดในทริปร่วม: โรงแรม/เลขใบจอง/เที่ยวบิน(PNR)/ประกัน/เบอร์โทร/รถรับส่ง — ส่งและรับครบ · ปิดแยกหมวดได้ · viewer อ่านอย่างเดียว · รวม 3 ทาง + คัดกรอง + เพดาน 880KB */
{
  const PNR = "PNRZ9K2", TKT = "7812345678901", PH = "+66 81 234 5678", FN = "MU5301", POL = "POL-777";
  const allVals = [PNR, TKT, PH, FN, POL];
  const air = { kind: "air", code: "PVG", name: "Pudong", zh: "浦东", leg: "flight", legText: FN + " · BKK → PVG", desc: "ถึง 10:00" };
  const hot = { kind: "hotel", name: "โรงแรม", zh: "酒店", desc: "รหัสจอง " + PNR + " · " + PH };
  const myDay = day("a", "A", { points: [air, { zh: "ร้านอาหาร", name: "ร้าน" }], start: Object.assign({}, hot), after: [Object.assign({}, hot, { zh: "酒店2" })] });
  const rsvItem = { id: "r1", type: "hotel", title: "โรงแรม", code: PNR, phone: PH, status: "ok", date: "2027-01-01", endDate: "2027-01-03" };
  const insItem = { company: "InsCo", plan: "Gold", policy: POL, phone: PH, start: "2027-01-01", end: "2027-01-05", note: "SOS" };
  const mine = { name: "T", start: "2027-01-01", city: "shanghai", data: { days: [myDay], bookings: [{ d: "1 ม.ค.", t: "🚄 G1 · รหัส " + PNR + " ตั๋ว " + TKT }], flights: [{ id: "f1", no: FN, pnr: PNR, date: "2027-01-01", from: "BKK", to: "PVG", phone: PH }], expenses: [{ id: "e1", amt: 5 }], notes: { a: "ok" }, checks: {}, emg: PH, rsv: [rsvItem], ins: insItem } };
  /* push: ค่าเริ่มต้นแชร์ทุกหมวด (v:2) */
  const pushObj = X.stPayload(mine);
  const push = JSON.stringify(pushObj);
  ok(pushObj.v === 2 && allVals.every(x => push.includes(x)) && push.includes("BKK → PVG") && push.includes("ร้านอาหาร"), "v171 push: ส่งโรงแรม/PNR/เลขตั๋ว/เบอร์/เลขเที่ยวบิน/ประกัน ครบเป็นค่าเริ่มต้น");
  /* merge & clean: เซิร์ฟเวอร์ส่งข้อมูลครบ → คงครบ · viewer รับได้แต่ needPush=false */
  const clean = X.stCleanRemote(pushObj), cj = JSON.stringify(clean);
  ok(clean.v === 2 && allVals.every(x => cj.includes(x)) && clean.expenses[0].amt === 5, "v171 รับจากเซิร์ฟเวอร์: stCleanRemote คงทุกหมวดครบ");
  const rm = X.stMerge(mk([day("a", "A")]), pushObj, clean, { role: "editor", localAt: 2, remoteAt: 1 });
  ok(allVals.every(x => JSON.stringify(rm.merged).includes(x)) && rm.merged.rsv[0].code === PNR && rm.merged.ins.policy === POL, "v171 merge: ผลรวมคงข้อมูลทุกหมวดครบ");
  const vm2 = X.stMerge(mk([day("a", "A")]), mk([day("a", "A")]), clean, { role: "viewer", localAt: 9, remoteAt: 2 });
  ok(vm2.needPush === false && vm2.merged.rsv[0].code === PNR && vm2.merged.ins.policy === POL && vm2.merged.bookings.length === 1 && vm2.merged.flights.length === 1, "v171 viewer: รับข้อมูลครบทุกหมวดแต่ needPush=false");
  const other = X.stMerge(mk([day("a", "A")]), mk([day("a", "A")]), clean, { role: "editor", localAt: 1, remoteAt: 2 });
  ok(other.merged.rsv[0].code === PNR && other.merged.ins.policy === POL, "v171 editor: เครื่องเพื่อนได้รับ rsv/ins/bookings/flights ครบ");
  /* stPayload ไม่แก้ต้นฉบับในเครื่อง */
  ok(JSON.stringify(mine.data.bookings).includes(PNR) && JSON.stringify(mine.data.flights).includes(PNR) && myDay.points[0].legText.startsWith(FN), "stPayload ไม่แก้ข้อมูลต้นฉบับในเครื่อง (สำเนาเท่านั้น)");
  /* stCleanRemote + stRsvClean + stInsClean + stTrimPayload */
  const dirtyRsv = [{ id: "ok1", type: "hotel", title: "H\u0000\u0007ok", code: "C1", evil: "drop", status: "weird" }, { id: "ok1", type: "hotel", title: "dup" }, { id: "b1", type: "unknown", title: "bad" }, null];
  const clR = X.stCleanRemote({ v: 2, rsv: dirtyRsv, ins: { company: "C", policy: "P", phone: "+66 (81) abc<script>", start: "2027-02-31", end: "2027-01-05", photo: "data:image/svg+xml;base64,AAAA" } });
  ok(clR.rsv.length === 1 && !("evil" in clR.rsv[0]) && clR.rsv[0].status === "ok" && !/[\u0000-\u0008]/.test(clR.rsv[0].title), "v171 stRsvClean: ตัดฟิลด์แปลก ชนิดไม่รู้จัก id ซ้ำ และอักขระควบคุม");
  ok(clR.ins.start === "" && clR.ins.end === "2027-01-05" && !/[a-z<>]/i.test(clR.ins.phone) && !clR.ins.photo, "v171 stInsClean: ตัดวันที่ผิด เบอร์แปลก และรูปที่ไม่ใช่ JPEG");
  const manyRsv = Array.from({ length: 220 }, (_, i) => ({ id: "r" + i, type: "note", title: "n" + i }));
  ok(X.stCleanRemote({ v: 2, rsv: manyRsv }).rsv.length === 200, "v171 stRsvClean: จำกัดไม่เกิน 200 รายการ");
  const bigPhoto = "data:image/jpeg;base64," + "A".repeat(400000);
  ok(!X.stCleanRemote({ v: 2, ins: { company: "C", photo: bigPhoto } }).ins.photo, "v171 stInsClean: ตัดรูปประกันใหญ่เกิน 380KB");
  const tinyJpg = "data:image/jpeg;base64," + "A".repeat(300000);
  const okSmall = X.stPayload({ name: "T", data: { days: [day("a", "A")], ins: { company: "C", photo: tinyJpg } } });
  ok(okSmall.ins && okSmall.ins.photo === tinyJpg, "v171 stTrimPayload: ขนาดไม่เกิน 880KB คงรูปประกันไว้");
  const bigDays = [day("a", "A", { sum: "ก".repeat(210000) })];
  const trimmed = X.stPayload({ name: "T", data: { days: bigDays, ins: { company: "C", policy: "KEEP", photo: tinyJpg } } });
  ok(trimmed.ins && !trimmed.ins.photo && trimmed.ins.photoTrim === 1 && trimmed.ins.policy === "KEEP", "v171 stTrimPayload: เกิน 880KB ตัดเฉพาะรูปประกัน ติดธง photoTrim เก็บเลขกรมธรรม์ครบ");
  /* 3-way merge: rsv, ins, legacy v0 hotel protection */
  const b3 = { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A", { start: { kind: "hotel", zh: "H1", name: "H1" } })], rsv: [{ id: "1", type: "hotel", title: "H1", code: "C1", status: "ok" }, { id: "2", type: "note", title: "DelMe", status: "ok" }], ins: { company: "A", policy: "P1" } };
  const l3 = JSON.parse(JSON.stringify(b3)), r3 = JSON.parse(JSON.stringify(b3));
  l3.rsv[0].code = "C1-L"; l3.rsv.push({ id: "3", type: "note", title: "L-new", status: "ok" });
  r3.rsv[0].note = "R-note"; r3.rsv = r3.rsv.filter(x => x.id !== "2"); r3.rsv.push({ id: "4", type: "note", title: "R-new", status: "ok" });
  l3.ins.note = "L-ins"; r3.ins.phone = "02-111";
  const m3 = X.stMerge(b3, l3, r3, { role: "editor", localAt: 2, remoteAt: 1 }).merged;
  ok(m3.rsv.length === 3 && m3.rsv.find(x => x.id === "1").code === "C1-L" && m3.rsv.find(x => x.id === "1").note === "R-note" && !m3.rsv.some(x => x.id === "2") && m3.rsv.some(x => x.id === "3") && m3.rsv.some(x => x.id === "4"), "v171 3-way rsv: เพิ่ม/แก้คนละช่อง/ลบพร้อมกัน ไม่หายไม่ซ้ำ");
  ok(m3.ins.note === "L-ins" && m3.ins.phone === "02-111" && m3.ins.policy === "P1", "v171 3-way ins: แก้คนละช่องรวมครบ");
  const rClr = JSON.parse(JSON.stringify(b3)); rClr.ins = null;
  ok(X.stMerge(b3, JSON.parse(JSON.stringify(b3)), rClr, { role: "editor", localAt: 1, remoteAt: 2 }).merged.ins === null, "v171 3-way ins: อีกฝั่งล้างประกัน = null ตาม");
  const bNoIns = { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A")] };
  ok(X.stMerge(bNoIns, { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A")], ins: null }, { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A")], ins: { company: "Real", policy: "P9" } }, { role: "editor", localAt: 9, remoteAt: 1 }).merged.ins.policy === "P9", "v171 3-way ins: base ไม่มี ins → ข้อมูลประกันจริงชนะ null");
  const mExpBase = { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A")], expenses: [{ n: "B", amt: 2 }, { n: "A", amt: 1 }] };
  const mExpRem = { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A")], expenses: [{ n: "A", amt: 1 }, { n: "C", amt: 3 }, { n: "B", amt: 2 }] };
  const mExpIdle = X.stMerge(mExpBase, JSON.parse(JSON.stringify(mExpBase)), mExpRem, { role: "editor", localAt: 9, remoteAt: 1 });
  ok(!mExpIdle.needPush && JSON.stringify(mExpIdle.merged.expenses) === JSON.stringify(mExpRem.expenses), "v171 stMergeArr: เครื่องที่ไม่ได้แก้ไม่สลับลำดับ expenses ส่งวนไม่จบ");
  const mTrimKeep = X.stMerge(b3, { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A")], ins: { company: "C", policy: "P", photo: tinyJpg } }, { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A")], ins: { company: "C", policy: "P", photoTrim: 1 } }, { role: "editor", localAt: 1, remoteAt: 2 });
  ok(mTrimKeep.merged.ins && mTrimKeep.merged.ins.photo === tinyJpg && !mTrimKeep.merged.ins.photoTrim, "v171 ins photoTrim: รวมกับฝั่งที่ยังถือรูป (ไม่เกิน 880KB) แล้วรูปไม่หาย");
  const remV0 = { v: 0, meta: { name: "T" }, days: [day("a", "A")] };
  const edV0 = X.stPayload(mine, { v: 0, rsv: false, ins: false, expenses: false, notes: false, emg: false });
  ok(!("v" in edV0) && !("share" in edV0) && !("rsv" in edV0) && !("ins" in edV0) && !edV0.days[0].start, "v171 legacy v0 editor: ไม่ประทับ v:2 ทับทริปรุ่นเก่าก่อนเจ้าของอัปเกรด");
  const mV0 = X.stMerge({ v: 0, meta: { name: "T" }, days: [day("a", "A")] }, l3, remV0, { role: "owner", localAt: 2, remoteAt: 1 });
  ok(mV0.merged.v === 2 && mV0.merged.days[0].start && mV0.merged.days[0].start.zh === "H1", "v171 legacy v0: เซิร์ฟเวอร์รุ่นเก่าไม่มีโรงแรม เจ้าของอัปเกรดเป็น v:2 และไม่ลบโรงแรมของเครื่อง");
  const mV0Keep = X.stMerge(b3, b3, remV0, { role: "owner", localAt: 1, remoteAt: 2 });
  ok(mV0Keep.merged.v === 2 && mV0Keep.merged.rsv && mV0Keep.merged.rsv.length === 2 && mV0Keep.merged.ins && mV0Keep.merged.ins.policy === "P1", "v171 legacy v0 overwrite: ทริป v2 ไม่เสีย rsv/ins เมื่อเครื่อง v170 เขียนทับชั่วคราว");
  const remV2NoHo = { v: 2, share: X.stShareOf(null), meta: { name: "T" }, days: [day("a", "A")] };
  const mV2Del = X.stMerge(b3, JSON.parse(JSON.stringify(b3)), remV2NoHo, { role: "editor", localAt: 1, remoteAt: 2 });
  ok(!mV2Del.merged.days[0].start, "v171 v2: เพื่อนลบโรงแรมจริง ไม่คืนชีพเป็นซอมบี้");
  /* Regression: owner disabled categories on v:2 trip, cached v170 editor overwrote remote with v:0 (no share) → v171 editor keeps disabled flags */
  const bOff = { v: 2, share: { v: 2, rsv: true, ins: false, expenses: false, notes: true, emg: false }, meta: { name: "T" }, days: [day("a", "A")], rsv: [{ id: "1", type: "hotel", title: "H1", code: "C1", status: "ok" }] };
  const mV0Off = X.stMerge(bOff, JSON.parse(JSON.stringify(bOff)), remV0, { role: "editor", localAt: 1, remoteAt: 2 });
  ok(mV0Off.merged.v === 2 && mV0Off.merged.share.ins === false && mV0Off.merged.share.expenses === false && mV0Off.merged.share.emg === false && mV0Off.merged.ins === undefined && mV0Off.merged.rsv && mV0Off.merged.rsv.length === 1, "v171 legacy v0 overwrite (editor): คงหมวดที่เจ้าของปิดไว้ (ins/expenses/emg=false)");
  /* Regression: stRsvClean validates ISO dates and sanitizes phone chars */
  const clR2 = X.stCleanRemote({ v: 2, rsv: [{ id: "d1", type: "hotel", title: "H", date: "2027-02-30", endDate: "not-a-date", freeCancel: "2027-01-10", phone: "+66 (2) 123-4567 <x>abc" + "9".repeat(40) }] });
  ok(clR2.rsv.length === 1 && clR2.rsv[0].date === "" && clR2.rsv[0].endDate === "" && clR2.rsv[0].freeCancel === "2027-01-10" && !/[a-z<>]/i.test(clR2.rsv[0].phone) && clR2.rsv[0].phone.length === 30, "v171 stRsvClean: ตรวจวันที่ ISO และกรองเบอร์โทร ≤30 ตัวอักษร");
  /* Regression: v170->v171 rescue migration keeps local bookings over [] / unions both / rescues guest / respects deliberate clear after migration */
  {
    const st = {}, ls = { getItem: k => (k in st ? st[k] : null), setItem: (k, v) => { st[k] = String(v); }, removeItem: k => { delete st[k]; } };
    const ctx = { document: { addEventListener() { } }, localStorage: ls, acctKey: k => k + ":u:me", ACCT: { id: "me" }, GUEST_KEY: "cd-trips-v1", RSV_KEY: "cd-rsv-v1", ALL: { active: "t1", trips: [{ id: "t1", data: { days: [], rsv: [] } }, { id: "t2", data: { days: [], rsv: [{ id: "a", type: "hotel", title: "A", status: "ok" }] } }, { id: "tg", data: { days: [], rsv: [] } }] }, rsvSave: () => true, save: () => { }, stStable: X.stStable, console, JSON, Object, Array, String, Number, Set, Date, Math, isFinite };
    vm.createContext(ctx);
    vm.runInContext(fs.readFileSync(path.join(root, "rsv-core.js"), "utf8"), ctx);
    vm.runInContext(fs.readFileSync(path.join(root, "rsv.js"), "utf8"), ctx);
    const rp = fs.readFileSync(path.join(root, "rsv-plan.js"), "utf8");
    const mStart = rp.indexOf("const rpStable ="), mEnd = rp.indexOf("function insMirrorToTrip");
    vm.runInContext(rp.slice(mStart, mEnd), ctx);
    st["cd-rsv-v1:u:me"] = JSON.stringify({ t1: [{ id: "loc1", type: "hotel", title: "SavedOnV170", code: "OLD-1", status: "ok" }], t2: [{ id: "b", type: "note", title: "LocalB", status: "ok" }] });
    st["cd-trips-v1"] = JSON.stringify({ trips: [{ id: "tg" }] });
    st["cd-rsv-v1"] = JSON.stringify({ tg: [{ id: "g1", type: "hotel", title: "GuestHotel", code: "G-99", status: "ok" }] });
    const h1 = vm.runInContext("rsvHydrateAll()", ctx);
    ok(h1.saved && ctx.ALL.trips[0].data.rsv.length === 1 && ctx.ALL.trips[0].data.rsv[0].code === "OLD-1", "v171 rescue: ดึงการจองเดิมในเครื่องกลับแม้ทริปมี rsv: []");
    ok(ctx.ALL.trips[1].data.rsv.length === 2 && ctx.ALL.trips[1].data.rsv.some(x => x.id === "a") && ctx.ALL.trips[1].data.rsv.some(x => x.id === "b"), "v171 rescue: รวมรายการจองจากเครื่องและคลาวด์ไม่ทับกัน");
    ok(ctx.ALL.trips[2].data.rsv.length === 1 && ctx.ALL.trips[2].data.rsv[0].code === "G-99", "v171 rescue: ดึงการจองก่อนล็อกอินของทริปเดียวกันกลับมาได้");
    ctx.ALL.trips[0].data.rsv = [];
    vm.runInContext("rsvHydrateAll()", ctx);
    ok(JSON.parse(st["cd-rsv-v1:u:me"]).t1.length === 0, "v171 rescue: หลังย้ายครั้งแรกแล้ว การลบเหลือ [] ทำงานปกติ");
  }
  /* Regression: cloudMix null vs real insurance object */
  {
    const ajs = fs.readFileSync(path.join(root, "accounts.js"), "utf8");
    const mx = /function cloudMix\(l, c, b\) \{[\s\S]*?\n\}/.exec(ajs);
    const stable = v => v === undefined ? "__u" : JSON.stringify(v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
    const fn = new Function("stStable", (mx ? mx[0] : "") + "\nreturn cloudMix;")(stable);
    const insObj = { company: "InsCo", policy: "P1" };
    ok(fn(null, insObj, undefined)?.policy === "P1" && fn(null, insObj, null)?.policy === "P1" && fn(null, insObj, insObj) === null, "v171 cloudMix: null ไม่ทับประกันจริงเมื่อไม่มี base แต่ยังลบได้เมื่อมี base");
  }
  ok(sjs.includes("stCleanRemote(") && !/\.hotels\b/.test(sjs), "shared.js: ใช้ stCleanRemote ตอนรับ และไม่มีสวิตช์โรงแรมเหลือ");
  ok(Object.values(X.ST_CAT_FIELD).includes("rsv") && Object.values(X.ST_CAT_FIELD).includes("ins"), "v171 ST_CAT_FIELD มีหมวด rsv และ ins");
}

/* 8 (v127) ลบทริป = ลบรายการจองของทริปนั้นในเครื่องด้วย + เตือนก่อน (ไม่ลบของทริปอื่น/บัญชีอื่น) */
{
  const store = {}; const asked = [];
  const ctx = { document: { addEventListener() { } }, localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } }, acctKey: k => k + ":u:me", toast() { }, activeTrip: () => ({ id: "t1" }), askYes: async m => { asked.push(m); return ctx.__yes; }, __yes: true };
  load(["rsv-core.js", "rsv.js"], ctx);
  const item = n => ({ id: "r" + n, type: "hotel", title: "ที่พัก " + n, status: "ok" });
  store["cd-rsv-v1:u:me"] = JSON.stringify({ t1: [item(1), item(2)], t2: [item(3)] });
  store["cd-rsv-v1:u:other"] = JSON.stringify({ t1: [item(9)] });
  vm.runInContext("rsvDropTrip('t1')", ctx);
  const mine = JSON.parse(store["cd-rsv-v1:u:me"]);
  ok(!("t1" in mine) && mine.t2 && mine.t2.length === 1, "rsvDropTrip: ลบรายการจองของทริปที่ลบ ทริปอื่นยังอยู่");
  ok(JSON.parse(store["cd-rsv-v1:u:other"]).t1.length === 1, "rsvDropTrip: ไม่แตะรายการจองของบัญชีอื่น");
  vm.runInContext("rsvDropTrip('nope'); rsvDropTrip('t1')", ctx);
  ok(JSON.parse(store["cd-rsv-v1:u:me"]).t2.length === 1, "rsvDropTrip: ทริปที่ไม่มีรายการ/ลบซ้ำ ไม่พัง");
  /* v128: เขียน storage ไม่สำเร็จ → rsvDropTrip คืน false และ dropTrip ไม่ลบทริป ไม่ทิ้งรหัสจองค้าง */
  {
    const before = JSON.stringify({ t1: [item(1), item(2)], t2: [item(3)] });
    store["cd-rsv-v1:u:me"] = before;
    const realSet = ctx.localStorage.setItem; ctx.localStorage.setItem = () => { throw new Error("QuotaExceededError"); };
    ok(vm.runInContext("rsvDropTrip('t1')", ctx) === false, "storage เต็ม: rsvDropTrip คืน false (ไม่กลืนเงียบ)");
    ok(store["cd-rsv-v1:u:me"] === before, "storage เต็ม: ข้อมูลจองเดิมไม่เปลี่ยน");
    store["cd-rsv-v1:u:me"] = "{broken"; ok(vm.runInContext("rsvDropTrip('t1')", ctx) === false, "ข้อมูลจองอ่านไม่ออก: ไม่ถือว่าลบแล้ว (false)");
    ctx.localStorage.setItem = () => { }; store["cd-rsv-v1:u:me"] = before;
    ok(vm.runInContext("rsvDropTrip('t1')", ctx) === false, "เขียนไม่ติด: อ่านกลับยังเจอ = false");
    ctx.localStorage.setItem = realSet;
    ok(vm.runInContext("rsvDropTrip('t1')", ctx) === true && !("t1" in JSON.parse(store["cd-rsv-v1:u:me"])), "storage ปกติ: ลบสำเร็จ คืน true");
    store["cd-rsv-v1:u:me"] = before;
    /* dropTrip จริงจาก trips.js: ลบจองไม่ได้ = ทริปยังอยู่ ไม่เรียก save */
    const m = /function dropTrip\(id\) \{[\s\S]*?\n\}\n/.exec(fs.readFileSync(path.join(root, "trips.js"), "utf8")); ok(!!m, "พบ dropTrip ใน trips.js");
    const c2 = { ALL: { trips: [{ id: "t1" }, { id: "t2" }], active: "t1" }, rsvDropTrip: () => false, toasts: [], saved: 0, toast(x) { c2.toasts.push(x); }, save() { c2.saved++; }, renderAll() { }, renderTrips() { }, show() { }, hasTrips: () => true, normalize: x => x, activeTrip: () => ({ data: {} }), cur: 0, editing: false, S: null };
    vm.createContext(c2); vm.runInContext(m[0], c2);
    const r1 = vm.runInContext("dropTrip('t1')", c2);
    ok(r1 === false && c2.ALL.trips.length === 2 && c2.saved === 0 && c2.toasts.length === 1, "dropTrip: ลบจองไม่สำเร็จ → ไม่ลบทริป ไม่บันทึก แจ้งผู้ใช้");
    c2.rsvDropTrip = () => true; const r2 = vm.runInContext("dropTrip('t1')", c2);
    ok(r2 === true && c2.ALL.trips.length === 1 && c2.saved === 1, "dropTrip: ลบจองสำเร็จ → ลบทริปตามปกติ");
    ok(/rsvDropTrip\(t\.id\)\)[^\n]*\n[\s\S]{0,260}if \(owner\) await stReq/.test(sjs), "stDeleteTrip (ออนไลน์): ลบจองก่อนยิงลบบนเซิร์ฟเวอร์");
  }
  (async () => {
    store["cd-rsv-v1:u:me"] = JSON.stringify({ t1: [item(1), item(2)], t2: [] });
    let r1 = await vm.runInContext("rsvAskDrop('t1')", ctx);
    ok(asked.length === 1 && /2 รายการ/.test(asked[0]) && r1 === true, "rsvAskDrop: ทริปที่มีรายการจอง = เตือนพร้อมจำนวน");
    ctx.__yes = false; const r2 = await vm.runInContext("rsvAskDrop('t1')", ctx);
    ok(r2 === false, "rsvAskDrop: ผู้ใช้กดยกเลิก = ไม่ลบ");
    const n = asked.length; const r3 = await vm.runInContext("rsvAskDrop('t2')", ctx);
    ok(r3 === true && asked.length === n, "rsvAskDrop: ทริปไม่มีรายการจอง = ไม่ถามเพิ่ม");
    if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
  })();
  const tjs = fs.readFileSync(path.join(root, "trips.js"), "utf8");
  ok(/function dropTrip[\s\S]{0,900}rsvDropTrip\(id\)/.test(tjs), "trips.js: dropTrip เรียก rsvDropTrip");
  ok(/stDeleteTrip[\s\S]{0,1200}rsvAskDrop/.test(sjs), "shared.js: ลบ/ออกจากทริปร่วมเตือนรายการจองด้วย");
}
/* v171: stSafeDay คงเลขเที่ยวบินทั้งสองเที่ยว · stReinjectHotels ยังคืนเลขเที่ยวบินได้กรณีแอปรุ่นเก่าตัดเหลือเส้นทางอย่างเดียว */
{
  const locDay = { id: "d1", points: [{ name: "BKK", kind: "air", code: "TFU", legText: "CA456 · BKK → TFU" }, { name: "BKK2", kind: "air", code: "TFU", legText: "3U3936 · BKK → TFU" }] };
  const remDay = X.stSafeDay(locDay);
  ok(remDay.points[0].legText === "CA456 · BKK → TFU" && remDay.points[1].legText === "3U3936 · BKK → TFU", "v171: stSafeDay คงเลขเที่ยวบินทั้งสองเที่ยว");
  const strippedDay = { id: "d1", points: [{ name: "BKK", kind: "air", code: "TFU", legText: "BKK → TFU" }, { name: "BKK2", kind: "air", code: "TFU", legText: "BKK → TFU" }] };
  const outDay = X.stReinjectHotels(locDay, strippedDay);
  ok(outDay.points[0].legText === "CA456 · BKK → TFU" && outDay.points[1].legText === "3U3936 · BKK → TFU", "v171: stReinjectHotels คืนเลขเที่ยวบิน 2 เที่ยวเส้นทางเดียวกันตามลำดับกรณีได้รับจากรุ่นเก่า");
}

if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
/* v142: เปิดใช้จริง · สร้างทริปร่วมต้องไม่ขอแถวกลับ (RLS ปฏิเสธ INSERT ... RETURNING) · ยังไม่รัน SQL = ข้อความชัด */
ok(!/"\/rest\/v1\/shared_trips", \{ method: "POST", headers/.test(sjs) && /"\/rest\/v1\/shared_trips", \{ method: "POST", body/.test(sjs), "สร้างทริปร่วม: ไม่ใช้ Prefer return=representation");
{
  const f = new Function(/^const stErr = [^\n]*/m.exec(sjs)[0] + "\nreturn stErr;")();
  ok(/ยังไม่เปิดที่เซิร์ฟเวอร์/.test(f({ status: 404, code: "PGRST205", message: "Could not find the table 'public.shared_trips' in the schema cache" })) && /ยังไม่เปิดที่เซิร์ฟเวอร์/.test(f({ code: "PGRST202", message: "x" })) && /เชื่อมต่อเซิร์ฟเวอร์ไม่ได้/.test(f({ net: true })) && /ทำรายการไม่สำเร็จ/.test(f({ message: "other" })), "ยังไม่รัน SQL: แจ้งว่าเซิร์ฟเวอร์ยังไม่เปิด");
}
console.log("shared-trips checks passed");
