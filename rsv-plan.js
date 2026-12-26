/* ===== v143: การจอง → แผนรายวัน (ทางเดียว) =====
   บันทึก/แก้/ลบรายการในหน้า "การจอง" แล้วแผนของวันนั้นเปลี่ยนตาม: เที่ยวบิน → S.flights + สนามบินในวัน · ที่พัก → ที่พักของคืนที่เข้าพักจริง · รถ/รถไฟ/ตั๋ว → จุดพร้อมเวลานัด
   ผูกกันด้วย rsv = id ของรายการจอง (สุ่ม ไม่มีความหมายในตัว) แตะเฉพาะของที่ผูกไว้ ไม่กวาดของที่ผู้ใช้ใส่เอง
   แผนรายวันซิงก์กับบัญชี/ทริปร่วมได้ จึงส่งไปแค่ ชื่อ วัน เวลา เส้นทาง · ห้ามใส่ รหัสจอง เบอร์โทร ราคา คนขับ เลขกรมธรรม์ โน้ต (ตรวจใน scripts/check-rsv-plan.mjs) */
const rpOn = it => !!it && it.status !== "cancel";
const rpZh = s => /[一-龥぀-ヿ]/.test(s || "") ? s : "";
/* จุดที่ผูกกับการจองซึ่งไม่มีในเครื่องนี้ (แผนซิงก์มาจากอีกเครื่อง / ทริปสำเนา) = ไม่มีเจ้าของในเครื่องนี้ การจองที่ใส่ใหม่รับช่วงต่อได้ */
const rpOrphan = p => !!(p && p.rsv) && !rsvLoad().some(r => r.id === p.rsv);
const rpDayAt = iso => iso ? S.days.findIndex((_, i) => tripISO(i) === iso) : -1;

/* ---------- ที่พัก: คืนวันเช็กอิน ถึงก่อนเช็กเอาต์ = จุดจบวัน · เช้าวันถัดไปจนถึงวันเช็กเอาต์ = จุดเริ่มวัน ---------- */
function rpHotelPoint(it) {
  const main = it.nameEn || it.title, zh = it.nameZh || rpZh(it.title) || main;
  return { kind: "hotel", name: it.nameTh && it.nameTh !== main ? main + " (" + it.nameTh + ")" : main, zh, desc: [it.time ? "เช็กอิน " + it.time : "", it.endTime ? "เช็กเอาต์ " + it.endTime : "", it.address].filter(Boolean).join(" · "), rsv: it.id };
}
const RP_HO_LL = new Map();
function rpHotelOff(id) {   // เอาที่พักของการจองนี้ออกจากทุกคืน (จำตำแหน่งที่ผู้ใช้ปักไว้)
  S.days.forEach(d => ["start", "end"].forEach(k => { const p = d[k]; if (p && p.kind === "hotel" && p.rsv === id) { if (p.ll) RP_HO_LL.set(id, p.ll); delete d[k]; } }));
  return RP_HO_LL.get(id) || null;
}
function rpHotel(it) {
  let ll = rpHotelOff(it.id); const hit = new Set();
  const pt = rpHotelPoint(it), same = p => p && p.kind === "hotel" && (p.zh === pt.zh || p.name === pt.name || p.name === it.title), free = p => !p || p.kind !== "hotel" || !p.rsv || rpOrphan(p);   // ที่พักของการจองอื่นไม่ถูกทับ · ที่พักที่ใส่ลอยๆ ไว้ ยึดตามการจอง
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
  RP_HO_LL.delete(it.id); return hit.size;
}
function rpNext(iso) { const d = parseISO(iso); d.setDate(d.getDate() + 1); return isoOf(d); }

/* ---------- เที่ยวบิน ---------- */
/* ข้อความเวลาใต้จุดสนามบินที่ซิงก์ไว้ เขียนใหม่จากเที่ยวบินจริงทุกครั้ง (ไม่ต่อท้ายซ้ำ) */
function rpAirDesc() {
  S.days.forEach(d => (d.points || []).forEach(p => {
    if (p.kind !== "air" || !Array.isArray(p.syn) || !p.syn.length) return;
    const fs = S.flights.filter(f => f.id && p.syn.includes(f.id)), a = fs.find(f => f.to === p.code), b = fs.find(f => f.from === p.code);
    p.desc = [a && a.arr ? "ถึง " + a.arr : "", b && b.dep ? (a ? "ต่อเครื่อง " : "ออก ") + b.dep : ""].filter(Boolean).join(" · ");
  }));
}
function rpFlight(it, old) {
  const key = (f, x) => f.no && x && f.no === String(x.no || "").toUpperCase().replace(/\s+/g, "") && (f.date || "") === (x.date || "");
  const route = (f, x) => !f.no && x && f.from === x.from && f.to === x.to && (f.date || "") === (x.date || "");
  const f = S.flights.find(x => x.rsv === it.id) || S.flights.find(x => key(x, old) || route(x, old)) || S.flights.find(x => key(x, it) || route(x, it));
  if (!rpOn(it)) { if (!f || (f.rsv && f.rsv !== it.id) || !(f.rsv || old)) return 0; flRemove(S.flights.indexOf(f)); rpAirDesc(); return 1; }
  const v = { no: String(it.no || "").toUpperCase().replace(/\s+/g, ""), date: it.date || "", from: String(it.from || "").toUpperCase(), to: String(it.to || "").toUpperCase(), dep: it.time || "", arr: it.endTime || "" };
  ["from", "to"].forEach(k => { if (!/^[A-Z]{3}$/.test(v[k])) v[k] = aiqIataList(v[k])[0] || ""; });
  if (!f && (!v.date || rpDayAt(v.date) < 0)) return 0;   // นอกช่วงทริป = ไม่ยุ่ง
  let g = f; const before = f ? JSON.stringify([f.no, f.date, f.from, f.to, f.dep, f.arr]) : "";
  if (g) { const n = Object.assign({}, g); Object.keys(v).forEach(k => { if (v[k] || old) n[k] = v[k]; }); flApply(g, n); } else { g = v; S.flights.push(g); }
  g.rsv = it.id; flId(g);
  const placed = () => S.days.some(d => (d.points || []).some(p => flMine(p, g)));
  let add = 0; if (!placed()) add = addFlightsToDays([g]);
  rpAirDesc(); return add || before !== JSON.stringify([g.no, g.date, g.from, g.to, g.dep, g.arr]) ? 1 : 0;
}

/* ---------- รถ / รถไฟ-บัส-เรือ / ตั๋ว-กิจกรรม-ร้านอาหาร: จุดในวันพร้อมเวลานัด ---------- */
function rpStops(it) {
  const go = (a, b) => [a, b].filter(Boolean).join(" → ");
  if (it.type === "transfer") {
    const rent = !!it.endDate && it.endDate > it.date, r = go(it.pickup, it.dropoff);
    const a = { part: "a", date: it.date, at: it.time, name: "🚕 " + (rent ? "รับรถ" : "รถรับส่ง") + (r || it.title ? ": " + (r || it.title) : ""), zh: rpZh(it.pickup) || it.pickup || it.title, desc: [it.title, it.car].filter(Boolean).join(" · "), stay: 15 };
    return rent ? [a, { part: "b", date: it.endDate, at: it.endTime, name: "🚕 คืนรถ / สิ้นสุดเช่ารถ" + (it.dropoff || it.title ? ": " + (it.dropoff || it.title) : ""), zh: rpZh(it.dropoff) || it.dropoff || it.title, desc: it.title, stay: 15 }] : [a];
  }
  if (it.type === "rail") { const s = toMin(it.time), e = toMin(it.endTime); return [{ part: "a", date: it.date, at: it.time, name: "🚆 " + [it.title, go(it.from, it.to)].filter(Boolean).join(" "), zh: rpZh(it.from) || it.from || it.title, desc: it.endTime ? "ถึง " + it.endTime : "", stay: s != null && e != null ? (e - s + 1440) % 1440 : 60 }]; }
  if (it.type === "ticket") return [{ part: "a", date: it.date, at: it.time, name: String(it.title || "").replace(/ · /g, " "), zh: rpZh(it.title) || rpZh(it.place) || it.title, desc: [it.place, it.session].filter(Boolean).join(" · "), adopt: 1 }];
  return [];
}
function rpInsert(di, p) {   // แทรกตามเวลา: ก่อนจุดแรกที่ถึงช้ากว่าเวลานัด (ไม่คั่นกลางขาบิน) ไม่มีเวลา = ท้ายวันก่อนบินกลับ
  const day = S.days[di], t = toMin(p.at);
  if (t != null) {
    const seq = sequence(day), tl = dayTimeline(day, di);
    for (let i = 0; i < seq.length; i++) { const q = seq[i], m = toMin(q.at) ?? (tl[i] && (tl[i].arr ?? tl[i].dep)); if (q._pi != null && q.leg !== "flight" && m != null && m > t) { day.points.splice(q._pi, 0, p); return; } }
  }
  dayAddPoint(day, p);
}
function rpDetach(id, part, keep) {   // เอาจุดที่ผูกไว้ออก · จุดที่ผู้ใช้วางไว้ก่อนแล้วเราไปผูกเวลาให้ (rsvOwn) = คืนสภาพ ไม่ลบ
  let hit = null;
  S.days.forEach((d, i) => { d.points = (d.points || []).filter(p => {
    if (p.rsv !== id || (part && p.rsvPart !== part)) return true;
    hit = { p, di: i }; if (keep) return true;
    if (p.rsvOwn) { delete p.at; delete p.rsv; delete p.rsvPart; delete p.rsvOwn; return true; }
    return false;
  }); });
  return hit;
}
function rpStopSync(it) {
  const want = rpOn(it) ? rpStops(it).filter(x => rpDayAt(x.date) >= 0 && x.name) : []; let n = 0;
  ["a", "b"].forEach(part => {
    const w = want.find(x => x.part === part), cur0 = rpDetach(it.id, part, true);
    if (!w) { if (cur0) { rpDetach(it.id, part); n++; } return; }
    const di = rpDayAt(w.date);
    if (cur0 && cur0.di === di && (cur0.p.at || "") === (w.at || "")) {   // วันเวลาเดิม: แก้ข้อความในที่ ไม่ย้ายลำดับที่ผู้ใช้จัดไว้
      const b = JSON.stringify(cur0.p); if (!cur0.p.rsvOwn) Object.assign(cur0.p, { name: w.name, zh: w.zh || w.name, desc: w.desc }); if (b !== JSON.stringify(cur0.p)) n++; return;
    }
    if (cur0) rpDetach(it.id, part);
    else { const o = S.days[di].points.find(p => p.rsvPart === part && rpOrphan(p) && (p.name === w.name || p.zh === (w.zh || w.name))); if (o) rpDetach(o.rsv, part); }
    n++;
    if (w.adopt) {   // มีสถานที่นี้ในวันนั้นอยู่แล้ว = ใส่เวลานัดให้จุดเดิม ไม่เพิ่มซ้ำ
      const has = S.days[di].points.find(p => (p.kind || "stop") === "stop" && !p.rsv && (p.zh && p.zh.length > 1 && (w.name + " " + w.desc).includes(p.zh) || p.name === w.name || (rpZh(w.zh) && p.zh && w.zh.length > 1 && p.zh.includes(w.zh))));
      if (has) { if (w.at) has.at = w.at; Object.assign(has, { rsv: it.id, rsvPart: part, rsvOwn: 1 }); return; }
    }
    const k = w.adopt && typeof knownSpot === "function" ? knownSpot(rpZh(it.title)) || knownSpot(rpZh(it.place)) : null, old = cur0 && !cur0.p.rsvOwn ? cur0.p : {};
    const p = { tag: k ? k.tag : "see", name: k ? k.name : w.name, zh: k ? k.zh : w.zh || w.name, desc: w.desc || "", rsv: it.id, rsvPart: part }; if (k && k.ll) p.ll = k.ll; else if (old.ll && old.zh === p.zh) p.ll = old.ll;
    if (w.at) p.at = w.at; if (old.stay != null) p.stay = old.stay; else if (w.stay != null) p.stay = w.stay;
    rpInsert(di, p);
  });
  return n;
}

/* ---------- ประกันเดินทาง: เติมการ์ดฉุกเฉิน (เก็บในเครื่องเหมือนกัน) เฉพาะเมื่อยังว่างหรือเป็นกรมธรรม์เดียวกัน ---------- */
function rpInsurance(it, old) {
  if (it.type !== "doc" || it.kind !== "ประกันเดินทาง" || !rpOn(it) || typeof INSCORE === "undefined") return false;
  const id = rsvTripId(), r = INSCORE.getRec(id); if (!INSCORE.isEmpty(r) && !(r.policy && [it.code, old && old.code].includes(r.policy))) return false;
  const n = INSCORE.clean({ company: it.title || r.company, plan: r.plan, policy: it.code || r.policy, phone: it.phone || r.phone, start: it.date || r.start, end: it.endDate || r.end, note: it.note || r.note });
  return !INSCORE.validate(n).length && INSCORE.setRec(id, n);
}

/* ---------- จุดเข้า ---------- */
function rpOne(it, old) {
  if (old && old.type !== it.type) rpOne(Object.assign({}, old, { status: "cancel" }), old);
  return it.type === "hotel" ? rpHotel(it) : it.type === "flight" ? rpFlight(it, old) : it.type === "doc" ? (rpInsurance(it, old), 0) : it.type === "note" ? 0 : rpStopSync(it);
}
/* แก้เที่ยวบินจากหน้าเที่ยวบิน/เลื่อนวันบินตามทริป → เขียนกลับรายการจองของเที่ยวนั้น ไม่งั้นสองหน้าไม่ตรงกันและปุ่มอัปเดตจะย้อนค่าที่เพิ่งแก้ */
const rpRsvOf = f => { const up = s => String(s || "").toUpperCase().replace(/\s+/g, ""), l = rsvLoad().filter(r => r.type === "flight"); return (l.find(r => f.rsv && r.id === f.rsv) || l.find(r => f.no && up(r.no) === f.no && r.date === (f.date || "")) || {}).id || ""; };
function rpFlightBack(pairs) {   // [[id รายการจอง, เที่ยวบินที่แก้แล้ว]]
  const l = rsvLoad(); let ch = 0;
  pairs.forEach(([id, f]) => { const r = id && l.find(x => x.id === id); if (!r) return; f.rsv = id; [["no", f.no], ["date", f.date], ["from", f.from], ["to", f.to], ["time", f.dep], ["endTime", f.arr]].forEach(([k, v]) => { if (r[k] !== (v || "")) { r[k] = v || ""; ch = 1; } }); });
  rpAirDesc(); if (ch) rsvSave(l, { noPlan: true });
}
/* วันของทริปเปลี่ยน (เลื่อนวันเริ่ม / เพิ่ม / ลบวัน): ที่พัก รถ ตั๋ว อยู่ตามวันจองจริง ไม่ติดไปกับ DAY เดิม · ทริปที่ไม่ได้เปิดอยู่ก็ทำให้ */
function rsvPlanDates(t, withFlights) {
  const was = ALL.active, other = t && t.id !== was; if (other) { ALL.active = t.id; setActiveData(t.data); }
  try { const l = rsvLoad().filter(r => withFlights || r.type !== "flight"); if (l.length) rsvPlanSync(l, l, true); }
  finally { if (other) { ALL.active = was; setActiveData(activeTrip().data); save(); renderAll(); } }
}
/* เทียบก่อน/หลังบันทึก ทำเฉพาะรายการที่เปลี่ยน · force = ทำทุกรายการ (ปุ่ม "อัปเดตลงแผนทุกวัน") */
function rsvPlanSync(before, after, force) {
  if (typeof S === "undefined" || !S || !Array.isArray(S.days) || !S.days.length) return 0;
  const snap = JSON.stringify([S.days, S.flights]); let n = 0;
  before.filter(b => !after.some(a => a.id === b.id)).forEach(b => { n += rpOne(Object.assign({}, b, { status: "cancel" }), b) ? 1 : 0; });
  const todo = rsvSort(after).map(a => [a, before.find(x => x.id === a.id)]).filter(([a, b]) => force || !b || JSON.stringify(b) !== JSON.stringify(a));
  todo.forEach(([a]) => { if (a.type === "hotel") rpHotelOff(a.id); });   // ถอนทุกแห่งก่อนแล้วค่อยใส่ ไม่งั้นแห่งที่ยังไม่ขยับขวางคืนของอีกแห่ง
  todo.forEach(([a, b]) => { n += rpOne(a, force ? null : b) ? 1 : 0; });
  if (JSON.stringify([S.days, S.flights]) === snap) return 0;
  save(); try { renderAll(); } catch (e) { console.warn("rsv plan", e && e.name); }
  return n || 1;
}
let RP_LAST = 0;   // จำนวนรายการที่ลงแผนในการบันทึกครั้งล่าสุด (ใช้ต่อท้าย toast)
{ const _save0 = rsvSave; rsvSave = function (list, opt) { const b = rsvLoad(), ok = _save0(list); RP_LAST = 0; if (ok && !(opt && opt.noPlan)) RP_LAST = rsvPlanSync(b, rsvLoad()); return ok; }; }
const rsvPlanMsg = () => RP_LAST ? " · อัปเดตแผนรายวันแล้ว" : "";

/* เพิ่มหรือรวมกับรายการเดิม (รหัสจองเดียวกัน หรือชื่อ+วันเดียวกัน) ช่องว่างไม่ทับของเดิม · คืน id ตามลำดับ */
function rsvUpsert(items, opt) {
  const list = rsvLoad(), ids = [], low = s => String(s || "").toLowerCase().replace(/\s+/g, "");
  items.forEach(x => {
    const same = r => r.type === x.type && (x.id ? r.id === x.id : x.type === "flight" ? low(r.no) && low(r.no) === low(x.no) && r.date === (x.date || "") : (low(x.code) && low(r.code) === low(x.code) && (r.date || "") === (x.date || r.date || "")) || (low(rsvTitle(x)) && low(rsvTitle(r)) === low(rsvTitle(x)) && r.date === (x.date || "")));
    const o = list.find(same);
    if (o) { Object.keys(x).forEach(k => { if (x[k] !== undefined && (x[k] !== "" || x.id) && k !== "id") o[k] = x[k]; }); ids.push(o.id); return; }
    const c = rsvClean([Object.assign({ status: "ok" }, x, { id: x.id || "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) })])[0]; if (c) { list.push(c); ids.push(c.id); }
  });
  return rsvSave(rsvClean(list), opt) ? ids : [];
}
document.addEventListener("click", e => {
  if (!(e.target.closest && e.target.closest("#rv-toplan"))) return;
  const n = rsvPlanSync(rsvLoad(), rsvLoad(), true); toast(n ? "อัปเดตแผนรายวันตามการจองแล้ว" : "แผนรายวันตรงกับการจองอยู่แล้ว");
});
