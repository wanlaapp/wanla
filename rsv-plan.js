/* ===== v143: การจอง → แผนรายวัน (ทางเดียว) =====
   บันทึก/แก้/ลบรายการในหน้า "การจอง" แล้วแผนของวันนั้นเปลี่ยนตาม: เที่ยวบิน → S.flights + สนามบินในวัน · ที่พัก → ที่พักของคืนที่เข้าพักจริง · รถ/รถไฟ/ตั๋ว → จุดพร้อมเวลานัด
   ผูกกันด้วย rsv = id ของรายการจอง (สุ่ม ไม่มีความหมายในตัว) แตะเฉพาะของที่ผูกไว้ ไม่กวาดของที่ผู้ใช้ใส่เอง
   แผนรายวันซิงก์กับบัญชี/ทริปร่วมได้ จึงส่งไปแค่ ชื่อ วัน เวลา เส้นทาง · ห้ามใส่ รหัสจอง เบอร์โทร ราคา คนขับ เลขกรมธรรม์ โน้ต (ตรวจใน scripts/check-rsv-plan.mjs) */
const rpOn = it => !!it && it.status !== "cancel";
/* v164: ข้อความไทยปนจีน ("ทางออก E1 สถานีชุนซีลู่ (春熙路地铁站E1口)") ใช้เฉพาะชื่อจีน เอาไปค้นใน Amap/ให้คนขับดูได้ */
const rpZh = s => { s = String(s || ""); if (!/[一-龥぀-ヿ]/.test(s)) return ""; return /[ก-๙]/.test(s) ? (s.match(/[一-龥぀-ヿ][一-龥぀-ヿA-Za-z0-9·]*/g) || [""]).sort((a, b) => b.length - a.length)[0] : s; };
/* จุดที่ผูกกับการจองซึ่งไม่มีในเครื่องนี้ (แผนซิงก์มาจากอีกเครื่อง / ทริปสำเนา) = ไม่มีเจ้าของในเครื่องนี้ การจองที่ใส่ใหม่รับช่วงต่อได้ */
/* v159: จุดเดียวมีเจ้าของได้หลายใบ (ทั้งคู่จองขบวน/ตั๋วเดียวกัน) · rsv = ใบแรก rsvCo = ใบอื่น · คนหนึ่งลบหรือย้ายใบของตัวเอง จุดยังอยู่ให้อีกคน */
const rpIds = p => p && p.rsv ? [p.rsv].concat(Array.isArray(p.rsvCo) ? p.rsvCo.filter(x => typeof x === "string" && x !== p.rsv) : []) : [];
function rpSetIds(p, ids) { ids = [...new Set(ids)].slice(0, 12); if (ids.length) p.rsv = ids[0]; else delete p.rsv; if (ids.length > 1) p.rsvCo = ids.slice(1); else delete p.rsvCo; }
const RP_BK = ["rsv", "rsvCo", "rsvPart", "rsvOwn", "bkOn", "bkAt", "bkId", "bkIn"];   // ช่องที่ผูกจุดกับใบจอง
/* v160: ตัวตนของตั๋ว = เลขขบวน (รถไฟ) หรือชื่อตั๋ว + วัน + เวลาบนใบ · ไม่ใช่ชื่อสถานที่ (ตั๋วสองใบในที่เดียวกันเป็นคนละใบ) และไม่ใช่ชื่อบนการ์ด (ผู้ใช้แก้ได้)
   เก็บเป็นรหัสย่อ ไม่ส่งข้อความเพิ่มให้เพื่อน · จุดที่แอปสร้างเก็บที่ bkId (shared-core.js ใช้จับคู่ตอนรวม) · สถานที่ที่ผู้ใช้ใส่ไว้ก่อนแล้วตั๋วไปผูก เก็บที่ bkIn (จับคู่แบบสถานที่ปกติ) */
const rpHash = t => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a ^ a >>> 16) >>> 0).toString(36) + ((b ^ b >>> 13) >>> 0).toString(36); };
function rpCore(it) {
  const no = String(it.title || "").replace(/([A-Za-z])[\s-]+(?=\d)/g, "$1"), low = x => String(x || "").toLowerCase().replace(/\s+/g, ""), han = x => (String(x || "").match(/[\u4e00-\u9fff]+/g) || []).join("");
  if (it.type === "transfer") return "";   // รถ: เพื่อนเห็นแค่ป้ายกลาง เทียบกันไม่ได้
  if (it.type === "rail") { const m = /(?:^|[^A-Za-z0-9])([A-Z]{1,2}\d{1,5}|\d{2,5})(?![A-Za-z0-9])/i.exec(no); return rpHash("r|" + (m ? m[1].toUpperCase() : low(it.title) + "|" + (han(it.from) || low(it.from)).replace(/站$/, ""))); }
  return rpHash("t|" + (han(it.title) || low(it.title)));
}
const rpIdOf = p => p.bkId || p.bkIn || "", rpAtOf = p => p.bkAt !== undefined ? p.bkAt : p.at || "";   // เวลาบนใบ (ไม่ใช่เวลาที่ผู้ใช้ตั้งเองในแผน)
/* ใช้ตอนรวมทริป (shared-core.js เรียกผ่าน point/apart): เจ้าของของจุดเดียวกันรวมกัน ใครถอนตัวเองออกก็ถอนตาม */
function rpMergeIds(m, l, r, b) {
  if (b && l.desc !== b.desc && r.desc !== b.desc && RP_ARR.test(l.desc || "") !== RP_ARR.test(r.desc || "")) m.desc = RP_ARR.test(l.desc || "") ? r.desc : l.desc;   // v161: โน้ตที่คนพิมพ์ ชนะ "ถึง 10:20" ที่แอปใส่
  if (b && !rpIds(b).length && !l.rsvOwn !== !r.rsvOwn) { const x = l.rsvOwn ? l : r, y = l.rsvOwn ? r : l; if (y.at !== b.at) { if (x.at === undefined) delete m.at; else m.at = x.at; m.rsvOwn = y.at || 1; } }   // เพื่อนเพิ่งตั้งเวลาของสถานที่ ขณะที่เราผูกตั๋ว: เวลาตั๋วขึ้นการ์ด เวลาของเพื่อนเก็บไว้คืนตอนลบตั๋ว
  if (!b && !m.rsvOwn && l.desc !== r.desc) {   // ต่างคนใส่ตั๋วเดียวกันก่อนซิงก์: โน้ตที่คนพิมพ์ ชนะข้อความที่แอปใส่
    const o = rsvLoad().find(x => rpIds(l).includes(x.id)), a = o && rpAuto(o, l.rsvPart); m.desc = a && l.desc === a.desc ? r.desc : l.desc; if (m.desc === undefined) delete m.desc; if (m.desc === l.desc) rpNote(m, r, a ? a.desc : null);
  }
  const L = rpIds(l), R = rpIds(r), B = rpIds(b); if (L.length + R.length < 2) return true;
  const all = [...new Set([...B, ...L, ...R])].filter(x => !(B.includes(x) && (!L.includes(x) || !R.includes(x)))); if (all.length) {
    rpSetIds(m, all); if (!l.rsvPart !== !r.rsvPart) { const x = l.rsvPart ? l : r; ["rsvPart", "rsvOwn", "bkOn", "bkAt", "bkId", "bkIn", "at"].forEach(k => { if (x[k] === undefined) delete m[k]; else m[k] = x[k]; }); }   // ฝั่งหนึ่งถอนใบของตัวเองจนจุดคืนสภาพ แต่อีกคนยังถืออยู่
    return true;
  }
  if (!m.rsvOwn) return false;   // ต่างคนต่างลบใบของตัวเองพร้อมกัน = ไม่เหลือใครจอง เอาจุดออก
  if (typeof m.rsvOwn === "string") m.at = m.rsvOwn; else delete m.at; RP_BK.forEach(k => { delete m[k]; }); return true;
}
/* อีกฝั่งเอาจุดออก (ลบใบของเขา) แต่ฝั่งนี้เพิ่งผูกใบเพิ่ม: เหลือเฉพาะเจ้าของที่ยังอยู่ */
function rpLeft(p, b) { const k = rpIds(p).filter(x => !rpIds(b).includes(x)); if (!k.length || k.length === rpIds(p).length) return p; const m = JSON.parse(JSON.stringify(p)); rpSetIds(m, k); return m; }
/* คนละจุดหรือไม่ (คืนสองจุด): ต่างคนเพิ่งใส่ที่เดียวกันคนละเวลา · คนหนึ่งย้ายเวลาใบของตัวเอง ขณะที่อีกคนเพิ่งผูกใบเข้ามาที่เวลาเดิม */
function rpApart(l, r, b) {
  if (!l.rsvPart || !r.rsvPart || !rpAtOf(l) || !rpAtOf(r) || rpAtOf(l) === rpAtOf(r)) return null; const L = rpIds(l), R = rpIds(r), B = rpIds(b);
  if (!b) return L.some(x => R.includes(x)) ? null : [l, r];
  const cut = (stay, go) => { const k = rpIds(stay).filter(x => !B.includes(x) && !rpIds(go).includes(x)); if (rpAtOf(stay) !== rpAtOf(b) || !k.length) return null; const m = JSON.parse(JSON.stringify(stay)); rpSetIds(m, k); return m; };
  const x = cut(r, l); if (x) return [l, x]; const y = cut(l, r); return y ? [y, r] : null;
}
const rpOrphan = p => { const l = rpIds(p); return !!l.length && !rsvLoad().some(r => l.includes(r.id)); };
const rpDayAt = iso => iso ? S.days.findIndex((_, i) => tripISO(i) === iso) : -1;

/* ---------- ที่พัก: คืนวันเช็กอิน ถึงก่อนเช็กเอาต์ = จุดจบวัน · เช้าวันถัดไปจนถึงวันเช็กเอาต์ = จุดเริ่มวัน ---------- */
function rpHotelPoint(it) {
  const main = it.nameEn || it.title, zh = it.nameZh || rpZh(it.title) || main;
  return { kind: "hotel", name: it.nameTh && it.nameTh !== main ? main + " (" + it.nameTh + ")" : main, zh, desc: [it.time ? "เช็กอิน " + it.time : "", it.endTime ? "เช็กเอาต์ " + it.endTime : "", it.address].filter(Boolean).join(" · "), rsv: it.id };
}
const RP_HO_LL = new Map();
/* v165: หมุดที่จำไว้ใช้ต่อได้เฉพาะโรงแรมเดิม (ชื่อใดชื่อหนึ่งยังตรง) · เปลี่ยนใบเป็นอีกโรงแรม = หมุดเก่าไม่ตามไป */
const rpHoNames = p => [p.zh, p.name, String(p.name || "").replace(/ \([^()]*[ก-๙][^()]*\)$/, "")].filter(Boolean);
function rpHoLL(it, pt) { const l = RP_HO_LL.get(it.id), n = [...rpHoNames(pt), it.title]; return l && (!l.nm || l.nm.some(x => n.includes(x))) ? l.slice() : null; }
function rpHotelOff(id) {   // เอาที่พักของการจองนี้ออกจากทุกคืน (จำตำแหน่งที่ผู้ใช้ปักไว้)
  S.days.forEach(d => ["start", "end"].forEach(k => { const p = d[k]; if (p && p.kind === "hotel" && p.rsv === id) { if (p.ll) RP_HO_LL.set(id, Object.assign(p.ll.slice(), { nm: rpHoNames(p) })); delete d[k]; } }));
}
function rpHotel(it) {
  rpHotelOff(it.id); const hit = new Set();
  const pt = rpHotelPoint(it); let ll = rpHoLL(it, pt); const same = p => p && p.kind === "hotel" && (p.zh === pt.zh || p.name === pt.name || p.name === it.title), free = p => !p || p.kind !== "hotel" || !p.rsv || rpOrphan(p);   // ที่พักของการจองอื่นไม่ถูกทับ · ที่พักที่ใส่ลอยๆ ไว้ ยึดตามการจอง
  if (rpOn(it) && it.date) {
    /* ที่พักชื่อเดียวกันที่ใส่ลอยๆ ไว้คืนอื่น (รุ่นเก่าใส่ให้ทุกวัน) = เอาออก วันพักยึดตามการจอง */
    S.days.forEach((d, i) => ["start", "end"].forEach(k => { if (d[k] && same(d[k]) && free(d[k])) { if (!ll && d[k].ll) ll = d[k].ll; hit.add(i + k); d[k] = null; } }));
    const out = it.endDate && it.endDate > it.date ? it.endDate : "";
    S.days.forEach((d, i) => {
      const iso = tripISO(i), put = k => { if (!free(d[k])) return; if (!ll && same(d[k]) && d[k].ll) ll = d[k].ll; d[k] = Object.assign({}, pt); hit.add(i + k); };
      if (iso >= it.date && (out ? iso < out : iso === it.date)) put("end");
      if (iso > it.date && (out ? iso <= out : rpNext(it.date) === iso)) put("start");
    });
  }
  S.days.forEach(d => ["start", "end"].forEach(k => { if (d[k] === null) delete d[k]; else if (d[k] && d[k].rsv === it.id) { if (ll) d[k].ll = ll.slice(); } }));
  if (hit.size) RP_HO_LL.delete(it.id); return hit.size;   // ยกเลิกไว้ = จำหมุดไว้ก่อน เผื่อเปลี่ยนใจ
}
/* คืนที่ว่างลงเพราะที่พักอื่นถูกยกเลิก/ย่น: ใส่ที่พักที่จองทับช่วงนั้นอยู่แทน · เฉพาะช่องที่เพิ่งว่าง ไม่แตะที่ผู้ใช้เอาออกเอง */
function rpHotelFill(it, freed) {
  if (!rpOn(it) || !it.date) return 0;
  const out = it.endDate && it.endDate > it.date ? it.endDate : "", pt = rpHotelPoint(it), own = S.days.flatMap(d => [d.start, d.end]).find(p => p && p.rsv === it.id && p.ll), ll = own ? own.ll : rpHoLL(it, pt); let n = 0;
  S.days.forEach((d, i) => { const iso = tripISO(i), put = k => { if (d[k] || !freed.has(i + k)) return; d[k] = Object.assign({}, pt); if (ll) d[k].ll = ll.slice(); n++; };
    if (iso >= it.date && (out ? iso < out : iso === it.date)) put("end");
    if (iso > it.date && (out ? iso <= out : rpNext(it.date) === iso)) put("start"); });
  return n;
}
function rpNext(iso) { const d = parseISO(iso); d.setDate(d.getDate() + 1); return isoOf(d); }

/* v152: ตั๋วใบเดียวกันแยกรายคน (รถไฟ/ตั๋ว/รถ ชื่อ วัน เวลา เส้นทางเดียวกัน) = จุดเดียวในแผน ไม่ใช่สองจุดหน้าตาเหมือนกัน */
const RP_STOP_T = ["rail", "ticket", "transfer"];
const rpStopKey = r => [r.type, r.title, r.from, r.to, r.pickup, r.dropoff, r.place, r.session, r.date, r.time, r.endDate].map(x => String(x || "").toLowerCase().replace(/\s+/g, "").replace(/([\u4e00-\u9fa5])[站駅]$/, "$1")).join("|");
const rpHasStop = id => S.days.some(d => (d.points || []).some(p => p.rsvPart && rpIds(p).includes(id)));
function rpStopTwin(it) { const l = rsvLoad(), k = rpStopKey(it); return l.find(r => r.id !== it.id && rpOn(r) && RP_STOP_T.includes(r.type) && rpStopKey(r) === k && rpHasStop(r.id) && !rpHasStop(it.id)); }
/* สองใบที่ย้ายมาเจอกันทีละใบ = เหลือจุดเดียว เก็บจุดที่ผู้ใช้ปักหมุด/จัดไว้ และเติมสิ่งที่อีกจุดมี */
function rpStopMerge() {
  const l = rsvLoad().filter(r => rpOn(r) && RP_STOP_T.includes(r.type)), g = new Map(); let n = 0; l.forEach(r => { const k = rpStopKey(r); if (!g.has(k)) g.set(k, []); g.get(k).push(r.id); });
  g.forEach(ids => { if (ids.length < 2) return; ["a", "b"].forEach(part => {
    const ps = [...new Set(ids.flatMap(id => { const h = rpDetach(id, part); return h ? [h.p] : []; }))]; if (ps.length < 2) return;
    const keep = ps.find(p => p.rsvOwn) || ps.find(p => p.ll) || ps[0];
    ps.forEach(p => { if (p === keep) return; Object.keys(p).forEach(k => { if (keep[k] === undefined && !RP_BK.concat("pk", "pub").includes(k)) keep[k] = p[k]; }); rpAbsorb(keep, p); n++; });
  }); });
  return n;
}
/* จุดซ้ำของสิ่งเดียวกัน: เหลือจุดเดียว รวมเจ้าของ */
function rpAbsorb(keep, p) { rpNote(keep, p, null); rpSetIds(keep, rpIds(keep).concat(rpIds(p))); S.days.forEach(d => { const i = (d.points || []).indexOf(p); if (i >= 0) d.points.splice(i, 1); }); }
/* v159: จุดที่จองไว้จำวันบนใบจอง (bkOn) · bkAt = เวลาบนใบ (ผู้ใช้แก้เวลาในแผนเองไม่นับว่าผิด) · วันทริปเปลี่ยนโดยใครก็ตาม = ทุกจุดที่จองไว้ (รวมของเพื่อน) กลับไปวันของมัน · จุดเดียวกันที่ซ้ำเพราะสองเครื่องย้ายพร้อมกัน = เหลือจุดเดียว */
function rpPlaceStops(move) {
  const all = () => S.days.flatMap((d, i) => (d.points || []).filter(p => p.rsvPart && rpIds(p).length).map(p => ({ p, d, i }))), g = new Map(); let n = 0;
  /* ใบที่เครื่องนี้ลบ/ยกเลิก/เปลี่ยนวันไปแล้ว แต่ยังติดอยู่กับจุดที่เพื่อนเพิ่งย้ายหรือแก้ = ถอนออก */
  const sh = activeTrip().shared, gone = (sh && sh.gone) || [], bk = new Map(rsvLoad().map(r => [r.id, r])), redo = [];
  all().forEach(({ p, d }) => rpIds(p).forEach(id => {
    const x = bk.get(id); if (!(gone.includes(id) || (x && (!rpOn(x) || (p.bkOn && ![x.date, x.endDate].includes(p.bkOn)))))) return;
    n++; const was = JSON.parse(JSON.stringify(p)); rpDrop(d, p, id); if (x && rpOn(x)) { RP_KEEP.delete(id + p.rsvPart); redo.push([x, was]); }   // สำเนาเก่า ไม่ใช่การ์ดที่ผู้ใช้เอาออก
  }));
  redo.forEach(([r, p]) => { if (!rpHasStop(r.id)) rpStopSync(r); const h = rpDetach(r.id, p.rsvPart), a = h && !p.rsvOwn && rpAuto(r, p.rsvPart); if (a) rpCarry(h.p, p, a); });   // สิ่งที่เพื่อนแก้บนการ์ดเก่า ตามไปการ์ดใหม่
  const seen = new Map(); all().forEach(({ p }) => rpIds(p).forEach(id => {   // ใบเดียวสองจุด หรือจุดยังเป็นเวลาเก่าก่อนแก้ใบ
    const r = bk.get(id); if (!r) return; const k = id + p.rsvPart, at = (p.rsvPart === "b" ? r.endTime : r.time) || "", late = p.bkAt !== undefined && p.bkAt !== at && !(rpIds(p).length > 1 && (!at || !p.bkAt));
    seen.set(k, (seen.get(k) || 0) + 1); if (seen.get(k) === 2 || late) { n++; rpStopSync(r); }
  }));
  all().forEach(x => { if (!rpIdOf(x.p)) return; const k = [x.p.rsvPart, rpIdOf(x.p), x.p.bkOn || tripISO(x.i), rpAtOf(x.p)].join("|"); if (!g.has(k)) g.set(k, []); g.get(k).push(x); });
  g.forEach(l => { if (l.length < 2) return; const keep = l.find(x => x.p.rsvOwn) || l.find(x => tripISO(x.i) === x.p.bkOn) || l[0]; l.forEach(x => { if (x !== keep) { rpAbsorb(keep.p, x.p); n++; } }); });
  all().forEach(({ p, d, i }) => { if (!p.bkOn) return; const di = rpDayAt(p.bkOn); if (di === i || (!move && di >= 0)) return; if (p.rsvOwn) { const q = rpLoose(p); n++; if (di >= 0) rpPut(di, q); return; } d.points.splice(d.points.indexOf(p), 1); n++; if (di >= 0) rpPut(di, p); else rpIds(p).forEach(id => { if (bk.has(id)) RP_KEEP.set(id, p); }); });
  return n;
}
/* โน้ตบนสองจุดที่ต้องรวมกัน: เก็บทั้งคู่ */
const RP_ARR = /^ถึง \d{1,2}:\d{2}$/;   // ข้อความที่แอปใส่ให้รถไฟ
function rpNote(keep, p, skip) { const d = p && p.desc; if (!d || d === skip || RP_ARR.test(d) || (keep.desc || "").includes(d)) return; keep.desc = !keep.desc || keep.desc === skip || RP_ARR.test(keep.desc) || d.includes(keep.desc) ? d : keep.desc + " · " + d; }
/* ช่องที่คนแก้เองบนสำเนาเก่า → การ์ดปัจจุบัน (เฉพาะช่องที่การ์ดปัจจุบันยังเป็นค่าที่แอปใส่) */
function rpCarry(to, from, a) {
  rpNote(to, from, a.desc); if (from.pub || rpIdOf(from) !== rpIdOf(to)) return;
  ["name", "zh"].forEach(f => { if (from[f] && from[f] !== a[f] && to[f] === a[f] && !(f === "name" && /^🚆 /.test(from.name))) to[f] = from[f]; });
  ["en", "ll", "llAuto", "llFor", "tag"].forEach(f => { if (from[f] !== undefined && (to[f] === undefined || f === "tag")) to[f] = JSON.parse(JSON.stringify(from[f])); });
  if (from.stay !== undefined && from.stay !== a.stay && (to.stay === undefined || to.stay === a.stay)) to.stay = from.stay;
  if (from.at && from.at !== from.bkAt && from.bkAt === a.at && to.at === to.bkAt) to.at = from.at;
}
/* ตั๋วที่ผูกกับสถานที่ของผู้ใช้ ต้องไปวันอื่น: คืนสถานที่ แล้วแยกตั๋วเป็นการ์ดของมันเอง */
function rpLoose(p) {
  const q = { tag: p.tag, name: p.name, zh: p.zh, rsvPart: p.rsvPart, bkOn: p.bkOn, bkAt: p.bkAt || "" }; if (p.bkIn) q.bkId = p.bkIn; if (p.bkAt) q.at = p.bkAt; ["en", "ll", "llAuto", "llFor"].forEach(k => { if (p[k] !== undefined) q[k] = JSON.parse(JSON.stringify(p[k])); }); rpSetIds(q, rpIds(p));
  rpFree(p); return q;
}
function rpFree(p) { if (typeof p.rsvOwn === "string") p.at = p.rsvOwn; else delete p.at; RP_BK.forEach(k => { delete p[k]; }); }
/* การ์ดที่เพิ่งเอาออก (ใบยกเลิก/วันอยู่นอกทริป): กลับมาเมื่อไรได้ชื่อ โน้ต หมุดเดิมคืน · v162: เก็บในเครื่องข้างๆ ใบจอง (ไม่ซิงก์ ไม่ส่งให้ใคร) ปิดแอปแล้วไม่หาย · ใบถูกลบ = ลบตาม */
const RP_KEEP = {
  key: () => acctKey("cd-rsv-keep-v1"),
  all() { try { const o = JSON.parse(localStorage.getItem(this.key())); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } },
  put(o) { try { const live = new Set(Object.values(rsvAll()).flat().map(r => r && r.id)), k = Object.keys(o).filter(x => live.has(x.slice(0, -1))).slice(-80); if (k.length) localStorage.setItem(this.key(), JSON.stringify(Object.fromEntries(k.map(x => [x, o[x]])))); else localStorage.removeItem(this.key()); } catch (e) { } },
  get(k) { try { const v = JSON.parse(this.all()[k]); return v && v.p && typeof v.p === "object" && typeof v.p.rsvPart === "string" ? v : null; } catch (e) { return null; } },   // อ่านไม่ออก = ไม่ใช้
  /* a = ค่าที่แอปใส่ให้การ์ดตอนเอาออก · ใบถูกแก้ระหว่างนั้น ช่องที่ผู้ใช้ไม่ได้แก้เองต้องตามใบ (v163) */
  set(id, p, a) { const o = this.all(), k = id + p.rsvPart, r = a ? null : rsvLoad().find(x => x.id === id); delete o[k]; o[k] = JSON.stringify({ p, a: rpAutoLite(a || (r && rpAuto(r, p.rsvPart))) }); this.put(o); },
  delete(k) { const o = this.all(); if (k in o) { delete o[k]; this.put(o); } }
};
/* ถอนใบหนึ่งออกจากจุด: ยังมีเจ้าของคนอื่น = จุดอยู่ · เป็นสถานที่ที่ผู้ใช้ใส่ไว้ก่อน = คืนสภาพเดิม · นอกนั้นเอาออก */
const rpAutoLite = a => a ? { name: a.name, zh: a.zh, desc: a.desc, stay: a.stay, at: a.at } : null;
function rpDrop(day, p, id, a) {
  if (p.ll) RP_HO_LL.set(id + p.rsvPart, { zh: p.zh, ll: p.ll, by: p.llAuto, f: p.llFor });   // จำหมุดไว้ เผื่อเปลี่ยนใจหลังยกเลิก
  const left = rpIds(p).filter(x => x !== id); if (left.length) return rpSetIds(p, left);
  if (p.rsvOwn) return rpFree(p);
  RP_KEEP.set(id, p, a); const i = day.points.indexOf(p); if (i >= 0) day.points.splice(i, 1);
}
/* วางจุดที่จองไว้ลงวัน: มีสถานที่เดียวกันที่ผู้ใช้ใส่ไว้เองอยู่แล้ว = ผูกกับจุดนั้น ไม่เพิ่มซ้ำ */
function rpPut(di, p) {
  const q = !p.pub && !stTrain(p) && S.days[di].points.find(q => (q.kind || "stop") === "stop" && !q.rsv && (q.zh || q.name) === (p.zh || p.name)); if (!q) return rpInsert(di, p);
  Object.assign(q, { rsvPart: p.rsvPart, rsvOwn: q.at || 1, bkIn: rpIdOf(p), bkOn: p.bkOn || tripISO(di), bkAt: rpAtOf(p) }); rpSetIds(q, rpIds(p)); if (p.at) q.at = p.at;
  const own = rsvLoad().find(x => rpIds(p).includes(x.id)), auto = own && rpAuto(own, p.rsvPart); rpNote(q, p, auto ? auto.desc : null);
}
/* ลบวัน: ตั๋ว/รถของทุกคนในวันนั้น ถ้าวันที่บนตั๋วยังอยู่ในทริป = ไปอยู่วันที่ถูก (เดิมของเพื่อนหายไปกับวัน จนกว่าแอปของเขาจะซิงก์) */
function rpDayGone(day) { (day.points || []).filter(p => p.rsvPart && p.bkOn).forEach(p => { const di = rpDayAt(p.bkOn); if (di >= 0) rpPut(di, p.rsvOwn ? rpLoose(p) : p); }); }
function rpStopHand(b, a, after) {   // ใบที่ถือจุดไว้ถูกลบ/ยกเลิก/ย้าย: ส่งจุดเดิมให้ใบของอีกคน (ลำดับและหมุดที่ผู้ใช้จัดไว้อยู่ครบ)
  if (!RP_STOP_T.includes(b.type) || !rpHasStop(b.id) || (a && rpOn(a) && rpStopKey(a) === rpStopKey(b))) return;
  const t = after.find(r => r.id !== b.id && rpOn(r) && rpStopKey(r) === rpStopKey(b) && !rpHasStop(r.id)); if (!t) return;
  S.days.forEach(d => (d.points || []).forEach(p => { if (p.rsvPart && rpIds(p).includes(b.id)) { if (p.ll) RP_HO_LL.set(b.id + p.rsvPart, { zh: p.zh, ll: p.ll, by: p.llAuto, f: p.llFor }); rpSetIds(p, rpIds(p).map(x => x === b.id ? t.id : x)); if (p.pk) p.pk = t.id + p.rsvPart; } }));
}

/* ---------- เที่ยวบิน ---------- */
/* v152: เที่ยวเดียวกันถูกเก็บสองครั้ง (สองคนจองแยกใบแล้วย้ายวันทีละใบ) = รวมเหลือเที่ยวเดียว การ์ดเดียว */
function rpMergeSame() {
  const l = rsvLoad(); let n = 0;
  for (let i = 0; i < S.flights.length; i++) for (let j = S.flights.length - 1; j > i; j--) {
    const a = S.flights[i], b = S.flights[j]; if (rpNo(a.no) !== rpNo(b.no) || (!a.no && (!a.from || !a.to || a.dep !== b.dep)) || !a.date || a.date !== b.date || (a.from && b.from && a.from !== b.from) || (a.to && b.to && a.to !== b.to)) continue;
    const on = S.days.some(d => (d.points || []).some(p => flMine(p, b))); flRemove(j); n++;
    ["from", "to", "dep", "arr", "termD", "termA", "gate"].forEach(k => { if (!a[k] && b[k]) a[k] = b[k]; });
    if (b.rsv && !l.some(r => r.id === a.rsv && rpOn(r))) a.rsv = b.rsv;
    if (on && !S.days.some(d => (d.points || []).some(p => flMine(p, a)))) addFlightsToDays([a]);
  }
  if (n) rpAirDesc(); return n;
}

/* ข้อความเวลาใต้จุดสนามบินที่ซิงก์ไว้ เขียนใหม่จากเที่ยวบินจริงทุกครั้ง (ไม่ต่อท้ายซ้ำ) */
function rpAirDesc() {
  S.days.forEach(d => (d.points || []).forEach(p => {
    if (p.kind !== "air" || !Array.isArray(p.syn) || !p.syn.length) return;
    const fs = S.flights.filter(f => f.id && p.syn.includes(f.id)), a = fs.find(f => f.to === p.code), b = fs.find(f => f.from === p.code);
    p.desc = [a && a.arr ? "ถึง " + a.arr : "", b && b.dep ? (a ? "ต่อเครื่อง " : "ออก ") + b.dep : ""].filter(Boolean).join(" · ");
  }));
}
/* v151: คนที่บินเที่ยวเดียวกัน (f.pax = [{id รายการจอง, n ชื่อเล่น, s ที่นั่ง}]) และที่นั่งรวม คำนวณจากการจองในเครื่องนี้ · เครื่องที่ไม่มีการจอง (บัญชีเดียวกันอีกเครื่อง) ใช้ค่าที่ซิงก์มา ไม่แตะ · ห้ามใส่รหัสจอง */
const rpNo = s => String(s || "").toUpperCase().replace(/\s+/g, "");
/* เที่ยวเดียวกันไหม: เลข+วัน · ไม่ใส่เลขทั้งคู่ = เส้นทาง+วัน (และเวลาออกไม่ขัดกัน) */
const rpSameFl = (f, r) => (r.date || "") === (f.date || "") && (f.no ? rpNo(r.no) === rpNo(f.no) : !rpNo(r.no) && !!f.date && !!f.from && !!f.to && rpNo(r.from) === rpNo(f.from) && rpNo(r.to) === rpNo(f.to) && (!r.time || !f.dep || r.time === f.dep));
const rpFlightRsvs = (f, list) => list.filter(r => r.type === "flight" && rpOn(r) && (r.id === f.rsv || rpSameFl(f, r))).sort((a, b) => (b.id === f.rsv) - (a.id === f.rsv));
/* ทุกคนในเที่ยวนี้: จากการจองในเครื่องนี้ + คนที่ใส่ไว้จากอีกเครื่องของบัญชีเดียวกัน (มีใน f.pax แต่ไม่มีการจองที่นี่ = ไม่มีรหัส แก้ที่เครื่องนั้น) */
function rpPeople(f, list) {
  const mine = rsvPeople(rpFlightRsvs(f, list)), known = new Set(list.map(r => r.id));
  const far = (Array.isArray(f.pax) ? f.pax : f.rsv ? [{ id: f.rsv, n: "", s: f.seat }] : []).filter(p => p && p.id && !known.has(p.id)).map(p => ({ id: "", far: p.id, n: p.n || "", s: p.s || "", code: "" }));
  return mine.concat(far.filter(p => !mine.some(r => rsvSamePerson(r, p) || (!r.n && !p.n))));
}
function rpPax(d, list) {
  let ch = false;
  (d && d.flights || []).forEach(f => {
    const m = f ? rpFlightRsvs(f, list) : []; if (!m.length) return;
    const rows = rpPeople(f, list), seats = [...new Set(rows.flatMap(r => rsvSeats(r.s)))], pax = rows.length > 1 || rows[0].n ? rows.map(r => ({ id: r.id || r.far, n: r.n, s: r.s })) : null;
    if (seats.length && seats.slice().sort().join() !== String(f.seat || "").split(",").sort().join()) { f.seat = seats.join(","); ch = true; }
    else if (!seats.length && m.length > 1 && f.pax && f.seat) { f.seat = ""; ch = true; }
    if (JSON.stringify(pax || undefined) !== JSON.stringify(f.pax)) { if (pax) f.pax = pax; else delete f.pax; ch = true; }
  });
  return ch;
}
/* ---------- v154: ทริปร่วม ขาบินในแผนเป็นของหลายคน ---------- */
function rpLegIn(t, days, f) {   // จุดปลายทาง (และต้นทาง) ของเที่ยวนี้ในวันบิน ดูจากเส้นทาง ไม่ดูเครื่องหมาย
  if (!f || !f.date || !f.from || !f.to || !t.start) return null; const di = Math.round((parseISO(f.date) - parseISO(t.start)) / 864e5), ps = ((days || [])[di] || {}).points || [];
  const i = ps.findIndex(p => p && p.kind === "air" && p.leg === "flight" && p.code === f.to && p.legText && stRouteOnly(p.legText) === f.from + " → " + f.to); if (i < 0) return null;
  return { leg: ps[i], org: ps.slice(0, i).reverse().find(p => p && p.kind === "air" && p.code === f.from) || null };
}
/* เครื่องหมายผูกเที่ยวบินหลุด (ทริปที่แชร์จากรุ่นก่อน / แอปรุ่นเก่าของเพื่อนส่งกลับมา): ผูกคืนกับขาบินเส้นทางเดียวกันวันเดียวกันที่ยังไม่มีเจ้าของในเครื่องนี้ */
function rpAdopt(t) {
  const d = t.data || {}; let ch = false; if (!t.shared || t.shared.role === "viewer") return false;
  (d.flights || []).forEach(f => {
    if (!f || !f.id || (d.days || []).some(y => (y.points || []).some(p => flMine(p, f)))) return;
    const h = rpLegIn(t, d.days, f); if (!h || (Array.isArray(h.leg.syn) && h.leg.syn.length)) return;
    [h.leg, h.org].forEach(p => { if (p) { flMark(p, f); delete p.sy; } }); h.leg.legText = flLegText(f); ch = true;
  });
  return ch;
}
/* เพื่อนลบ/ย้ายเที่ยวของเขา สนามบินในแผนร่วมหายไปด้วย แต่เรายังบินเที่ยวนั้นอยู่ = ใส่คืน (เฉพาะเมื่อเที่ยวนั้นหายจากรายการของเพื่อน ไม่ใช่เพื่อนตั้งใจเอาสนามบินออกจากแผน) */
function rpKeepMine(t, oldDays, oldCrew) {
  const sh = t.shared || {}, who = (c, f) => { const k = crewKey(f), o = stCrewClean(c); return Object.keys(o).flatMap(u => o[u].f.filter(x => crewKey(x) === k).flatMap(x => x.p.map(p => u + "\n" + p.n + "\n" + p.s))); };   // รวมช่องของบัญชีเราเองด้วย (อีกเครื่องลบคนของเครื่องนั้น)
  const left = f => { const n = who(sh.crew, f); return who(oldCrew, f).some(x => !n.includes(x)); };
  const lost = (t.data.flights || []).filter(f => f && left(f) && rpLegIn(t, oldDays, f) && !rpLegIn(t, t.data.days, f)); if (!lost.length) return;
  const was = ALL.active, other = t.id !== was; if (other) ALL.active = t.id; setActiveData(t.data);
  try { addFlightsToDays(lost); rpAirDesc(); } finally { if (other) { ALL.active = was; setActiveData(activeTrip().data); } }
}
function rpFlight(it, old) {
  const key = (f, x) => f.no && x && f.no === String(x.no || "").toUpperCase().replace(/\s+/g, "") && (f.date || "") === (x.date || "");
  const route = (f, x) => !f.no && x && !rpNo(x.no) && f.from === x.from && f.to === x.to && (f.date || "") === (x.date || "") && !(f.dep && x.time && f.dep !== x.time);   // ไม่มีเลข คนละเวลา = คนละเที่ยว
  /* สองการจองของเที่ยวเดียวกัน (จองแยกคน): เที่ยวบินผูกกับใบเดียว ใบนั้นหาย/ย้ายวัน = โอนให้อีกใบ ไม่ลบเที่ยวบิน */
  const all = rsvLoad(), live = id => all.find(r => r.id === id && rpOn(r)), mine = S.flights.find(x => x.rsv === it.id), up = s => String(s || "").toUpperCase().replace(/\s+/g, "");
  if (mine && (!rpOn(it) || !(key(mine, it) || route(mine, it)))) { const o = all.find(r => r.type === "flight" && r.id !== it.id && rpOn(r) && rpSameFl(mine, r)); if (o) { mine.rsv = o.id; if (!rpOn(it)) return 1; } }
  const f = S.flights.find(x => x.rsv === it.id) || S.flights.find(x => (key(x, old) || route(x, old)) && !(x.rsv && x.rsv !== it.id && live(x.rsv))) || S.flights.find(x => key(x, it) || route(x, it));
  if (!rpOn(it)) { if (!f || (f.rsv && f.rsv !== it.id) || !(f.rsv || old)) return 0;
    const far = rpPeople(f, all).filter(p => p.far && p.far !== it.id); if (far.length) { f.rsv = far[0].far; f.pax = far.map(p => ({ id: p.far, n: p.n, s: p.s })); f.seat = far.flatMap(p => rsvSeats(p.s)).join(","); return 1; }   // v154: ยังมีคนที่ใส่ไว้จากอีกเครื่องบินเที่ยวนี้อยู่
    flRemove(S.flights.indexOf(f)); rpAirDesc(); return 1; }
  if (f && f.rsv && f.rsv !== it.id && live(f.rsv)) return 0;
  const v = { no: String(it.no || "").toUpperCase().replace(/\s+/g, ""), date: it.date || "", from: String(it.from || "").toUpperCase(), to: String(it.to || "").toUpperCase(), dep: it.time || "", arr: it.endTime || "" };
  ["from", "to"].forEach(k => { if (!/^[A-Z]{3}$/.test(v[k])) v[k] = aiqIataList(v[k])[0] || ""; });
  if (!f && (!v.date || rpDayAt(v.date) < 0)) return 0;   // นอกช่วงทริป = ไม่ยุ่ง
  let g = f; const leg0 = f ? [f.no, f.date, f.from, f.to].join("|") : ""; const before = f ? JSON.stringify([f.no, f.date, f.from, f.to, f.dep, f.arr]) : "";
  if (g) { const n = Object.assign({}, g); Object.keys(v).forEach(k => { if (v[k] || old) n[k] = v[k]; }); flApply(g, n); } else { g = v; S.flights.push(g); }
  if (g.rsv && g.rsv !== it.id && !g.pax && !all.some(r => r.id === g.rsv)) g.pax = [{ id: g.rsv, n: "", s: g.seat || "" }];   // คนที่ใส่ไว้จากอีกเครื่อง
  g.rsv = it.id; flId(g);
  if (old && rsvSeatOf(old) && !rsvSeatOf(it) && g.seat === rsvSeatOf(old)) g.seat = "";   // ลบที่นั่งออกในหน้าการจอง
  const placed = () => S.days.some(d => (d.points || []).some(p => flMine(p, g)));
  let add = 0; if (old ? leg0 !== [g.no, g.date, g.from, g.to].join("|") : !RP_RE || !f) delete g.noAir; if (!placed() && !g.noAir) add = addFlightsToDays([g]);
  rpAirDesc(); return add || before !== JSON.stringify([g.no, g.date, g.from, g.to, g.dep, g.arr]) ? 1 : 0;
}

/* ---------- รถ / รถไฟ-บัส-เรือ / ตั๋ว-กิจกรรม-ร้านอาหาร: จุดในวันพร้อมเวลานัด ---------- */
function rpStops(it) {
  const go = (a, b) => [a, b].filter(Boolean).join(" → ");
  if (it.type === "transfer") {
    const rent = !!it.endDate && it.endDate > it.date, r = go(it.pickup, it.dropoff);
    const a = { part: "a", date: it.date, at: it.time, name: "🚕 " + (rent ? "รับรถ" : "รถรับส่ง") + (r || it.title ? ": " + (r || it.title) : ""), zh: rpZh(it.pickup) || it.pickup || it.title, desc: it.title, stay: 15, pub: rent ? "🚕 รับรถ" : "🚕 รถรับส่ง" };   // pub = ป้ายที่เพื่อนในทริปร่วมเห็น (shared-core.js)
    return rent ? [a, { part: "b", date: it.endDate, at: it.endTime, name: "🚕 คืนรถ / สิ้นสุดเช่ารถ" + (it.dropoff || it.title ? ": " + (it.dropoff || it.title) : ""), zh: rpZh(it.dropoff) || it.dropoff || it.title, desc: it.title, stay: 15, pub: "🚕 คืนรถ" }] : [a];
  }
  if (it.type === "rail") { const s = toMin(it.time), e = toMin(it.endTime); return [{ part: "a", date: it.date, at: it.time, name: "🚆 " + [it.title, go(it.from, it.to)].filter(Boolean).join(" "), zh: rpZh(it.from) || it.from || it.title, desc: it.endTime ? "ถึง " + it.endTime : "", stay: s != null && e != null ? (e - s + 1440) % 1440 : 60 }]; }
  if (it.type === "ticket") return [{ part: "a", date: it.date, at: it.time, name: String(it.title || "").replace(/ · /g, " "), zh: rpZh(it.title) || rpZh(it.place) || it.title, desc: [it.place, it.session].filter(Boolean).join(" · "), adopt: 1 }];
  return [];
}
/* เวลาของจุดสนามบินจากเที่ยวบินจริง: i = เครื่องลง, o = เครื่องออก (มีทั้งคู่ = ต่อเครื่อง/ไป-กลับในวันเดียว) */
function rpAirWin(p) {
  if (!p || p.kind !== "air") return null;
  const fs = S.flights.filter(f => flMine(p, f)), a = p.leg === "flight" ? fs.find(f => f.to === p.code) : null, b = fs.find(f => f !== a && f.from === p.code);
  return { a, b, i: a ? (toMin(a.arr) != null ? toMin(a.arr) + (flNextDay(a) ? 1440 : 0) : toMin(a.dep)) : null, o: b ? toMin(b.dep) : null };
}
/* ของที่จองไว้อยู่ผิดฝั่งเที่ยวบิน (ใส่ก่อน/หลังกัน หรือเวลาบินเปลี่ยน) = จัดใหม่เฉพาะวันนั้น เฉพาะของที่จอง · ไม่ผิดก็ไม่แตะลำดับที่ผู้ใช้จัด */
function rpResort() {
  S.days.forEach((d, di) => {
    const booked = p => p.rsv && p.rsvPart && toMin(p.at) != null, bad = () => { let air = -1, bk = -1; return d.points.some(p => {   // เทียบกับเที่ยวบินเท่านั้น ลำดับระหว่างของที่จองด้วยกันเป็นของผู้ใช้
      if (booked(p)) { const t = toMin(p.at); if (t < air) return true; bk = Math.max(bk, t); return false; }
      const w = rpAirWin(p); if (!w) return false; const x = w.i ?? w.o; if (x != null && x < bk) return true; air = Math.max(air, w.o ?? w.i ?? -1); return false; }); };
    if (!d.points || !d.points.some(p => p.kind === "air")) return;
    const join = () => rpJoin(d);
    join();
    /* เที่ยวบินในวันเดียวกันถูกใส่สลับลำดับ (ขากลับก่อนขาไป) = วางใหม่ตามเวลาออก */
    let dp = -1; const outs = p => p.kind === "air" ? new Set(S.flights.filter(f => flMine(p, f) && f.from === p.code).map(f => f.to)).size : 0;   // จุดเดียวออกสองทาง = ขาหลังไปเกาะสนามบินผิดรอบ
    const wrong = d.points.some(p => { if (outs(p) > 1) return true; const w = p.leg === "flight" ? rpAirWin(p) : null, t = w && w.a ? toMin(w.a.dep) : null; if (t == null) return false; const r = t < dp; dp = Math.max(dp, t); return r; });
    if (wrong) { const fs = S.flights.filter(f => f.date === tripISO(di) && d.points.some(p => flMine(p, f))); fs.forEach(f => flUnplace(f, flLegText(f))); addFlightsToDays(fs); rpAirDesc(); }
    if (!d.points.some(booked) || !bad()) return;
    const l = d.points.filter(booked).sort((a, b) => toMin(a.at) - toMin(b.at)); d.points = d.points.filter(p => !booked(p)); join(); l.forEach(p => rpInsert(di, p));
  });
}
/* ไม่มีอะไรคั่นช่วงต่อเครื่องแล้ว = รวม "ถึง" กับ "ออก" กลับเป็นจุดเดียว */
function rpJoin(d) { let n = 0; for (let i = 0; i + 1 < d.points.length; i++) { const a = d.points[i], b = d.points[i + 1]; if (a.kind === "air" && b.kind === "air" && a.code === b.code && a.leg && !b.leg && Array.isArray(a.syn) && Array.isArray(b.syn)) { b.syn.forEach(x => { if (!a.syn.includes(x)) a.syn.push(x); }); d.points.splice(i + 1, 1); n++; } } if (n) rpAirDesc(); }
/* แยกจุดสนามบินที่ใช้ร่วมกัน (ลงแล้วออกต่อ) เป็น "ถึง" กับ "ออก" เพื่อแทรกของตรงกลาง */
function rpSplit(day, i) {
  const q = day.points[i], c = Object.assign({}, q, { syn: S.flights.filter(f => flMine(q, f) && f.from === q.code).map(f => f.id) }); if (!c.syn.length) return;
  delete c.leg; delete c.legText; q.syn = q.syn.filter(x => !c.syn.includes(x)); day.points.splice(i + 1, 0, c); rpAirDesc();
}
function rpInsert(di, p) {   // แทรกตามเวลา: ก่อนจุดแรกที่ถึงช้ากว่าเวลานัด (ไม่คั่นกลางขาบิน) ไม่มีเวลา = ท้ายวันก่อนบินกลับ
  const day = S.days[di], t = toMin(p.at);
  const fEnd = q => { const w = rpAirWin(q); return w ? w.i ?? w.o : null; };
  if (t != null) {
    const last = day.points[day.points.length - 1], le = last && last.leg === "flight" ? fEnd(last) : null;
    /* ระหว่างเครื่องลงกับเครื่องออกถัดไปที่สนามบินเดียวกัน: แยกเป็น "ถึง" กับ "ออก" แล้วใส่ไว้ตรงกลาง (rpResort รวมกลับเมื่อไม่มีอะไรคั่น) */
    for (let i = 0; i < day.points.length; i++) {
      const q = day.points[i], w = rpAirWin(q); if (!w || w.i == null || w.o == null || w.i > t || t >= w.o) continue;
      rpSplit(day, i); day.points.splice(i + 1, 0, p); return;
    }
    if (le != null && le <= t) return void day.points.push(p);   // นัดหลังเครื่องลงแล้ว = ต่อท้าย
    const seq = sequence(day), tl = dayTimeline(day, di);
    for (let i = 0; i < seq.length; i++) { const q = seq[i], m = toMin(q.at) ?? fEnd(q) ?? (tl[i] && (tl[i].arr ?? tl[i].dep)); if (q._pi != null && q.leg !== "flight" && m != null && m > t) { day.points.splice(q._pi, 0, p); return; } }
  }
  dayAddPoint(day, p);
}
function rpDetach(id, part) {   // จุดที่ใบนี้ถืออยู่ (ไม่ได้เอาออก)
  let hit = null; S.days.forEach((d, i) => (d.points || []).forEach(p => { if (rpIds(p).includes(id) && (!part || p.rsvPart === part)) hit = { p, di: i }; })); return hit;
}
/* ค่าที่แอปใส่ให้การ์ดจากใบจอง ใช้แยกว่าช่องไหนผู้ใช้แก้เอง */
function rpAuto(it, part) {
  const w = rpStops(it).find(x => x.part === part); if (!w) return null;
  const k = w.adopt && typeof knownSpot === "function" ? knownSpot(rpZh(it.title)) || knownSpot(rpZh(it.place)) : null;
  return { w, k, name: k ? k.name : w.name, zh: k ? k.zh : w.zh || w.name, desc: w.desc || "", at: w.at || "", stay: w.stay };
}
/* v160: เขียนใหม่ · หนึ่งใบต่อหนึ่งจุด (ต่อขา) · แก้ในที่เสมอ ช่องที่ผู้ใช้แก้เอง (ชื่อ โน้ต เวลา เวลาที่อยู่ หมุด) ไม่ถูกเขียนทับ · old = ใบก่อนแก้ */
function rpStopSync(it, old) {
  const live = rpOn(it) && !rpStopTwin(it); let n = 0;
  ["a", "b"].forEach(part => {
    let was = rpAuto(old && old.type === it.type ? old : it, part), a = live ? rpAuto(it, part) : null; if (a && (rpDayAt(a.w.date) < 0 || !a.w.name)) a = null;
    const mine = S.days.flatMap((d, i) => (d.points || []).filter(p => p.rsvPart === part && rpIds(p).includes(it.id)).map(p => ({ p, d, i })));
    const di = a ? rpDayAt(a.w.date) : -1, cur = a && (mine.find(x => x.i === di && rpAtOf(x.p) === a.at) || mine.find(x => x.i === di)) || mine[0];
    mine.forEach(x => { if (x !== cur || !a) { if (a && !x.p.rsvOwn) rpCarry(cur.p, x.p, a); rpDrop(x.d, x.p, it.id, was); n++; } }); if (!a) return; was = was || a;   // ใบเดียวกันมีสองจุด (สองเครื่องเลื่อนวันคนละแบบก่อนซิงก์) = เหลือจุดเดียว
    const id = a.w.pub ? "" : rpCore(it), fit = p => rpAtOf(p) === a.at || !rpAtOf(p) || !a.at, is = p => rpIdOf(p) ? rpIdOf(p) === id : !!id && (p.name === a.name || p.name === a.w.name) && stTrain(p) === stTrain(a.w);
    /* ใส่ค่าจากใบลงการ์ด เฉพาะช่องที่ยังเป็นค่าที่แอปใส่ไว้ */
    const fill = (p, own) => {
      const z0 = p.zh; if (!p.rsvOwn) ["name", "zh", "desc"].forEach(f => { if (p[f] === undefined || p[f] === was[f]) p[f] = a[f]; });
      if (z0 && p.zh !== z0) {   // v166: เปลี่ยนชื่อที่บนใบ หมุดกับชื่ออังกฤษของที่เก่าที่แอปใส่ให้ไม่ตามไป (หมุดที่คนปัก llMe ไม่แตะ)
        const k = knownSpot(z0), same = pinAlias(z0, p.zh, tripCity()); if (k && !same && p.en && p.en === k.en) delete p.en;
        if (k && k.ll && !same && p.ll && !p.llMe && !p.llAuto && km(k.ll, p.ll) < .003) { delete p.llFor; if (a.k && a.k.ll) p.ll = a.k.ll.slice(); else delete p.ll; }
      }
      if (rpAtOf(p) !== a.at && own) { if (a.at) p.at = a.at; else delete p.at; }
      if (!p.rsvOwn && p.stay !== undefined && p.stay === was.stay && a.stay != null) p.stay = a.stay;   // ไม่มี stay = ผู้ใช้เลือกค่าเริ่มต้น
      if (!own) return p; p.bkAt = a.at; if (p.rsvOwn) { if (id) p.bkIn = id; p.bkOn = a.w.date; return p; }
      p.bkOn = a.w.date; if (id) p.bkId = id; if (a.w.pub) Object.assign(p, { pub: a.w.pub, pk: it.id + part }); return p;
    };
    let p = null;
    if (cur) {
      const co = rpIds(cur.p).length > 1, b = JSON.stringify(cur.p), moved = rpAtOf(cur.p) !== a.at;
      if (cur.i === di && (!co || ((is(cur.p) || a.w.pub) && fit(cur.p)))) {
        fill(cur.p, !co); if (!co && moved && !cur.p.rsvOwn) { cur.d.points.splice(cur.d.points.indexOf(cur.p), 1); rpInsert(di, cur.p); }   // เวลาบนใบเปลี่ยน = จัดลำดับใหม่ · ไม่เปลี่ยน = ไม่ย้ายลำดับที่ผู้ใช้จัดไว้
        if (b !== JSON.stringify(cur.p) || (moved && !co)) n++; return;
      }
      if (!cur.p.rsvOwn) { p = JSON.parse(b); rpSetIds(p, [it.id]); }   // ย้ายไปพร้อมโน้ตและหมุดของผู้ใช้
      rpDrop(cur.d, cur.p, it.id);
    }
    n++;
    if (!p) { const k = RP_KEEP.get(it.id + part), q = k && k.p; if (q && (q.bkId || "") === id && (q.pub || "") === (a.w.pub || "")) { p = q; rpSetIds(p, [it.id]); was = Object.assign({}, was, k.a); } }
    /* จุดของเพื่อน (หรืออีกเครื่อง) ที่เป็นตั๋วเดียวกัน = ใช้จุดนั้นร่วมกัน · คนละเวลา = คนละจุด */
    const near = S.days[di].points.filter(q => q.rsvPart === part && rpOrphan(q) && is(q) && (!q.bkOn || q.bkOn === a.w.date)), o = near.find(q => rpAtOf(q) === a.at) || near.find(fit);
    if (o) { if (p) rpNote(o, p, was.desc); rpSetIds(o, rpIds(o).concat(it.id)); if (a.at && !rpAtOf(o)) { o.at = a.at; o.bkAt = a.at; } if (!rpIdOf(o)) { o.bkId = id; o.bkOn = a.w.date; if (o.bkAt === undefined) o.bkAt = a.at; } return; }
    if (!cur && !activeTrip().shared) near.forEach(q => rpIds(q).forEach(x => rpDrop(S.days[di], q, x)));   // ทริปส่วนตัว: จุดจากอีกเครื่องของเราเอง ใส่ซ้ำพร้อมแก้เวลา = แทนที่
    if (a.w.adopt) {   // มีสถานที่นี้ในวันนั้นอยู่แล้ว = ใส่เวลานัดให้จุดเดิม ไม่เพิ่มซ้ำ
      const w = a.w, has = S.days[di].points.find(q => (q.kind || "stop") === "stop" && !q.rsv && (q.zh && q.zh.length > 1 && (w.name + " " + w.desc).includes(q.zh) || q.name === w.name || (rpZh(w.zh) && q.zh && w.zh.length > 1 && q.zh.includes(w.zh))));
      if (has) { const at0 = has.at; if (a.at) has.at = a.at; Object.assign(has, { rsv: it.id, rsvPart: part, rsvOwn: at0 || 1, bkIn: id, bkOn: a.w.date, bkAt: a.at }); if (p) rpNote(has, p, was.desc); return; }   // เวลาเดิมของผู้ใช้ เก็บไว้คืนตอนลบการจอง
    }
    if (p) fill(p, true);
    else {
      p = fill({ tag: a.k ? a.k.tag : "see", name: a.name, zh: a.zh, desc: a.desc, rsv: it.id, rsvPart: part }, true); if (a.at) p.at = a.at; if (a.stay != null) p.stay = a.stay;
      const m = RP_HO_LL.get(it.id + part); if (a.k && a.k.ll) p.ll = a.k.ll; else if (m && m.zh === p.zh) { p.ll = m.ll.slice(); if (m.by) p.llAuto = m.by.slice(); if (m.f) p.llFor = m.f; }   // หมุดโดยประมาณ ย้ายวันแล้วยังเป็นโดยประมาณ
    }
    RP_KEEP.delete(it.id + part); rpInsert(di, p);
  });
  return n;
}

/* ---------- ประกันเดินทาง: เติมการ์ดฉุกเฉิน (เก็บในเครื่องเหมือนกัน) เฉพาะเมื่อยังว่างหรือเป็นกรมธรรม์เดียวกัน ---------- */
function rpInsurance(it, old) {
  if (old && old.type === "doc" && old.kind === "ประกันเดินทาง" && it.type === "doc" && it.kind !== old.kind) return rpInsurance(Object.assign({}, old, { status: "cancel" }), old);   // เปลี่ยนประเภทเอกสาร = ไม่ใช่ประกันแล้ว
  if (it.type !== "doc" || it.kind !== "ประกันเดินทาง" || typeof INSCORE === "undefined") return false;
  const id = rsvTripId(), r = INSCORE.getRec(id);
  if (!rpOn(it)) {   // ลบ/ยกเลิก: ล้างการ์ดเฉพาะเมื่อยังเป็นข้อมูลชุดที่เติมจากใบนี้ทั้งหมด (ผู้ใช้แก้เองแล้ว = ไม่แตะ)
    const s = old || it, own = INSCORE.clean({ company: s.title, plan: "", policy: s.code, phone: s.phone, start: s.date, end: s.endDate, note: s.note });
    if (INSCORE.isEmpty(r) || JSON.stringify(own) !== JSON.stringify(r)) return false;
    INSCORE.setRec(id, {}); const nx = rsvSort(rsvLoad()).find(x => x.id !== it.id && rpOn(x) && x.type === "doc" && x.kind === "ประกันเดินทาง"); return nx ? rpInsurance(nx, null) : true;   // มีอีกใบ = ขึ้นแทน
  }
  if (!INSCORE.isEmpty(r) && !(r.policy && [it.code, old && old.code].includes(r.policy))) return false;
  const n = INSCORE.clean({ company: it.title || r.company, plan: r.plan, policy: it.code || r.policy, phone: it.phone || r.phone, start: it.date || r.start, end: it.endDate || r.end, note: it.note || r.note });
  return !INSCORE.validate(n).length && INSCORE.setRec(id, n);
}

/* ---------- จุดเข้า ---------- */
function rpOne(it, old) {
  if (old && old.type !== it.type) rpOne(Object.assign({}, old, { status: "cancel" }), old);
  return it.type === "hotel" ? rpHotel(it) : it.type === "flight" ? rpFlight(it, old) : it.type === "doc" ? (rpInsurance(it, old), 0) : it.type === "note" ? 0 : rpStopSync(it, old);
}
/* แก้เที่ยวบินจากหน้าเที่ยวบิน/เลื่อนวันบินตามทริป → เขียนกลับรายการจองของเที่ยวนั้น ไม่งั้นสองหน้าไม่ตรงกันและปุ่มอัปเดตจะย้อนค่าที่เพิ่งแก้ */
const rpRsvOf = f => { const up = s => String(s || "").toUpperCase().replace(/\s+/g, ""), l = rsvLoad().filter(r => r.type === "flight"); return (l.find(r => f.rsv && r.id === f.rsv) || l.find(r => f.no && up(r.no) === f.no && r.date === (f.date || "")) || {}).id || ""; };
function rpFlightBack(pairs, code) {   // [[id รายการจอง, เที่ยวบินที่แก้แล้ว]]
  const l = rsvLoad(); let ch = 0;
  pairs.forEach(([id, f, k0]) => { const r = id && l.find(x => x.id === id); if (!r) return; f.rsv = id;
    const kn = rpNo(k0 ? k0.no : r.no), kd = k0 ? k0.date || "" : r.date, mates = l.filter(x => x !== r && x.type === "flight" && rpOn(x) && (kn ? rpNo(x.no) === kn && (x.date || "") === kd : !!k0 && rpSameFl(k0, x))), twins = mates.flatMap(x => rsvSeats(rsvSeatOf(x)));   // ที่นั่งของคนอื่นในเที่ยวเดียวกัน (จองแยกใบ) ไม่ปนเข้าใบนี้
    [r, ...mates].forEach(y => [["no", f.no], ["date", f.date], ["from", f.from], ["to", f.to], ["time", f.dep], ["endTime", f.arr]].forEach(([k, v]) => { if (y[k] !== (v || "")) { y[k] = v || ""; ch = 1; } }));   // การ์ดใบเดียวของทุกคนในเที่ยวนี้: แก้วัน/เวลา/เลข = แก้ให้ทุกคน (จะแยกเที่ยวให้แก้ที่การจองของคนนั้น)
    const seat = rsvSeats(f.seat).filter(x => !twins.includes(x)).join(",");
    if (code && rsvSeatOf(r) !== seat) { rsvSetSeat(r, seat); ch = 1; }   // แก้ที่นั่งในหน้าเที่ยวบิน
    if (f.pnr !== undefined && (code || !r.code)) { if (r.code !== f.pnr) { r.code = f.pnr; ch = 1; } delete f.pnr; } });
  rpAirDesc(); if (ch) rsvSave(l, { noPlan: true });
}
/* วันของทริปเปลี่ยน (เลื่อนวันเริ่ม / เพิ่ม / ลบวัน): ที่พัก รถ ตั๋ว อยู่ตามวันจองจริง ไม่ติดไปกับ DAY เดิม · ทริปที่ไม่ได้เปิดอยู่ก็ทำให้ */
let RP_RE = false;   // v159: กำลังจัดใหม่เพราะวันทริปเปลี่ยน (สนามบินที่ผู้ใช้เอาออกเองไม่กลับมา)
let RP_WAS = null;   // v158: วันที่เดิมของแต่ละวัน (id → วันที่) ระหว่างจัดใหม่หลังเลื่อน/เพิ่ม/ลบวัน
const rpWas = (days, start) => new Map((days || []).map((d, i) => { const x = parseISO(start); x.setDate(x.getDate() + i); return [d.id, isoOf(x)]; }));
/* v158: เพื่อนเลื่อนวันเริ่มหรือลบวัน = เที่ยวบินของเครื่องนี้ที่เคยอยู่ในแผน กลับไปวันตามตั๋ว · วันตั๋วอยู่นอกทริปแล้ว = เอาออกจากแผนและบอก */
let RP_OUT = "";   // ข้อความให้ stSyncTrip แจ้งหลังรวม
function rpFlightDates(days0) {
  const inDays = (l, f) => (l || []).some(d => (d.points || []).some(p => flMine(p, f))), off = S.flights.filter(f => { if (!f.date || !inDays(days0, f)) return false; const i = rpDayAt(f.date); return i < 0 ? inDays(S.days, f) || !f.noAir : !inDays([S.days[i]], f) || S.days.some((d, k) => k !== i && inDays([d], f)); });
  const old = new Set(RP_WAS ? RP_WAS.values() : []), back = S.flights.filter(f => f.date && !f.noAir && !off.includes(f) && RP_WAS && !old.has(f.date) && rpDayAt(f.date) >= 0 && !inDays(S.days, f));   // เพื่อนเพิ่มวัน = เที่ยวที่เคยอยู่นอกทริปกลับเข้าแผน
  const out = off.filter(f => rpDayAt(f.date) < 0).map(f => f.no || f.from + "→" + f.to).concat(rsvLoad().filter(r => rpOn(r) && RP_STOP_T.includes(r.type) && r.date && old.has(r.date) && rpDayAt(r.date) < 0).map(r => String(r.title || "").slice(0, 40)));
  if (out.length) RP_OUT = "เพื่อนเปลี่ยนวันทริป ทำให้ " + out.join(", ") + " อยู่นอกวันทริป (ตั๋วยังอยู่ครบ แค่ไม่อยู่ในแผน)";
  if (!off.length && !back.length) return 0;
  off.forEach(f => flUnplace(f, flLegText(f))); addFlightsToDays(off.concat(back));
  S.days.forEach(d => { if (/^✈ /.test(d.title || "") && !(d.points || []).some(p => p.kind === "air")) d.title = "วันที่ " + d.no; });
  rpAirDesc(); save();
  return off.length + back.length;
}
function rsvPlanDates(t, withFlights, oldStart, wasDays, days0) {
  const was = ALL.active, other = t && t.id !== was; if (other) { ALL.active = t.id; setActiveData(t.data); }
  RP_WAS = wasDays || (oldStart ? rpWas(S.days, oldStart) : null); RP_RE = true;
  if (days0) { const own = new Set(rsvLoad().map(r => r.id)); days0.forEach(d => (d.points || []).forEach(p => { if (p.rsvPart && !p.rsvOwn) rpIds(p).forEach(id => { if (own.has(id) && !rpHasStop(id)) RP_KEEP.set(id, p); }); })); }   // การ์ดที่หายไปกับวันที่เพื่อนลบ: จำโน้ตไว้ใส่คืนตอนตั๋วกลับเข้าแผน
  try { if (rpPlaceStops(true)) save(); const l = rsvLoad().filter(r => withFlights || r.type !== "flight"); if (l.length) rsvPlanSync(l, l, true); if (days0) rpFlightDates(days0);
    if (oldStart) {   // เที่ยวบินที่เคยอยู่นอกช่วงทริปแล้วกลับเข้ามา = ใส่สนามบินให้อีกครั้ง
      const n = Math.round((parseISO(t.start) - parseISO(oldStart)) / 864e5), was0 = iso => { const i = rpDayAt(iso); return i >= 0 && i + n >= 0 && i + n < S.days.length; };
      if (addFlightsToDays(S.flights.filter(f => rpDayAt(f.date) >= 0 && !was0(f.date)))) { rpAirDesc(); save(); }
    } }
  finally { RP_WAS = null; RP_RE = false; if (other) { ALL.active = was; setActiveData(activeTrip().data); save(); renderAll(); } }
}
/* เทียบก่อน/หลังบันทึก ทำเฉพาะรายการที่เปลี่ยน · force = ทำทุกรายการ (ปุ่ม "อัปเดตลงแผนทุกวัน") */
function rsvPlanSync(before, after, force) {
  if (typeof S === "undefined" || !S || !Array.isArray(S.days) || !S.days.length) return 0;
  const snap = JSON.stringify([S.days, S.flights]); let n = 0;
  /* ช่องที่พักที่รายการซึ่งเปลี่ยน/หายไปเคยถืออยู่ */
  const held = new Set(), moved = b => { const a = after.find(x => x.id === b.id); return !a || JSON.stringify(a) !== JSON.stringify(b); };
  const gone = before.filter(b => b.type === "hotel" && moved(b)).map(b => b.id); S.days.forEach((d, i) => ["start", "end"].forEach(k => { if (d[k] && gone.includes(d[k].rsv)) held.add(i + k); }));
  before.forEach(b => rpStopHand(b, after.find(a => a.id === b.id), after));
  before.filter(b => !after.some(a => a.id === b.id)).forEach(b => { n += rpOne(Object.assign({}, b, { status: "cancel" }), b) ? 1 : 0; });
  const todo = rsvSort(after).map(a => [a, before.find(x => x.id === a.id)]).filter(([a, b]) => force || !b || JSON.stringify(b) !== JSON.stringify(a));
  todo.forEach(([a]) => { if (a.type === "hotel") rpHotelOff(a.id); });   // ถอนทุกแห่งก่อนแล้วค่อยใส่ ไม่งั้นแห่งที่ยังไม่ขยับขวางคืนของอีกแห่ง
  todo.forEach(([a, b]) => { n += rpOne(a, force ? null : b) ? 1 : 0; });
  if (held.size) rsvSort(after).filter(a => a.type === "hotel").forEach(a => { n += rpHotelFill(a, held) ? 1 : 0; });
  rpStopMerge(); rpMergeSame(); rpResort();
  if (JSON.stringify([S.days, S.flights]) === snap) { if (rpPax(S, rsvLoad())) { save(); try { renderAll(); } catch (e) { console.warn("rsv pax", e && e.name); } } return 0; }   // เปลี่ยนแค่ชื่อ/ที่นั่ง: แผนรายวันไม่เปลี่ยน
  rpPax(S, rsvLoad());
  if (typeof AI_UNDO !== "undefined") AI_UNDO = null;   // แผนก่อนจัดเก่าไปแล้ว ย้อนแล้วจะทับสิ่งที่การจองเพิ่งเปลี่ยน
  save(); try { renderAll(); } catch (e) { console.warn("rsv plan", e && e.name); }
  return n || 1;
}
let RP_LAST = 0;   // จำนวนรายการที่ลงแผนในการบันทึกครั้งล่าสุด (ใช้ต่อท้าย toast)
{ const _save0 = rsvSave; rsvSave = function (list, opt) {
  if (typeof stReadOnly === "function" && stReadOnly() && !(opt && opt.fromSync)) return false;
  const b = rsvLoad(), ok = _save0(list); RP_LAST = 0; if (ok) {
    const tid = rsvTripId(), clean = rsvLoad();
    if (typeof ALL !== "undefined" && ALL && Array.isArray(ALL.trips)) { const t = ALL.trips.find(x => x.id === tid); if (t && t.data) t.data.rsv = JSON.parse(JSON.stringify(clean)); }
    rpMigMark(RP_MIG_R, tid);
    { const o = RP_KEEP.all(); if (Object.keys(o).length) RP_KEEP.put(o); }
    const sh = activeTrip().shared, on = new Set(clean.filter(rpOn).map(r => r.id)); if (sh) { const x = b.filter(r => RP_STOP_T.includes(r.type) && !on.has(r.id)).map(r => r.id), k = (sh.gone || []).filter(id => !on.has(id) && !x.includes(id)).concat(x).slice(-80); if (k.length) sh.gone = k; else delete sh.gone; }
    const gone = b.filter(x => x.type === "flight" && !clean.some(r => r.id === x.id)).map(x => x.id); if (gone.length) S.flights.forEach(f => { if (Array.isArray(f.pax)) f.pax = f.pax.filter(p => !gone.includes(p.id)); }); }
  if (ok && !(opt && opt.noPlan)) RP_LAST = rsvPlanSync(b, rsvLoad());
  if (ok && !RP_LAST && !(opt && opt.noSave) && typeof ALL !== "undefined" && ALL && Array.isArray(ALL.trips) && ALL.trips.some(x => x.id === rsvTripId())) save();
  return ok; }; }
const rsvPlanMsg = () => RP_LAST ? " · อัปเดตแผนรายวันแล้ว" : "";

/* v171: สะพานซิงก์รายการจอง (t.data.rsv) และประกันการเดินทาง (t.data.ins) · อยู่นอก rsv.js/insurance.js เพื่อให้ไฟล์หน้าจอยังไม่มีโค้ดเครือข่ายหรือ ALL/S */
const rpStable = v => typeof stStable === "function" ? stStable(v) : JSON.stringify(v);
const RP_MIG_R = "cd-rsv-mig-v1", RP_MIG_I = "cd-ins-mig-v1";
const rpMigLoad = k => { try { const o = JSON.parse(localStorage.getItem(acctKey(k))); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
const rpMigSave = (k, o) => { try { localStorage.setItem(acctKey(k), JSON.stringify(o)); } catch (e) { } };
const rpMigMark = (k, id) => { if (!id) return; const m = rpMigLoad(k); if (!m[id]) { m[id] = 1; rpMigSave(k, m); } };
function rpGuestTripIds() {
  if (typeof ACCT === "undefined" || !ACCT || typeof GUEST_KEY === "undefined") return new Set();
  try { const g = JSON.parse(localStorage.getItem(GUEST_KEY)); return new Set(((g && g.trips) || []).map(x => x && x.id).filter(Boolean)); } catch (e) { return new Set(); }
}
function rpGuestRsv(id) {
  try { const o = JSON.parse(localStorage.getItem(RSV_KEY)); return o && Array.isArray(o[id]) ? rsvClean(o[id]) : []; } catch (e) { return []; }
}
function rpGuestIns(id) {
  try {
    const m = JSON.parse(localStorage.getItem("cd-ins-v1")), r = m && m[id];
    const pm = JSON.parse(localStorage.getItem("cd-ins-photo-v1")), ph = pm && typeof pm[id] === "string" ? pm[id] : "";
    if (!r && !ph) return null;
    const o = Object.assign({ company: "", plan: "", policy: "", phone: "", start: "", end: "", note: "" }, r && typeof r === "object" ? r : {});
    if (ph) o.photo = ph;
    return (o.company || o.plan || o.policy || o.phone || o.start || o.end || o.note || o.photo) ? o : null;
  } catch (e) { return null; }
}
function rsvMirrorToTrip(t) {
  if (!t || !t.id || !t.data || t.data.rsv !== undefined) return false;
  const raw = rsvAll()[t.id]; if (!Array.isArray(raw)) return false;
  const list = rsvClean(raw); if (!list.length) return false;
  t.data.rsv = JSON.parse(JSON.stringify(list)); return true;
}
function rsvApplyTrip(t) {
  if (!t || !t.id || !t.data || !Array.isArray(t.data.rsv)) return false;
  try { const o = rsvAll(); o[t.id] = rsvClean(t.data.rsv); localStorage.setItem(acctKey(RSV_KEY), JSON.stringify(o)); return true; } catch (e) { return false; }
}
function rsvHydrateAll() {
  if (typeof ALL === "undefined" || !ALL || !Array.isArray(ALL.trips)) return { saved: false, active: false };
  const all = rsvAll(), mig = rpMigLoad(RP_MIG_R), guestIds = rpGuestTripIds();
  let saved = false, active = false, migCh = false;
  ALL.trips.forEach(t => {
    if (!t || !t.id || !t.data) return;
    const ro = !!(t.shared && t.shared.role === "viewer");
    const loc = rsvClean(all[t.id]), tr = Array.isArray(t.data.rsv) ? rsvClean(t.data.rsv) : null;
    if (!ro && !mig[t.id]) {
      if (!loc.length && (!tr || !tr.length) && guestIds.has(t.id)) {
        const gLoc = rpGuestRsv(t.id);
        if (gLoc.length) {
          t.data.rsv = JSON.parse(JSON.stringify(gLoc));
          rsvApplyTrip(t);
          if (t.shared) t.shared.localAt = Date.now();
          saved = true; if (t.id === ALL.active) active = true;
        }
      } else if (loc.length) {
        if (!tr || !tr.length) {
          t.data.rsv = JSON.parse(JSON.stringify(loc));
          if (t.shared) t.shared.localAt = Date.now();
          saved = true;
        } else {
          const seen = new Set(tr.map(x => x.id));
          const merged = rsvClean(tr.concat(loc.filter(x => !seen.has(x.id)))).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
          t.data.rsv = JSON.parse(JSON.stringify(merged));
          rsvApplyTrip(t);
          if (t.shared) t.shared.localAt = Date.now();
          saved = true; if (t.id === ALL.active) active = true;
        }
      } else if (tr && tr.length) {
        if (rsvApplyTrip(t) && t.id === ALL.active) active = true;
      }
      mig[t.id] = 1; migCh = true;
    } else {
      if (tr !== null) {
        if (rpStable(loc) !== rpStable(tr)) {
          if (rsvApplyTrip(t) && t.id === ALL.active) active = true;
        }
      } else if (!ro && loc.length) {
        if (rsvMirrorToTrip(t)) { if (t.shared) t.shared.localAt = Date.now(); saved = true; }
      }
    }
  });
  if (migCh) rpMigSave(RP_MIG_R, mig);
  return { saved, active };
}
function insMirrorToTrip(t) {
  if (!t || !t.id || !t.data || t.data.ins !== undefined || typeof INSCORE === "undefined" || typeof INSCORE.toSync !== "function") return false;
  const s = INSCORE.toSync(t.id); if (!s) return false;
  t.data.ins = JSON.parse(JSON.stringify(s)); return true;
}
function insApplyTrip(t) {
  if (!t || !t.id || !t.data || t.data.ins === undefined || typeof INSCORE === "undefined" || typeof INSCORE.fromSync !== "function") return false;
  const ok = INSCORE.fromSync(t.id, t.data.ins);
  if (typeof Ins !== "undefined" && Ins && typeof Ins.refresh === "function") try { Ins.refresh(); } catch (e) { }
  return ok;
}
function insHydrateAll() {
  if (typeof ALL === "undefined" || !ALL || !Array.isArray(ALL.trips) || typeof INSCORE === "undefined" || typeof INSCORE.toSync !== "function") return false;
  const mig = rpMigLoad(RP_MIG_I), guestIds = rpGuestTripIds();
  let ch = false, migCh = false;
  ALL.trips.forEach(t => {
    if (!t || !t.id || !t.data) return;
    const ro = !!(t.shared && t.shared.role === "viewer");
    const loc = INSCORE.toSync(t.id) || null, hasTi = t.data.ins !== undefined, ti = hasTi ? (t.data.ins || null) : undefined;
    if (!ro && !mig[t.id]) {
      if (!loc && !ti && guestIds.has(t.id)) {
        const gIns = rpGuestIns(t.id);
        if (gIns) {
          t.data.ins = JSON.parse(JSON.stringify(gIns));
          insApplyTrip(t);
          t.data.ins = INSCORE.toSync(t.id);
          if (t.shared) t.shared.localAt = Date.now();
          ch = true;
        }
      } else if (loc && !ti) {
        t.data.ins = JSON.parse(JSON.stringify(loc));
        if (t.shared) t.shared.localAt = Date.now();
        ch = true;
      } else if (ti && !loc) {
        insApplyTrip(t);
      }
      mig[t.id] = 1; migCh = true;
    } else {
      if (hasTi) {
        if (rpStable(loc) !== rpStable(ti)) insApplyTrip(t);
      } else if (!ro && loc) {
        if (insMirrorToTrip(t)) { if (t.shared) t.shared.localAt = Date.now(); ch = true; }
      }
    }
  });
  if (migCh) rpMigSave(RP_MIG_I, mig);
  return ch;
}
if (typeof globalThis !== "undefined") globalThis.insOnChange = function (id) {
  if (typeof stReadOnly === "function" && stReadOnly()) return;
  if (typeof ALL === "undefined" || !ALL || !Array.isArray(ALL.trips) || typeof INSCORE === "undefined" || typeof INSCORE.toSync !== "function") return;
  const t = ALL.trips.find(x => x.id === id); if (!t || !t.data) return;
  t.data.ins = INSCORE.toSync(id);
  rpMigMark(RP_MIG_I, id);
  if (typeof save === "function") save();
};

/* v145: รหัสจองที่ค้างในข้อมูลทริป (รุ่นเก่า) → ย้ายเข้าหน้าการจองและ t.data.rsv ไม่ให้หาย */
function rpScrub() {
  if (typeof ALL === "undefined" || !ALL || !Array.isArray(ALL.trips)) return false;
  const up = s => String(s || "").toUpperCase().replace(/\s+/g, ""), o = rsvAll(), fin = []; let add = 0;
  const iso = s => { const m = String(s).match(/(\d{2})\/(\d{2})\/(\d{4})/g) || []; return m.map(x => x.split("/").reverse().join("-")); };
  ALL.trips.forEach(t => {
    const d = t.data || {}, list = rsvClean(o[t.id]); let ch = 0;
    const put = x => { list.push(rsvClean([Object.assign({ status: "ok" }, x)])[0]); ch = 1; };
    (d.flights || []).forEach(f => {
      if (!f || f.pnr === undefined) return; const c = String(f.pnr || "");
      if (c) {
        const m = list.filter(r => r.type === "flight" && ((f.rsv && r.id === f.rsv) || (r.date === (f.date || "") && (f.no ? up(r.no) === up(f.no) : !r.no && up(r.from) === f.from && up(r.to) === f.to)))), has = m.some(r => up(r.code) === up(c)), blank = m.find(r => !r.code);
        if (!has && blank) { blank.code = c; ch = 1; }
        else if (!has) put({ type: "flight", airline: f.airline, no: f.no, from: f.from, to: f.to, date: f.date, time: f.dep, endTime: f.arr, code: c });
      }
      fin.push(() => { delete f.pnr; });
    });
    (d.days || []).forEach(y => (y.points || []).forEach(p => {
      if (!p || !p.rsv || !p.rsvPart || p.pub || !ST_CAR_RE.test(p.name || "")) return; fin.push(() => { p.pub = ST_CAR_RE.exec(p.name)[0]; p.pk = p.rsv + p.rsvPart; });
    }));
    list.filter(r => r.type === "transfer" && r.car).forEach(r => (d.days || []).forEach(y => (y.points || []).forEach(p => {
      if (p && p.rsv === r.id && p.desc && p.desc.includes(r.car)) fin.push(() => { p.desc = p.desc.split(" · ").filter(x => x !== r.car).join(" · "); });
    })));
    (d.bookings || []).forEach(b => {
      const m = b && /^(🏨|🚄|🚆|🚕|🎟️|📑|🧾|✈️|🍽️|🎫)/u.test(b.t || "") && / · รหัส ([^·]+?)(?= · |$)/.exec(b.t); if (!m) return;
      const c = m[1].trim(), t2 = b.t.replace(m[0], ""), ic = b.t.match(/^\S+/)[0], ds = iso(b.d), name = t2.replace(/^\S+\s*/, "").split(" · ")[0].trim();
      if (!list.some(r => up(r.code) === up(c) || up(r.note).includes(up(c)))) put(ic === "🏨" ? { type: "hotel", title: name || "ที่พัก", date: ds[0], endDate: ds[1], code: c } : { type: "note", title: t2, date: ds[0], note: "รหัส " + c });
      fin.push(() => { b.t = t2; if (b.hk) b.hk = String(b.hk).replace(c, name); });
    });
    (d.days || []).forEach(y => ["start", "end"].map(k => y[k]).concat(y.points || [], y.after || []).forEach(p => {
      if (!p || p.kind !== "hotel") return; const m = /(?:^| · )รหัสจอง ([^·]+?)(?= · |$)/.exec(p.desc || ""); if (!m) return; const c = m[1].trim();
      if (!list.some(r => up(r.code) === up(c) || up(r.note).includes(up(c)))) put({ type: "note", title: p.name || "ที่พัก", note: "รหัส " + c });
      fin.push(() => { p.desc = p.desc.replace(m[0], "").replace(/^ · /, ""); });
    }));
    if (t.wiz && Array.isArray(t.wiz.legs)) t.wiz.legs.forEach(f => { if (f && f.pnr !== undefined) fin.push(() => { delete f.pnr; }); });
    if (ch) { o[t.id] = list; add++; fin.push(() => { d.rsv = JSON.parse(JSON.stringify(list)); }); }
  });
  if (add) try { localStorage.setItem(acctKey(RSV_KEY), JSON.stringify(o)); } catch (e) { return false; }
  fin.forEach(f => f()); let pax = false; ALL.trips.forEach(t => { const l = rsvClean(o[t.id]); if (l.length && rpPax(t.data, l)) pax = true; if (rpAdopt(t)) pax = true; });
  return fin.length > 0 || pax;
}
if (typeof save === "function") { const _saveR = save; save = function () { try { rpScrub(); } catch (e) { console.warn("rsv scrub", e && e.name); } return _saveR.apply(this, arguments); }; }
document.addEventListener("DOMContentLoaded", () => { try { const h = rsvHydrateAll(), a = rpScrub(), b = insHydrateAll(); if (h.saved || a || b) save(); if (h.active && typeof renderAll === "function") try { renderAll(); } catch (e) { } } catch (e) { console.warn("rsv scrub", e && e.name); } });

/* เพิ่มหรือรวมกับรายการเดิม (รหัสจองเดียวกัน หรือชื่อ+วันเดียวกัน และไม่มีช่องสำคัญที่ขัดกัน) ช่องว่างไม่ทับของเดิม · คืน id ตามลำดับ */
function rsvUpsert(items, opt) {
  const list = rsvLoad(), ids = [], low = s => String(s || "").toLowerCase().replace(/\s+/g, "").replace(/([\u4e00-\u9fa5])[站駅]$/, "$1");
  items.forEach(x => {
    /* ช่องสำคัญที่มีค่าทั้งคู่แต่ไม่ตรง = คนละการจอง (ไป-กลับบริษัทเดียวกัน, ตั๋วสองใบ, สองขบวนรหัสเดียวกัน) · เที่ยวบินเลื่อนเวลา/ที่พักเขียนชื่อต่างกัน ยังนับเป็นใบเดิม */
    const seatKey = s => (String(s || "").toUpperCase().match(/\d+[A-Z]*|[A-Z]+\d*/g) || []).map(t => t.replace(/^0+(?=\d)/, "")).filter(t => !/^(?:COACH|CAR|SEAT|NO)$/.test(t)).join(" ");   // "05车01A号" = "5车 1A"
    const code = s => low(s).replace(/[^a-z0-9ก-๙\u4e00-\u9fff]/g, ""), within = (a, b) => a.includes(b) || b.includes(a);   // "POL-1" = "POL 1" · "CTU" = "CTU T2"
    const holder = s => { const m = /(?:ผู้เอาประกัน(?:ภัย)?|ผู้ถือ(?:วีซ่า)?|ผู้เดินทาง|นางสาว|น\.ส\.|นาย|นาง|ด\.[ชญ]\.|\bMrs?\b\.?|\bMs\b\.?|\bMiss\b)\s*[:：]?\s*(?:นางสาว|นาย|นาง)?\s*([^\s·,]+)/i.exec(String(s || "")); return m ? m[1].toLowerCase() : ""; };
    const diff = (r, k) => low(r[k]) && low(x[k]) && (k === "code" ? code(r[k]) !== code(x[k]) : k === "pickup" || k === "dropoff" ? !within(low(r[k]), low(x[k])) : low(r[k]) !== low(x[k])), T = x.type, d = x.date || "";
    const clash = r => diff(r, "who") || (T === "flight" || T === "hotel" ? ["code"] : ["code", "time", "from", "to", "pickup", "dropoff", "title"]).some(k => diff(r, k)) || (T !== "flight" && T !== "hotel" && seatKey(r.seat) && seatKey(x.seat) && seatKey(r.seat) !== seatKey(x.seat)) || (T === "doc" && !low(x.code) && !low(r.code) && (holder(r.note) && holder(x.note) ? holder(r.note) !== holder(x.note) : (x.kind === "วีซ่า" || ids.includes(r.id)) && diff(r, "note")));   // เอกสารไม่มีรหัสให้เทียบ โน้ตต่างกัน (ชื่อผู้ถือ) = คนละใบ · ประเภทอื่น AI เขียนโน้ตไม่เหมือนกันทุกครั้ง ใช้แยกใบไม่ได้
    const same = r => r.type === T && (x.id ? r.id === x.id : clash(r) ? false
      : T === "flight" ? (r.date || "") === d && (low(x.no) ? low(r.no) === low(x.no) : !low(r.no) && !!low(x.from) && low(r.from) === low(x.from) && low(r.to) === low(x.to))
      : (code(x.code) && code(r.code) === code(x.code) && (r.date || "") === (x.date || r.date || "")) || (low(rsvTitle(r)) === low(rsvTitle(x)) && (r.date || "") === d));
    const o = list.find(same);
    if (o) { if (!x.id && o.note && x.note) x = Object.assign({}, x, { note: ids.includes(o.id) ? rsvNoteJoin(o.note, x.note) : rsvNoteJoin(o.note, x.note.split(" · ").filter(p => /^ที่นั่ง/.test(p)).join(" · ")) }); /* อ่านซ้ำ: คงโน้ตเดิม เติมแค่ที่นั่งใหม่ · ในชุดเดียวกัน (ครอบครัว) เก็บครบ */ if (!x.id && !x.status && o.status === "cancel") o.status = "ok"; Object.keys(x).forEach(k => { if (x[k] !== undefined && (x[k] !== "" || x.id) && k !== "id") o[k] = x[k]; }); ids.push(o.id); return; }
    const c = rsvClean([Object.assign({ status: "ok" }, x, { id: x.id || "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) })])[0]; if (c) { list.push(c); ids.push(c.id); }
  });
  return rsvSave(rsvClean(list), opt) ? ids : [];
}
document.addEventListener("click", e => {
  if (!(e.target.closest && e.target.closest("#rv-toplan"))) return;
  if (typeof stReadOnly === "function" && stReadOnly()) return toast("ทริปนี้ดูอย่างเดียว แก้ไขไม่ได้");
  const n = rsvPlanSync(rsvLoad(), rsvLoad(), true); toast(n ? "อัปเดตแผนรายวันตามการจองแล้ว" : "แผนรายวันตรงกับการจองอยู่แล้ว");
});
