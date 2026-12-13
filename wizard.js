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

/* ---------- ขั้น 1: ตั๋วเครื่องบิน ---------- */
function wizFlightBox(k, f, label) {
  return `<fieldset class="wz-fl" id="wz-f${k}"><legend>${label}</legend><div class="wz-grid">${[["no", "เลขไฟลต์", "เช่น TG614", "text"], ["date", "วันที่", "", "date"], ["from", "ต้นทาง (รหัส 3 ตัว)", "BKK", "text"], ["to", "ปลายทาง", "CAN", "text"]].map(([key, l, ph, ty]) => `<label><span>${l}</span><input class="fld" data-k="${key}" type="${ty}" value="${esc(f[key] || "")}" placeholder="${esc(ph)}" ${ty === "text" ? 'autocapitalize="characters" autocomplete="off" spellcheck="false"' : ""}></label>`).join("")}</div></fieldset>`;
}
function wizFlight(t) {
  const n = S.days.length, a = tripISO(0), b = tripISO(n - 1), o = typeof skyOrig === "function" ? skyOrig() : "BKK", dst = wizAirport(cityOf(t));
  const have = S.flights || [];
  const f0 = have[0] || { date: a, from: o, to: dst }, f1 = have[1] || { date: b, from: dst, to: o };
  const sky = dst && typeof skyUrl === "function" ? skyUrl(o, dst, a, b, LANG) : "";
  return `<h3 class="wz-h">✈️ <span>ตั๋วเครื่องบิน</span></h3><p class="wz-p">ใส่ตั๋วไป-กลับ หรือข้ามไปก่อนก็ได้ เพิ่มทีหลังได้ที่แท็บเที่ยวบิน</p>
    ${sky ? `<a class="btn wz-sky" href="${esc(sky)}" target="_blank" rel="noopener"><span>🔎 ค้นตั๋วบน Skyscanner</span></a>` : ""}
    ${wizFlightBox(0, f0, "ขาไป")}${wizFlightBox(1, f1, "ขากลับ")}
    <button class="btn ghost wz-imp" type="button" id="wz-imp"><span>📄 อ่านจากตั๋ว</span></button>
    <div class="wz-acts"><button class="btn primary" type="button" id="wz-ok"><span>บันทึกและไปต่อ</span></button><button class="btn" type="button" id="wz-skip"><span>ข้ามขั้นนี้</span></button>${wizLater(t)}</div>`;
}
/* จุดสนามบินของเที่ยวบิน: ข้อความ legText ตรงกับที่ addFlightsToDays สร้าง */
const wizLeg = f => (f.no ? f.no + " · " : "") + f.from + " → " + f.to;
const wizDay = f => S.days.find((_, i) => tripISO(i) === f.date);
function wizRelabel(old, ot, nt) { const d = wizDay(old); if (!d) return; const p = d.points.find(x => x.kind === "air" && x.leg === "flight" && x.legText === ot); if (p) p.legText = nt; }
function wizUnplace(old, ot) {
  const d = wizDay(old); if (!d) return; const i = d.points.findIndex(x => x.kind === "air" && x.leg === "flight" && x.legText === ot); if (i < 0) return;
  const others = (S.flights || []).filter(f => f !== old && f.date === old.date), p = d.points[i], nx = d.points[i + 1];
  // จุดปลายทางของเที่ยวนี้: ถ้าเที่ยวอื่นวันเดียวกันยังออกจากสนามบินนี้ต่อ (ต่อเครื่อง) ให้เหลือเป็นสนามบินธรรมดา ไม่ลบ
  if (nx && nx.kind === "air" && nx.leg === "flight" && others.some(f => f.from === old.to)) { delete p.leg; delete p.legText; }
  else d.points.splice(i, 1);
  const j = i - 1, pre = d.points[j];   // สนามบินต้นทางที่ลงไว้คู่กัน (ธรรมดา ไม่ใช่ปลายทางของเที่ยวอื่น) ถ้าไม่ใช่ต้นทางต่อเครื่องของเที่ยวอื่นให้ลบ
  if (pre && pre.kind === "air" && !pre.leg && pre.code === old.from) d.points.splice(j, 1);
}
function wizBindFlight(t) {
  $("#wz-later").onclick = () => $("#dlg").close();
  $("#wz-skip").onclick = () => wizGo(t, "hotel");
  $("#wz-imp").onclick = () => { DLG_NEXT = null; flightImport(); };
  $("#wz-ok").onclick = () => {
    // กลับมาบันทึกซ้ำ = อัปเดตเที่ยวบินเดิมช่องเดิม (ช่อง k = S.flights[k] ที่ฟอร์มเติมให้) ไม่ push ซ้ำ; ลงสนามบินในวันเฉพาะเที่ยวใหม่/ที่เปลี่ยน
    const fk = f => [f.no, f.date, f.from, f.to].join("|"), fresh = [];
    [0, 1].forEach(k => {
      const f = flRead($("#wz-f" + k)); if (!(f.no || (f.from && f.to)) || !f.date) return;
      const old = (S.flights || [])[k];
      if (old) {
        const same = fk(old) === fk(f), sameRoute = old.date === f.date && old.from === f.from && old.to === f.to, ot = wizLeg(old);
        if (!same && sameRoute) wizRelabel(old, ot, wizLeg(f));   // เส้นทางเดิม: แค่เปลี่ยนเลขไฟลต์ในจุดเดิม ไม่เพิ่มสนามบินซ้ำ
        else if (!same) wizUnplace(old, ot);                      // เปลี่ยนเส้นทาง/วัน: เอาสนามบินเก่าออกก่อนแล้วลงใหม่
        Object.assign(old, f); if (!same && !sameRoute) fresh.push(old);
      }
      else { S.flights.push(f); fresh.push(f); }
    });
    if (fresh.length) { addFlightsToDays(fresh); save(); renderAll(); }
    wizGo(t, "hotel");
  };
}

/* ---------- ขั้น 2: ที่พัก ---------- */
const wizCityList = t => { const seen = []; S.days.forEach((d, i) => { const c = dayCity(i); if (!seen.includes(c)) seen.push(c); }); return seen; };
function wizHotelHas(city) { const i = S.days.findIndex((_, k) => dayCity(k) === city); const h = i >= 0 && S.days[i].start; return h && h.kind === "hotel" ? h : null; }
function wizHotel(t) {
  const cs = wizCityList(t);
  return `<h3 class="wz-h">🏨 <span>ที่พัก</span></h3><p class="wz-p">ใช้เป็นจุดเริ่มต้นของทุกวัน ข้ามไปก่อนก็ได้</p>
    ${cs.map((c, k) => { const h = wizHotelHas(c); return `<fieldset class="wz-fl" data-c="${c}"><legend>${cs.length > 1 ? esc(cityName(c)) : "<span>ชื่อที่พัก</span>"}</legend>
      <label><span>ชื่อที่พัก</span><input class="fld" data-h="name" value="${esc(h ? h.name : "")}" placeholder="เช่น Holiday Inn Express Chunxi" autocomplete="off"></label>
      <label><span>ตำแหน่ง (ลิงก์ Amap/Google หรือพิกัด)</span><input class="fld" data-h="pos" value="${h && h.ll ? esc(fmtLL(h.ll)) : ""}" placeholder="เช่น 30.657,104.066" inputmode="text" autocomplete="off"></label></fieldset>`; }).join("")}
    <p class="wz-err" id="wz-err" role="alert"></p>
    <div class="wz-acts"><button class="btn primary" type="button" id="wz-ok"><span>บันทึกและไปต่อ</span></button><button class="btn" type="button" id="wz-skip"><span>ข้ามขั้นนี้</span></button><button class="btn ghost" type="button" id="wz-back"><span>← ย้อนกลับ</span></button>${wizLater(t)}</div>`;
}
function wizBindHotel(t) {
  $("#wz-later").onclick = () => $("#dlg").close();
  $("#wz-skip").onclick = () => wizGo(t, "days");
  $("#wz-back").onclick = () => wizGo(t, "flight");
  $("#wz-ok").onclick = () => {
    const boxes = [...document.querySelectorAll("#dlg fieldset[data-c]")], todo = [];
    for (const b of boxes) {
      const name = b.querySelector('[data-h="name"]').value.trim(), pos = b.querySelector('[data-h="pos"]').value.trim();
      if (!name && !pos) continue;
      if (!name) { $("#wz-err").textContent = tl("ใส่ชื่อที่พักด้วย"); return; }
      let ll = null; if (pos) { const p = parsePos(pos); if (!p) { $("#wz-err").textContent = tl("อ่านตำแหน่งไม่ได้ ลองวางลิงก์ Amap/Google หรือพิกัด เช่น 30.657,104.066"); return; } ll = p; }
      todo.push({ city: b.dataset.c, name, ll });
    }
    todo.forEach(h => S.days.forEach((d, i) => {
      if (dayCity(i) !== h.city) return;
      const pt = () => { const o = { kind: "hotel", name: h.name, zh: h.name, desc: "" }; if (h.ll) o.ll = h.ll.slice(); return o; };
      d.start = pt(); d.end = pt();
    }));
    if (todo.length) { save(); renderAll(); }
    wizGo(t, "days");
  };
}

/* ---------- ขั้น 3: เลือกที่เที่ยวทีละวัน ---------- */
function wizAnchor(di) {
  const day = S.days[di];
  const last = [...day.points].reverse().find(p => p.ll); if (last) return { ll: last.ll, why: "prev" };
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
    <div class="sg-list wz-list">${show.map(({ s, d }) => { const u = wizUsed(s.zh), idx = list.indexOf(s); return `<div class="sg-row">${placeThumb(s.zh, typeof cnIcon === "function" ? cnIcon(s) : (TAGI[s.tag] || "📍"))}<div class="sg-b"><b>${esc(spDisp(s))}</b><span class="sg-z">${esc(s.zh)}${d < 9999 ? " · " + fmtKm(d) : ""}</span>${s.desc ? `<span class="sg-d">${esc(s.desc)}</span>` : ""}</div>${u === di ? `<span class="wz-in" aria-label="เพิ่มแล้ว">✔</span>` : `<button class="sg-add" type="button" data-wz-add="${idx}" aria-label="เพิ่มลงวันนี้: ${esc(s.name)}">${u >= 0 ? "↪" : "+"}</button>`}</div>`; }).join("") || `<p class="wz-p">ยังไม่มีรายการประเภทนี้</p>`}</div>
    ${rows.length > show.length ? `<button class="btn sg-more" type="button" id="wz-more"><span>แสดงเพิ่ม</span> (+${rows.length - show.length})</button>` : ""}
    <div class="wz-acts wz-sticky"><button class="btn primary" type="button" id="wz-next"><span>${last ? "เสร็จสิ้น" : "วันถัดไป →"}</span></button><button class="btn" type="button" id="wz-skipd"><span>${last ? "ข้ามวันนี้และจบ" : "ข้ามวันนี้"}</span></button>${di > 0 ? `<button class="btn ghost" type="button" id="wz-prev"><span>← วันก่อนหน้า</span></button>` : `<button class="btn ghost" type="button" id="wz-back"><span>← ย้อนกลับ</span></button>`}${wizLater(t)}</div>`;
}
function wizBindDays(t) {
  const w = t.wiz, di = Math.min(w.d, S.days.length - 1), city = dayCity(di), list = (SUGGEST[city] || []).filter(wizOk);
  const later = $("#wz-later"); if (later) later.onclick = () => { $("#dlg").close(); renderDays(); };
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
    if (!(await askFarOk(day, ll))) { wizKeep(); return; }
    day.points.push({ tag: s.tag, name: s.name, zh: s.zh, en: s.en || "", desc: s.desc, ll });
    save(); wizKeep(); renderDays(); renderHero(); toast("เพิ่ม " + s.name + " แล้ว");
  });
}
/* วาดใหม่โดยไม่เด้งกลับขึ้นบน */
function wizKeep() { const d = $("#dlg"), y = d.scrollTop; wizOpen(); d.scrollTop = y; }
