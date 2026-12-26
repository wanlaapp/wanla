/* ===== v151: คนในเที่ยวบินเดียวกัน + เที่ยวบินของเพื่อนในทริปร่วม =====
   การ์ดเที่ยวบินใบเดียวต่อหนึ่งเที่ยว ใต้การ์ดมีรายคน (ชื่อเล่น · ที่นั่ง) · รหัสจองขึ้นเฉพาะใบที่อยู่ในเครื่องนี้
   ของเพื่อนมาจาก t.shared.crew (shared-core.js) ซึ่งไม่มีรหัสจองตั้งแต่ต้นทาง */
const crewKey = f => (rpNo(f.no) || rpNo(f.from) + ">" + rpNo(f.to)) + "|" + (f.date || "");
const crewSame = (a, b) => { const n = s => String(s || "").trim().toLowerCase(), sa = rsvSeats(a.s), sb = rsvSeats(b.s); return sa.length && sb.length && /\d/.test(sa.join("") + sb.join("")) ? sa.some(x => sb.includes(x)) : !!n(a.n) && n(a.n) === n(b.n); };   // ที่นั่งเดียวกัน = คนเดียวกัน (คู่ที่ใส่ตั๋วไว้ทั้งสองเครื่อง) · ไม่มีที่นั่งให้เทียบ = เทียบชื่อ
function crewFriends() {   // เที่ยวบินของคนอื่นในทริปที่เปิดอยู่
  const sh = (activeTrip() || {}).shared, me = typeof ACCT !== "undefined" && ACCT ? ACCT.id : ""; if (!sh || !sh.crew || typeof stFlag !== "function" || !stFlag()) return [];
  const c = stCrewClean(sh.crew); return Object.keys(c).filter(k => k !== me && k !== sh.uid).flatMap(k => c[k].f);
}
const crewUniq = rows => rows.reduce((o, r) => { if (!o.some(x => crewSame(x, r))) o.push(r); return o; }, []);
function crewMine(f) {   // คนที่ใส่ไว้ในเครื่องนี้ ไม่มีการจองในเครื่อง (บัญชีเดียวกันอีกเครื่อง) = ใช้ที่ซิงก์มา ไม่มีรหัส
  const m = rpFlightRsvs(f, rsvLoad()); if (m.length) return rsvPeople(m);
  return Array.isArray(f.pax) && f.pax.length ? f.pax.map(p => ({ id: "", n: p.n || "", s: p.s || "", code: "" })) : [{ id: "", n: "", s: f.seat || "", code: "" }];
}
const crewRowHTML = (r, name, tag, id) => {
  const body = `<span class="fl-pn"><b>${esc(name)}</b>${tag ? `<span class="tag">${tag}</span>` : ""}</span><span class="fl-ps"><i>ที่นั่ง</i> ${r.s ? esc(r.s.replace(/,/g, ", ")) : "–"}</span>${r.code ? `<span class="fl-pc"><i>รหัสจอง</i> ${esc(r.code)}</span>` : ""}`;
  return id ? `<button type="button" class="fl-p" data-rv-edit="${esc(id)}">${body}<span class="fl-pe" aria-hidden="true">✏️</span></button>` : `<div class="fl-p">${body}</div>`;
};
function crewPeopleHTML(f) {
  const mine = crewMine(f), pals = crewUniq(crewFriends().filter(x => crewKey(x) === crewKey(f)).flatMap(x => x.p)).filter(p => !mine.some(m => crewSame(m, p)));
  if (mine.length + pals.length < 2 && !mine[0].n) return "";
  let k = 0; const nm = r => r.n || (++k === 1 ? "ฉัน" : "คนที่ " + (mine.indexOf(r) + 1));
  return `<div class="fl-ppl" role="group" aria-label="คนที่บินเที่ยวนี้">${mine.map(r => crewRowHTML(r, nm(r), "", r.id)).join("")}${pals.map(r => crewRowHTML({ s: r.s }, r.n || "เพื่อน", "เพื่อน")).join("")}</div>${mine.filter(r => !r.n && r.id).length > 1 ? `<p class="mut fl-ph">แตะแต่ละแถวเพื่อใส่ชื่อเล่น</p>` : ""}`;
}
/* เที่ยวบินที่มีแต่เพื่อนบิน (เราไม่ได้ขึ้นเที่ยวนี้): การ์ดแยก ดูอย่างเดียว */
function crewFlightsHTML(iso) {
  const mine = new Set(S.flights.map(crewKey)), g = new Map();
  crewFriends().forEach(f => { if ((iso && f.date !== iso) || mine.has(crewKey(f))) return; const k = crewKey(f); if (!g.has(k)) g.set(k, { f, p: [] }); g.get(k).p.push(...f.p); });
  if (!g.size) return "";
  return `<div class="section-title">เที่ยวบินของเพื่อนในทริป</div>` + [...g.values()].sort((a, b) => flSort(a.f, b.f)).map(({ f, p }) => `<div class="fl fl-pal">
    <div class="fl-h"><span class="fl-no">✈ ${esc(f.no || "ไม่มีเลขไฟลต์")}</span><span class="fl-d">${esc(flDateLabel(f.date))}</span></div>
    <div class="fl-r"><div class="fl-ap"><b>${esc(f.from || "?")}</b><span class="fl-t">${esc(f.dep || "--:--")}</span><span class="fl-n">${esc(apName(f.from))}</span></div><div class="fl-ar" aria-hidden="true"><span>✈</span></div>
      <div class="fl-ap r"><b>${esc(f.to || "?")}</b><span class="fl-t">${esc(f.arr || "--:--")}${flNextDay(f) ? " +1" : ""}</span><span class="fl-n">${esc(apName(f.to))}</span></div></div>
    <div class="fl-ppl">${crewUniq(p).map(r => crewRowHTML({ s: r.s }, r.n || "เพื่อน", "")).join("")}</div></div>`).join("");
}
/* + คนที่บินด้วย: การจองอีกใบของเที่ยวเดียวกัน · เที่ยวที่ยังไม่มีการจองในเครื่องนี้ สร้างของเราก่อน ไม่งั้นเที่ยวบินจะกลายเป็นของเพื่อนคนเดียว */
function crewAdd(i) {
  const f = S.flights[i]; if (!f) return;
  if (!rpFlightRsvs(f, rsvLoad()).length) { if (flSyncToRsv([Object.assign({}, f)], { noPlan: true }) < 0) return; const id = rpRsvOf(f); if (id) { f.rsv = id; save(); } }
  rsvForm(null, "flight", { plain: true, f: { no: f.no, from: f.from, to: f.to, date: f.date, time: f.dep, endTime: f.arr } });
  const w = document.querySelector('#rv-form [data-k="who"]'); if (w) w.focus();
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-fladdp]"); if (b) crewAdd(+b.dataset.fladdp); });
