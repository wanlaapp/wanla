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

/* 2 หมวดส่วนตัวไม่ถูกส่งเมื่อปิด */
const trip = { name: "T", start: "2027-01-01", city: "chengdu", data: { days: [day("a", "A", { start: { kind: "hotel", zh: "酒店", name: "โรงแรม" }, after: [{ kind: "hotel", zh: "酒店2" }, { zh: "ร้าน" }] })], notes: { a: "โน้ตลับ" }, expenses: [{ amt: 99999 }], bookings: [{ ref: "ABC123" }], flights: [{ no: "CA421" }], checks: { x: 1 }, emg: "081-SECRET", shows: [{ n: "show" }] } };
const off = X.stPayload(trip, {}), offStr = JSON.stringify(off);
ok(!/โน้ตลับ|99999|ABC123|CA421|081-SECRET|酒店/.test(offStr), "ปิดทุกหมวด: ไม่มีใบจอง เที่ยวบิน โรงแรม ค่าใช้จ่าย โน้ต อยู่ในข้อมูลที่ส่ง");
ok(off.days[0].after.length === 1 && off.days[0].after[0].zh === "ร้าน", "ตัดเฉพาะโรงแรม จุดอื่นในวันยังส่ง");
const all = X.stPayload(trip, { bookings: 1, flights: 1, hotels: 1, expenses: 1, notes: 1 }), allStr = JSON.stringify(all);
ok(/99999/.test(allStr) && /โน้ตลับ/.test(allStr), "เปิดค่าใช้จ่าย/โน้ต แล้วถึงส่ง");
ok(!/ABC123|CA421|酒店/.test(allStr) && !("bookings" in all) && !("flights" in all), "v127: เปิดทุกสวิตช์ (รวมที่เคยมี ใบจอง/เที่ยวบิน/โรงแรม) ก็ไม่ส่งใบจอง เที่ยวบิน โรงแรม");
ok(JSON.stringify(X.ST_CATS) === '["expenses","notes"]', "v127: หมวดที่แชร์ได้เหลือแค่ค่าใช้จ่ายกับโน้ต");
ok(!/081-SECRET|"checks"|"emg"|"shows"/.test(allStr), "เช็กลิสต์ เบอร์ฉุกเฉิน รายการโชว์ ไม่ถูกส่งแม้เปิดทุกหมวด");
const only = X.stPayload(trip, { expenses: true });
ok(only.expenses && !("bookings" in only) && !("flights" in only) && !("notes" in only), "เปิดค่าใช้จ่ายอย่างเดียว: หมวดอื่นยังไม่ถูกส่ง");
const loc2 = { id: "a", after: [{ kind: "hotel", zh: "酒店2" }] }, d2 = { id: "a", after: [{ kind: "hotel", zh: "酒店2" }] };
ok(X.stReinjectHotels(loc2, d2).after.length === 1, "ใส่โรงแรมคืนแล้วไม่ซ้ำ");

/* 2b เที่ยวบินของเพื่อน (v151–v153) */
{
  const fl = (no, s, x) => Object.assign({ no, date: "2027-01-01", from: "BKK", to: "CTU", dep: "09:00", arr: "13:00", p: [{ n: "ก", s }] }, x), slot = (...f) => ({ f });
  const st2 = { name: "T", start: "2027-01-01", city: "chengdu", shared: { uid: "u1", role: "editor", me: "ก" }, data: { days: [], flights: [{ no: "XX1", date: "2027-01-01", from: "BKK", to: "CTU", seat: "1A", pnr: "SECPNR", gate: "SECGATE", note: "SECNOTE", termD: "SECT", id: "SECID", rsv: "SECRSV", pax: [{ id: "SECPAX", n: "ก", s: "1A", code: "SECCODE" }] }] } };
  const j = JSON.stringify(X.stPayload(st2, {})); ok(/XX1/.test(j) && /1A/.test(j) && !/SEC/.test(j), "crew: ส่งแค่ชื่อเล่น เที่ยวบิน ที่นั่ง ไม่มีรหัสจอง/เกต/โน้ต/รหัสภายใน");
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
/* 2f v161: จุดรถส่งเฉพาะช่องที่อนุญาต · รายละเอียดยังอยู่ในเครื่อง (บรรทัด ST_PUB_KEYS เป็นที่เดียวใน shared-core.js ที่เอ่ยชื่อช่องผูกใบจอง: รหัสสุ่ม ไม่ใช่ข้อมูลในใบ) */
{
  const priv = { name: "🚕 รถรับส่ง: LEAKHOTEL → B", zh: "LEAKZH", en: "LEAKEN Hotel", desc: "LEAKDRIVER", ll: [104.1234, 30.1234], link: "LEAKLINK", note: "LEAKNOTE", photo: "LEAKPHOTO", cu: { a: "LEAKDEEP" } }, p = Object.assign({ tag: "see", at: "09:00", stay: 15, pub: "🚕 รถรับส่ง", pk: "xa", rsv: "x", rsvPart: "a", bkOn: "2099-01-01", bkAt: "09:00" }, priv), day = { id: "a", no: "1", points: [p], extra: [], after: [Object.assign({}, p)] };
  const out = X.stSafeDay(day), txt = JSON.stringify(out); ok(!/LEAK|104\.1234/.test(txt) && out.points[0].name === "🚕 รถรับส่ง" && out.points[0].at === "09:00", "จุดรถ: ชื่อจุดรับ ชื่ออังกฤษ โน้ต หมุด และช่องที่ไม่รู้จัก ไม่ถูกส่งให้เพื่อน");
  const back = X.stReinjectHotels(day, JSON.parse(txt)).points[0]; ok(Object.keys(priv).every(k => JSON.stringify(back[k]) === JSON.stringify(priv[k])), "จุดรถ: รายละเอียดของเครื่องนี้คืนครบหลังรับของเพื่อน");
}
/* 2g v162: วันส่งเฉพาะช่องที่อนุญาต · คำแนะนำจากตัวจัดแผน (มีชื่อโรงแรม) ไม่ออกจากเครื่อง และไม่หายจากเครื่องตัวเอง */
{
  const d = { id: "a", no: "1", title: "T", sum: "s", city: "chengdu", startTime: "08:00", points: [], extra: [], aiTips: ["ย้ายที่พักไป LEAKHOTEL"], unknown: "LEAKX" }, out = X.stSafeDay(d);
  ok(!/LEAK/.test(JSON.stringify(out)) && out.city === "chengdu" && out.startTime === "08:00" && out.sum === "s", "วัน: คำแนะนำจากตัวจัดแผนและช่องที่ไม่รู้จัก ไม่ถูกส่งให้เพื่อน");
  ok(X.stReinjectHotels(d, JSON.parse(JSON.stringify(out))).aiTips[0] === d.aiTips[0], "วัน: คำแนะนำยังอยู่ในเครื่องเจ้าของหลังรับของเพื่อน");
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
  /* ต่อให้มีใครเผลอเอารายการจองไปไว้ในข้อมูลทริป ก็ไม่เข้า payload ทริปร่วม (ไม่อยู่ใน ST_CAT_FIELD) */
  const trip = { id: "t", name: "T", start: "2027-01-01", city: "chengdu", data: { days: [day("a", "A")], bookings: [], flights: [], expenses: [], notes: {}, rsv: items, reservations: items } };
  const all = { bookings: true, flights: true, hotels: true, expenses: true, notes: true };
  const pj = JSON.stringify(X.stPayload(trip, all));
  ok(!pj.includes(SECRET) && !pj.includes(PHONE) && !Object.keys(X.ST_CAT_FIELD).concat(Object.values(X.ST_CAT_FIELD)).some(k => /rsv|reserv/i.test(k)), "รายการจอง: ไม่เข้าข้อมูลทริปร่วม (เปิดแชร์ทุกหมวดแล้วก็ไม่ติดไป)");
  /* ที่เก็บ: คนละคีย์กับทริป และไฟล์ไม่มีโค้ดส่งข้อมูลออก/ไม่เขียนลงข้อมูลทริป */
  const rs = fs.readFileSync(path.join(root, "rsv.js"), "utf8") + fs.readFileSync(path.join(root, "rsv-core.js"), "utf8");
  ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|\bsb\s*\(|cloudSync|\bsave\s*\(\)|\bALL\b|\bS\.\w+\s*=/.test(rs.replace(/\/\*[\s\S]*?\*\//g, "")), "รายการจอง: โค้ดไม่มี fetch/ซิงก์/เขียนลง ALL หรือ S");
  ok(/RSV_KEY = "cd-rsv-v1"/.test(rs) && !/cd-trips-v1/.test(rs), "รายการจอง: เก็บใน localStorage คีย์แยก cd-rsv-v1 (ไม่ใช่ที่เก็บทริป)");
  const acc = fs.readFileSync(path.join(root, "accounts.js"), "utf8"); ok(acc.includes('"cd-rsv-v1:u:"'), "รายการจอง: ลบบัญชีแล้วลบรายการจองในเครื่องด้วย");
  ok(!/rsv|reserv/i.test(fs.readFileSync(path.join(root, "shared-core.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/const ST_PUB_KEYS = \[[^\]]*\];/, "")) && !/rsv|cd-rsv/i.test(fs.readFileSync(path.join(root, "community-core.js"), "utf8")), "รายการจอง: ไม่มีโค้ดทริปร่วม/คอมมูนิตี้อ้างถึงรายการจอง");
}

/* 7 (v127) ข้อมูลส่วนตัวไม่รั่วเข้าทริปร่วม: ใบจอง/เที่ยวบิน(PNR)/โรงแรม/เบอร์โทร/เลขเที่ยวบินในจุด — ทั้งตอนส่ง (push) และตอนรวม (merge) และผู้ร่วมทริปไม่ได้รับ */
{
  const PNR = "PNRZ9K2", TKT = "7812345678901", PH = "+66 81 234 5678", FN = "MU5301";
  const secrets = [PNR, TKT, PH, FN];
  const air = { kind: "air", code: "PVG", name: "Pudong", zh: "浦东", leg: "flight", legText: FN + " · BKK → PVG", desc: "ถึง 10:00" };
  const hot = { kind: "hotel", name: "โรงแรม", zh: "酒店", desc: "รหัสจอง " + PNR + " · " + PH };
  const myDay = day("a", "A", { points: [air, { zh: "ร้านอาหาร", name: "ร้าน" }], start: Object.assign({}, hot), after: [Object.assign({}, hot, { zh: "酒店2" })] });
  const mine = { name: "T", start: "2027-01-01", city: "shanghai", data: { days: [myDay], bookings: [{ d: "1 ม.ค.", t: "🚄 G1 · รหัส " + PNR + " ตั๋ว " + TKT }], flights: [{ no: FN, ref: PNR, date: "2027-01-01", from: "BKK", to: "PVG", phone: PH }], expenses: [{ amt: 5 }], notes: { a: "ok" }, checks: {}, emg: PH } };
  /* push: ทุกสวิตช์เปิด (รวมสวิตช์เก่าที่ผู้ใช้เคยเปิดไว้ใน share ที่เก็บในเครื่อง) */
  const oldShare = { bookings: true, flights: true, hotels: true, expenses: true, notes: true };
  const push = JSON.stringify(X.stPayload(mine, oldShare));
  ok(secrets.every(x => !push.includes(x)), "push: PNR/เลขตั๋ว/เบอร์/เลขเที่ยวบิน/รหัสจองโรงแรม ไม่อยู่ใน payload แม้เปิดทุกสวิตช์เก่า");
  ok(push.includes("BKK → PVG") && push.includes("ร้านอาหาร"), "push: ยังส่งเส้นทางและสถานที่อื่นในวันตามปกติ");
  /* merge: เซิร์ฟเวอร์มีข้อมูลเก่าที่รั่วไว้ (รุ่นก่อน v127) → ตอนรับ/รวมต้องไม่ดึงเข้าเครื่อง */
  const leaked = { meta: { name: "T" }, days: [day("a", "A", { points: [Object.assign({}, air)], after: [Object.assign({}, hot)] })], bookings: mine.data.bookings, flights: mine.data.flights, expenses: [{ amt: 9 }] };
  const clean = X.stCleanRemote(leaked), cj = JSON.stringify(clean);
  ok(secrets.every(x => !cj.includes(x)) && !("bookings" in clean) && !("flights" in clean) && clean.expenses[0].amt === 9, "รับจากเซิร์ฟเวอร์: ตัดใบจอง/เที่ยวบิน/โรงแรม/เลขเที่ยวบินที่ค้างจากรุ่นเก่าทิ้ง (ค่าใช้จ่ายยังรับ)");
  const loc = JSON.parse(JSON.stringify(X.stPayload(mine, {})));
  const rm = X.stMerge(mk([day("a", "A")]), loc, clean, { role: "editor", localAt: 2, remoteAt: 1 });
  ok(secrets.every(x => !JSON.stringify(rm.merged).includes(x)) && !("bookings" in rm.merged) && !("flights" in rm.merged), "merge: ผลรวม (ที่ส่งกลับขึ้นเซิร์ฟเวอร์) ไม่มีข้อมูลส่วนตัว");
  const vm2 = X.stMerge(mk([day("a", "A")]), loc, clean, { role: "viewer", localAt: 1, remoteAt: 2 });
  ok(!("bookings" in vm2.merged) && !("flights" in vm2.merged), "ผู้ร่วมทริป (ดูอย่างเดียว/แก้ไขได้) ไม่ได้รับใบจอง/เที่ยวบินของเจ้าของ");
  const other = X.stMerge(mk([day("a", "A")]), mk([day("a", "A")]), clean, { role: "editor", localAt: 1, remoteAt: 2 });
  ok(!("bookings" in other.merged) && !("flights" in other.merged), "ผู้ร่วมทริปคนอื่น: เครื่องของเขาไม่ได้รับ bookings/flights จากเซิร์ฟเวอร์");
  /* ข้อมูลในเครื่องเจ้าของไม่เสีย: ใส่โรงแรมและเลขเที่ยวบินคืนหลังรวม */
  const back = X.stReinjectHotels(myDay, JSON.parse(JSON.stringify(rm.merged.days[0])));
  ok(back.points.some(p => p.legText === FN + " · BKK → PVG") && back.start && back.start.kind === "hotel" && back.after.some(p => p.zh === "酒店2"), "ในเครื่องไม่เสีย: โรงแรมและเลขเที่ยวบินของเราถูกใส่คืนหลังรวม");
  ok(JSON.stringify(mine.data.bookings).includes(PNR) && JSON.stringify(mine.data.flights).includes(PNR) && myDay.points[0].legText.startsWith(FN), "stPayload ไม่แก้ข้อมูลต้นฉบับในเครื่อง (สำเนาเท่านั้น)");
  /* รายการจองหน้าใหม่ + ใบจอง/เที่ยวบิน ต้องไม่อยู่ใน ST_CAT_FIELD */
  ok(!Object.values(X.ST_CAT_FIELD).some(k => /book|flight|hotel|rsv|reserv/i.test(k)), "ST_CAT_FIELD ไม่มีใบจอง/เที่ยวบิน/โรงแรม/รายการจอง");
  ok(sjs.includes("stCleanRemote(") && !/\.hotels\b/.test(sjs), "shared.js: ใช้ stCleanRemote ตอนรับ และไม่มีสวิตช์โรงแรมเหลือ");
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
/* v128: stReinjectHotels หลายเที่ยวบินเส้นทางเดียวกันในวันเดียวกันต้องคืนเลขเที่ยวบินตามลำดับ ไม่เขียนทับกัน */
{
  const locDay = { id: "d1", points: [{ name: "BKK", kind: "air", code: "TFU", legText: "CA456 · BKK → TFU" }, { name: "BKK2", kind: "air", code: "TFU", legText: "3U3936 · BKK → TFU" }] };
  const remDay = X.stSafeDay(locDay);
  ok(remDay.points[0].legText === "BKK → TFU" && remDay.points[1].legText === "BKK → TFU", "v128: stSafeDay ตัดเลขเที่ยวบินออกทั้งสองเที่ยว");
  const outDay = X.stReinjectHotels(locDay, remDay);
  ok(outDay.points[0].legText === "CA456 · BKK → TFU" && outDay.points[1].legText === "3U3936 · BKK → TFU", "v128: stReinjectHotels คืนเลขเที่ยวบิน 2 เที่ยวเส้นทางเดียวกันตามลำดับไม่เขียนทับ");
}

if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
/* v142: เปิดใช้จริง · สร้างทริปร่วมต้องไม่ขอแถวกลับ (RLS ปฏิเสธ INSERT ... RETURNING) · ยังไม่รัน SQL = ข้อความชัด */
ok(!/"\/rest\/v1\/shared_trips", \{ method: "POST", headers/.test(sjs) && /"\/rest\/v1\/shared_trips", \{ method: "POST", body/.test(sjs), "สร้างทริปร่วม: ไม่ใช้ Prefer return=representation");
{
  const f = new Function(/^const stErr = [^\n]*/m.exec(sjs)[0] + "\nreturn stErr;")();
  ok(/ยังไม่เปิดที่เซิร์ฟเวอร์/.test(f({ status: 404, code: "PGRST205", message: "Could not find the table 'public.shared_trips' in the schema cache" })) && /ยังไม่เปิดที่เซิร์ฟเวอร์/.test(f({ code: "PGRST202", message: "x" })) && /เชื่อมต่อเซิร์ฟเวอร์ไม่ได้/.test(f({ net: true })) && /ทำรายการไม่สำเร็จ/.test(f({ message: "other" })), "ยังไม่รัน SQL: แจ้งว่าเซิร์ฟเวอร์ยังไม่เปิด");
}
console.log("shared-trips checks passed");
