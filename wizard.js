/* ตัวช่วยหลังสร้างทริป (onboarding wizard) · v129
   3 ขั้น: ตั๋วเครื่องบิน → ที่พัก → เลือกที่เที่ยวทีละวัน · ข้ามได้ทุกขั้น · ออกกลางคันแล้วกลับมาทำต่อได้
   เก็บความคืบหน้าไว้ที่ trip.wiz = {step:"flight"|"hotel"|"days"|"done", d:วันที่กำลังทำ, tag, sub, more}
   ใช้ของเดิม: flRead/addFlightsToDays (flights.js) · skyUrl/skyOrig (holidays.js) · parsePos (placeform.js) · SUGGEST/suggestLL · askFarOk */
const WIZ_AP = { chengdu: "CTU", beijing: "PEK", shanghai: "PVG", guangzhou: "CAN", kunming: "KMG", hangzhou: "HGH", chongqing: "CKG", xian: "XIY", lijiang: "LJG", nanjing: "NKG", shenzhen: "SZX", zhangjiajie: "DYG" };
const WIZ_STEPS = ["flight", "hotel", "days"];
const wizTrip = () => { const t = activeTrip(); return t && t.wiz && t.wiz.step !== "done" && !t.sample ? t : null; };
const wizAirport = city => { const c = WIZ_AP[city]; return c && typeof apInfo === "function" && apInfo(c) ? c : ""; };   // ไม่รู้รหัสสนามบินของเมืองนี้ = เว้นว่าง ไม่เดา

function wizStart(id) {
  const t = ALL.trips.find(x => x.id === id); if (!t) return;
  t.wiz = { step: "flight", d: 0, tag: "see", sub: "all", more: 0 }; save(); wizOpen();
}
function wizBannerHTML() {
  const t = wizTrip(); if (!t) return "";
  return `<div class="wz-ban" role="region" aria-label="ตัวช่วยจัดทริป"><div class="wz-ban-t"><b>🧭 <span>ตัวช่วยจัดทริป</span></b><small>${esc(wizStepLabel(t.wiz.step))}</small></div><div class="wz-ban-a"><button class="btn primary" type="button" data-wiz="open"><span>ทำต่อ</span></button><button class="btn ghost wz-x" type="button" data-wiz="hide" aria-label="ปิดตัวช่วย">✕</button></div></div>`;
}
const wizStepLabel = s => ({ flight: "ขั้น 1 ตั๋วเครื่องบิน", hotel: "ขั้น 2 ที่พัก", days: "ขั้น 3 เลือกที่เที่ยว" }[s] || "");
document.addEventListener("click", e => {
  const b = e.target.closest("[data-wiz]"); if (!b) return;
  const t = wizTrip(); if (!t) return;
  if (b.dataset.wiz === "open") wizOpen();
  if (b.dataset.wiz === "hide") { t.wiz.step = "done"; save(); renderDays(); }
});

function wizHead(t) {
  const i = WIZ_STEPS.indexOf(t.wiz.step) + 1;
  return `<div class="wz-prog" aria-hidden="true">${WIZ_STEPS.map((s, k) => `<i class="${k < i ? "on" : ""}"></i>`).join("")}</div>`;
}
function wizOpen() {
  const t = wizTrip(); if (!t) return;
  if (activeTrip() !== t) return;
  const s = t.wiz.step, d = $("#dlg");
  const html = `<div class="wz">${wizHead(t)}${s === "flight" ? wizFlight(t) : s === "hotel" ? wizHotel(t) : wizDays(t)}</div>`;
  dlg(html, true); d.classList.add("wz-dlg");
  if (s === "flight") wizBindFlight(t); else if (s === "hotel") wizBindHotel(t); else wizBindDays(t);
}
function wizLater(t) { return `<button class="btn ghost wz-later" type="button" id="wz-later"><span>ไว้ทีหลัง</span></button>`; }
function wizGo(t, step) { t.wiz.step = step; if (step === "days") { t.wiz.d = 0; t.wiz.more = 0; } save(); wizOpen(); }

/* แบนเนอร์ "ทำต่อ": ไฟล์นี้โหลดหลังวาดหน้าวันครั้งแรก และปิดหน้าต่างได้หลายทาง (ไว้ทีหลัง / Esc / อ่านจากตั๋ว) จึงวาดใหม่ที่นี่ที่เดียว */
$("#dlg").addEventListener("close", () => { if (wizTrip()) renderDays(); });
document.addEventListener("DOMContentLoaded", () => { if (wizTrip()) renderDays(); });

/* ---------- ขั้น 1: ตั๋วเครื่องบิน (รองรับต่อเครื่อง + อ่านจากรูป) ---------- */
const WIZ_FL_FIELDS = [["no", "เลขไฟลต์", "เช่น TG614", "text"], ["date", "วันที่", "", "date"], ["from", "ต้นทาง (รหัส 3 ตัว)", "BKK", "text"], ["to", "ปลายทาง", "CAN", "text"], ["dep", "เวลาออก", "", "time"], ["arr", "เวลาถึง", "", "time"]];
function wizInitLegs(t) {
  /* ร่างค้างแต่เที่ยวบินถูกแก้/ลบจากหน้าอื่นไปแล้ว: ยึดของล่าสุด เก็บเฉพาะขาที่กรอกใหม่ยังไม่ได้บันทึก */
  const snap = JSON.stringify((S.flights || []).map(f => [flId(f), f.no, f.date, f.from, f.to, f.dep, f.arr]));
  if (t.wiz.snap && t.wiz.snap !== snap && (t.wiz.gone || []).length) { const was = new Set(JSON.parse(t.wiz.snap).map(x => JSON.stringify(x))), edited = JSON.parse(snap).filter(x => !was.has(JSON.stringify(x))).map(x => x[0]); t.wiz.gone = t.wiz.gone.filter(id => !edited.includes(id)); }   // กดลบไว้แต่ไปแก้เที่ยวนั้นทีหลัง = ยังใช้อยู่
  if (Array.isArray(t.wiz.legs) && t.wiz.legs.length) {
    if (t.wiz.snap === snap) return t.wiz.legs;
    const add = t.wiz.legs.filter(x => !x.id && (x.no || (x.from && x.to && !x._def)) && !S.flights.some(f => (x.no ? f.no === x.no : f.from === x.from && f.to === x.to) && f.date === x.date));
    if (S.flights.length || t.wiz.legs.some(x => x.id)) t.wiz.legs = flMergeLegs(S.flights.filter(f => !(t.wiz.gone || []).includes(f.id)).map(f => Object.assign({}, f)).concat(add));
  }
  t.wiz.snap = snap; if (Array.isArray(t.wiz.legs) && t.wiz.legs.length) return t.wiz.legs;
  const n = S.days.length, a = tripISO(0), b = tripISO(n - 1), o = typeof skyOrig === "function" ? skyOrig() : "BKK", dst = wizAirport(cityOf(t));
  const have = (S.flights || []).filter(f => !(t.wiz.gone || []).includes(f.id)); have.forEach(flId);   // มี id = แก้เที่ยวเดิม ไม่ใช่เพิ่มใหม่
  t.wiz.legs = have.length ? have.map(f => Object.assign({}, f)) : [{ date: a, from: o, to: dst, _def: 1 }, { date: b, from: dst, to: o, _def: 1 }];
  return t.wiz.legs;
}
/* รหัสจองที่ AI อ่านได้ระหว่างกรอก อยู่ในหน่วยความจำเท่านั้น (t.wiz ซิงก์กับบัญชี) */
const WIZ_PNR = new Map();
const wizPnrOff = (t, l) => l.map(f => { if (f.pnr && f.no) WIZ_PNR.set(t.id + f.no, f.pnr); const o = Object.assign({}, f); delete o.pnr; return o; });
function wizFlightBox(k, f, label, canDel) {
  return `<fieldset class="wz-fl" id="wz-f${k}" data-wleg="${k}"><legend class="wz-fl-h"><span>${esc(label)}</span><span class="wz-fl-btns"><button type="button" class="btn sm" data-wz-trans="${k}">🔄 + ต่อเครื่อง</button>${canDel ? `<button type="button" class="btn sm ghost" data-wz-lrm="${k}" aria-label="ลบขานี้">✕</button>` : ""}</span></legend><div class="wz-grid">${WIZ_FL_FIELDS.map(([key, l, ph, ty]) => `<label><span>${l}</span><input class="fld" data-k="${key}" type="${ty}" value="${esc(f[key] || "")}" placeholder="${esc(ph)}" ${ty === "text" ? 'autocapitalize="characters" autocomplete="off" spellcheck="false"' : ""}></label>`).join("")}</div></fieldset>`;
}
function wizFlight(t) {
  const n = S.days.length, a = tripISO(0), b = tripISO(n - 1), o = typeof skyOrig === "function" ? skyOrig() : "BKK", dst = wizAirport(cityOf(t));
  const legs = wizInitLegs(t);
  const sky = dst && typeof skyUrl === "function" ? skyUrl(o, dst, a, b, LANG) : "";
  return `<h3 class="wz-h">✈️ <span>ตั๋วเครื่องบิน</span></h3><p class="wz-p">ส่งรูปตั๋ว (เลือกหลายรูปได้) หรือกรอกเอง กด "🔄 + ต่อเครื่อง" ถ้ามีเปลี่ยนเครื่อง</p>
    <div class="acts" style="margin:0 0 10px;flex-wrap:wrap"><label class="btn primary" style="--c:var(--accent);cursor:pointer">📷 อ่านจากรูปตั๋ว (เลือกได้หลายรูป)<input type="file" accept="image/*" multiple id="wz-flimg" hidden></label><button class="btn" type="button" id="wz-imp"><span>📋 วางข้อความตั๋ว</span></button>${sky ? `<a class="btn wz-sky" href="${esc(sky)}" target="_blank" rel="noopener"><span>🔎 ค้นตั๋ว</span></a>` : ""}</div>
    <p class="mut" style="font-size:15px;margin:0 0 8px;line-height:1.5">Google Gemini AI Free Tier (อาจใช้ปรับปรุงโมเดล/ผู้ตรวจสอบอ่านได้) · ระบบพยายามลบรูปหลังอ่านเสร็จ · ควรปิดบังข้อมูลสำคัญก่อนส่ง (<a href="privacy.html">นโยบายความเป็นส่วนตัว</a>)</p>
    <div id="wz-flmsg"></div>
    ${legs.map((f, k) => `${k > 0 && typeof flLayoverHTML === "function" ? flLayoverHTML(legs[k - 1], f) : ""}${wizFlightBox(k, f, f._label || (legs.length === 2 && !legs.some(x => x._split) && legs[1].to === legs[0].from ? (k === 0 ? "ขาไป" : "ขากลับ") : "เที่ยวบิน " + (k + 1)), legs.length > 1)}`).join("")}
    <div class="acts" style="margin-top:8px"><button class="btn sm" type="button" id="wz-addleg">+ เพิ่มเที่ยวบิน</button></div>
    <div class="wz-acts"><button class="btn primary" type="button" id="wz-ok"><span>บันทึกและไปต่อ</span></button><button class="btn" type="button" id="wz-skip"><span>ข้ามขั้นนี้</span></button>${wizLater(t)}</div>`;
}
/* จุดสนามบินของเที่ยวบิน: ข้อความ legText ตรงกับที่ addFlightsToDays สร้าง */
const wizLeg = f => (f.no ? f.no + " · " : "") + f.from + " → " + f.to;
const wizDay = f => S.days.find((_, i) => tripISO(i) === f.date);
function wizRelabel(old, ot, nt) { const d = wizDay(old); if (!d) return; const p = d.points.find(x => x.kind === "air" && x.leg === "flight" && x.legText === ot); if (p) p.legText = nt; }
function wizUnplace(old, ot) { flUnplace(old, ot); }   // ใช้ตัวเดียวกับการลบเที่ยวบิน (flights.js)
function wizReadLegsFromDom(t) {
  const prev = t.wiz.legs || [];
  return [...document.querySelectorAll("#dlg fieldset[data-wleg]")].map((el, i) => Object.assign({}, prev[i] && prev[i].id ? { id: prev[i].id } : {}, prev[i] && prev[i]._def ? { _def: 1 } : {}, prev[i] && prev[i]._mirror != null ? { _mirror: prev[i]._mirror } : {}, flRead(el)));
}
function wizBindFlight(t) {
  $("#wz-later").onclick = () => { t.wiz.legs = wizPnrOff(t, wizReadLegsFromDom(t)); save(); $("#dlg").close(); };
  $("#wz-skip").onclick = () => { delete t.wiz.legs; delete t.wiz.gone; wizGo(t, "hotel"); };
  $("#wz-imp").onclick = () => { DLG_NEXT = null; flightImport(); };
  document.querySelectorAll("#dlg fieldset[data-wleg]").forEach((fs, k) => {
    const toEl = fs.querySelector('[data-k="to"]');
    if (toEl) toEl.oninput = () => {
      const nextFs = document.querySelector(`#dlg fieldset[data-wleg="${k + 1}"]`);
      const leg = t.wiz.legs && t.wiz.legs[k];
      if (leg && leg._mirror && nextFs) { const nf = nextFs.querySelector('[data-k="from"]'); if (nf && (!nf.value.trim() || nf.dataset.auto === "1")) { nf.value = toEl.value.toUpperCase(); nf.dataset.auto = "1"; } }
    };
  });
  document.querySelectorAll("[data-wz-trans]").forEach(b => b.onclick = () => {
    const k = +b.dataset.wzTrans, legs = wizReadLegsFromDom(t), curL = legs[k] || {};
    const splitDef = curL._def && !curL.no && curL.from && curL.to;
    if (splitDef) {
      const dst = curL.to;
      legs[k] = { date: curL.date || "", from: curL.from, to: "", dep: curL.dep || "", arr: "", _mirror: 1, _split: 1 };
      legs.splice(k + 1, 0, { date: curL.date || "", from: "", to: dst, dep: "", arr: curL.arr || "", _split: 1 });
    } else {
      legs.splice(k + 1, 0, { date: curL.date || "", from: curL.to || "", to: "", dep: "", arr: "", _split: 1 });
    }
    t.wiz.legs = legs; wizKeep();
  });
  document.querySelectorAll("[data-wz-lrm]").forEach(b => b.onclick = async () => {
    const legs = wizReadLegsFromDom(t); const x = legs.splice(+b.dataset.wzLrm, 1)[0], sf = x && x.id && S.flights.find(f => f.id === x.id), nb = sf ? flRsvIds(sf).length : 0;
    if (nb > 1) { t.wiz.legs = wizReadLegsFromDom(t); if (!(await askYes("ลบเที่ยวบิน " + (sf.no || "") + "? การจอง " + nb + " รายการของเที่ยวนี้จะถูกลบทั้งหมด (รวมรหัสจอง)", "ลบ", "ยกเลิก", true))) return void wizOpen(); }
     if (x && x.id) t.wiz.gone = (t.wiz.gone || []).concat(x.id); t.wiz.legs = legs; wizKeep();
  });
  const addBtn = $("#wz-addleg");
  if (addBtn) addBtn.onclick = () => {
    const legs = wizReadLegsFromDom(t), last = legs[legs.length - 1] || {};
    legs.push({ date: last.date || tripISO(S.days.length - 1), from: last.to || "", to: "", dep: "", arr: "" });
    t.wiz.legs = legs; wizKeep();
  };
  const imgInp = $("#wz-flimg");
  if (imgInp) imgInp.onchange = async e => {
    const files = e.target.files ? Array.from(e.target.files) : []; e.target.value = ""; if (!files.length) return;
    const msgBox = $("#wz-flmsg");
    if (typeof aiqReadTicketPhotos !== "function") { toast("ระบบ AI ยังไม่พร้อม"); return; }
    if (msgBox) msgBox.innerHTML = `<div class="br-wait" role="status"><span class="ai-spin" aria-hidden="true"></span><span id="wz-flsub">กำลังย่อรูปและส่งให้ Gemini…</span></div>`;
    try {
      const res = await aiqReadTicketPhotos(files, { onStatus: txt => { const s = document.getElementById("wz-flsub"); if (s) s.textContent = txt; }, shouldStop: () => !document.getElementById("wz-flsub") });
      if (res.stopped) return;
      const got = res.items.filter(x => x.type === "flight");
      if (!got.length) {
        if (msgBox) msgBox.innerHTML = `<div class="warn" role="alert">${esc(aiqPhotoSummary(res) || 'ไม่พบเที่ยวบินในรูป ลองถ่ายให้ชัดเห็นเลขไฟลต์ สนามบิน และเวลา หรือกด "📋 วางข้อความตั๋ว"')}</div>`;
        return;
      }
      got.forEach((f, i) => { const n = got[i + 1]; if (n && !f.to && !n.from) f._mirror = 1; });   // กรอกสนามบินต่อเครื่องครั้งเดียว ขาถัดไปเติมให้
      const kept = wizReadLegsFromDom(t).filter(x => x.id || x.no || (x.from && x.to && !x._def)).filter(x => x.no || !got.some(g => g.date === x.date && g.from === x.from && g.to === x.to));   // ขาที่กรอก/บันทึกไว้แล้วไม่หาย
      t.wiz.legs = flMergeLegs(kept.concat(wizPnrOff(t, got))); t.wiz.flJids = (t.wiz.flJids || []).concat(res.jids || []);
      wizKeep();
      const mb2 = $("#wz-flmsg"); if (mb2) mb2.innerHTML = `<div class="rv-ai-note" role="status">✨ Gemini อ่านได้ ${got.length} เที่ยวบิน (รวมต่อเครื่อง) ตรวจให้ถูกแล้วกด "บันทึกและไปต่อ"</div>${wizPhotoWarn(res)}`;
    } catch (err) {
      const code = (err && err.code) || "failed";
      if (code === "gated") { toast("ฟีเจอร์อ่านรูปสำหรับสมาชิก"); $("#dlg").close(); show("ai"); return; }
      const m = typeof flPhotoErrMsg === "function" ? flPhotoErrMsg(code) : "อ่านรูปตั๋วไม่สำเร็จ";
      if (msgBox) msgBox.innerHTML = `<div class="warn" role="alert">${esc(m)}</div>`;
    }
  };
  $("#wz-ok").onclick = () => {
    const seen = wizReadLegsFromDom(t), hollow = seen.findIndex(f => f.id && !f.no && !(f.from && f.to)); if (hollow >= 0) return toast("เที่ยวบิน " + (hollow + 1) + " ว่างอยู่ กด ✕ ถ้าต้องการลบ");
    const up0 = s => String(s || "").toUpperCase().replace(/\s+/g, ""), ax = seen.map(f => { const o = f.id && S.flights.find(x => x.id === f.id); return o && up0(o.from) === f.from && up0(o.to) === f.to ? "" : apErr(f.from, f.to); }).find(Boolean); if (ax) return toast(ax);
    const picked = seen.filter(f => f.no || (f.from && f.to)).map(f => { delete f._def; delete f._mirror; delete f._split; delete f._label; const c = WIZ_PNR.get(t.id + f.no); if (c) f.pnr = c; return f; });
    const gone = S.flights.filter(f => (t.wiz.gone || []).includes(f.id)), rids = gone.flatMap(flRsvIds);
    if (rids.length && !rsvSave(rsvLoad().filter(r => !rids.includes(r.id)), { noPlan: true })) return;
    gone.forEach(f => { const i = S.flights.indexOf(f); if (i >= 0) flRemove(i); }); if (gone.length) { save(); renderAll(); }
    if (picked.length) {
      if (flSaveBoth(picked, true, true) < 0) return;
      if (Array.isArray(t.wiz.flJids) && typeof rvaiCleanup === "function") t.wiz.flJids.forEach(rvaiCleanup);
      save(); renderAll();
    }
    picked.forEach(f => WIZ_PNR.delete(t.id + f.no)); delete t.wiz.legs; delete t.wiz.flJids; delete t.wiz.gone;
    wizGo(t, "hotel");
  };
}

/* บางรูปอ่านไม่สำเร็จ = บอกว่ารูปไหน เพราะอะไร (ไม่กลืนเงียบ) */
const wizPhotoWarn = res => { const s = aiqPhotoSummary(res); return s ? `<div class="warn" role="alert" style="margin-top:8px">${esc(s)}</div>` : ""; };

/* ---------- ขั้น 2: ที่พัก (รองรับอ่านใบจองจากรูป) ---------- */
const wizCityList = t => { const seen = []; S.days.forEach((d, i) => { const c = dayCity(i); if (!seen.includes(c)) seen.push(c); }); return seen; };
/* v143: ใช้ข้อมูลชุดเดียวกับหน้า "การจอง" (อ่านรูปด้วยตัวแปลงเดียวกัน บันทึกลงที่เดียวกัน) · ใส่ได้หลายแห่ง ลงแผนตามวันเช็กอิน–เช็กเอาต์จริง
   ร่างที่ยังไม่บันทึกอยู่ในหน่วยความจำเท่านั้น (มีรหัสจอง ห้ามเก็บลง t.wiz ซึ่งซิงก์กับบัญชี) */
let WIZ_HO = null;   // { id: ทริป, list: [รายการจองที่พัก + pos], note, warn, jids }
function wizHoDefault(t) {
  const have = typeof rsvLoad === "function" ? rsvSort(rsvLoad().filter(r => r.type === "hotel" && r.status !== "cancel")) : [];
  if (have.length) return have.map(r => { const d = S.days.find(x => (x.end && x.end.rsv === r.id) || (x.start && x.start.rsv === r.id)), p = d && (d.end && d.end.rsv === r.id ? d.end : d.start); return Object.assign({}, r, { pos: p && p.ll ? fmtLL(p.ll) : "" }); });
  return wizCityList(t).map(c => {
    const idx = S.days.map((_, i) => i).filter(i => dayCity(i) === c), a = idx[0], b = Math.min(idx[idx.length - 1] + 1, S.days.length - 1), h = S.days[a].end && S.days[a].end.kind === "hotel" ? S.days[a].end : S.days[a].start && S.days[a].start.kind === "hotel" ? S.days[a].start : null;
    return { title: h ? h.name : "", nameZh: h && h.zh !== h.name ? h.zh : "", date: tripISO(a), endDate: b > a ? tripISO(b) : rpNext(tripISO(a)), pos: h && h.ll ? fmtLL(h.ll) : "", city: c };
  });
}
const wizHoSnap = () => JSON.stringify(rsvLoad().filter(r => r.type === "hotel"));
function wizHo(t) {
  const snap = wizHoSnap(), old = WIZ_HO && WIZ_HO.id === t.id ? WIZ_HO : null; if (old && old.snap === snap) return old;
  const list = wizHoDefault(t); if (old) { const add = old.list.filter(h => !h.id && h.title); if (add.length) list.splice(0, list.length, ...list.filter(h => h.title), ...add); }   // การจองถูกแก้จากหน้าอื่นหลังเปิดร่าง: ยึดค่าล่าสุด เก็บเฉพาะแห่งที่ยังไม่เคยบันทึก
  return (WIZ_HO = { id: t.id, snap, list, note: "", warn: "", jids: old ? old.jids : [] });
}
const WIZ_HO_F = [["title", "ชื่อที่พัก", "text", "เช่น Holiday Inn Express Chunxi"], ["nameEn", "ชื่ออังกฤษ", "text", ""], ["nameTh", "ชื่อไทย", "text", ""], ["nameZh", "ชื่อจีน/ญี่ปุ่น ไว้โชว์คนขับ (ไม่ใส่ก็ได้)", "text", ""], ["date", "เช็กอิน", "date", ""], ["endDate", "เช็กเอาต์", "date", ""], ["address", "ที่อยู่", "text", ""], ["code", "รหัสจอง (เก็บในเครื่องนี้)", "text", ""], ["pos", "ตำแหน่ง (ลิงก์ Amap/Google หรือพิกัด)", "text", "เช่น 30.657,104.066"]];
function wizHotel(t) {
  const H = wizHo(t), many = H.list.length > 1;
  return `<h3 class="wz-h">🏨 <span>ที่พัก</span></h3><p class="wz-p">ส่งรูปใบจองให้ Gemini กรอกให้ (หลายแห่งได้) แอปใส่ที่พักให้ตรงคืนที่เข้าพัก และเก็บในหน้าการจองด้วย ข้ามไปก่อนก็ได้</p>
    <div class="acts" style="margin:0 0 10px;flex-wrap:wrap"><label class="btn primary" style="--c:var(--accent);cursor:pointer">📷 อ่านใบจองที่พักจากรูป<input type="file" accept="image/*" multiple id="wz-hoimg" hidden></label></div>
    <p class="mut" style="font-size:15px;margin:0 0 8px;line-height:1.5">Google Gemini AI Free Tier (อาจใช้ปรับปรุงโมเดล/ผู้ตรวจสอบอ่านได้) · ระบบพยายามลบรูปหลังอ่านเสร็จ · ควรปิดบังข้อมูลสำคัญก่อนส่ง (<a href="privacy.html">นโยบายความเป็นส่วนตัว</a>)</p>
    <div id="wz-homsg">${H.note ? `<div class="rv-ai-note" role="status">${esc(H.note)}</div>` : ""}${H.warn ? `<div class="warn" role="alert" style="margin-top:8px">${esc(H.warn)}</div>` : ""}</div>
    ${H.list.map((h, k) => `<fieldset class="wz-fl" data-ho="${k}"><legend class="wz-fl-h"><span>${many ? "ที่พัก " + (k + 1) : "ที่พัก"}</span>${many ? `<button type="button" class="btn sm ghost" data-ho-rm="${k}" aria-label="ลบที่พักนี้">✕</button>` : ""}</legend>
      <div class="wz-grid wz-ho">${WIZ_HO_F.map(([key, l, ty, ph]) => `<label class="${/^(title|nameZh|address|pos)$/.test(key) ? "w2" : ""}"><span>${l}</span><input class="fld" data-h="${key}" type="${ty}" value="${esc(h[key] || "")}" placeholder="${esc(ph)}" autocomplete="off"></label>`).join("")}</div></fieldset>`).join("")}
    <div class="acts" style="margin-top:8px"><button class="btn sm" type="button" id="wz-hoadd">+ เพิ่มที่พักอีกแห่ง</button></div>
    <p class="wz-err" id="wz-err" role="alert"></p>
    <div class="wz-acts"><button class="btn primary" type="button" id="wz-ok"><span>บันทึกและไปต่อ</span></button><button class="btn" type="button" id="wz-skip"><span>ข้ามขั้นนี้</span></button><button class="btn ghost" type="button" id="wz-back"><span>← ย้อนกลับ</span></button>${wizLater(t)}</div>`;
}
function wizBindHotel(t) {
  const H = wizHo(t), read = () => { document.querySelectorAll("#dlg fieldset[data-ho]").forEach(b => { const o = H.list[+b.dataset.ho]; b.querySelectorAll("[data-h]").forEach(x => { o[x.dataset.h] = x.value.trim(); }); }); };
  $("#wz-later").onclick = () => { read(); $("#dlg").close(); };
  $("#wz-skip").onclick = () => { WIZ_HO = null; wizGo(t, "days"); };
  $("#wz-back").onclick = () => { read(); wizGo(t, "flight"); };
  $("#wz-hoadd").onclick = () => { read(); const l = H.list[H.list.length - 1] || {}; const from = l.endDate || tripISO(0), z = tripISO(S.days.length - 1); H.list.push({ title: "", date: from, endDate: z > from ? z : rpNext(from) }); wizKeep(); };
  document.querySelectorAll("[data-ho-rm]").forEach(b => b.onclick = () => { read(); const x = H.list.splice(+b.dataset.hoRm, 1)[0]; if (x.id) (H.gone = H.gone || []).push(x.id); wizKeep(); });
  const imgInp = $("#wz-hoimg");
  if (imgInp) imgInp.onchange = async e => {
    const files = e.target.files ? Array.from(e.target.files) : []; e.target.value = ""; if (!files.length) return;
    read();
    const msgBox = $("#wz-homsg");
    if (typeof aiqReadTicketPhotos !== "function") { toast("ระบบ AI ยังไม่พร้อม"); return; }
    if (msgBox) msgBox.innerHTML = `<div class="br-wait" role="status"><span class="ai-spin" aria-hidden="true"></span><span id="wz-hosub">กำลังย่อรูปและส่งให้ Gemini…</span></div>`;
    try {
      const res = await aiqReadTicketPhotos(files, { onStatus: txt => { const s = document.getElementById("wz-hosub"); if (s) s.textContent = txt; }, expect: "hotel", shouldStop: () => !document.getElementById("wz-hosub") });
      if (res.stopped) return;
      const hos = res.rawResults.flatMap(x => rvaiMapAll(x.result, LANG, "hotel")).filter(x => x.type === "hotel").map(x => x.f);   // ตัวแปลงเดียวกับหน้าการจอง
      if (!hos.length) {
        if (msgBox) msgBox.innerHTML = `<div class="warn" role="alert">${esc(aiqPhotoSummary(res) || "ไม่พบข้อมูลที่พักในรูปนี้ ลองถ่ายหน้าใบยืนยันที่เห็นชื่อโรงแรมและวันเช็กอิน")}</div>`;
        return;
      }
      const key = h => (h.code ? "c" + h.code : "n" + (h.title || "")) + "|" + (h.date || "");
      H.list = H.list.filter(h => h.title);   // กล่องว่างที่ตั้งต้นไว้
      hos.forEach(h => { const o = H.list.find(x => key(x) === key(h) || (x.title === h.title && x.date === h.date)); if (o) Object.keys(h).forEach(k => { if (h[k]) o[k] = h[k]; }); else H.list.push(Object.assign({}, h)); });
      H.list.sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
      const a = tripISO(0), z = tripISO(S.days.length - 1), off = H.list.filter(h => (h.date && h.date > z) || (h.endDate && h.endDate < a)).length, nd = H.list.filter(h => !h.date || !h.endDate).length;
      H.note = `✨ Gemini อ่านใบจองที่พักได้ ${H.list.length} แห่ง ตรวจให้ถูกแล้วกด "บันทึกและไปต่อ"`;
      H.warn = [aiqPhotoSummary(res), off ? `ที่พัก ${off} แห่งอยู่นอกช่วงวันทริป ตรวจวันที่อีกครั้ง` : "", nd ? `ที่พัก ${nd} แห่งยังไม่มีวันเช็กอิน/เช็กเอาต์ครบ ใส่เพิ่มเพื่อให้ลงแผนถูกคืน` : ""].filter(Boolean).join(" · ");
      H.jids = H.jids.concat(res.jids || []);
      wizKeep();
    } catch (err) {
      const code = (err && err.code) || "failed";
      if (code === "gated") { toast("ฟีเจอร์อ่านรูปสำหรับสมาชิก"); $("#dlg").close(); show("ai"); return; }
      const m = typeof flPhotoErrMsg === "function" ? flPhotoErrMsg(code) : "อ่านรูปใบจองไม่สำเร็จ";
      if (msgBox) msgBox.innerHTML = `<div class="warn" role="alert">${esc(m)}</div>`;
    }
  };
  $("#wz-ok").onclick = () => {
    read(); const err = m => { $("#wz-err").textContent = tl(m); }, todo = [];
    for (const h of H.list) {
      if (!h.title && (h.nameEn || h.nameTh || h.nameZh)) h.title = h.nameEn || h.nameTh || h.nameZh;
      if (!h.title && !h.pos && !h.code && !h.address) continue;
      if (!h.title) return err("ใส่ชื่อที่พักด้วย");
      if (!h.date) return err("ใส่วันเช็กอินของที่พัก");
      if (h.endDate && h.endDate <= h.date) return err("วันเช็กเอาต์ต้องหลังวันเช็กอิน");
      let ll = null; if (h.pos) { ll = parsePos(h.pos); if (!ll) return err("อ่านตำแหน่งไม่ได้ ลองวางลิงก์ Amap/Google หรือพิกัด เช่น 30.657,104.066"); }
      todo.push({ h, ll });
    }
    if (H.gone && H.gone.length && !rsvSave(rsvLoad().filter(r => !H.gone.includes(r.id)))) return;
    if (todo.length) {
      const ids = rsvUpsert(todo.map(({ h }) => { const o = Object.assign({ type: "hotel" }, h); delete o.pos; delete o.city; return o; }));
      if (!ids.length) return;
      ids.forEach((id, i) => S.days.forEach(d => ["start", "end"].forEach(k => { if (d[k] && d[k].rsv === id) { if (todo[i].ll) d[k].ll = todo[i].ll.slice(); else if (!todo[i].h.pos) delete d[k].ll; } })));
      save(); renderAll();
    }
    if (H.jids.length && typeof rvaiCleanup === "function") H.jids.forEach(rvaiCleanup);
    WIZ_HO = null; delete t.wiz.hotels; delete t.wiz.hoJids;
    wizGo(t, "days");
  };
}

/* ---------- ขั้น 3: เลือกที่เที่ยวทีละวัน ---------- */
function wizAnchor(di) {
  const day = S.days[di];
  const last = [...day.points].reverse().find(p => p.ll && p.kind !== "air"); if (last) return { ll: last.ll, why: "prev" };
  const ho = [day.start, day.end].find(x => x && x.ll); if (ho) return { ll: ho.ll, why: "hotel" };
  const c = CITIES[dayCity(di)]; return { ll: c ? GEO.wgs2gcj(c.center) : null, why: "city" };
}
/* ไม่เอาทริปวันเดียว และสนามบิน/สถานีรถไฟ (เป็นจุดเดินทาง ไม่ใช่ที่เที่ยว) */
const wizOk = s => !s.day && !/机场|航站楼|火车站|高铁站|[东南西北]站$/.test(s.zh || "");
const wizUsed = zh => S.days.findIndex(x => x.points.some(p => p.zh === zh));
function wizDays(t) {
  const w = t.wiz, di = Math.min(w.d, S.days.length - 1), day = S.days[di], city = dayCity(di);
  if (typeof cnPending === "function" && cnPending(city)) { loadCnSpots(city).then(() => { if (wizTrip() === t && $("#dlg").open && $("#dlg .wz")) wizOpen(); }); return `<p class="wz-p">กำลังโหลดรายการ…</p>`; }
  const list = (SUGGEST[city] || []).filter(wizOk), an = wizAnchor(di);
  const tags = ["see", "eat", "cafe"].filter(k => list.some(s => s.tag === k));
  const tag = tags.includes(w.tag) ? w.tag : tags[0] || "see";
  const inTag = list.filter(s => s.tag === tag);
  const subs = {}; inTag.forEach(s => { if (s.sub) subs[s.sub] = (subs[s.sub] || 0) + 1; });
  const subKeys = Object.keys(subs).sort((a, b) => subs[b] - subs[a]), sub = subs[w.sub] ? w.sub : "all";
  const rows = inTag.filter(s => sub === "all" || s.sub === sub).map(s => ({ s, ll: suggestLL(s) })).map(x => ({ ...x, d: an.ll && x.ll ? km(an.ll, x.ll) : 9999 })).sort((a, b) => a.d - b.d);
  const show = rows.slice(0, 12 + (w.more || 0) * 12);
  const added = day.points.filter(p => (p.kind || "stop") === "stop");
  const hereLabel = an.why === "prev" ? "ใกล้จุดล่าสุดของวัน" : an.why === "hotel" ? "ใกล้ที่พัก" : "ใกล้กลางเมือง";
  const last = di >= S.days.length - 1;
  return `<h3 class="wz-h">📍 <span>เลือกที่เที่ยว</span></h3>
    <div class="wz-day"><b>${esc(day.short || "DAY " + day.no)}</b>${S.days.length > 1 ? ` <small>${di + 1}/${S.days.length}</small>` : ""} <span class="wz-city">${esc(cityName(city))}</span></div>
    ${added.length ? `<ul class="wz-got">${added.map(p => `<li>✔ ${esc(p.name)}</li>`).join("")}</ul>` : ""}
    <div class="sg-f" role="group" aria-label="ประเภท">${tags.map(k => `<button class="sg-tag ${k === tag ? "on" : ""}" type="button" data-wz-tag="${k}">${TAGI[k]} <span>${TAG[k]}</span></button>`).join("")}</div>
    ${subKeys.length > 1 ? `<div class="sg-f sg-sub" role="group" aria-label="ประเภทย่อย">${["all"].concat(subKeys).map(k => `<button class="sg-tag sm ${k === sub ? "on" : ""}" type="button" data-wz-sub="${k}">${k === "all" ? "<span>ทุกประเภท</span>" : (CN_SUBI[k] || "") + " <span>" + CN_SUBL[k] + "</span>"}</button>`).join("")}</div>` : ""}
    <p class="wz-near">${an.ll ? `📏 <span>${hereLabel}</span>` : ""}</p>
    <div class="sg-list wz-list">${show.map(({ s, d }) => { const u = day.points.some(p => p.zh === s.zh) ? di : wizUsed(s.zh), idx = list.indexOf(s); return `<div class="sg-row">${placeThumb(s.zh, typeof cnIcon === "function" ? cnIcon(s) : (TAGI[s.tag] || "📍"))}<div class="sg-b"><b>${esc(spDisp(s))}</b><span class="sg-z">${esc(s.zh)}${d < 9999 ? " · " + fmtKm(d) : ""}</span>${s.desc ? `<span class="sg-d">${esc(s.desc)}</span>` : ""}</div>${u === di ? `<span class="wz-in" aria-label="เพิ่มแล้ว">✔</span>` : `<button class="sg-add" type="button" data-wz-add="${idx}" aria-label="เพิ่มลงวันนี้: ${esc(s.name)}">${u >= 0 ? "↪" : "+"}</button>`}</div>`; }).join("") || `<p class="wz-p">ยังไม่มีรายการประเภทนี้</p>`}</div>
    ${rows.length > show.length ? `<button class="btn sg-more" type="button" id="wz-more"><span>แสดงเพิ่ม</span> (+${rows.length - show.length})</button>` : ""}
    <div class="wz-acts wz-sticky"><button class="btn primary" type="button" id="wz-next"><span>${last ? "เสร็จสิ้น" : "วันถัดไป →"}</span></button><button class="btn" type="button" id="wz-skipd"><span>${last ? "ข้ามวันนี้และจบ" : "ข้ามวันนี้"}</span></button>${di > 0 ? `<button class="btn ghost" type="button" id="wz-prev"><span>← วันก่อนหน้า</span></button>` : `<button class="btn ghost" type="button" id="wz-back"><span>← ย้อนกลับ</span></button>`}${wizLater(t)}</div>`;
}
function wizBindDays(t) {
  const w = t.wiz, di = Math.min(w.d, S.days.length - 1), city = dayCity(di), list = (SUGGEST[city] || []).filter(wizOk);
  const later = $("#wz-later"); if (later) later.onclick = () => $("#dlg").close();
  const step = n => { if (di + n >= S.days.length) { w.step = "done"; save(); $("#dlg").close(); renderAll(); toast("จัดทริปเสร็จแล้ว แก้ไขเพิ่มได้ทุกวัน"); return; } w.d = Math.max(0, di + n); w.more = 0; w.sub = "all"; save(); wizOpen(); renderDays(); };
  const nx = $("#wz-next"); if (!nx) return;
  nx.onclick = () => step(1); $("#wz-skipd").onclick = () => step(1);
  const pv = $("#wz-prev"); if (pv) pv.onclick = () => step(-1);
  const bk = $("#wz-back"); if (bk) bk.onclick = () => wizGo(t, "hotel");
  const mo = $("#wz-more"); if (mo) mo.onclick = () => { w.more = (w.more || 0) + 1; save(); wizKeep(); };
  document.querySelectorAll("[data-wz-tag]").forEach(b => b.onclick = () => { w.tag = b.dataset.wzTag; w.sub = "all"; w.more = 0; save(); wizOpen(); });
  document.querySelectorAll("[data-wz-sub]").forEach(b => b.onclick = () => { w.sub = b.dataset.wzSub; w.more = 0; save(); wizOpen(); });
  document.querySelectorAll("[data-wz-add]").forEach(b => b.onclick = async () => {
    const s = list[+b.dataset.wzAdd], day = S.days[di], ll = suggestLL(s);
    if (day.points.some(p => p.zh === s.zh)) return wizKeep();
    if (!(await askFarOk(day, ll))) { wizKeep(); return; }
    dayAddPoint(day, { tag: s.tag, name: s.name, zh: s.zh, en: s.en || "", desc: s.desc, ll });
    save(); wizKeep(); renderDays(); renderHero(); toast("เพิ่ม " + s.name + " แล้ว");
  });
}
/* วาดใหม่โดยไม่เด้งกลับขึ้นบน */
function wizKeep() { const d = $("#dlg"), y = d.scrollTop; wizOpen(); d.scrollTop = y; }
