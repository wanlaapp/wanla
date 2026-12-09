// ตรวจ phototime-core.js ด้วยข้อมูลจริงใน spot-extras.js: กฎอ่านคำ (เย็น/พระอาทิตย์ตก/กลางคืน/เช้า) + ตัวจัดแผนเสนอข้อ a) ไปจบที่สวยเย็น b) จับคู่ข้ามวัน
// ใช้: node scripts/check-phototime.mjs   (ตั้ง PT_LIST=1 เพื่อพิมพ์ผลจัดหมวดทุกแห่งไว้ตรวจด้วยตา)
import vm from "node:vm";
import { loadSX, rd } from "./sx-lib.mjs";
let bad = 0; const ok = (c, m) => { if (!c) { console.error("✗ " + m); bad++; } else console.log("✓ " + m); };
const { SX_DATA } = loadSX();
const ctx = vm.createContext({});
vm.runInContext(rd("phototime-core.js") + "\n;globalThis.__pt = { ptAnalyze, ptInfo, ptCount, ptSuggest, ptApply, ptMovable, ptRoute };", ctx);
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
if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
console.log("phototime checks passed");
