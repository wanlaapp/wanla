/* ===== v165: ย้ายสถานที่ไปวันอื่น =====
   เมนู ⋯ (หรือแถว "แก้ไขลำดับ") → 📅 ย้ายไปวันอื่น → เลือกวัน → เลือกว่าต่อจากที่ไหน → แถบล่างมี "ไปดู" กับ "เลิกทำ"
   ไปด้วยกัน: หมุด โน้ต เวลาอยู่ เวลานัด เครื่องหมายไปแล้ว · ไม่ไป: วิธีเดินทางจากจุดก่อนหน้า และหมายเหตุช่วงแสงของวันเดิม
   การ์ดจากใบจองย้ายที่นี่ไม่ได้ วันในแผนยึดตามวันบนใบ (ย้ายเองแล้วแอปจะดึงกลับ) */
let MVD = null, MVD_UNDO = null, MVD_T = 0, MVD_AT = 0, MVD_ALL = false;   // MVD_AT = เวลาที่หน้าเลือกเพิ่งโผล่ (กันแตะเบิ้ลไปโดนตัวเลือกใต้นิ้ว)
const mvdName = p => String(p.name || p.zh || "").split(" · ")[0];
const mvdIsStop = p => !!p && (p.kind || "stop") === "stop";
const mvdSame = (a, b) => mvdIsStop(a) && mvdIsStop(b) && (a.zh || a.name) === (b.zh || b.name);
const mvdDayName = d => `DAY ${d.no} · ${d.short || ""}`;
/* ช่องว่างที่วางได้ในวันปลายทาง (at = ลำดับใน day.points): ไม่แทรกระหว่างเครื่องออกกับเครื่องลง
   วันบิน: ใช้ฝั่งที่อยู่เมืองเดียวกับที่นี่ (ก่อนขึ้นเครื่อง หลังลงเครื่อง หรือช่วงต่อเครื่อง = lay ต้องแยกจุดสนามบินก่อนวาง) · ไม่ใกล้ฝั่งไหนเลย = เฉพาะช่องที่ติดกับสถานที่อื่น
   ไม่มีหมุด: นับทั้งช่องที่ติดกับสถานที่อื่น และฝั่งที่เป็นเมืองของวันเดิม/วันใหม่ */
const mvdCenter = c => pinCity(c) ? GEO.fromWgs(CITIES[c].center, countryOfCity(c)) : null;
function mvdSlots(di, it, from) {
  const p = S.days[di].points, out = [], air = q => !!q && q.kind === "air", ref = it.ll ? [it.ll] : [mvdCenter(it.cty || pinDay(S.days.indexOf(from))), mvdCenter(pinDay(di))].filter(Boolean), near = q => !!q && !!q.ll && ref.some(r => km(q.ll, r) <= FAR_KM);
  for (let g = 0; g <= p.length; g++) {
    const a = p[g - 1], b = p[g];
    if (b && b.leg === "flight") { if (air(a) && a.leg === "flight" && near(a) && S.flights.some(f => flMine(a, f) && f.from === a.code)) out.push({ at: g, a, b, near: true, lay: 1 }); continue; }
    if (a || b) out.push({ at: g, a, b, near: near(a) || near(b), by: (a && !air(a)) || (b && !air(b)) });
  }
  if (!p.some(air)) return out;
  const n = out.filter(s => s.near || (!it.ll && s.by)); return n.length ? n : out.filter(s => s.by);
}
const mvdLabel = s => s.lay ? ["ช่วงต่อเครื่องที่", s.a.code || ""] : s.a && s.a.kind !== "air" ? ["ต่อจาก", mvdName(s.a)] : s.b && s.b.kind !== "air" ? [s.a ? "ก่อน" : "ที่แรกของวัน ก่อน", mvdName(s.b)] : s.a ? ["หลังลงเครื่อง", s.a.code || ""] : ["ก่อนขึ้นเครื่อง", s.b.code || ""];
/* เวลาที่ว่างจากที่ก่อนหน้าของช่องนั้น (นาที) */
function mvdFree(day, seq, TL, s) { const n = s.at ? seq.findIndex(x => x._pi === s.at - 1) : seq.findIndex(x => x._pi === 0) - 1, r = n >= 0 ? TL[n] : null; return { t: r ? r.dep ?? r.arr : toMin(day.startTime) ?? 540, q: n >= 0 ? seq[n] : null }; }
/* ช่องที่แนะนำ: มีเวลานัด = ลองวางจริงทีละช่องด้วยตัวคิดเวลาเดียวกับหน้าแผน เอาช่องท้ายสุดที่ไปทันนัด และไม่ทำให้นัดอื่นหรือไปสนามบินสายกว่าเดิม (ไม่มีช่องไหน = ไม่แนะนำ) · มีหมุด = อ้อมน้อยสุด */
function mvdBest(di, p, slots) {
  const day = S.days[di], seq = sequence(day); let best = -1, bd = 1e9;
  if (toMin(p.at) != null) {
    const it = Object.assign({}, p), bad = (l, skip) => l.reduce((m, r, i) => i === skip ? m : m + (r.late || 0) + (r.warn ? 1000 + (r.arr || 0) : 0), 0), b0 = bad(dayTimeline(day, di), -1); MVD_CUT.forEach(k => { delete it[k]; });
    slots.forEach((s, n) => {
      const pts = day.points.slice(); pts.splice(s.at, 0, it, ...(s.lay ? [Object.assign({}, s.a, { leg: undefined, legText: undefined })] : []));
      const d2 = Object.assign({}, day, { points: pts }), i = sequence(d2).findIndex(x => x._pi === s.at), TL = dayTimeline(d2, di); if (TL[i] && !TL[i].late && bad(TL, i) <= b0) best = n;
    }); return best;
  }
  if (p.ll) slots.forEach((s, n) => {
    let a = null, b = null; seq.forEach((x, i) => { if (!x.ll) return; const pi = x._pi === undefined ? (i === 0 ? -1 : 1e9) : x._pi; if (pi < s.at) a = x; else if (!b) b = x; });
    if (!a && !b) return; const d = (a ? km(a.ll, p.ll) : 0) + (b ? km(p.ll, b.ll) : 0) - (a && b ? km(a.ll, b.ll) : 0);
    if (d < bd - .02) { bd = d; best = n; }
  });
  return best;
}
/* วันนั้นอยู่ไกลจากที่นี่แค่ไหน (กม.) · 0 = ใกล้พอหรือไม่รู้ · นับใจกลางเมืองที่ตั้งไว้ของวันนั้นด้วย (วันนั่งรถไฟย้ายเมือง เริ่มจากโรงแรมเมืองเก่า) · วันว่างที่ไม่ได้ตั้งเมือง เทียบเฉพาะเมื่อเป็นคนละเมืองกับวันเดิม */
function mvdFar(di, p, from) {
  if (!p.ll) return 0; const d = S.days[di], l = [d.start, ...d.points, d.end].filter(q => q && q !== p && q.ll).map(q => q.ll), c = mvdCenter(pinDay(di));
  if (c && (l.length ? CITIES[d.city] : pinDay(di) !== pinDay(S.days.indexOf(from)))) l.push(c);
  const m = l.length ? Math.min(...l.map(x => km(x, p.ll))) : 0; return m > FAR_KM ? Math.round(m) : 0;
}
/* ที่ใกล้สุดของวันนั้น (สถานที่และที่พัก ไม่นับสนามบิน) */
function mvdNear(day, p) {
  let m = null; if (p.ll) [day.start, ...day.points, day.end].forEach(q => { if (!q || !q.ll || q.kind === "air") return; const d = km(q.ll, p.ll); if (!m || d < m.d) m = { d, q }; });
  return m;
}
function mvdOpen(i, back) {
  const day = S.days[cur], p = day && day.points[i]; if (!mvdIsStop(p)) return;
  if (!pinTrip()) return toast("ทริปนี้ดูอย่างเดียว ย้ายสถานที่ไม่ได้");
  if (back) DLG_NEXT = back;
  if (pinPriv(p)) {
    const mine = !p.pub && !(typeof rpOrphan === "function" && rpOrphan(p));
    return dlg(`<h3 style="margin-top:0">📅 ที่นี่ยึดวันตามใบจอง</h3><p style="margin:0 0 8px"><b>${esc(mvdName(p))}</b></p>
      <p class="mut mvd-p">${mine ? "ถ้าเลื่อนวันจริง แก้วันที่ในหน้าการจอง แล้วการ์ดจะย้ายวันให้เอง" : "ใบจองอยู่ในอีกเครื่องหรือเป็นของเพื่อน แก้วันที่ได้จากเครื่องที่เก็บใบจองไว้"}</p>
      ${mine ? `<div class="acts"><button class="btn primary" type="button" data-mvrsv="1" style="--c:var(--accent)">ไปหน้าการจอง</button></div>` : ""}`);
  }
  MVD = { p, day, i, back };
  dlg(`<h3 style="margin-top:0">📅 ย้ายไปวันไหน</h3><p style="margin:0 0 10px"><b>${esc(mvdName(p))}</b></p>
    <div class="mvd-l">${S.days.map((d, n) => { if (d === day) return ""; const c = d.points.filter(mvdIsStop).length, nr = mvdNear(d, p), far = mvdFar(n, p, day), own = !/^วันที่\s*\d+$/.test(d.title || "") ? d.title : "";
      return `<button class="mvd-r" type="button" data-mvday="${n}" style="--c:${d.c}"><b>${esc(mvdDayName(d))}</b>${own ? `<span class="mvd-t">${esc(own)}</span>` : ""}<span class="mvd-s"><span>${c ? c + " ที่" : "ยังว่าง"}</span>${nr ? ` · ${far ? "⚠️ " : ""}<span>${esc(`ห่าง ${fmtKm(nr.d)} จาก ${mvdName(nr.q)}`)}</span>` : far ? ` · ⚠️ <span>${esc(`คนละเมือง ห่าง ${fmtKm(far)}`)}</span>` : ""}</span></button>`; }).join("")}</div>`); mvdTop();
}
const mvdTop = () => { $("#dlg").scrollTop = 0; mvdHold(false); }, mvdHold = all => { MVD_AT = Date.now(); MVD_ALL = all; };
function mvdPick(di) {
  const g = MVD, day = S.days[di]; if (!g || !day || !g.day.points.includes(g.p)) return;
  const slots = mvdSlots(di, g.p, g.day); if (slots.length < 2) return void mvdDo(di, slots.length ? slots[0].at : null);   // วันว่าง หรือวางได้ที่เดียว = ไม่ต้องถาม
  const best = mvdBest(di, g.p, slots), seq = sequence(day), TL = dayTimeline(day, di), tm = s => { const { t } = mvdFree(day, seq, TL, s); return t == null ? "" : `หลัง ${hhmm(t)} น.`; };   // เวลาที่ว่างจากที่ก่อนหน้า
  DLG_NEXT = () => mvdOpen(g.i, g.back);
  dlg(`<h3 style="margin-top:0">📅 <span>วางไว้ตรงไหน</span></h3><p style="margin:0 0 10px"><b>${esc(mvdDayName(day))}</b>${g.p.at ? ` · <span>เวลานัด ${esc(g.p.at)} ย้ายไปด้วย</span>${best < 0 ? ` · <span>ไม่มีช่องที่ทันนัดพอดี ดูเวลาอีกครั้งหลังย้าย</span>` : ""}` : ""}</p>
    <div class="mvd-l">${slots.map((s, n) => `<button class="mvd-r${n === best ? " on" : ""}" type="button" data-mvat="${s.at}" data-mvdi="${di}" style="--c:${day.c}"><b><span>${mvdLabel(s)[0]}</span> ${esc(mvdLabel(s)[1])}</b><span class="mvd-s">${tm(s) ? `🕘 <span>${esc(tm(s))}</span>` : ""}${n === best ? `${tm(s) ? " · " : ""}<span class="mvd-g">${g.p.at ? "แนะนำ ตรงเวลานัด" : "แนะนำ อ้อมน้อยสุด"}</span>` : ""}</span></button>`).join("")}</div>`); mvdTop();
}
/* เครื่องหมาย "ไปแล้ว" ผูกกับ วัน|ชื่อ ต้องย้ายตาม · วันเดิมยังมีที่ชื่อเดียวกันอีกใบ = เครื่องหมายอยู่กับใบนั้น · เครื่องหมายค้างของการ์ดที่ลบไปแล้วในวันใหม่ ไม่นับเป็นของใบนี้ */
function mvdMark(from, to, p) {
  const a = from.id + "|" + p.zh, b = to.id + "|" + p.zh, stay = from.points.some(q => q !== p && q.zh === p.zh), dup = to.points.some(q => q !== p && q.zh === p.zh);
  [S.done, S.autoSeen].forEach(m => { if (!m) return; const v = stay ? undefined : m[a]; if (!dup) { if (v === undefined) delete m[b]; else m[b] = v; } if (!stay) delete m[a]; });
}
const mvdTicks = (x, y, zh) => [S.done, S.autoSeen].map(m => [x, y].map(id => m ? m[id + "|" + zh] : undefined));
const MVD_CUT = ["leg", "legText", "legMode", "ptNote"];   // ของที่ผูกกับจุดก่อนหน้า/วันเดิม
const mvdAsk = m => { const r = askYes(m, "ย้ายเลย", "ยกเลิก"); mvdHold(false); return r; };   // แตะเบิ้ลที่ช่องแล้วต้องไม่ตอบคำถามให้เอง
async function mvdDo(di, at) {
  const g = MVD, to = S.days[di], from = g && g.day, p = g && g.p; if (!g || !to || to === from) return;
  const again = () => mvdOpen(from.points.indexOf(p), g.back), far = mvdFar(di, p, from);
  /* หมุดที่แอปหาให้จากชื่อ ใช้เมืองของวันเดิมค้น: ย้ายไปวันของอีกเมือง = หาใหม่ตามเมืองนั้น */
  const redo = !!far && !!pinKind(p) && !p.cty && pinDay(di) !== pinDay(S.days.indexOf(from));
  if (far && !redo && !(await mvdAsk(`ที่นี่อยู่ห่างจากแผนของวันนั้นประมาณ ${far.toLocaleString("en-US")} กม. อาจเป็นคนละเมือง ย้ายจริงไหม?`))) return again();
  if (to.points.some(q => mvdSame(q, p)) && !(await mvdAsk(`${mvdDayName(to)} มี “${mvdName(p)}” อยู่แล้ว ย้ายไปเป็นอีกรายการไหม?`))) return again();
  const i = from.points.indexOf(p), t = pinTrip(); if (i < 0 || !S.days.includes(to) || !t) return toast("แผนเพิ่งเปลี่ยน ลองใหม่อีกครั้ง");
  const was = JSON.parse(JSON.stringify(p)), pre = mvdTicks(from.id, to.id, p.zh);
  mvdMark(from, to, p); from.points.splice(i, 1); const n0 = from.points.length; rpJoin(from);   // เคยคั่นช่วงต่อเครื่องอยู่ = รวมจุดสนามบินกลับเป็นจุดเดียว
  MVD_CUT.forEach(k => { delete p[k]; }); if (redo) { delete p.ll; delete p.llAuto; }
  if (at == null) dayAddPoint(to, p); else { if (to.points[at] && to.points[at].leg === "flight") rpSplit(to, at - 1); to.points.splice(Math.min(at, to.points.length), 0, p); }
  MVD_UNDO = { trip: t.id, from: from.id, to: to.id, i, p, j: to.points.indexOf(p), n: to.points.filter(q => mvdSame(q, p) && !pinPriv(q)).length, sig: stStable(p), cut: from.points.length < n0, rest: from.points.slice(), was, redo, pre, post: mvdTicks(from.id, to.id, p.zh) };
  MVD = null; if ($("#dlg").open) $("#dlg").close(); mvdPaint(); mvdBar(to); mvdHold(true); if (!p.ll) pinKick();
}
function mvdPaint() { save(); haptic(); const y = window.scrollY; renderChips(); renderDays(); renderHero(); window.scrollTo(0, y); }
function mvdBarOff() { clearTimeout(MVD_T); const b = document.getElementById("mvbar"); if (b) b.remove(); }
function mvdBar(to) {
  mvdBarOff(); const b = document.createElement("div"); b.id = "mvbar"; b.className = "pickbar mvbar"; b.setAttribute("role", "status");
  b.innerHTML = `<span>${esc(`ย้ายไป ${mvdDayName(to)} แล้ว`)}</span><span class="mvb-a"><button type="button" data-mvsee="1">ไปดู</button><button type="button" data-mvundo="1">เลิกทำ</button></span>`;
  document.body.appendChild(b); MVD_T = setTimeout(mvdBarOff, 10000);
}
/* หาใบที่เพิ่งย้าย: ตัวเดิม · แผนถูกแทนที่ด้วยชุดที่ซิงก์มา = หาจากรหัสวันและชื่อ มีชื่อเดียวกันหลายใบต้องเนื้อหาตรงกับตอนย้าย ไม่งั้นไม่เดา (เคยไปหยิบใบเก่าของวันนั้น) */
function mvdFind(u) {
  const t = typeof activeTrip === "function" && activeTrip(); if (!u || !t || t.id !== u.trip) return null;
  const from = S.days.find(d => d.id === u.from), to = S.days.find(d => d.id === u.to); if (!to) return null; let j = to.points.indexOf(u.p);
  if (j < 0) { const l = to.points.map((q, i) => mvdSame(q, u.was) && !pinPriv(q) ? i : -1).filter(i => i >= 0), eq = l.filter(i => stStable(to.points[i]) === u.sig); j = eq.length ? (eq.includes(u.j) ? u.j : eq[0]) : u.n === 1 && l.length === 1 ? l[0] : -1; }
  return j < 0 ? null : { from, to, j };
}
/* ย้ายกลับ: ใช้ใบปัจจุบัน (ที่แก้หลังย้ายไม่หาย) แล้วคืนเฉพาะที่การย้ายตัดออก · เครื่องหมายไปแล้วกลับเหมือนก่อนย้าย เว้นแต่เพิ่งแตะเอง */
function mvdBack(u, x) {
  const q = x.to.points[x.j], zh = q.zh, tk = mvdTicks(u.from, u.to, u.was.zh), same = zh === u.was.zh && JSON.stringify(tk) === JSON.stringify(u.post);
  if (!same) mvdMark(x.to, x.from, q);
  x.to.points.splice(x.j, 1); rpJoin(x.to); MVD_CUT.forEach(k => { if (q[k] === undefined && u.was[k] !== undefined) q[k] = u.was[k]; });
  if (u.redo && !q.llMe) ["ll", "llAuto"].forEach(k => { if (u.was[k]) q[k] = u.was[k]; else delete q[k]; });
  if (same) [S.done, S.autoSeen].forEach((m, n) => { if (m) [u.from, u.to].forEach((id, c) => { const v = u.pre[n][c]; if (v === undefined) delete m[id + "|" + zh]; else m[id + "|" + zh] = v; }); });
  /* กลับไปต่อจากใบเดิมที่อยู่ก่อนหน้า (วันเดิมอาจมีของเพิ่ม/ลด/สลับไปแล้ว) · เคยคั่นช่วงต่อเครื่อง = แยกจุดสนามบินใบนั้นอีกครั้ง · ไม่แทรกกลางเที่ยวบิน */
  const l = x.from.points, live = l.some(y => u.rest.includes(y)), cnt = (a, y) => a.filter(z => stPtKey(z) === stPtKey(y)).length;
  /* ใบเดิมตัวจริง · แผนถูกแทนด้วยชุดที่ซิงก์มา = เทียบชื่อ เอาใบที่ใกล้ตำแหน่งเดิม (ชื่อซ้ำที่หายไปบางใบ = ไม่รู้ว่าใบไหน ข้ามไปใช้ใบถัดออกไป) */
  const where = (y, n) => { if (live || !y) return l.indexOf(y); if (cnt(u.rest, y) !== cnt(l, y)) return -1; let k = -1; l.forEach((z, i) => { if (stPtKey(z) === stPtKey(y) && (k < 0 || Math.abs(i - n) < Math.abs(k - n))) k = i; }); return k; };
  let k = -1, n = -1; for (let i = u.i - 1; i >= 0 && k < 0; i--) k = where(u.rest[i], i); if (k < 0) for (let i = u.i; i < u.rest.length && n < 0; i++) n = where(u.rest[i], i);
  let at = k >= 0 ? k + 1 : n >= 0 ? n : Math.min(u.i, l.length);
  if (u.cut && k >= 0 && l[k].kind === "air") { if (l[k].leg === "flight") rpSplit(x.from, k); else at = k; }   // ขาลงถูกลบไปแล้ว = ก่อนขึ้นเครื่องที่สนามบินนั้น
  while (l[at] && l[at].leg === "flight") at++;
  l.splice(at, 0, q);
}
function mvdSee(day, pi) {
  cur = S.days.indexOf(day); editing = false; if (view !== "days") show("days"); renderChips(); renderDays();
  const x = sequence(day).find(q => q._pi === pi), el = x && document.getElementById("stop-" + x.no); if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1400);
}
/* แตะเบิ้ล: ครั้งที่สองไม่โดนอะไรในหน้าที่เพิ่งโผล่ (ดักก่อนถึงปุ่ม เพราะหน้ายืนยันฟังที่ตัวปุ่มเอง) · เพิ่งย้ายเสร็จ = ไม่โดนทั้งแถบ "เลิกทำ" และการ์ดข้างหลัง */
["mousedown", "click"].forEach(ev => document.addEventListener(ev, e => { const t = Date.now() - MVD_AT; if (t >= 0 && t < 350 && (MVD_ALL || (e.target.closest && e.target.closest("#dlg")))) { e.stopImmediatePropagation(); e.preventDefault(); } }, true));   // mousedown = ช่องพิมพ์ข้างหลังไม่ถูกโฟกัส
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-mday],[data-mvday],[data-mvat],[data-mvsee],[data-mvundo],[data-mvrsv]"); if (!b) return;
  if (b.dataset.mday !== undefined) { const li = b.closest("dialog.sheet") && LAST_SHEET >= 0 ? LAST_SHEET : -1; return mvdOpen(+b.dataset.mday, li >= 0 ? () => openSheet(li) : null); }
  if (b.dataset.mvday !== undefined) return mvdPick(+b.dataset.mvday);
  if (b.dataset.mvat !== undefined) return void mvdDo(+b.dataset.mvdi, +b.dataset.mvat);
  if (b.dataset.mvrsv) { $("#dlg").close(); return show("rsv"); }
  const u = MVD_UNDO, x = mvdFind(u); if (!x) { mvdBarOff(); return toast("แผนเพิ่งเปลี่ยน ลองใหม่อีกครั้ง"); }
  if (b.dataset.mvsee) { mvdBar(x.to); return mvdSee(x.to, x.j); }   // แถบยังอยู่ ดูแล้วเปลี่ยนใจกดเลิกทำต่อได้
  mvdBarOff();
  if (!x.from) return toast("วันเดิมถูกลบไปแล้ว ย้ายกลับไม่ได้");
  mvdBack(u, x); MVD_UNDO = null; mvdPaint(); toast("ย้ายกลับวันเดิมแล้ว");
});
