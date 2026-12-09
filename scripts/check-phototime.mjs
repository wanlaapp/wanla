// ตรวจ phototime-core.js ด้วยข้อมูลจริงใน spot-extras.js: กฎอ่านคำ (เย็น/พระอาทิตย์ตก/กลางคืน/เช้า) + ตัวจัดแผนเสนอข้อ a) ไปจบที่สวยเย็น b) จับคู่ข้ามวัน
// ใช้: node scripts/check-phototime.mjs   (ตั้ง PT_LIST=1 เพื่อพิมพ์ผลจัดหมวดทุกแห่งไว้ตรวจด้วยตา)
import vm from "node:vm";
import { loadSX, rd } from "./sx-lib.mjs";
let bad = 0; const ok = (c, m) => { if (!c) { console.error("✗ " + m); bad++; } else console.log("✓ " + m); };
const { SX_DATA } = loadSX();
const ctx = vm.createContext({});
vm.runInContext(rd("phototime-core.js") + "\n;globalThis.__pt = { ptAnalyze, ptInfo, ptCount, ptSuggest, ptApply, ptMovable, ptRoute, ptUndoRecord, ptUndoApply };", ctx);
const P = ctx.__pt;
const rad = x => x * Math.PI / 180, km = (a, b) => { const dLa = rad(b[1] - a[1]), dLo = rad(b[0] - a[0]); const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };

// 1) ตัวอย่างจริงจากข้อมูล (ข้อความตรงกับ SX_DATA ณ ตอนเขียน — ถ้าข้อมูลถูกแก้จนผลเปลี่ยน สคริปต์จะบอกให้ดูเอง)
const real = (zh, want) => { const i = P.ptInfo(SX_DATA[zh]); const got = i ? ["eve", "night", "morning"].filter(k => i[k]).join("+") || "none" : "nodata"; ok(got === want, `ข้อมูลจริง ${zh}: ${want} (ได้ ${got})`); };
real("外滩", "eve+night");          // "ตอนเย็น…เปิดไฟส่องสว่างทุกคืน"
real("故宫角楼", "eve");               // "ช่วงพระอาทิตย์ตกถึงพลบค่ำ แสงสีทอง…"
real("颐和园", "eve");                 // "เย็นชมแสงตกที่สะพาน 17 โค้ง / แสงเย็น"
real("烟袋斜街", "nodata".replace("nodata", "none"));   // "แนะนำ 16:00-17:00 ก่อนไฟกลางคืนติด" = ให้มาก่อนค่ำ ไม่นับว่าสวยตอนค่ำ
real("成都大熊猫繁育研究基地", "morning"); // "ช่วงเช้าตรู่แพนด้าตื่นตัว" = ช่วงเช้า; "ประตูตะวันตก" ต้องไม่ถูกอ่านเป็นพระอาทิตย์ตก (ไม่มี eve)
real("西湖", "eve");                   // "ก่อนพระอาทิตย์ตก" ใน angle; "อากาศเย็นชมจันทร์" ใน best ต้องไม่นับเป็นเย็น
real("武康大楼", "morning");           // "ถ่ายช่วงเช้าคนน้อย แสงนุ่ม"
// v127: ช่วงกว้าง/ทั้งสองช่วงจากข้อมูลจริง (Gemini สุ่มพบพลาด 2 จาก 10) + เวลาเปิดตามพระอาทิตย์ขึ้น-ตกไม่ใช่ช่วงแสงถ่ายรูป
real("大马弄", "eve+morning");        // "ตั้งแต่เช้ามืดถึงพลบค่ำ"
real("较场尾", "eve+morning");        // "ช่วงเช้าหรือเย็น"
real("明治神宮", "none");              // "ตามเวลาพระอาทิตย์ขึ้น-ตก" = เวลาเปิด-ปิด ไม่ใช่ช่วงที่แสงสวย
ok(!P.ptAnalyze("อาหารเย็นร้านนี้อร่อย").eve && !P.ptAnalyze("กลางวันถึงเย็นร้านเปิดครบ").eve, "กฎ: อาหารเย็น / 'กลางวันถึงเย็น' (ช่วงเปิดร้าน) ไม่ใช่ช่วงเย็น");
// 2) กับดักคำ (ข้อความสมมติเพื่อทดสอบกฎ ไม่ใช่ข้อมูลที่เที่ยว)
const a = t => P.ptAnalyze(t);
ok(!a("อากาศเย็นสบาย ลมเย็น").eve && !a("อากาศเย็นชมจันทร์").eve, "กฎ: อากาศเย็น/ลมเย็น ไม่ใช่ช่วงเย็น");
ok(!a("จุดชมวิวประตูตะวันตก").eve && !a("ฝั่งตะวันตก").eve, "กฎ: ประตูตะวันตก/ฝั่งตะวันตก ไม่ใช่พระอาทิตย์ตก");
ok(a("ช่วงเย็นก่อนพระอาทิตย์ตก").eve && a("日落時").eve === true && a("夕焼けが綺麗").eve, "กฎ: เย็น/พระอาทิตย์ตก/日落/夕焼け ใช่");
ok(a("เปิดไฟตอนค่ำ").night && a("夜景がきれい").night && a("night view").night, "กฎ: กลางคืน/เปิดไฟ/夜景/night ใช่");
ok(!a("แนะนำก่อนไฟกลางคืนติด").night, "กฎ: 'ก่อนไฟกลางคืนติด' ไม่ใช่ช่วงค่ำ");
ok(!a("ไม่แนะนำช่วงเย็น เพราะปิด").eve && !a("ยกเว้นตอนเย็น").eve, "กฎ: ประโยคปฏิเสธ/ยกเว้น ข้าม");
ok(a("ตอนเช้าแสงสวย").morning && a("日の出").morning && !a("รอบเช้า 07:30-12:00").morning, "กฎ: ตอนเช้า/日の出 ใช่ · รอบเช้าตามตารางเวลา ไม่ใช่");
ok(P.ptInfo(null) === null && P.ptInfo({}) === null && P.ptInfo({ best: "เปิด 09:00-17:00" }).any === false, "ไม่มีข้อมูล/ไม่เจอคำ = ไม่ได้ช่วงแสง (ไม่เดา)");

// 3) นับจากข้อมูลจริง
const cnt = P.ptCount(SX_DATA);
console.log("ช่วงแสงจากข้อมูลจริง:", JSON.stringify(cnt));
ok(cnt.total === Object.keys(SX_DATA).length && cnt.total > 200, `ที่เที่ยวมีข้อมูลเสริมทั้งหมด ${cnt.total} แห่ง`);
ok(cnt.late > 20 && cnt.late <= cnt.withText && cnt.any >= cnt.late, `สวยตอนเย็น/ค่ำ ${cnt.late} แห่ง (เย็น ${cnt.eve} · ค่ำ ${cnt.night}) · เช้า ${cnt.morning} · มีข้อมูลช่วงแสงรวม ${cnt.any} จาก ${cnt.total}`);
if (process.env.PT_LIST) for (const k of Object.keys(SX_DATA)) { const i = P.ptInfo(SX_DATA[k]); if (i && i.any) console.log("  ", k, ["eve", "night", "morning"].filter(x => i[x]).join("+"), "←", i.hit.join(" | ")); }

// 4) ตัวจัดแผน — ใช้ที่เที่ยวจริง + พิกัดจริงจากข้อมูล (ลองกับ 外滩 / 陆家嘴 ที่เซี่ยงไฮ้: พิกัดจากแอปเอง)
const info = zh => P.ptInfo(SX_DATA[zh]);
const src = ["suggest.js", "spots.js", "data.js", "japan.js"].map(rd).join("\n");
const ll = zh => { const m = src.match(new RegExp('zh: "' + zh + '"[^}]*?w: \\[([\\d.]+), *([\\d.]+)\\]')); return m ? [+m[1], +m[2]] : null; };
const stop = (zh, extra) => Object.assign({ name: zh, zh, ll: ll(zh), kind: "stop" }, extra);
const L = zh => { const p = ll(zh); if (!p) throw new Error("ไม่พบพิกัด " + zh); return p; };
const bund = L("外滩"), lujz = L("陆家嘴");
const dBund = km(bund, lujz);
console.log(`ระยะจริง 外滩 ↔ 陆家嘴 = ${dBund.toFixed(2)} กม.`);
const far = { name: "ไกล", zh: "ไกล", ll: [bund[0] + 0.5, bund[1]], kind: "stop" };   // จุดสมมติไกลออกไป (ไม่มีข้อมูลช่วงแสง)
const days = [
  { no: 1, points: [stop("外滩"), Object.assign({}, far, { name: "จุด X", zh: "X1" })] },
  { no: 2, points: [stop("陆家嘴"), Object.assign({}, far, { name: "จุด Y", zh: "Y1" })] }
];
const S1 = P.ptSuggest(days, { info, km, maxKm: 1.5 });
if (dBund <= 1.5) {
  ok(S1.length === 1 && S1[0].type === "pair" && S1[0].a.zh === "外滩" && S1[0].b.zh === "陆家嘴", "จับคู่ข้ามวัน: 外滩 + 陆家嘴 สวยตอนเย็น/ค่ำทั้งคู่และใกล้กัน");
  ok(Math.abs(S1[0].km - Math.round(dBund * 10) / 10) < 1e-9, "ตัวเลขกม.ในข้อเสนอ = ระยะจริงที่คำนวณ (" + S1[0].km + ")");
  const before = JSON.stringify(days);
  const np = P.ptApply(days, S1[0], "หมายเหตุ");
  ok(JSON.stringify(days) === before, "ptApply ไม่แก้แผนเดิม (ย้อนกลับได้เพราะคืนชุดใหม่)");
  ok(np[0].map(p => p.zh).join() === "X1,外滩,陆家嘴" && np[1].map(p => p.zh).join() === "Y1" && np[0][1].ptNote === "หมายเหตุ" && np[0][2].ptNote === "หมายเหตุ", "ต่อกันท้ายวันที่ 1: 外滩 → 陆家嘴 พร้อมหมายเหตุ · วันที่ 2 เหลือแค่ที่เหลือ");
} else ok(S1.length === 0 || S1[0].type !== "pair", `ไกลเกิน ${dBund.toFixed(2)} กม. ไม่จับคู่`);
// ไม่จับคู่ถ้าไกล / ที่ไม่มีข้อมูลไม่ถูกจับ
const farDays = [{ no: 1, points: [stop("外滩")] }, { no: 2, points: [Object.assign({}, stop("陆家嘴"), { ll: [bund[0] + 1, bund[1]] })] }];
ok(P.ptSuggest(farDays, { info, km, maxKm: 1.5 }).length === 0, "ไกลเกิน 1.5 กม. ไม่เสนอให้จับคู่");
ok(P.ptSuggest([{ no: 1, points: [stop("X1"), stop("Y1")] }, { no: 2, points: [stop("Z1")] }].map(d => ({ ...d, points: d.points.map(p => ({ ...p, ll: bund })) })), { info, km }).length === 0, "ที่ไม่มีข้อมูลช่วงแสง ไม่ถูกจัด/ไม่ถูกจับคู่ (ไม่เดา)");
// ข้อ a) จบวันที่ที่สวยตอนเย็น
const dayA = [{ no: 1, points: [stop("外滩"), Object.assign({}, far, { name: "ร้าน", zh: "F1" }), Object.assign({}, far, { name: "ที่ 3", zh: "F2", ll: [bund[0] + 0.51, bund[1]] })] }];
const SA = P.ptSuggest(dayA, { info, km });
ok(SA.length === 1 && SA[0].type === "end" && SA[0].a.zh === "外滩" && SA[0].a.pi === 0, "ที่ 1 ของวันสวยตอนเย็น/ค่ำ → เสนอให้ไปจบที่นั่น");
ok(typeof SA[0].deltaKm === "number", "ข้อเสนอจบวันมีระยะรวมที่เปลี่ยนไป (กม.) เป็นตัวเลขจริง: " + SA[0].deltaKm);
const NA = P.ptApply(dayA, SA[0], "n"); ok(NA[0].map(p => p.zh).join() === "F1,F2,外滩" && NA[0][2].ptNote === "n", "ย้าย 外滩 ไปท้ายวัน + หมายเหตุ");
ok(P.ptSuggest([{ no: 1, points: [stop("X1"), stop("外滩")] }].map(d => ({ ...d, points: d.points.map(p => ({ ...p, ll: p.ll || bund })) })), { info, km }).length === 0, "สวยเย็นอยู่ท้ายวันแล้ว ไม่เสนอซ้ำ");
// จุดล็อก: สนามบิน/ที่พัก/จุดที่นัดเวลา ไม่ถูกย้าย
const lock = [{ no: 1, points: [stop("外滩", { at: "17:00" }), stop("F1", { ll: bund }), stop("F2", { ll: bund })] }];
ok(P.ptSuggest(lock, { info, km }).length === 0, "จุดที่นัดเวลาไว้ (at) ไม่ถูกย้าย");
ok(P.ptSuggest([{ no: 1, points: [stop("外滩", { kind: "air" }), stop("F1", { ll: bund }), stop("F2", { ll: bund })] }], { info, km }).length === 0, "สนามบิน/จุดพิเศษ (kind≠stop) ไม่ถูกย้าย");
// 5) v127 ย้อนกลับเฉพาะที่ข้อเสนอย้าย (ไม่ลบสิ่งที่ผู้ใช้แก้/เพิ่มทีหลัง)
{
  const pt = (zh, extra) => Object.assign({ name: zh, zh, ll: bund, kind: "stop" }, extra);
  const mkDays = () => [{ id: "d1", no: 1, points: [pt("外滩"), pt("F1"), pt("F2")] }, { id: "d2", no: 2, points: [pt("陆家嘴"), pt("G1")] }];
  const jj = v => JSON.parse(JSON.stringify(v));
  const d0 = mkDays(), sg = { type: "end", a: { di: 0, pi: 0, zh: "外滩" } }, NOTE = "ถ่ายตอนเย็นสวย";
  const after = P.ptApply(d0, sg, NOTE), dAfter = d0.map((d, i) => ({ id: d.id, points: after[i] }));
  const rec = P.ptUndoRecord(d0, dAfter, sg, NOTE);
  // 5a) ไม่แก้อะไรต่อ → ย้อนได้เหมือนเดิมทุกอย่าง
  let u = P.ptUndoApply(dAfter, jj(rec));
  ok(u.mode === "exact" && JSON.stringify(u.pts) === JSON.stringify(d0.map(d => d.points)), "ย้อนกลับ: ยังไม่ได้แก้อะไรต่อ → คืนแผนเดิมเป๊ะ");
  // 5b) ยอมรับ แล้วเพิ่มจุดใหม่ + แก้ชื่อจุดอื่น + เพิ่มจุดในวันอื่น แล้วย้อนกลับ → จุดใหม่ต้องไม่หาย
  const cur = dAfter.map(d => ({ id: d.id, points: d.points.map(p => ({ ...p })) }));
  cur[0].points.push(pt("ที่เพิ่มทีหลัง", { zh: "NEW1" })); cur[0].points[0].name = "F1 (แก้ชื่อแล้ว)"; cur[1].points.splice(1, 0, pt("NEW2"));
  const before2 = JSON.stringify(cur);
  u = P.ptUndoApply(cur, jj(rec));
  const z0 = u.pts[0].map(p => p.zh).join(), z1 = u.pts[1].map(p => p.zh).join();
  ok(u.mode === "partial" && u.restored === 1 && u.skipped === 0, "ย้อนกลับหลังแก้ต่อ: ย้อนเฉพาะ 外滩 (1 จุด) ไม่ใช่ทั้งวัน");
  ok(z0 === "外滩,F1,F2,NEW1" && u.pts[0][1].name === "F1 (แก้ชื่อแล้ว)" && u.pts[0].every(p => !p.ptNote), "ย้อนกลับหลังแก้ต่อ: 外滩 กลับตำแหน่งแรก จุดที่เพิ่ม NEW1 และชื่อที่แก้ยังอยู่ ไม่มีหมายเหตุค้าง");
  ok(z1 === "陆家嘴,NEW2,G1", "ย้อนกลับหลังแก้ต่อ: วันอื่นที่ผู้ใช้เพิ่ม NEW2 ไม่ถูกแตะ");
  ok(JSON.stringify(cur) === before2, "ptUndoApply ไม่แก้แผนที่ส่งเข้า (คืนชุดใหม่)");
  // 5c) ผู้ใช้ลบจุดที่ย้ายไปแล้ว → ย้อนไม่ได้ ไม่สร้างจุดคืน ไม่ลบอย่างอื่น
  const del = dAfter.map(d => ({ id: d.id, points: d.points.filter(p => p.zh !== "外滩") }));
  u = P.ptUndoApply(del, jj(rec));
  ok(u.mode === "none" && u.restored === 0 && u.skipped === 1 && JSON.stringify(u.pts) === JSON.stringify(del.map(d => d.points)), "ผู้ใช้ลบจุดที่ย้ายแล้ว: ไม่ย้อน ไม่เปลี่ยนอะไร แจ้งข้าม 1 จุด");
  // 5d) ข้ามวัน (pair): ย้ายสองจุดจากสองวัน แล้วผู้ใช้เพิ่มจุดท้ายวัน → ย้อนคืนทั้งสองจุดที่เดิม จุดที่เพิ่มอยู่
  const pd = [{ id: "d1", no: 1, points: [pt("外滩"), pt("X1")] }, { id: "d2", no: 2, points: [pt("陆家嘴"), pt("Y1")] }];
  const sp = { type: "pair", a: { di: 0, pi: 0, zh: "外滩" }, b: { di: 1, pi: 0, zh: "陆家嘴" } };
  const pa = P.ptApply(pd, sp, "คู่"), pda = pd.map((d, i) => ({ id: d.id, points: pa[i] })), prec = P.ptUndoRecord(pd, pda, sp, "คู่");
  const pc = pda.map(d => ({ id: d.id, points: d.points.map(p => ({ ...p })) })); pc[0].points.push(pt("NEW3")); pc[1].points.push(pt("NEW4"));
  u = P.ptUndoApply(pc, jj(prec));
  ok(u.mode === "partial" && u.pts[0].map(p => p.zh).join() === "外滩,X1,NEW3" && u.pts[1].map(p => p.zh).join() === "陆家嘴,Y1,NEW4", "ข้ามวัน: ย้อนทั้งสองจุดกลับวันเดิมตำแหน่งเดิม จุดที่เพิ่มทีหลังอยู่ครบ");
  // 5e) เก็บข้ามการปิดแอป: บันทึกเป็น JSON ล้วน (localStorage) แล้วอ่านกลับใช้ได้ · ผู้ใช้ลบวันต้นทาง = ข้ามจุดนั้น
  u = P.ptUndoApply(dAfter, JSON.parse(JSON.stringify(rec)));
  ok(u.mode === "exact", "ข้อมูลย้อนกลับเป็น JSON ล้วน เก็บ/อ่านจาก localStorage แล้วยังย้อนได้");
  u = P.ptUndoApply([dAfter[1]], jj(rec)); ok(u.restored === 0 && u.skipped === 1 && u.mode === "none", "วันต้นทางถูกลบไปแล้ว: ไม่เดา ไม่คืนจุด (ข้าม)");
  const ptjs = rd("phototime.js");
  ok(ptjs.includes('PT_KEY = "cd-ptundo-v1"') && ptjs.includes("localStorage.setItem(acctKey(PT_KEY)") && !/JSON\.parse\(PT_UNDO\)|d\.points = old\[i\]/.test(ptjs), "phototime.js: เก็บข้อมูลย้อนกลับใน localStorage แยกตามบัญชี/ทริป และไม่ใช้ภาพจำทั้งวันอีก");
  ok(rd("trips.js").includes("ptUndoDrop(id)") && rd("accounts.js").includes("cd-ptundo-v1:u:"), "ลบทริป/ลบบัญชี: ลบข้อมูลย้อนกลับค้างด้วย");
}
if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
console.log("phototime checks passed");
