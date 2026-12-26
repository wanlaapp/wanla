/* v142 regression 4 บั๊กจากผลลองบน iPhone (docs/handoff-claude.md): ลบทริปที่มีรายการจอง · ส่ง 4 รูปอ่านครบ · ขาต่อเครื่อง/รหัสสนามบิน · ที่พักบอกสาเหตุจริง
   ไม่ใช้เครือข่าย: จำลองเซิร์ฟเวอร์ (เพดานงานค้าง 3) และนาฬิกา · ข้อมูลทั้งหมดสมมติ · ใช้: node scripts/check-photo-booking.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), read = f => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0, n = 0; const ok = (name, v, info) => { n++; if (!v) { bad++; console.log("FAIL " + name + (info === undefined ? "" : " · " + JSON.stringify(info))); } };
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i + 1); if (i < 0 || j < 0) { ok("พบโค้ดช่วง " + a.slice(0, 40), false); return ""; } return s.slice(i, j); };
const fn = (s, name) => { const m = new RegExp(`(?:async )?function ${name}\\([\\s\\S]*?\\n\\}`).exec(s); if (!m) ok("พบฟังก์ชัน " + name, false); return m ? m[0] : ""; };
const app = read("app.js"), tr = read("trips.js"), rs = read("rsv.js"), mem = read("members.js"), fl = read("flights.js"), ra = read("rsv-ai.js"), wz = read("wizard.js");

/* ===== 1. ลบทริป: event "close" ของ <dialog> ยิงแบบ async เหมือนเบราว์เซอร์จริง ===== */
function dlgWorld(nRsv) {
  const L = new Set(), els = {}, asked = [], dropped = [];
  const d = { open: false, className: "", showModal() { this.open = true; }, close() { if (!this.open) return; this.open = false; setTimeout(() => [...L].forEach(f => f()), 0); }, addEventListener: (_, f) => L.add(f), removeEventListener: (_, f) => L.delete(f),
    set innerHTML(h) { asked.push(h); els["ay-y"] = {}; els["ay-n"] = {}; } };
  const c = { document: { getElementById: i => i === "dlg" ? d : els[i] }, esc: x => x, setTimeout, DLG_BACK: null, DLG_NEXT: null, ALL: { trips: [{ id: "t1", name: "ทดสอบ" }] }, rsvCountOf: () => nRsv, dropTrip: id => dropped.push(id) };
  vm.createContext(c); vm.runInContext([fn(app, "askYes"), fn(rs, "rsvAskDrop"), fn(tr, "tripDelete")].join("\n"), c);
  return { c, d, els, asked, dropped, tick: () => new Promise(r => setTimeout(r, 5)) };
}
{
  const w = dlgWorld(1); w.d.showModal();   // เปิดจากหน้าแก้ไขทริป (หน้าต่างเปิดอยู่แล้ว)
  vm.runInContext('tripDelete("t1")', w.c); await w.tick(); w.els["ay-y"].onclick(); await w.tick();
  ok("ลบทริปมีรายการจอง: คำถามที่ 2 ยังเปิดอยู่ (close ค้างไม่ปิดให้)", w.d.open && w.asked.length === 2 && /รายการจอง 1 รายการ/.test(w.asked[1]), { open: w.d.open, asked: w.asked.length });
  w.els["ay-y"].onclick(); await w.tick(); ok("ลบทริปมีรายการจอง: ยืนยันครบ 2 ครั้งแล้วลบจริง", w.dropped.join() === "t1" && !w.d.open, w.dropped);
  const x = dlgWorld(1); vm.runInContext('tripDelete("t1")', x.c); await x.tick(); x.els["ay-y"].onclick(); await x.tick(); x.d.close(); await x.tick();
  ok("ปิดหน้าต่าง (Esc/ปัดลง) ที่คำถามที่ 2 = ไม่ลบ", x.dropped.length === 0 && !x.d.open);
  const y = dlgWorld(0); y.d.showModal(); y.d.close(); vm.runInContext('tripDelete("t1")', y.c); await y.tick(); ok("ปิดหน้าต่างอื่นแล้วถามต่อทันที (ทริปร่วม): คำถามไม่ถูกปิดเอง", y.d.open);
  y.els["ay-y"].onclick(); await y.tick(); ok("ไม่มีรายการจอง: ถามครั้งเดียวแล้วลบ", y.dropped.join() === "t1" && y.asked.length === 1);
}
ok("การ์ดทริปมีปุ่มลบ และใช้ทางเดียวกับหน้าแก้ไข", /data-t="del" data-id/.test(tr) && /dataset\.t === "del"\) return tripDelete\(/.test(tr) && /\$\("#t-del"\)\.onclick = \(\) => tripDelete\(t\.id\)/.test(tr));

/* ===== 2. ส่งหลายรูป: เซิร์ฟเวอร์จำลองรับงานค้างไม่เกิน 3 เหมือน supabase/clip-jobs.sql ===== */
const AIQ = cut(mem, "/* ----- คิว AI อ่านรีวิว/คลิป", "async function aiqSubmitText") + cut(mem, "const aiqIsImageFile", "async function aiqSubmitPhoto") + cut(mem, "async function aiqList()", "/* หาสถานที่ที่แอปรู้จัก");
const TIX = cut(fl, "/* ===== เที่ยวบิน", "/* ---------- การ์ดไฟลต์") + ["flMergeLegs", "flFillFromRsv"].map(x => fn(fl, x)).join("\n");
function world(o) {
  o = Object.assign({ old: 0, secs: 6, kick: () => 202 }, o);
  let now = Date.parse("2027-01-01T00:00:00Z"), seq = 0; const jobs = [], st = { peak: 0, submits: 0, rejects: 0, kicks: 0 };
  const uid = () => `00000000-0000-4000-8000-${String(++seq).padStart(12, "0")}`, busy = () => jobs.filter(j => j.status === "queued" || j.status === "processing").length;
  const work = () => jobs.forEach(j => { if (j.status === "processing" && now >= j.end) Object.assign(j, j.fail ? { status: "error", error: j.fail } : { status: "done", result: j.out }); });
  for (let i = 0; i < o.old; i++) jobs.push({ id: uid(), status: "processing", end: o.oldSecs ? now + o.oldSecs * 1000 : Infinity, out: {}, created_at: new Date(now).toISOString() });
  class D extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } }
  const c = { Date: D, setTimeout: (f, ms) => { queueMicrotask(() => { now += ms || 0; work(); f(); }); }, CFG: { supabaseUrl: "https://x.test", supabaseAnonKey: "k" }, ACCT: { id: "u" }, cloudOn: () => true, acctToken: async () => "tok", URL, navigator: { onLine: true }, tl: x => x,
    fetch: async (u, q) => { st.kicks++; const j = jobs.find(x => x.id === JSON.parse(q.body).job_id), code = o.kick(st.kicks); if (code === 0) throw new Error("net"); if (code < 300 && j && j.status === "queued") { j.status = "processing"; j.end = now + o.secs * 1000; } return { ok: code < 300, status: code }; },
    sb: async p => { work(); if (o.pollErr) throw Object.assign(new Error("x"), { net: true }); const m = /id=in\.\(([^)]*)\)/.exec(p); return jobs.filter(j => !m || m[1].split(",").includes(j.id)).map(j => ({ ...j })); } };
  vm.createContext(c); vm.runInContext(read("trips.js").match(/^function (?:parseISO|isoOf)[^\n]*/gm).join("\n") + "\n" + TIX + AIQ, c);
  c.aiqSubmitPhoto = async (_, f) => {   // = photo_submit + aiqKick (ข้ามการย่อรูปซึ่งต้องใช้ canvas)
    st.submits++; now += 500; work(); if (o.quotaAt && st.submits >= o.quotaAt) throw { code: "quota_day" };
    if (busy() >= 3) { st.rejects++; throw { code: "too_many_pending" }; }
    const j = { id: uid(), status: "queued", out: f.out, fail: f.fail, created_at: new Date(now).toISOString() }; jobs.push(j); st.peak = Math.max(st.peak, busy()); c.aiqKick(j.id, "tok"); return j.id;
  };
  return { c, st, t0: now, secs: () => (now - Date.parse("2027-01-01T00:00:00Z")) / 1000 };
}
const pic = (i, x) => Object.assign({ name: i + ".jpg", type: "image/jpeg", out: { type: "flight", number: "XX10" + i, date: "2027-01-0" + i, from: "BKK", to: "CAN" } }, x), four = [1, 2, 3, 4].map(i => pic(i));
for (const old of [0, 1, 2]) {
  const w = world({ old }), r = await w.c.aiqReadTicketPhotos(four);
  ok(`ส่ง 4 รูป มีงานเก่าค้าง ${old} งาน: อ่านครบ 4 เรียงตามรูป`, r.items.map(x => x.no).join() === "XX101,XX102,XX103,XX104" && !r.errors.length && w.c.aiqPhotoSummary(r) === "", { items: r.items.length, errors: r.errors });
  ok(`งานเก่า ${old}: งานค้างรวมไม่เกินเพดาน 3 · ของเราค้างไม่เกิน 2`, w.st.peak <= Math.min(3, old + 2), w.st);
}
{
  const w = world({ old: 3, oldSecs: 10 }), r = await w.c.aiqReadTicketPhotos(four); ok("คิวเต็ม 3 แล้วว่างทีหลัง: รอแล้วอ่านครบ 4", r.items.length === 4, r.errors);
  const f = world({ old: 3 }); let code = ""; try { await f.c.aiqReadTicketPhotos([four[0]]); } catch (e) { code = e.code; } ok("คิวเต็มถาวร: เลิกรอภายใน 1 นาที และบอกว่างานค้างเต็ม", code === "too_many_pending" && f.secs() < 60, { code, s: f.secs() });
  const p = world(), pr = await p.c.aiqReadTicketPhotos([pic(1), pic(2, { fail: "not_a_ticket" }), pic(3), pic(4, { fail: "not_a_ticket" })]);
  ok("บางรูปไม่สำเร็จ: สรุปบอกจำนวน+ลำดับรูป+สาเหตุ", p.c.aiqPhotoSummary(pr) === "อ่านได้ 2/4 รูป · ไม่สำเร็จ 2 รูป (รูปที่ 2, 4: ไม่เห็นตั๋วหรือใบจองในรูปนี้)", p.c.aiqPhotoSummary(pr));
  const q = world({ quotaAt: 3 }), qr = await q.c.aiqReadTicketPhotos(four); ok("โควตาหมดกลางทาง: ได้ 2 รูปแรก หยุดส่งต่อ บอกสาเหตุ", qr.items.length === 2 && q.st.submits === 3 && /ไม่สำเร็จ 2 รูป \(รูปที่ 3, 4: วันนี้ส่งครบโควตา/.test(q.c.aiqPhotoSummary(qr)), qr.errors);
  const s = world(), sr = await s.c.aiqReadTicketPhotos(four.concat(pic(5))); ok("เลือกเกิน 4 รูป: บอกว่ายังไม่ได้ส่งกี่รูป", sr.skipped === 1 && /ยังไม่ได้ส่งอีก 1 รูป/.test(s.c.aiqPhotoSummary(sr)));
  let k = 0; const z = world(), zr = await z.c.aiqReadTicketPhotos(four, { shouldStop: () => ++k > 3 }); ok("ผู้ใช้ปิดหน้าต่าง: หยุดส่งรูปที่เหลือ", zr.stopped === true && z.st.submits < 4);
}
ok("หน้าการจองใช้คิวเดียวกัน และแสดงสรุปเมื่อบางรูปพลาด", /await aiqRunPhotos\(files/.test(ra) && !/aiqSubmitPhoto\(/.test(ra) && /rvaiBatchForm\(drafts, used, sum\)/.test(ra) && /rvai-sum/.test(ra));

/* ===== 3. ขาต่อเครื่อง + รหัสสนามบิน ===== */
{
  const { c } = world(), I = v => vm.runInContext(`aiqIataList(${JSON.stringify(v)}).join("-")`, c), F = r => c.aiqExtractFlights(r), leg = x => x.map(f => `${f.no}:${f.from}>${f.to}`).join(" ");
  for (const [v, w] of [["bkk", "BKK"], ["Bangkok (BKK)", "BKK"], ["BANGKOK (BKK)", "BKK"], ["Suvarnabhumi BKK", "BKK"], ["SUVARNABHUMI AIRPORT", "BKK"], ["สุวรรณภูมิ", "BKK"], ["成都天府", "TFU"], ["成都双流国际机场 T2", "CTU"], ["哈尔滨太平", "HRB"], ["BKK-CAN-CTU", "BKK-CAN-CTU"], ["Nagoya (NGO)", "NGO"], ["成都", ""], ["Shanghai", ""], ["", ""], ["Bangkok", ""]]) ok(`สนามบิน "${v}" → "${w}" (กำกวม = เว้นว่าง ไม่เดา)`, I(v) === w, I(v));
  const base = { type: "flight", date: "2027-01-01", time: "15:05", end_time: "23:55", ref: "PNR001" };
  const a = F({ ...base, number: "CZ9003 / CZ9002", from: "BKK-CAN-CTU", to: "CTU" }); ok("เลขไฟลต์ 2 ตัว + เส้นทาง 3 จุดในช่องเดียว = 2 ขา", leg(a) === "CZ9003:BKK>CAN CZ9002:CAN>CTU" && a[0].dep === "15:05" && a[0].arr === "" && a[1].dep === "" && a[1].arr === "23:55" && a[1].pnr === "PNR001", a);
  ok("จุดต่อเครื่องจากหมายเหตุ", leg(F({ ...base, number: "CZ9003/CZ9002", from: "Bangkok (BKK)", to: "成都天府", note_th: "ต่อเครื่องที่ CAN 2 ชม." })) === "CZ9003:BKK>CAN CZ9002:CAN>TFU");
  ok("ไม่รู้จุดต่อเครื่อง = เว้นว่าง ไม่เดา", leg(F({ ...base, number: "CZ9003/9002", from: "BKK", to: "CTU" })) === "CZ9003:BKK> CZ9002:>CTU", leg(F({ ...base, number: "CZ9003/9002", from: "BKK", to: "CTU" })));
  ok("ขาที่ 2 อยู่ในหมายเหตุเท่านั้น", leg(F({ ...base, number: "CZ9003", from: "BKK", to: "CAN", note_th: "ขาต่อ CZ9002 CAN-CTU 21:30-23:55", note_en: "Then CZ9002 CAN-CTU 21:30-23:55" })) === "CZ9003:BKK>CAN CZ9002:CAN>CTU");
  ok("legs[] ของ worker ใหม่ ชื่อสนามบินยาว", leg(F({ ...base, number: "CZ9003", from: "BKK", to: "CAN", legs: [{ number: "CZ9003", from: "BANGKOK (BKK)", to: "GUANGZHOU BAIYUN (CAN)" }, { number: "CZ9002", from: "CAN", to: "成都双流" }] })) === "CZ9003:BKK>CAN CZ9002:CAN>CTU");
  ok("บินตรงขาเดียวไม่ถูกแตก", leg(F({ ...base, number: "TG 614", from: "BKK", to: "PEK", note_th: "Gate D5 อาคาร 1" })) === "TG614:BKK>PEK");
  ok("ผลที่ไม่ใช่เที่ยวบิน = ไม่มีขาบิน", F({ type: "hotel", place_zh: "Test Hotel" }).length === 0 && F(null).length === 0);
  vm.runInContext(cut(ra, "/* ----- แปลงผล", "/* ----- หน้าต่างแจ้งสถานะ"), c);
  const m = c.rvaiMapAll({ ...base, number: "CZ9003 / CZ9002", from: "BKK-CAN-CTU", to: "CTU" }, "th"); ok("หน้าการจองแยกขาเหมือนกัน", m.length === 2 && m[0].f.to === "CAN" && m[1].f.from === "CAN" && m[1].f.no === "CZ9002" && m[1].f.code === "PNR001", m);
  ok("หน้าการจอง: เมืองที่แปลงเป็นรหัสไม่ได้ ยังโชว์ชื่อเดิม", c.rvaiMapAll({ ...base, number: "XX1", from: "成都", to: "BKK" }, "th")[0].f.from === "成都");
  vm.runInContext(fn(mem, "aiqTicketFix"), c); const t = c.aiqTicketFix({ ...base, number: "XX1", from: "Bangkok (BKK)", to: "CAN" }); ok("ปุ่มเพิ่มเข้าทริปในหน้า AI ได้รหัส BKK (เดิมได้ BAN)", t.from === "BKK" && t.number === "XX1");
}

/* ===== 4. ที่พัก: ชื่อไทย/อังกฤษ · บอกสาเหตุจริง · ไม่หมุนนาน ===== */
{
  const { c } = world(), H = (r, e) => c.aiqExtractBookingItems(r, e)[0] || {}, d = { date: "2027-01-01", end_date: "2027-01-04" };
  const e = H({ type: "hotel", place_zh: "Test Garden Hotel", ...d }); ok("ชื่ออังกฤษ: ใส่ชื่อ ไม่ใส่ช่องภาษาจีน", e.type === "hotel" && e.name === "Test Garden Hotel" && e.zh === "" && e.cin === d.date && e.cout === d.end_date, e);
  ok("ชื่ออยู่ใน number", H({ type: "hotel", number: "โรงแรมทดสอบ ริเวอร์", place_zh: "", ...d }).name === "โรงแรมทดสอบ ริเวอร์");
  const x = H({ type: "hotel", number: "1234567890", place_zh: "", note_en: "Booked at Test Garden Hotel, breakfast included", ...d }); ok("number เป็นเลขจอง = รหัส ไม่ใช่ชื่อ · ชื่อดึงจากหมายเหตุ", x.name === "Test Garden Hotel" && x.ref === "1234567890", x);
  ok("type other มีวันเข้า-ออก + กดจากปุ่มที่พัก = ที่พัก", H({ type: "other", place_zh: "Chunxi Test Place", ...d }, "hotel").type === "hotel" && H({ type: "other", place_zh: "Chunxi Test Place", ...d }).type === "other");
  ok("type other ชื่อมีคำว่า Hotel = ที่พักทุกหน้า", H({ type: "other", place_zh: "Test Hotel", ...d }).type === "hotel" && H({ type: "doc", place_zh: "Travel insurance", note_th: "คุ้มครองที่พัก", ...d }).type === "doc");
  ok("ตั๋วรถไฟไม่กลายเป็นที่พัก", H({ type: "train", number: "G1", ...d }, "hotel").type === "train");
  const one = [pic(1, { out: { type: "hotel", place_zh: "Test Hotel", ...d } })], run = async o => { const w = world(o); let r, code; try { r = await w.c.aiqReadTicketPhotos(o.files || one, { expect: "hotel" }); } catch (er) { code = er.code; } return { r, code, s: w.secs(), kicks: w.st.kicks, msg: r ? w.c.aiqPhotoSummary(r) : "" }; };
  const ok1 = await run({}); ok("อ่านที่พักสำเร็จ", ok1.r.items[0].name === "Test Hotel" && ok1.msg === "");
  const down = await run({ kick: () => 503 }); ok("Edge Function ล่ม (503): สะกิดซ้ำ 3 ครั้ง แจ้งใน 25 วินาที ไม่รอ 81 วินาที", /เซิร์ฟเวอร์ไม่ตอบ/.test(down.msg) && down.s < 25 && down.kicks === 3, down);
  const flaky = await run({ kick: i => i === 1 ? 0 : 202 }); ok("สะกิดครั้งแรกเน็ตหลุด: สะกิดซ้ำทันทีแล้วอ่านได้", flaky.r.items.length === 1 && flaky.s < 20, flaky);
  const slow = await run({ secs: 9999 }); ok("หมดเวลา: บอกว่ารอนานเกินไป ไม่ใช่ไม่พบที่พัก", /รอนานเกินไป/.test(slow.msg) && slow.s < 100, slow);
  const not = await run({ files: [pic(1, { fail: "not_a_ticket" })] }); ok("ไม่ใช่ใบจอง: บอกตรง", /ไม่เห็นตั๋วหรือใบจอง/.test(not.msg));
  const net = await run({ pollErr: true }); ok("เน็ตหลุดตอนรอผล: บอกเรื่องอินเทอร์เน็ต", /เชื่อมต่อไม่ได้/.test(net.msg), net);
  ok("wizard ใช้สาเหตุจริงก่อนข้อความ 'ไม่พบ' ทั้งตั๋วและที่พัก", /aiqPhotoSummary\(res\) \|\| 'ไม่พบเที่ยวบินในรูป/.test(wz) && /aiqPhotoSummary\(res\) \|\| "ไม่พบข้อมูลที่พักในรูปนี้/.test(wz) && /expect: "hotel"/.test(wz) && /wizPhotoWarn\(res\)/.test(wz) && /H\.warn = \[aiqPhotoSummary\(res\)/.test(wz));
}
/* ===== 5. v143: ช่วงต่อเครื่องที่ขาด · รวมหลายรูป · ประกัน/รถ · ชื่อโรงแรม 3 ภาษา · แผนไม่มีข้อมูลลับ ===== */
{
  const { c } = world(); vm.runInContext(["rpNext", "flGapHTML"].map(x => fn(x === "rpNext" ? read("rsv-plan.js") : fl, x)).join("\n").replace(/^function rpNext[^\n]*/, "function rpNext(iso) { const d = parseISO(iso); d.setDate(d.getDate() + 1); return isoOf(d); }") + "\n" + cut(ra, "/* ----- แปลงผล", "/* ----- หน้าต่างแจ้งสถานะ"), c);
  const A = { no: "XX1", date: "2027-01-01", from: "BKK", to: "", dep: "15:05", arr: "" }, B = { no: "XX2", date: "2027-01-01", from: "", to: "CTU", dep: "", arr: "23:00" };
  ok("ขาดสนามบิน+เวลาต่อเครื่อง: บอกครบว่าขาดอะไร", /สนามบินต่อเครื่อง · เวลาถึง · เวลาออกต่อ/.test(c.flGapHTML(A, B)));
  ok("มีสนามบินแล้วแต่ขาดเวลา: เตือนเฉพาะเวลา", /ยังขาด เวลาถึง · เวลาออกต่อ/.test(c.flGapHTML({ ...A, to: "CAN" }, { ...B, from: "CAN" })));
  ok("ครบแล้ว/ไป-กลับ/คนละวัน: ไม่เตือน", c.flGapHTML({ ...A, to: "CAN", arr: "19:00" }, { ...B, from: "CAN", dep: "21:00" }) === "" && c.flGapHTML({ ...A, to: "CTU" }, { ...B, from: "CTU", to: "BKK" }) === "" && c.flGapHTML(A, { ...B, date: "2027-01-05" }) === "");
  const d2 = [{ ...B, from: "CAN", dep: "21:00" }, { no: "XX9", date: "2026-12-30", from: "A", to: "B" }], m = c.flMergeLegs([A, B, ...d2]);
  ok("รวมรูปสรุป + รูปรายละเอียด: ไม่ซ้ำ เติมจุดต่อเครื่องให้ทั้งสองขา เรียงตามวัน", m.length === 3 && m[0].no === "XX9" && m[1].to === "CAN" && m[2].from === "CAN" && m[2].dep === "21:00", m);
  c.rsvLoad = () => [{ type: "flight", no: "XX1", date: "2027-01-01", from: "BKK", to: "CAN", time: "15:05", endTime: "19:00" }]; ok("เติมช่องว่างจากการจองที่บันทึกไว้", c.flFillFromRsv([A])[0].arr === "19:00" && c.flFillFromRsv([A])[0].to === "CAN");
  const M = r => c.rvaiMapAll(r, "th")[0], E = r => c.aiqExtractBookingItems(r)[0], dd = { date: "2027-01-01", end_date: "2027-01-05" };
  const i1 = M({ type: "insurance", place_zh: "Test Ins", number: "Gold Plan", ref: "P-1", hotline: "+66 2 000", ...dd }), i2 = M({ type: "doc", place_zh: "Test Travel Insurance", ref: "P-1", ...dd });
  ok("ประกัน → เอกสารประกันเดินทาง (worker ใหม่และเก่า)", i1.type === "doc" && i1.f.kind === "ประกันเดินทาง" && i1.f.code === "P-1" && i1.f.phone === "+66 2 000" && i1.f.endDate === dd.end_date && i2.f.kind === "ประกันเดินทาง" && E({ type: "insurance", place_zh: "Test Ins", ref: "P-1", ...dd }).kind === "ประกันเดินทาง", i1);
  const k = M({ type: "car", place_zh: "Rent Co", car: "SUV", from: "TFU", to: "TFU", time: "10:00", end_time: "18:00", ...dd }); ok("รถเช่า: รับ-คืน วันเวลา รุ่นรถ", k.type === "transfer" && k.f.car === "SUV" && k.f.endDate === dd.end_date && k.f.endTime === "18:00", k);
  ok("บัส/เรือ → รถไฟ-บัส-เรือ · ร้านอาหาร → ตั๋ว · eSIM/วีซ่า → เอกสาร", M({ type: "bus", number: "B1", ...dd }).type === "rail" && M({ type: "restaurant", place_zh: "R", ...dd }).type === "ticket" && M({ type: "esim", place_zh: "S", ...dd }).f.kind === "eSIM" && M({ type: "visa", place_zh: "V", ...dd }).f.kind === "วีซ่า");
  const raw = { type: "hotel", place_zh: "测试酒店", name_en: "Test Hotel", name_th: "โรงแรมทดสอบ", ref: "R1", ...dd }, h1 = M(raw).f, h2 = E(raw); ok("ชื่อโรงแรมอังกฤษ/ไทย/จีน ครบทั้งสองทาง", h1.nameEn === "Test Hotel" && h1.nameTh === "โรงแรมทดสอบ" && h1.nameZh === "测试酒店" && h2.nameEn === h1.nameEn && h2.nameTh === h1.nameTh && h2.zh === h1.nameZh);
  ok("หน้าสร้างทริปอ่านที่พักด้วยตัวแปลงเดียวกับหน้าการจอง และไม่เก็บรหัสจองลง t.wiz", /rvaiMapAll\(x\.result, LANG, "hotel"\)/.test(wz) && !/t\.wiz\.hotels\s*=/.test(wz));
  const rp = read("rsv-plan.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/function rpInsurance[\s\S]*?\n\}/, "").replace(/function rsvUpsert[\s\S]*?\n\}/, ""); ok("แผนรายวันไม่ได้รับรหัสจอง/เบอร์/ราคา/คนขับ/โน้ต", !/\bit\.(code|phone|price|driver|note|freeCancel|bag|seat)\b/.test(rp) && !/\bfetch\(|\bsb\(/.test(rp));
  const css = read("style.css"); ok("ช่องวันที่/เวลาบน iPhone ไม่ล้น", /input\[type=date\]\.fld,input\[type=time\]\.fld\{-webkit-appearance:none[^}]*width:100%;min-width:0;max-width:100%/.test(css));
}
console.log(bad ? `photo-booking: FAIL ${bad}/${n}` : `photo-booking: ผ่าน ${n} ข้อ`); process.exit(bad ? 1 : 0);
