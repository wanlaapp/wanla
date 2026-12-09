/* ===== AI จัดที่เที่ยวให้ถ่ายรูปสวยตามช่วงแสง (v125) · ทำในเครื่อง ไม่ส่งข้อมูลออก =====
   ใช้ฟังก์ชันใน phototime-core.js (ตรวจด้วย scripts/check-phototime.mjs) อ่านช่วงแสงจาก best/angle ใน spot-extras
   ไม่ย้ายอะไรเองเงียบๆ: แสดงข้อเสนอ + เหตุผล + ระยะจริง แล้วให้กดรับทีละข้อ · กด "ย้อนกลับ" ได้
   v127: ย้อนเฉพาะจุดที่ข้อเสนอย้าย (ไม่คืนทั้งวัน จึงไม่ลบสิ่งที่ผู้ใช้แก้/เพิ่มทีหลัง) และเก็บใน localStorage แยกตามทริปกับบัญชี ปิดแอปแล้วยังย้อนได้ */
const PT_KEY = "cd-ptundo-v1";
let PT_UNDO = null;   // ข้อมูลย้อนกลับของทริปที่เปิดอยู่ (โหลดจากเครื่อง)
const ptTripId = () => { try { return (activeTrip() || {}).id || "_"; } catch (e) { return "_"; } };
function ptUndoAll() { try { const o = JSON.parse(localStorage.getItem(acctKey(PT_KEY))); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
function ptUndoGet() { const r = ptUndoAll()[ptTripId()]; return r && Array.isArray(r.items) && Array.isArray(r.touched) && r.touched.every(t => t && Array.isArray(t.before) && Array.isArray(t.after)) ? r : null; }
function ptUndoSet(rec) { const o = ptUndoAll(), id = ptTripId(); if (rec) o[id] = rec; else delete o[id]; try { localStorage.setItem(acctKey(PT_KEY), JSON.stringify(o)); } catch (e) { /* เต็ม: ย้อนกลับข้ามการปิดแอปไม่ได้ แต่ยังย้อนในรอบนี้ได้ */ } PT_UNDO = rec || null; }
function ptUndoDrop(tripId) { try { const o = ptUndoAll(); if (o[tripId]) { delete o[tripId]; localStorage.setItem(acctKey(PT_KEY), JSON.stringify(o)); } } catch (e) { } }
const ptSx = zh => (typeof sxFind === "function" ? ptInfo(sxFind(zh)) : null);
const ptDays = () => S.days.map(d => ({ id: d.id, no: d.no, points: d.points || [] }));
const ptName = a => String(a.name || a.zh).split(" · ")[0];
/* ข้อความหมายเหตุที่ติดกับที่เที่ยวที่ย้าย (ภาษาแอปเดียวกับที่เหลือ) */
function ptNoteOf(s) {
  if (s.type === "pair") { const both = ptSx(s.a.zh) && ptSx(s.b.zh) && ptSx(s.a.zh).eve && ptSx(s.b.zh).eve; return `ใกล้กัน (${s.km} กม.) และ${both ? "ถ่ายตอนเย็นสวยทั้งคู่" : "สวยช่วงเย็นถึงค่ำทั้งคู่"}`; }
  return s.why.when === "eve" ? "ถ่ายตอนเย็นสวย จึงจัดไว้ท้ายวัน" : "สวยช่วงค่ำ (ไฟ) จึงจัดไว้ท้ายวัน";
}
function ptList() { return ptSuggest(ptDays(), { info: ptSx, km, maxKm: 1.5 }); }
function ptCardHTML() {
  if (typeof ptCount !== "function" || typeof SX_DATA === "undefined") return "";
  const c = ptCount(SX_DATA), L = ptList();
  const rows = L.map((s, i) => {
    const dn = di => esc(S.days[di].no), dlab = s.type === "pair" ? `DAY ${dn(s.a.di)} + DAY ${dn(s.b.di)}` : `DAY ${dn(s.a.di)}`;
    const head = s.type === "pair" ? `<span>📸 จับ</span> <b>${esc(ptName(s.a))}</b> <span>กับ</span> <b>${esc(ptName(s.b))}</b> <span>ไว้ด้วยกัน</span>` : `<span>🌇 ให้วันนี้ไปจบที่</span> <b>${esc(ptName(s.a))}</b>`;
    const parts = [`<span>${dlab}</span>`, `<span>${esc(ptNoteOf(s))}</span>`];
    if (s.type === "pair" && s.emptied) parts.push(`<span>วัน ${dn(s.b.di)} จะเหลือว่าง</span>`);
    if (s.type === "end" && s.deltaKm) parts.push(`<span>${s.deltaKm > 0 ? "เส้นทางรวม +" : "เส้นทางรวม -"}${Math.abs(s.deltaKm)} กม.</span>`);
    return `<div class="pt-row"><div class="pt-t">${head}</div><div class="pt-why">${parts.join(" · ")}</div><button class="btn sm" data-pt="${i}">ยอมรับ</button></div>`;
  }).join("");
  return `<div class="card"><div class="panel">
    <h3 style="margin-top:0">📸 จัดให้ถ่ายรูปสวยตามช่วงแสง</h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">อ่านจากเคล็ดลับของที่เที่ยวที่แอปมีข้อมูลจริง (ช่วงเย็น พระอาทิตย์ตก กลางคืน) แล้วเสนอให้ไปจบวันที่ที่สวยตอนเย็น หรือจับที่เที่ยวที่ใกล้กันและสวยตอนเย็นทั้งคู่ แม้อยู่คนละวัน มาต่อกัน ไม่ย้ายให้เองจนกว่าจะกดยอมรับ</p>
    <div id="pt-out">${rows || `<p class="mut" style="margin:0">ตอนนี้ไม่มีข้อเสนอ: ที่เที่ยวในแผนที่สวยตอนเย็นอยู่ท้ายวันอยู่แล้ว หรือไม่มีคู่ที่ใกล้กัน (ไม่เกิน 1.5 กม.)</p>`}</div>
    ${ptUndoGet() ? `<div class="acts" style="margin-top:8px"><button class="btn" id="pt-undo">↩ ย้อนกลับครั้งล่าสุด</button></div>` : ""}
    <p class="mut" style="font-size:15px;margin:8px 0 0"><span>มีข้อมูลช่วงแสงของ ${c.any} จาก ${c.total} แห่ง</span> <span>(เย็นหรือค่ำ ${c.late} แห่ง เช้า ${c.morning} แห่ง)</span> <span>ที่ไม่มีข้อมูลแอปจะไม่เดาให้</span> <span>ระยะทางเป็นเส้นตรง</span></p>
  </div></div>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-pt],#pt-undo"); if (!b || !document.getElementById("v-ai") || !document.getElementById("v-ai").contains(b)) return;
  if (b.id === "pt-undo") {
    const rec = ptUndoGet(); if (!rec) return;
    const r = ptUndoApply(ptDays(), rec);
    if (r.mode === "none") { ptUndoSet(null); renderAI(); return toast("ย้อนกลับไม่ได้ เพราะจุดที่ย้ายถูกแก้หรือลบไปแล้ว"); }
    S.days.forEach((d, i) => { d.points = r.pts[i]; });
    ptUndoSet(null); save(); renderAll(); renderAI();
    return toast(r.mode === "exact" ? "ย้อนกลับแล้ว" : "ย้อนกลับเฉพาะที่ย้ายไว้ · สิ่งที่คุณแก้ทีหลังยังอยู่" + (r.skipped ? " · ข้าม " + r.skipped + " จุดที่ถูกแก้/ลบไปแล้ว" : ""));
  }
  const s = ptList()[+b.dataset.pt]; if (!s) return;
  const before = ptDays(), note = ptNoteOf(s), np = ptApply(before, s, note);
  const rec = ptUndoRecord(before, np.map((p, i) => ({ id: before[i].id, points: p })), s, note);
  S.days.forEach((d, i) => { d.points = np[i]; }); ptUndoSet(rec);
  save(); renderAll(); renderAI(); toast("จัดแล้ว · กด ↩ เพื่อย้อนกลับ");
});
