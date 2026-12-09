/* ตรวจทริปร่วมหลายบัญชี (v116): รวมรายวัน · หมวดส่วนตัวไม่ถูกส่งเมื่อปิด · ปิดแฟล็กแล้วแอปเดิมไม่เปลี่ยน
   รัน: node scripts/check-shared-trips.mjs  (ไม่ใช้เครือข่าย ไม่แตะ Supabase) */
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error("FAIL " + m); } else console.log("ok   " + m); };
const load = (files, ctx) => { vm.createContext(ctx); files.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), "utf8") + "\n;", ctx, { filename: f })); return ctx; };
const names = "stMerge stPayload stSame stNewCode stCodeOK stCodeFromHash stReinjectHotels stStripHotels stShareOf ST_CATS ST_CAT_FIELD";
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
ok(/ABC123/.test(allStr) && /CA421/.test(allStr) && /99999/.test(allStr) && /โน้ตลับ/.test(allStr) && /酒店/.test(allStr), "เปิดทีละหมวดแล้วถึงส่ง");
ok(!/081-SECRET|"checks"|"emg"|"shows"/.test(allStr), "เช็กลิสต์ เบอร์ฉุกเฉิน รายการโชว์ ไม่ถูกส่งแม้เปิดทุกหมวด");
const only = X.stPayload(trip, { bookings: true });
ok(only.bookings && !("flights" in only) && !("expenses" in only) && !("notes" in only), "เปิดใบจองอย่างเดียว: หมวดอื่นยังไม่ถูกส่ง");
const loc2 = { id: "a", after: [{ kind: "hotel", zh: "酒店2" }] }, d2 = { id: "a", after: [{ kind: "hotel", zh: "酒店2" }] };
ok(X.stReinjectHotels(loc2, d2).after.length === 1, "ใส่โรงแรมคืนแล้วไม่ซ้ำ");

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
ok(/sharedTripsOn:\s*false/.test(cfg) && /communityOn:\s*false/.test(cfg), "config.js: ทั้งสองแฟล็กปิดเป็นค่าเริ่มต้น");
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
  ok(sjs.includes("res.conflicts.length && !stLose(t, res.conflicts)") && sjs.indexOf("!stLose(t, res.conflicts)") < sjs.indexOf("stApply(t, res.merged)"), "stSyncTrip: เก็บสำรองไม่ได้ = หยุดก่อน stApply/stPush");
}

if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
console.log("shared-trips checks passed");
