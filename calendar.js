const calYear = y => typeof LANG !== "undefined" && LANG === "en" ? y : y + 543;   // v115: English = ค.ศ. (CE), ไทย = พ.ศ.
/* ===== แท็บ "ปฏิทิน": ทั้งปี · แนะนำวันลา · รายการวันหยุด (ใช้ข้อมูลและฟังก์ชันจาก holidays.js) ===== */
const CALP = { tab: "year", max: 4, mode: "max" };
let _MK = null;   // วันที่แนะนำทั้งปี (ใช้วาดบนปฏิทินในหน้าแนะนำวันลา)
function leaveMarks() {
  const win = new Map(), lv = new Set();
  /* เลือกช่วงที่ไม่ทับกัน เรียงตามความคุ้ม: "หยุดยาว" = หยุดมากแต่หักวันลา, "ลาน้อย" = หยุดกี่วันต่อการลา 1 วัน */
  const cand = []; leaveSuggestions(CAL.y, CALP.max).forEach(s => s.opts.forEach(o => cand.push({ o, at: s.at, name: s.name, sc: CALP.mode === "min" ? o.total / o.L + o.total / 100 : o.total - 1.5 * o.L })));
  cand.sort((x, y) => y.sc - x.sc); const usedAnchor = new Set();
  cand.forEach(c => {
    if (usedAnchor.has(c.at)) return; const days = []; for (let n = iso2n(c.o.a); n <= iso2n(c.o.b); n++) days.push(n2iso(n));
    if (days.some(i => win.has(i))) return;
    usedAnchor.add(c.at); days.forEach(i => win.set(i, { o: c.o, name: c.name })); c.o.leave.forEach(i => lv.add(i));
  });
  return { win, lv };
}
const CAL_TABS = [["year", "📅 ทั้งปี"], ["leave", "💡 แนะนำวันลา"], ["list", "📋 รายการ"]];
function calLegendHTML() {
  const v = holView(), cl = v.map(c => { const H = HOLIDAYS[c]; return `<div class="cal-lc"><b>${H.flag} ${H.th}</b> <span class="li"><i class="${c}"></i>${H.legHol}</span>` + (H.peaks.length ? ` <span class="li"><i class="${c}p"></i>${H.legPeak}</span>` : "") + (H.work.length ? ` <span class="li"><i class="${c}w"></i>ทำงานชดเชย (คนน้อย)</span>` : "") + `</div>`; }).join("");
  const nd = holNoDataFor(CAL.y).map(c => `<p class="mut" style="font-size:15px;margin:6px 0 0">ยังไม่มีข้อมูลวันหยุด${HOLIDAYS[c].th}ปี ${calYear(CAL.y)} (${HOLIDAYS[c].noData})</p>`).join("");
  return `<div class="cal-leg"><span class="li"><i class="th"></i>วันหยุดไทย</span> <span class="li"><i class="my"></i>ของฉัน</span> <span class="li"><i class="lv"></i>วันที่ควรลา</span> <span class="li"><i class="win"></i>ช่วงหยุดยาว</span> <span class="li"><i class="trip"></i>ทริปนี้</span> <span class="li"><i class="today"></i>วันนี้</span>${cl}</div>${nd}`;
}

function calCells(y, m, today, ta, tb, sel, leaveSet) {
  const lead = new Date(Date.UTC(y, m, 1)).getUTCDay(), dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  let s = ""; for (let i = 0; i < lead; i++) s += `<span class="cd e"></span>`;
  for (let d = 1; d <= dim; d++) {
    const iso = y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0"), w = dow(iso);
    const mk = CALP.tab === "leave" ? _MK : null, inSel = sel && iso >= sel.a && iso <= sel.b;
    const cls = ["cd", (w === 0 || w === 6) ? "wk" : "", mk && mk.win.has(iso) && !sel ? "win" : "", mk && mk.win.has(iso) && sel && !inSel ? "win2" : "", mk && mk.lv.has(iso) && !sel ? "lv" : "", mk && mk.lv.has(iso) && sel && !leaveSet.has(iso) ? "lv2" : "", thHolOn(iso) ? "th" : "", ...holCellCls(iso), myHolOn(iso) ? "my" : "", ta && iso >= ta && iso <= tb ? "trip" : "", iso === today ? "today" : "", sel && iso >= sel.a && iso <= sel.b ? "win" : "", leaveSet.has(iso) ? "lv" : "", CAL.day === iso ? "pick" : "", FLY.a && iso >= FLY.a && iso <= (FLY.b || FLY.a) ? "fly" : "", iso === FLY.a || iso === FLY.b ? "flyend" : ""].filter(Boolean).join(" ");
    s += `<button class="${cls}" data-cd="${iso}" aria-label="${d} ${CAL_MONTH[m]}">${d}</button>`;
  }
  return s;
}
function calCtx() {
  let ta = "", tb = ""; try { ta = tripISO(0); tb = tripISO(S.days.length - 1); } catch (e) { }
  return { today: n2iso(Math.floor(Date.now() / 864e5)), ta, tb, sel: CAL.sel, leaveSet: new Set(CAL.sel ? CAL.sel.leave : []) };
}
function calInfoHTML() {
  if (!CAL.day) return "";
  const i = CAL.day, parts = [], t = thHolOn(i), cs = crowdsOn(i), my = myHolOn(i), x = calCtx();
  if (CALP.tab === "leave" && _MK && _MK.win.has(i)) { const w = _MK.win.get(i); parts.push("💡 " + w.name + ": ลาวันที่ " + w.o.leave.map(x => +x.slice(8)).join(", ") + " → หยุด " + w.o.total + " วัน (" + thaiDate(w.o.a) + " – " + thaiDate(w.o.b) + ")"); }
  if (t) parts.push("🇹🇭 " + t); cs.forEach(c => parts.push(c.txt)); holView().filter(c => !holCovered(c, i)).forEach(c => parts.push(HOLIDAYS[c].flag + " ไม่มีข้อมูลวันหยุด" + HOLIDAYS[c].th + "ของวันนี้")); if (my) parts.push("⭐ " + my); if (x.leaveSet.has(i)) parts.push("🟡 ควรลาวันนี้");
  return `<div class="cal-info"><b>${esc(thaiDate(i))}</b> ${parts.length ? esc(parts.join(" · ")) : "ไม่มีวันหยุด"}</div>`;
}
const yearNav = () => `<div class="cal-head"><button class="btn sm" data-cy="-1" aria-label="ปีก่อน">‹</button><b>ปี ${calYear(CAL.y)}</b><button class="btn sm" data-cy="1" aria-label="ปีถัดไป">›</button></div>`;
const monthGrid = (m, big) => { const x = calCtx(); return `<div class="cal-grid${big ? "" : " mini"}">${CAL_DOW.map((w, i) => `<span class="cw${i === 0 || i === 6 ? " wk" : ""}">${w}</span>`).join("")}${calCells(CAL.y, m, x.today, x.ta, x.tb, x.sel, x.leaveSet)}</div>`; };

function calYearHTML() {
  let tm = null; try { const a = tripISO(0); if (a && +a.slice(0, 4) === CAL.y) tm = +a.slice(5, 7) - 1; } catch (e) { }
  const jump = tm > 0 ? `<button class="btn sm" data-cmo="${tm}" style="margin-bottom:8px">ดูเดือนที่ออกเดินทาง: ${CAL_MONTH[tm]}</button>` : "";
  return `${yearNav()}${jump}${calInfoHTML()}${calLegendHTML()}<div class="yr-grid">${CAL_MONTH.map((n, m) => `<div class="mm" data-m="${m}"><button class="mm-t" data-cmo="${m}">${n}</button>${monthGrid(m, false)}</div>`).join("")}</div>`;
}
function calMonthPageHTML() {
  return `<button class="btn sm" data-back="1" style="margin-bottom:8px">← ทั้งปี</button>
    <div class="cal-head"><button class="btn sm" data-cm="-1" aria-label="เดือนก่อน">‹</button><b>${CAL_MONTH[CAL.m]} ${calYear(CAL.y)}</b><button class="btn sm" data-cm="1" aria-label="เดือนถัดไป">›</button></div>
    ${monthGrid(CAL.m, true)}${calInfoHTML()}${calLegendHTML()}`;
}
function calLeaveHTML() {
  const sg = leaveSuggestions(CAL.y, CALP.max), sel = CAL.sel; _MK = leaveMarks();
  return `${yearNav()}
    <p style="margin:0 0 8px">ลาน้อยวัน แต่ได้หยุดยาว นับเสาร์-อาทิตย์และวันหยุดราชการไทย (รวมวันชดเชย) <b>🟡 = วันที่ควรลา</b> · แถบเหลืองอ่อน = ช่วงที่ได้หยุดติดกัน แตะวันในปฏิทินเพื่อดูรายละเอียด</p>
    <div class="row2"><div><label class="flab" for="cl-max">ลาได้ไม่เกิน</label><select class="fld" id="cl-max">${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${n === CALP.max ? "selected" : ""}>${n} วัน</option>`).join("")}</select></div>
    <div><label class="flab" for="cl-mode">แสดงแบบ</label><select class="fld" id="cl-mode"><option value="max" ${CALP.mode === "max" ? "selected" : ""}>หยุดยาวสุด</option><option value="min" ${CALP.mode === "min" ? "selected" : ""}>ลาน้อย คุ้มสุด</option></select></div></div>
    ${calInfoHTML()}${calLegendHTML()}<div class="yr-grid">${CAL_MONTH.map((n, m) => `<div class="mm" data-m="${m}"><button class="mm-t" data-cmo="${m}">${n}</button>${monthGrid(m, false)}</div>`).join("")}</div>
    <h3>รายละเอียดแต่ละช่วง <span style="font-weight:400;font-size:15px;color:var(--muted)">แตะเพื่อไฮไลต์บนปฏิทิน</span></h3>
    ${sg.length ? skyOrigHTML() : ""}${sg.length ? sg.map((s, si) => `<div class="sg-card"><div class="sg-h"><b>${esc(s.name)}</b> <span class="mut">${esc(thaiDate(s.at))}</span></div>${s.opts.map((o, oi) => `<button class="sg-opt${sel && sel.a === o.a && sel.b === o.b ? " on" : ""}" data-sg="${si}.${oi}"><span class="sg-l">ลา ${o.L} วัน</span><span class="sg-t">หยุด <b>${o.total}</b> วัน · ${esc(thaiDate(o.a))} – ${esc(thaiDate(o.b))}</span><span class="sg-d">ลาวันที่ ${esc(o.leave.map(i => +i.slice(8)).join(", "))}</span>${crowdNote(o)}</button>${skyLink(o)}`).join("")}</div>`).join("") : `<p class="mut">ไม่พบช่วงที่ลาน้อยแล้วหยุดยาวในปีนี้</p>`}
    <p class="mut" style="font-size:15px;margin:6px 0 0">วันพุทธและวันชดเชยอาจต่างจากประกาศจริงเล็กน้อย ตรวจกับประกาศ ครม. · ปี 2028 ยังไม่มีข้อมูลวันพุทธ</p>`;
}
/* เทียบคนเยอะ: ช่วงหยุดตรงวันหยุดจีนไหม (มีข้อมูลเฉพาะปีที่จีนประกาศแล้ว) */
function crowdNote(o) {
  return holView().map(c => {
    const H = HOLIDAYS[c];
    if (!holHasYear(c, o.a.slice(0, 4))) return `<span class="sg-c mut">ยังไม่มีข้อมูลวันหยุด${H.th}ปีนี้</span>`;
    let lv = 0; for (let n = iso2n(o.a); n <= iso2n(o.b); n++) { const x = crowdOf(c, n2iso(n)); if (x && x.lv > lv) lv = x.lv; }
    return lv >= 2 ? `<span class="sg-c warn">👥 ช่วงนี้ตรงวันหยุด${H.th} คนเยอะ ที่เที่ยวและตั๋วแน่น</span>` : lv === 1 ? `<span class="sg-c mid">👥 มีวันหยุดสั้นของ${H.th}เล็กน้อย</span>` : `<span class="sg-c ok">👥 ${H.th}ไม่ใช่วันหยุดยาว คนไม่เยอะเป็นพิเศษ</span>`;
  }).join("");
}
/* ตัวเลือกประเทศที่ดูวันหยุด: ตามทริป / เลือกประเทศ / เทียบสองประเทศ */
function calCountryBarHTML() {
  if (holKeys().length < 2) return "";
  const v = holViewState(), mode = v.mode === "one" || v.mode === "cmp" ? v.mode : "auto", cur = holView(), t = typeof tripCountry === "function" ? tripCountry() : "cn";
  const ks = holKeys(), opt = (sel, k) => `<option value="${k}" ${sel === k ? "selected" : ""}>${HOLIDAYS[k].flag} ${HOLIDAYS[k].th}</option>`;
  const a = mode === "cmp" ? cur[0] : (HOLIDAYS[v.a] ? v.a : cur[0]), b = mode === "cmp" ? cur[1] : (HOLIDAYS[v.b] && v.b !== a ? v.b : ks.find(k => k !== a));
  return `<div class="cal-cs card"><div class="panel">
    <label class="flab" for="cv-mode">ดูวันหยุดของประเทศ</label>
    <select class="fld" id="cv-mode"><option value="auto" ${mode === "auto" ? "selected" : ""}>ตามทริปนี้ (${esc(HOLIDAYS[HOLIDAYS[t] ? t : "cn"].th)})</option><option value="one" ${mode === "one" ? "selected" : ""}>เลือกประเทศเอง</option><option value="cmp" ${mode === "cmp" ? "selected" : ""}>เทียบสองประเทศ</option></select>
    ${mode === "one" ? `<select class="fld" id="cv-one" aria-label="ประเทศ" style="margin-top:6px">${ks.map(k => opt(cur[0], k)).join("")}</select>` : ""}
    ${mode === "cmp" ? `<div class="row2" style="margin-top:6px"><select class="fld" id="cv-a" aria-label="ประเทศแรก">${ks.map(k => opt(a, k)).join("")}</select><select class="fld" id="cv-b" aria-label="เทียบกับประเทศ">${ks.map(k => opt(b, k)).join("")}</select></div>${a === b ? `<p class="mut" style="font-size:15px;margin:6px 0 0">เลือกสองประเทศที่ต่างกัน</p>` : ""}` : ""}
  </div></div>`;
}
/* เลือกวันบินไป-กลับจากปฏิทิน แล้วลิงก์ไป Skyscanner ตรง ๆ (ลิงก์อย่างเดียว ไม่ดึงราคา) */
const FLY = { on: false, a: "", b: "" };
function flyTap(iso) {
  if (!FLY.a || FLY.b || iso <= FLY.a) { FLY.a = iso; FLY.b = ""; } else FLY.b = iso;
}
function flyBoxHTML() {
  const lang = typeof LANG !== "undefined" ? LANG : "th", dest = skyDest(), orig = skyOrig();
  const url = FLY.a && FLY.b ? skyUrl(orig, dest, FLY.a, FLY.b, lang) : "";
  const past = FLY.a && FLY.a <= today0();
  const st = !FLY.on && !FLY.a ? "" : !FLY.a ? `<p class="fly-hint" role="status">แตะวันเดินทางไปในปฏิทิน</p>` : !FLY.b ? `<p class="fly-hint" role="status">แตะวันเดินทางกลับในปฏิทิน</p>` : "";
  const dates = FLY.a ? `<div class="fly-dates"><span>เที่ยวไป</span> <b>${esc(thaiDate(FLY.a))}</b> <span>เที่ยวกลับ</span> <b>${FLY.b ? esc(thaiDate(FLY.b)) : "–"}</b></div>` : "";
  const opts = skyDestList().map(([c, n]) => `<option value="${esc(c)}"${c === dest ? " selected" : ""}>${esc(n)} (${esc(c)})</option>`).join("");
  return `<div class="card" id="fly-box"><div class="panel"><h3 style="margin:0 0 8px">✈️ ดูตั๋วเครื่องบิน</h3>
    <button class="btn fly-tog${FLY.on ? " on" : ""}" id="fly-tog" aria-pressed="${FLY.on}">${FLY.on ? "✅ กำลังเลือกวันบิน (แตะเพื่อปิด)" : "📅 เลือกวันบินจากปฏิทิน"}</button>
    ${st}${dates}
    ${FLY.a ? `<button class="btn fly-clr" id="fly-clr">🔄 ล้าง / เปลี่ยนวัน</button>` : ""}
    ${skyOrigHTML("fly-o")}
    <label class="sky-o"><span>ปลายทางดูตั๋ว</span><select class="fld" id="fly-d" aria-label="ปลายทางสำหรับดูตั๋ว">${opts}</select></label>
    ${past ? `<p class="mut" style="font-size:15px;margin:6px 0 0">วันที่เลือกผ่านไปแล้ว เลือกวันใหม่ที่ยังไม่ถึง</p>` : url ? `<a class="btn sg-sky fly-go" href="${esc(url)}" target="_blank" rel="noopener noreferrer">✈️ ดูตั๋วช่วงวันที่เลือก (Skyscanner)</a>` : ""}
  </div></div>`;
}
function calPageHTML() {
  calInit();
  const on = CALP.tab === "month" ? "year" : CALP.tab;
  return `<div class="page-h"><h1>ปฏิทินวันหยุด</h1><p class="mut">วันหยุดไทย · วันสำคัญของฉัน · วางแผนวันลา (${esc(holNames(holView()))}ไว้เทียบว่าคนเยอะไหม)</p></div>
    ${calCountryBarHTML()}
    <div class="seg" role="tablist">${CAL_TABS.map(([k, l]) => `<button role="tab" aria-selected="${k === on}" class="${k === on ? "on" : ""}" data-ct="${k}">${l}</button>`).join("")}</div>
    <div class="card"><div class="panel">${CALP.tab === "year" ? calYearHTML() : CALP.tab === "month" ? calMonthPageHTML() : CALP.tab === "leave" ? calLeaveHTML() : ""}${CALP.tab === "list" ? "" : ""}</div></div>
    ${CALP.tab === "leave" ? flyBoxHTML() : ""}
    ${CALP.tab === "list" ? holidayCardHTML() : ""}`;
}
function renderCal() {
  const el = document.getElementById("v-cal"); if (!el) return;
  const y = window.scrollY; el.innerHTML = calPageHTML(); calBindPage(); window.scrollTo(0, y);
}
function calBindPage() {
  const el = document.getElementById("v-cal");
  el.querySelectorAll("[data-ct]").forEach(b => b.onclick = () => { CALP.tab = b.dataset.ct; CAL.day = null; FLY.on = false; renderCal(); });
  el.querySelectorAll("[data-cy]").forEach(b => b.onclick = () => { CAL.y += +b.dataset.cy; CAL.sel = null; CAL.day = null; renderCal(); });
  el.querySelectorAll("[data-cmo]").forEach(b => b.onclick = () => { CAL.m = +b.dataset.cmo; CALP.tab = "month"; CAL.day = null; renderCal(); window.scrollTo(0, 0); });
  el.querySelectorAll("[data-cm]").forEach(b => b.onclick = () => { CAL.m += +b.dataset.cm; if (CAL.m < 0) { CAL.m = 11; CAL.y--; } if (CAL.m > 11) { CAL.m = 0; CAL.y++; } CAL.day = null; renderCal(); });
  el.querySelectorAll("[data-back]").forEach(b => b.onclick = () => { CALP.tab = "year"; renderCal(); });
  el.querySelectorAll("[data-cd]").forEach(b => b.onclick = () => {
    if (FLY.on && CALP.tab === "leave") { flyTap(b.dataset.cd); renderCal(); if (FLY.a && FLY.b) { const p = document.getElementById("fly-box"); if (p) p.scrollIntoView({ block: "center", behavior: "smooth" }); } return; }
    CAL.day = CAL.day === b.dataset.cd ? null : b.dataset.cd; renderCal();
  });
  const ft = document.getElementById("fly-tog"); if (ft) ft.onclick = () => { FLY.on = !FLY.on; renderCal(); };
  const fc = document.getElementById("fly-clr"); if (fc) fc.onclick = () => { FLY.a = FLY.b = ""; FLY.on = true; renderCal(); };
  const fo = document.getElementById("fly-o"); if (fo) fo.onchange = () => { try { localStorage.setItem(SKY_ORIG_KEY, fo.value); } catch (e) { } renderCal(); };
  const fd = document.getElementById("fly-d"); if (fd) fd.onchange = () => { skyDestPick = fd.value; renderCal(); };
  el.querySelectorAll("[data-sg]").forEach(b => b.onclick = () => {
    const [si, oi] = b.dataset.sg.split(".").map(Number), o = leaveSuggestions(CAL.y, CALP.max)[si].opts[oi];
    CAL.sel = CAL.sel && CAL.sel.a === o.a && CAL.sel.b === o.b ? null : o; if (CAL.sel) { const d = parseISO(o.a); CAL.m = d.getMonth(); CAL.y = d.getFullYear(); } renderCal();
    if (CAL.sel) { const mm = document.querySelector(`#v-cal .mm[data-m="${CAL.m}"]`); if (mm) mm.scrollIntoView({ block: "center", behavior: "smooth" }); }
  });
  const cvm = document.getElementById("cv-mode"); if (cvm) cvm.onchange = () => { const m = cvm.value; const cur = holView(), ks = holKeys(); if (m === "cmp") { const a = cur[0], b = ks.find(k => k !== a); holViewSet({ mode: "cmp", a, b }); } else if (m === "one") holViewSet({ mode: "one", one: cur[0] }); else holViewSet({ mode: "auto" }); CAL.sel = null; renderCal(); };
  const cvo = document.getElementById("cv-one"); if (cvo) cvo.onchange = () => { holViewSet({ mode: "one", one: cvo.value }); renderCal(); };
  const cva = document.getElementById("cv-a"), cvb = document.getElementById("cv-b");
  if (cva && cvb) { const go = () => { holViewSet({ mode: "cmp", a: cva.value, b: cvb.value }); renderCal(); }; cva.onchange = cvb.onchange = go; }
  const so = document.getElementById("sky-o"); if (so) so.onchange = () => { try { localStorage.setItem(SKY_ORIG_KEY, so.value); } catch (e) { } renderCal(); };
  const mx = document.getElementById("cl-max"); if (mx) mx.onchange = () => { CALP.max = +mx.value; CAL.sel = null; renderCal(); };
  const md = document.getElementById("cl-mode"); if (md) md.onchange = () => { CALP.mode = md.value; CAL.sel = null; renderCal(); };
  if (CALP.tab === "list") bindHolidayCard();
}
