/* ===== หน้าเริ่มต้น + สร้างทริปใหม่ (เลือกวันไป-วันกลับ + หลายเมือง) ===== */
const START_KEY = "cd-start-v1";
const cityName = k => (CITIES[k] || {}).th || "เมืองอื่น";
const tripCities = t => (t.cities && t.cities.length ? t.cities : [{ city: cityOf(t), days: t.data.days.length }]);

function startScreen() {
  if (document.getElementById("start")) return;
  const el = document.createElement("div"); el.id = "start"; el.className = "start"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "เริ่มต้นใช้งาน Wanla");
  el.innerHTML = `<div class="st-in">
    <img class="st-logo logo-l" src="brand/Wanla-logo.png" alt="Wanla"><img class="st-logo logo-d" src="brand/Wanla-logo-dark.png" alt="Wanla">
    <p class="st-tag">${japanOn() ? `วางแผนเที่ยวต่างประเทศเป็นภาษาไทย<br><span class="mut">จีน · ญี่ปุ่น · แผนที่ออฟไลน์ · รถไฟฟ้า (จีน) · ปฏิทินวันหยุด · วลีภาษาท้องถิ่น</span>` : `วางแผนเที่ยวจีนเป็นภาษาไทย<br><span class="mut">แผนที่ออฟไลน์ · รถไฟฟ้า · ปฏิทินวันหยุด · วลีภาษาจีน</span>`}</p>
    ${ACCT ? `<p class="st-hi">สวัสดี <b>${esc(ACCT.name || ACCT.email || "")}</b></p>` : ""}
    <div class="st-btns">
      <button class="btn primary" data-st="new" style="--c:var(--accent)">${ALL.trips.length ? "สร้างทริปใหม่" : "สร้างทริปแรกของคุณ"}</button>
      ${ACCT ? "" : `<div class="st-links"><span>มีบัญชีแล้ว?</span><button class="lnk" data-st="in">เข้าสู่ระบบ</button><i>·</i><button class="lnk" data-st="up">สมัครสมาชิก</button></div>`}
    </div>
    <p class="mut st-note">ไม่ต้องสมัครก็ใช้ได้ สมัครเมื่ออยากแยกข้อมูลของแต่ละคนและซิงก์ข้ามเครื่อง</p></div>`;
  document.body.appendChild(el); document.body.classList.add("ob-open");
  try { localStorage.setItem(START_KEY, "1"); } catch (e) { }
  const close = () => { el.remove(); document.body.classList.remove("ob-open"); };
  el.onclick = e => {
    const b = e.target.closest("[data-st]"); if (!b) return; const k = b.dataset.st; close();
    if (k === "new") tripWizard(); else if (k === "in") authDialog("in"); else if (k === "up") authDialog("up");
  };
}

/* ---------- สร้างทริปใหม่ ---------- */
function tripWizard() {
  const todayISO = isoOf(new Date());
  const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); };
  const lastCity = (ALL.trips[ALL.trips.length - 1] || {}).city; let rows = [{ city: typeof CITIES !== "undefined" && CITIES[lastCity] && countryNew(countryOfCity(lastCity)) ? lastCity : "chengdu", days: 5 }];
  /* เลือกประเทศก่อน แล้วเลือกเมืองของประเทศนั้น (ประเทศมาจาก countries.js / cities.js) */
  const ctryOf = c => c === "other" ? "cn" : countryOfCity(c);
  const ctryOpts = sel => Object.keys(COUNTRIES).filter(countryNew).map(c => `<option value="${c}" ${c === sel ? "selected" : ""}>${esc(COUNTRIES[c].th)}</option>`).join("");
  const cityOpts = (sel, ctry) => countryCities(ctry || ctryOf(sel)).map(k => `<option value="${k}" ${k === sel ? "selected" : ""}>${esc(CITIES[k].th)}</option>`).join("") + ((ctry || ctryOf(sel)) === "cn" ? `<option value="other" ${sel === "other" ? "selected" : ""}>เมืองอื่น</option>` : "");
  dlg(`<h3 style="margin-top:0">สร้างทริปใหม่</h3>
    <label class="flab" for="w-n">ชื่อทริป (ไม่ใส่ก็ได้)</label><input class="fld" id="w-n" maxlength="40" placeholder="เช่น ตะลุยเสฉวน">
    <div class="row2"><div><label class="flab" for="w-a">วันไป</label>${dateInputHTML("w-a", todayISO, "วันไป")}</div><div><label class="flab" for="w-b">วันกลับ</label>${dateInputHTML("w-b", addDays(todayISO, 4), "วันกลับ")}</div></div>
    <div class="w-sum" id="w-sum"></div>
    <label class="flab">เมืองที่จะไป และอยู่กี่วันในแต่ละเมือง (ปรับด้วย − / +)</label><div id="w-rows"></div>
    <button class="btn" id="w-add" type="button">+ เพิ่มเมือง</button>
    <div class="au-err" id="w-err" role="alert"></div>
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="w-ok" style="--c:var(--accent)">สร้างทริป</button><button class="btn" id="w-x">ยกเลิก</button></div>`, true);
  const g = id => document.getElementById(id);
  const total = () => { const a = dmyToISO(g("w-a").value), b = dmyToISO(g("w-b").value); return a && b ? Math.round((parseISO(b) - parseISO(a)) / 864e5) + 1 : 0; };
  const sum = () => rows.reduce((s, r) => s + r.days, 0);
  /* จำนวนวันรวมมาจากวันไป-กลับ แล้วเกลี่ยที่เมืองท้ายๆ ให้พอดี (ผู้ใช้ปรับต่อด้วย − / +) */
  const fit = () => { let diff = total() - sum(); if (!total()) return; for (let i = rows.length - 1; i >= 0 && diff !== 0; i--) { const nd = Math.max(1, rows[i].days + diff); diff -= nd - rows[i].days; rows[i].days = nd; } };
  const sumText = () => { const n = total(), s = sum(); return !n ? `<span style="color:var(--danger)">ใส่วันไป-วันกลับให้ครบ เช่น 10/04/2027</span>` : n < 1 || n > 30 ? `<span style="color:var(--danger)">ทริปยาวสุด 30 วัน และวันกลับต้องไม่ก่อนวันไป</span>` : `รวม <b>${n}</b> วัน (คำนวณจากวันไป-กลับ)${rows.length > 1 ? (s === n ? "<span> ✓</span>" : `<span> · ใส่แล้ว ${s} วัน</span>`) : ""}`; };
  const draw = () => {
    g("w-sum").innerHTML = sumText();
    g("w-rows").innerHTML = rows.map((r, i) => `<div class="w-wrap">${Object.keys(COUNTRIES).filter(countryNew).length > 1 ? `<select class="fld w-ctry" data-wk="${i}" aria-label="ประเทศของเมืองที่ ${i + 1}">${ctryOpts(ctryOf(r.city))}</select>` : ""}<div class="w-row"><span class="w-no">${i + 1}</span><select class="fld" data-wc="${i}" aria-label="เมืองที่ ${i + 1}">${cityOpts(r.city)}</select><span class="w-step"><button type="button" data-wm="${i}" aria-label="ลด 1 วัน">−</button><b>${r.days}</b> วัน<button type="button" data-wp="${i}" aria-label="เพิ่ม 1 วัน">+</button></span>${rows.length > 1 ? `<button class="btn sm ghost" data-wr="${i}" type="button" aria-label="ลบเมืองนี้">✕</button>` : ""}</div></div>`).join("");
    g("w-rows").querySelectorAll("[data-wc]").forEach(s => s.onchange = () => { rows[+s.dataset.wc].city = s.value; });
    g("w-rows").querySelectorAll("[data-wk]").forEach(s => s.onchange = () => { rows[+s.dataset.wk].city = countryCities(s.value)[0]; draw(); });
    g("w-rows").querySelectorAll("[data-wr]").forEach(b => b.onclick = () => { const i = +b.dataset.wr, r = rows.splice(i, 1)[0]; (rows[i - 1] || rows[0]).days += r.days; fit(); draw(); });
    /* − / + ย้ายวันจากเมืองข้างเคียง: วันรวมคงเดิม */
    const move = (i, delta) => { const o = [i + 1, i - 1, i + 2, i - 2].map(j => j).filter(j => j >= 0 && j < rows.length && j !== i); if (delta > 0) { const j = o.find(x => rows[x].days > 1); if (j === undefined) return toast("ไม่มีวันเหลือให้ย้าย ลองเพิ่มวันกลับก่อน"); rows[j].days--; rows[i].days++; } else { if (rows[i].days <= 1) return; const j = o[0]; if (j === undefined) return toast("มีเมืองเดียว ปรับจำนวนวันที่วันไป-กลับ"); rows[i].days--; rows[j].days++; } draw(); };
    g("w-rows").querySelectorAll("[data-wm]").forEach(b => b.onclick = () => move(+b.dataset.wm, -1));
    g("w-rows").querySelectorAll("[data-wp]").forEach(b => b.onclick = () => move(+b.dataset.wp, 1));
    g("w-add").style.display = rows.length >= 6 ? "none" : "";
  };
  const onDates = () => { fit(); draw(); };
  g("w-a").oninput = g("w-b").oninput = onDates;
  g("w-add").onclick = () => {
    const n = total(); if (n && rows.length >= n) return toast("วันไม่พอ เพิ่มวันกลับก่อน");
    const big = rows.reduce((bi, r, i) => r.days > rows[bi].days ? i : bi, 0);
    if (rows[big].days > 1) rows[big].days--;
    const last = rows[rows.length - 1].city, next = countryCities(ctryOf(last)).find(k => k !== last) || Object.keys(CITIES).find(k => k !== last) || "chengdu";
    rows.push({ city: next, days: 1 }); fit(); draw();
  };
  g("w-x").onclick = () => $("#dlg").close();
  fit(); draw();
  g("w-ok").onclick = () => {
    const err = t => { g("w-err").textContent = t || ""; }, n = total();
    if (!n) return err("ใส่วันไป-วันกลับให้ครบ (วว/ดด/ปปปป)"); if (n < 1 || n > 30) return err("ทริปยาวสุด 30 วัน และวันกลับต้องไม่ก่อนวันไป");
    if (rows.some(r => r.days < 1)) return err("แต่ละเมืองต้องมีอย่างน้อย 1 วัน");
    if (sum() !== n) return err("จำนวนวันของทุกเมืองรวมกันต้องเท่ากับ " + n + " วัน (ตอนนี้ " + sum() + ")");
    const start = dmyToISO(g("w-a").value), plan = rows.map(r => ({ city: r.city, days: r.days }));
    const name = g("w-n").value.trim() || (plan.length === 1 ? cityName(plan[0].city) + " " + n + " วัน" : plan.map(p => cityName(p.city)).filter((x, i, a) => a.indexOf(x) === i).join(" – "));
    const data = blankData(start, n); let k = 0;
    plan.forEach(p => { for (let j = 0; j < p.days; j++, k++) { const d = data.days[k]; d.city = p.city; if (plan.length > 1) d.title = cityName(p.city) + " · วันที่ " + (j + 1); } });
    const nt = { id: uid("t"), name, start, city: plan[0].city, cities: plan, data };
    ALL.trips.push(nt); save(); $("#dlg").close(); openTrip(nt.id); if (typeof wizStart === "function") wizStart(nt.id); else toast("สร้างทริปแล้ว กด \"+ เพิ่มสถานที่\" เพื่อเริ่มใส่ข้อมูล");
  };
}