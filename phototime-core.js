/* ===== จัดแผนตามช่วงแสงถ่ายรูป (v125) · ทำงานในเครื่อง ไม่ใช้ AI ออนไลน์ ไม่ส่งข้อมูลออก =====
   ฟังก์ชันบริสุทธิ์ (ไม่แตะหน้าจอ/ที่เก็บ) ให้ scripts/check-phototime.mjs ทดสอบด้วยข้อมูลจริง
   ที่มาของ "ช่วงเวลาสวย" = ข้อความ best/angle ใน spot-extras.js ที่มีแหล่งอ้างอิงอยู่แล้ว
   อ่านด้วยกฎคำง่าย ๆ (ไทย/จีน/ญี่ปุ่น/อังกฤษ): เย็น/พระอาทิตย์ตก/พลบค่ำ/กลางคืน/เปิดไฟ/เช้า...
   ห้ามเดา: ที่ไหนไม่มีข้อความหรือไม่เจอคำ = "ไม่มีข้อมูล" ไม่ถูกจัดและไม่ถูกจับคู่ */

/* ตัดวลีที่หน้าตาคล้ายแต่ไม่ได้หมายถึงเวลา (อากาศเย็น = ไม่ร้อน · "ก่อนไฟกลางคืนติด" = ให้มาก่อนช่วงค่ำ ไม่ใช่ช่วงค่ำ) */
const PT_STRIP = /ตามเวลาพระอาทิตย์ขึ้น-?ตก|อากาศเย็น|ลมเย็น|น้ำเย็น|เย็นสบาย|อากาศหนาวเย็น|ก่อน\s?(?:ไฟ)?(?:กลางคืน|เปิดไฟ|ค่ำ)(?:ติด)?|มื้อเย็น|อาหารเย็น|ปิดแล้ว/g;
const PT_EVE = /ช่วงเย็น|หรือเย็น|และเย็น|ตอนเย็น|ยามเย็น|แสงเย็น|วิวเย็น|เย็นสวย|เย็น-ค่ำ|เย็นถึง|เย็นก่อน|เย็นชม|เย็นรอ|เย็นอาทิตย์|ยามอัสดง|อัสดง|พระอาทิตย์ตก|อาทิตย์ตก|แสงตก|พลบค่ำ|บลูอาวร์|ทไวไลต์|ซันเซ็ต|บ่ายแก่|บ่ายถึงค่ำ|sunset|dusk|blue hour|twilight|黄昏|日落|夕日|夕陽|夕阳|夕焼け|夕暮れ/i;
const PT_NIGHT = /ช่วงค่ำ|ตอนค่ำ|ยามค่ำ|ค่ำคืน|หลังค่ำ|เย็นถึงค่ำ|ตลาดค่ำ|กลางคืน|เปิดไฟ|ไฟประดับ|ไฟส่องสว่าง|ส่องสว่าง|แสงไฟ|แสงสี(?!ทอง|ส้ม|แดง)|นีออน|ไฟสวย|โคมไฟ|โคมแดง|night|夜景|夜|ライトアップ|イルミネーション/i;
const PT_MORN = /ช่วงเช้า|เช้ามืด|ตอนเช้า|ยามเช้า|แสงเช้า|เช้าตรู่|รุ่งเช้า|พระอาทิตย์ขึ้น|อาทิตย์ขึ้น|ฟ้าสาง|sunrise|日の出|朝日|日出|早晨/i;
/* ข้อความที่พูดว่า "ไม่" / ข้อยกเว้น: ข้ามประโยคนั้น */
const PT_NEG = /ไม่แนะนำ|ไม่สวย|ไม่ควร|หลีกเลี่ยง|ปิดช่วง|ปิดตอน|ยกเว้น|ไม่มี(?:ไฟ|โชว์)/;

/* วิเคราะห์ข้อความหนึ่งช่อง → { eve, night, morning } (boolean) + hits (วลีที่เจอ) */
function ptAnalyze(text) {
  const out = { eve: false, night: false, morning: false, hits: [] };
  for (const seg of String(text || "").split(/[;；\n]|\s\/\s/)) {
    if (!seg.trim() || PT_NEG.test(seg)) continue;
    const s = seg.replace(PT_STRIP, " ");
    for (const [k, re] of [["eve", PT_EVE], ["night", PT_NIGHT], ["morning", PT_MORN]]) { const m = s.match(re); if (m) { out[k] = true; out.hits.push(m[0]); } }
  }
  return out;
}
/* ข้อมูลช่วงแสงของที่เที่ยวหนึ่งแห่ง (entry จาก SX_DATA) → null ถ้าไม่มี best/angle เลย
   late = สวยช่วงเย็น/ค่ำ (ใช้จัดแผน) · why = ข้อความจริงที่เจอ (ตัดสั้น) */
function ptInfo(entry) {
  if (!entry || (!entry.best && !entry.angle)) return null;
  const a = ptAnalyze(entry.best), b = ptAnalyze(entry.angle);
  const eve = a.eve || b.eve, night = a.night || b.night, morning = a.morning || b.morning;
  const hit = [...a.hits, ...b.hits];
  return { eve, night, morning, late: eve || night, any: eve || night || morning, hit: hit.slice(0, 3) };
}
/* นับว่ามีกี่แห่งที่มีข้อมูลช่วงแสง (data = SX_DATA) */
function ptCount(data) {
  const r = { total: 0, withText: 0, eve: 0, night: 0, late: 0, morning: 0, any: 0 };
  for (const k of Object.keys(data || {})) {
    r.total++; const i = ptInfo(data[k]); if (!i) continue;
    r.withText++; if (i.eve) r.eve++; if (i.night) r.night++; if (i.late) r.late++; if (i.morning) r.morning++; if (i.any) r.any++;
  }
  return r;
}

const ptMovable = p => !!p && !!p.ll && (!p.kind || p.kind === "stop") && !p.at;   // สนามบิน/ที่พัก/จุดที่นัดเวลาไว้ ไม่ย้าย
const ptRound = n => Math.round(n * 10) / 10;
/* ระยะรวมตามลำดับจุด (กม. เส้นตรง ไม่ใช่ทางจริง) */
function ptRoute(pts, km) { let t = 0; for (let i = 1; i < pts.length; i++) if (pts[i - 1].ll && pts[i].ll) t += km(pts[i - 1].ll, pts[i].ll); return t; }

/* ข้อเสนอแนะ (ยังไม่ย้ายอะไร) · days = [{no, points:[...]}] · opt = { info: zh→ptInfo|null, km:(a,b)→กม., maxKm }
   ชนิด "end"  = ที่สวยตอนเย็นอยู่กลางวัน → เสนอให้ไปจบวันที่นั่น
   ชนิด "pair" = สองที่สวยตอนเย็นทั้งคู่ ใกล้กัน อยู่คนละวัน → เสนอให้ต่อกันท้ายวัน
   ทุกข้อเสนอมี why (เหตุผลพร้อมตัวเลขจริง) และ ptApply ย้อนกลับได้ด้วยสแนปช็อตของผู้เรียก */
function ptSuggest(days, opt) {
  const km = opt.km, maxKm = opt.maxKm || 1.5, info = zh => { const i = zh ? opt.info(zh) : null; return i && i.late ? i : null; };
  const late = [];   // {di, pi, p}
  days.forEach((d, di) => (d.points || []).forEach((p, pi) => { if (ptMovable(p) && info(p.zh)) late.push({ di, pi, p }); }));
  const out = [], used = new Set(), key = x => x.di + ":" + x.pi;
  // ข้อ b) คู่ข้ามวัน: เลือกคู่ที่ใกล้ที่สุดก่อน ไม่ใช้จุดเดิมซ้ำ
  const pairs = [];
  for (let i = 0; i < late.length; i++) for (let j = i + 1; j < late.length; j++) {
    const A = late[i], B = late[j]; if (A.di === B.di) continue;
    const d = km(A.p.ll, B.p.ll); if (d <= maxKm) pairs.push({ A: A.di < B.di ? A : B, B: A.di < B.di ? B : A, d });
  }
  pairs.sort((x, y) => x.d - y.d).forEach(({ A, B, d }) => {
    if (used.has(key(A)) || used.has(key(B))) return;
    used.add(key(A)); used.add(key(B));
    const left = days[B.di].points.filter(ptMovable).length - 1;
    out.push({ type: "pair", a: { di: A.di, pi: A.pi, zh: A.p.zh, name: A.p.name }, b: { di: B.di, pi: B.pi, zh: B.p.zh, name: B.p.name }, km: ptRound(d), emptied: left < 1,
      why: { km: ptRound(d) } });
  });
  // ข้อ a) ที่สวยตอนเย็นแต่ไม่ได้อยู่ท้ายวัน → เสนอให้เป็นจุดสุดท้าย
  days.forEach((d, di) => {
    const mv = (d.points || []).map((p, pi) => ({ p, pi })).filter(x => ptMovable(x.p));
    if (mv.length < 2) return;
    const last = mv[mv.length - 1]; if (info(last.p.zh) || used.has(di + ":" + last.pi)) return;   // ท้ายวันสวยเย็นอยู่แล้ว (หรืออยู่ในคู่) ไม่ต้องเสนอ
    const cand = mv.filter(x => info(x.p.zh) && !used.has(di + ":" + x.pi)); if (!cand.length) return;
    const pick = cand.find(x => info(x.p.zh).eve) || cand[0];   // พระอาทิตย์ตก/เย็นก่อนกลางคืน
    const before = ptRoute(d.points, km), np = d.points.slice(); np.splice(pick.pi, 1); np.push(d.points[pick.pi]);
    const delta = ptRound(ptRoute(np, km) - before);
    out.push({ type: "end", a: { di, pi: pick.pi, zh: pick.p.zh, name: pick.p.name }, deltaKm: delta, why: { when: info(pick.p.zh).eve ? "eve" : "night" } });
  });
  return out;
}
/* ลงมือย้ายตามข้อเสนอ (คืนชุด points ใหม่ต่อวัน ไม่แก้ของเดิม) + หมายเหตุเหตุผล */
function ptApply(days, s, noteText) {
  const pts = days.map(d => (d.points || []).slice());
  const mk = (p, note) => Object.assign({}, p, { ptNote: note });
  if (s.type === "end") {
    const p = pts[s.a.di][s.a.pi]; pts[s.a.di].splice(s.a.pi, 1); pts[s.a.di].push(mk(p, noteText));
  } else if (s.type === "pair") {
    const A = pts[s.a.di][s.a.pi], B = pts[s.b.di][s.b.pi];
    pts[s.b.di].splice(s.b.pi, 1);
    pts[s.a.di].splice(s.a.pi, 1); pts[s.a.di].push(mk(A, noteText), mk(B, noteText));
  }
  return pts;
}

/* ===== ย้อนกลับเฉพาะที่ข้อเสนอเปลี่ยน (v127) =====
   เดิมคืน points ทั้งวันจากภาพจำ → ลบสิ่งที่ผู้ใช้แก้/เพิ่มทีหลัง · ตอนนี้บันทึกเฉพาะจุดที่ย้าย (ต้นทาง ตำแหน่งเดิม) แล้วย้อนเฉพาะจุดนั้น
   days = [{id, points}] · ไม่แก้ของเดิม คืนชุด points ใหม่ต่อวัน */
const ptJ = v => JSON.stringify(v);
function ptUndoRecord(daysBefore, daysAfter, s, note) {
  const idOf = (days, di) => (days[di] || {}).id;
  const cp = v => JSON.parse(ptJ(v));
  const items = [], touched = [];
  const add = x => { const p = (daysBefore[x.di].points || [])[x.pi]; items.push({ fromId: idOf(daysBefore, x.di), idx: x.pi, zh: p.zh, point: cp(p) }); };
  add(s.a); if (s.type === "pair") add(s.b);
  const dis = s.type === "pair" ? [s.a.di, s.b.di] : [s.a.di];
  dis.forEach(di => touched.push({ id: idOf(daysBefore, di), before: cp(daysBefore[di].points || []), after: cp(daysAfter[di].points || []) }));
  return { note, items, touched, dest: idOf(daysBefore, s.a.di) };
}
/* คืน { pts: [points ใหม่ต่อวัน], mode: "exact"|"partial"|"none", restored, skipped } */
function ptUndoApply(days, rec) {
  const pts = days.map(d => (d.points || []).slice()), byId = new Map(days.map((d, i) => [d.id, i]));
  const untouched = rec.touched.every(t => byId.has(t.id) && ptJ(days[byId.get(t.id)].points || []) === ptJ(t.after));
  if (untouched) { rec.touched.forEach(t => { pts[byId.get(t.id)] = JSON.parse(ptJ(t.before)); }); return { pts, mode: "exact", restored: rec.items.length, skipped: 0 }; }
  let restored = 0, skipped = 0;
  const dest = byId.get(rec.dest);
  /* หาจุดที่ถูกย้ายไป (มี ptNote ตรงกันและ zh เดียวกัน) แล้วคืนที่เดิม · จุดที่ผู้ใช้ลบ/แก้ชื่อไปแล้ว = ข้าม ไม่เดา */
  const sorted = rec.items.slice().sort((a, b) => a.idx - b.idx);
  sorted.forEach(it => {
    const from = byId.get(it.fromId); let at = -1, inDay = -1;
    if (dest !== undefined) { at = pts[dest].findIndex(p => p && p.ptNote === rec.note && p.zh === it.zh); inDay = at >= 0 ? dest : -1; }
    if (at < 0) { for (let i = 0; i < pts.length && at < 0; i++) { const k = pts[i].findIndex(p => p && p.ptNote === rec.note && p.zh === it.zh); if (k >= 0) { at = k; inDay = i; } } }
    if (at < 0 || from === undefined) { skipped++; return; }
    pts[inDay].splice(at, 1);
    pts[from].splice(Math.min(it.idx, pts[from].length), 0, JSON.parse(ptJ(it.point)));
    restored++;
  });
  return { pts, mode: restored ? "partial" : "none", restored, skipped };
}
