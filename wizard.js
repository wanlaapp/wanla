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
  if (Array.isArray(t.wiz.legs) && t.wiz.legs.length) return t.wiz.legs;
  const n = S.days.length, a = tripISO(0), b = tripISO(n - 1), o = typeof skyOrig === "function" ? skyOrig() : "BKK", dst = wizAirport(cityOf(t));
  const have = S.flights || [];
  t.wiz.legs = have.length ? have.map(f => Object.assign({}, f)) : [{ date: a, from: o, to: dst, _def: 1 }, { date: b, from: dst, to: o, _def: 1 }];
  return t.wiz.legs;
}
function wizFlightBox(k, f, label, canDel) {
  return `<fieldset class="wz-fl" id="wz-f${k}" data-wleg="${k}"><legend class="wz-fl-h"><span>${esc(label)}</span><span class="wz-fl-btns"><button type="button" class="btn sm" data-wz-trans="${k}">🔄 + ต่อเครื่อง</button>${canDel ? `<button type="button" class="btn sm ghost" data-wz-lrm="${k}" aria-label="ลบขานี้">✕</button>` : ""}</span></legend><div class="wz-grid">${WIZ_FL_FIELDS.map(([key, l, ph, ty]) => `<label><span>${l}</span><input class="fld" data-k="${key}" type="${ty}" value="${esc(f[key] || "")}" placeholder="${esc(ph)}" ${ty === "text" ? 'autocapitalize="characters" autocomplete="off" spellcheck="false"' : ""}></label>`).join("")}</div></fieldset>`;
}
function wizFlight(t) {
  const n = S.days.length, a = tripISO(0), b = tripISO(n - 1), o = typeof skyOrig === "function" ? skyOrig() : "BKK", dst = wizAirport(cityOf(t));
  const legs = wizInitLegs(t);
  const sky = dst && typeof skyUrl === "function" ? skyUrl(o, dst, a, b, LANG) : "";
  return `<h3 class="wz-h">✈️ <span>ตั๋วเครื่องบิน</span></h3><p class="wz-p">ส่งรูปตั๋ว (เลือกหลายรูปได้) หรือกรอกเอง กด "🔄 + ต่อเครื่อง" ถ้ามีเปลี่ยนเครื่อง</p>
    <div class="acts" style="margin:0 0 10px;flex-wrap:wrap"><label class="btn primary" style="--c:var(--accent);cursor:pointer">📷 อ่านจากรูปตั๋ว (เลือกได้หลายรูป)<input type="file" accept="image/*" multiple id="wz-flimg" hidden></label><button class="btn" type="button" id="wz-imp"><span>📋 วางข้อความตั๋ว</span></button>${sky ? `<a class="btn wz-sky" href="${esc(sky)}" target="_blank" rel="noopener"><span>🔎 ค้นตั๋ว</span></a>` : ""}</div>
    <div id="wz-flmsg"></div>
    ${legs.map((f, k) => `${k > 0 && typeof flLayoverHTML === "function" ? flLayoverHTML(legs[k - 1], f) : ""}${wizFlightBox(k, f, f._label || (legs.length === 2 && !legs.some(x => x._split) ? (k === 0 ? "ขาไป" : "ขากลับ") : "เที่ยวบิน " + (k + 1)), legs.length > 1)}`).join("")}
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
  $("#wz-later").onclick = () => $("#dlg").close();
  $("#wz-skip").onclick = () => { delete t.wiz.legs; wizGo(t, "hotel"); };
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
      legs.splice(k + 1, 0, { date: curL.date || "", from: curL.to || "", to: "", dep: "", arr: "", pnr: curL.pnr || "", _split: 1 });
    }
    t.wiz.legs = legs; wizKeep();
  });
  document.querySelectorAll("[data-wz-lrm]").forEach(b => b.onclick = () => {
    const legs = wizReadLegsFromDom(t); legs.splice(+b.dataset.wzLrm, 1); t.wiz.legs = legs; wizKeep();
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
      t.wiz.legs = got; t.wiz.flJids = (t.wiz.flJids || []).concat(res.jids || []);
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
    const picked = wizReadLegsFromDom(t).filter(f => f.no || (f.from && f.to)).map(f => { delete f._def; delete f._mirror; delete f._split; delete f._label; return f; });
    if (picked.length) {
      flImportPicked(picked, true);
      if (typeof flSyncToRsv === "function") flSyncToRsv(picked);
      if (Array.isArray(t.wiz.flJids) && typeof rvaiCleanup === "function") t.wiz.flJids.forEach(rvaiCleanup);
      save(); renderAll();
    }
    delete t.wiz.legs; delete t.wiz.flJids;
    wizGo(t, "hotel");
  };
}

/* บางรูปอ่านไม่สำเร็จ = บอกว่ารูปไหน เพราะอะไร (ไม่กลืนเงียบ) */
const wizPhotoWarn = res => { const s = aiqPhotoSummary(res); return s ? `<div class="warn" role="alert" style="margin-top:8px">${esc(s)}</div>` : ""; };

/* ---------- ขั้น 2: ที่พัก (รองรับอ่านใบจองจากรูป) ---------- */
const wizCityList = t => { const seen = []; S.days.forEach((d, i) => { const c = dayCity(i); if (!seen.includes(c)) seen.push(c); }); return seen; };
function wizHotelHas(city) { const i = S.days.findIndex((_, k) => dayCity(k) === city); const h = i >= 0 && S.days[i].start; return h && h.kind === "hotel" ? h : null; }
function wizHotel(t) {
  const cs = wizCityList(t), meta = t.wiz.hotels || {};
  return `<h3 class="wz-h">🏨 <span>ที่พัก</span></h3><p class="wz-p">ใช้เป็นจุดเริ่มต้นของทุกวัน ส่งรูปใบจองให้ Gemini กรอกให้ หรือข้ามไปก่อนก็ได้</p>
    <div class="acts" style="margin:0 0 10px;flex-wrap:wrap"><label class="btn primary" style="--c:var(--accent);cursor:pointer">📷 อ่านใบจองที่พักจากรูป<input type="file" accept="image/*" multiple id="wz-hoimg" hidden></label></div>
    <div id="wz-homsg">${meta._note ? `<div class="rv-ai-note" role="status">${esc(meta._note)}</div>` : ""}</div>
    ${cs.map((c, k) => { const h = wizHotelHas(c), pm = meta[c] || {}; return `<fieldset class="wz-fl" data-c="${c}"><legend>${cs.length > 1 ? esc(cityName(c)) : "<span>ชื่อที่พัก</span>"}</legend>
      ${pm.cin || pm.ref ? `<p class="mut" style="font-size:13px;margin:0">${pm.cin ? "เช็กอิน " + esc(dmyOf(pm.cin)) : ""}${pm.cout ? " → " + esc(dmyOf(pm.cout)) : ""}${pm.ref ? " · รหัส " + esc(pm.ref) : ""}</p>` : ""}
      <label><span>ชื่อที่พัก</span><input class="fld" data-h="name" value="${esc(pm.name || (h ? h.name : ""))}" placeholder="เช่น Holiday Inn Express Chunxi" autocomplete="off"></label>
      <label><span>ชื่อภาษาจีน/ญี่ปุ่น ไว้โชว์คนขับ (ไม่ใส่ก็ได้)</span><input class="fld" data-h="zh" value="${esc(pm.zh || (h && h.zh !== h.name ? h.zh : ""))}" autocomplete="off"></label>
      <label><span>ตำแหน่ง (ลิงก์ Amap/Google หรือพิกัด)</span><input class="fld" data-h="pos" value="${h && h.ll ? esc(fmtLL(h.ll)) : ""}" placeholder="เช่น 30.657,104.066" inputmode="text" autocomplete="off"></label></fieldset>`; }).join("")}
    <p class="wz-err" id="wz-err" role="alert"></p>
    <div class="wz-acts"><button class="btn primary" type="button" id="wz-ok"><span>บันทึกและไปต่อ</span></button><button class="btn" type="button" id="wz-skip"><span>ข้ามขั้นนี้</span></button><button class="btn ghost" type="button" id="wz-back"><span>← ย้อนกลับ</span></button>${wizLater(t)}</div>`;
}
function wizBindHotel(t) {
  $("#wz-later").onclick = () => $("#dlg").close();
  $("#wz-skip").onclick = () => { delete t.wiz.hotels; delete t.wiz.hoJids; wizGo(t, "days"); };
  $("#wz-back").onclick = () => wizGo(t, "flight");
  const imgInp = $("#wz-hoimg");
  if (imgInp) imgInp.onchange = async e => {
    const files = e.target.files ? Array.from(e.target.files) : []; e.target.value = ""; if (!files.length) return;
    const msgBox = $("#wz-homsg");
    if (typeof aiqReadTicketPhotos !== "function") { toast("ระบบ AI ยังไม่พร้อม"); return; }
    if (msgBox) msgBox.innerHTML = `<div class="br-wait" role="status"><span class="ai-spin" aria-hidden="true"></span><span id="wz-hosub">กำลังย่อรูปและส่งให้ Gemini…</span></div>`;
    try {
      const res = await aiqReadTicketPhotos(files, { onStatus: txt => { const s = document.getElementById("wz-hosub"); if (s) s.textContent = txt; }, expect: "hotel", shouldStop: () => !document.getElementById("wz-hosub") });
      if (res.stopped) return;
      const hos = res.items.filter(x => x.type === "hotel");
      if (!hos.length) {
        if (msgBox) msgBox.innerHTML = `<div class="warn" role="alert">${esc(aiqPhotoSummary(res) || "ไม่พบข้อมูลที่พักในรูปนี้ ลองถ่ายหน้าใบยืนยันที่เห็นชื่อโรงแรมและวันเช็กอิน")}</div>`;
        return;
      }
      const cs = wizCityList(t);
      t.wiz.hotels = t.wiz.hotels || {};
      const uniq = hos.filter((h, i) => hos.findIndex(x => x.name === h.name && x.ref === h.ref && x.cin === h.cin) === i);   // หลายรูปของใบจองเดียวกัน = ที่พักเดียว
      uniq.slice(0, cs.length).forEach((h, idx) => { t.wiz.hotels[cs[idx]] = Object.assign({}, h); });
      t.wiz.hotels._note = `✨ Gemini อ่านใบจองที่พักได้ ${uniq.length} แห่ง ตรวจให้ถูกแล้วกด "บันทึกและไปต่อ"` + (uniq.length > cs.length ? ` · ใส่ในแผนได้เมืองละ 1 แห่ง ที่เหลืออีก ${uniq.length - cs.length} แห่งเพิ่มได้ในหน้าการจอง` : "");
      t.wiz.hoJids = (t.wiz.hoJids || []).concat(res.jids || []);
      wizKeep();
      const mb2 = $("#wz-homsg"); if (mb2) mb2.insertAdjacentHTML("beforeend", wizPhotoWarn(res));
    } catch (err) {
      const code = (err && err.code) || "failed";
      if (code === "gated") { toast("ฟีเจอร์อ่านรูปสำหรับสมาชิก"); $("#dlg").close(); show("ai"); return; }
      const m = typeof flPhotoErrMsg === "function" ? flPhotoErrMsg(code) : "อ่านรูปใบจองไม่สำเร็จ";
      if (msgBox) msgBox.innerHTML = `<div class="warn" role="alert">${esc(m)}</div>`;
    }
  };
  $("#wz-ok").onclick = () => {
    const boxes = [...document.querySelectorAll("#dlg fieldset[data-c]")], todo = [], meta = t.wiz.hotels || {};
    for (const b of boxes) {
      const name = b.querySelector('[data-h="name"]').value.trim(), pos = b.querySelector('[data-h="pos"]').value.trim();
      if (!name && !pos) continue;
      if (!name) { $("#wz-err").textContent = tl("ใส่ชื่อที่พักด้วย"); return; }
      let ll = null; if (pos) { const p = parsePos(pos); if (!p) { $("#wz-err").textContent = tl("อ่านตำแหน่งไม่ได้ ลองวางลิงก์ Amap/Google หรือพิกัด เช่น 30.657,104.066"); return; } ll = p; }
      todo.push({ city: b.dataset.c, name, ll, zh: b.querySelector('[data-h="zh"]').value.trim(), meta: meta[b.dataset.c] || null });
    }
    todo.forEach(h => {
      S.days.forEach((d, i) => {
        if (dayCity(i) !== h.city) return;
        const pt = () => { const o = { kind: "hotel", name: h.name, zh: h.zh || h.name, desc: h.meta && h.meta.ref ? "รหัสจอง " + h.meta.ref : "" }; if (h.ll) o.ll = h.ll.slice(); return o; };
        d.start = pt(); d.end = pt();
      });
      if (h.meta && (h.meta.ref || h.meta.cin || h.meta.addr)) {
        if (typeof brSaveHotel === "function") brSaveHotel(Object.assign({}, h.meta, { name: h.name, zh: h.zh || h.name }), false);
        if (typeof rsvLoad === "function" && typeof rsvClean === "function" && typeof rsvSave === "function") {
          const curR = rsvLoad(), item = { id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type: "hotel", status: "ok", title: h.name, address: h.meta.addr || "", date: h.meta.cin || "", time: h.meta.tin || "", endDate: h.meta.cout || "", endTime: h.meta.tout || "", code: h.meta.ref || "", phone: h.meta.phone || "", price: h.meta.price || "", freeCancel: h.meta.freeCancel || "", note: h.meta.note || "" };
          if (!curR.some(r => r.type === "hotel" && r.title === item.title && r.date === item.date)) rsvSave(curR.concat(rsvClean([item])));
        }
      }
    });
    if (Array.isArray(t.wiz.hoJids) && typeof rvaiCleanup === "function") t.wiz.hoJids.forEach(rvaiCleanup);
    delete t.wiz.hotels; delete t.wiz.hoJids;
    if (todo.length) { save(); renderAll(); }
    wizGo(t, "days");
  };
}

/* ---------- ขั้น 3: เลือกที่เที่ยวทีละวัน ---------- */
function wizAnchor(di) {
  const day = S.days[di];
  const last = [...day.points].reverse().find(p => p.ll && p.kind !== "air"); if (last) return { ll: last.ll, why: "prev" };
  if (day.start && day.start.ll) return { ll: day.start.ll, why: "hotel" };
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
