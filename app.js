/* state และหลายทริปอยู่ใน trips.js (S = ข้อมูลของทริปที่เปิดอยู่) */
const $ = s => document.querySelector(s);
/* หน้าแผนแบบไทม์ไลน์เป็นค่าเริ่มต้น · กลับแบบการ์ดด้วย ?ui=card เปิดไทม์ไลน์อีกครั้งด้วย ?ui=tl (จำไว้ในเครื่อง) */
try { const ui = new URLSearchParams(location.search).get("ui"); if (ui) localStorage.setItem("cd-ui", ui === "tl" ? "tl" : "card"); document.documentElement.classList.toggle("ui-tl", localStorage.getItem("cd-ui") !== "card"); } catch (e) { }
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function toast(t) { document.querySelectorAll(".toast").forEach(x => x.remove()); const d = document.createElement("div"); d.className = "toast"; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); }
function copy(t, msg) {
  const done = () => toast(msg || "คัดลอกแล้ว");
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => fallbackCopy(t, done));
  else fallbackCopy(t, done);
}
function fallbackCopy(t, done) { const a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); done(); } catch (e) { toast("คัดลอกไม่ได้"); } a.remove(); }

/* ===== helpers ===== */
const IC = {
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
  nav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11 21 3l-8 18-2-8z"/></svg>',
  g: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/></svg>',
  cp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>'
};
function km(a, b) {
  const R = 6371, t = Math.PI / 180, dLat = (b[1] - a[1]) * t, dLng = (b[0] - a[0]) * t;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * t) * Math.cos(b[1] * t) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
/* v115: กันสถานที่ผิดเมือง: ระยะ (กม.) ไกลสุดจากจุดจริงอื่น ๆ ของวันนั้น (ไม่นับเที่ยวบิน/สนามบิน) ถ้าไกลเกิน 100 กม. */
const FAR_KM = 100;
function farKmOf(day, ll) {
  if (!ll || !day) return 0; let m = 0;
  for (const q of day.points) if (q.ll && q.kind !== "air" && q.leg !== "flight") m = Math.max(m, km(ll, q.ll));
  return m > FAR_KM ? Math.round(m) : 0;
}
const askFarOk = async (day, ll) => { const d = farKmOf(day, ll); return !d || askYes("สถานที่นี้อยู่ห่างจุดอื่นของวันนี้ประมาณ " + d.toLocaleString("en-US") + " กม. อาจเป็นคนละเมือง เพิ่มจริงไหม?", "เพิ่มเลย", "ยกเลิก"); };
const farBadgeHTML = (p, prev) => { if ((p.kind || "stop") !== "stop" || !p.ll || !prev || !prev.ll || prev.kind === "air" || prev.leg === "flight") return ""; const d = km(p.ll, prev.ll); return d > FAR_KM ? `<span class="far-warn" role="note">⚠️ ไกลจากจุดก่อนหน้า ~${Math.round(d).toLocaleString("en-US")} กม. ตรวจว่าเมืองถูกไหม</span>` : ""; };
const fmtKm = d => d < 1 ? "~" + Math.max(10, Math.round(d * 100) * 10) + " ม." : "~" + (d < 10 ? d.toFixed(1) : Math.round(d)) + " กม.";
const TAG = { eat: "กิน", shop: "ช้อป", see: "เที่ยว", cafe: "คาเฟ่" };
const TAGI = { eat: "🍜", shop: "🛍️", see: "⛩️", cafe: "☕" };
/* v164: หมุดที่แอปปักให้เองจากชื่อ ("name" ชื่อตรงในแผนที่ · "area" แค่ย่านใกล้เคียง) · ยังไม่ยืนยัน = ปุ่มนำทางค้นจากชื่อเหมือนเดิม ไม่พาไปที่หมุดประมาณ */
const pinKind = p => p && p.ll && Array.isArray(p.llAuto) && p.llAuto[0] === p.ll[0] && p.llAuto[1] === p.ll[1] ? p.llAuto[2] || "" : "";
const pinSure = p => !!p.ll && ["", "crowd2"].includes(pinKind(p));   // "stn2" = ยืนยันสถานีแล้ว แต่ให้ Amap ค้นทางออก แม่นกว่ากลางสถานี
const pinZh = p => /^stn/.test(pinKind(p)) && p.llAuto[3] ? p.llAuto[3] : p.zh;   // จุดขึ้นรถที่ใบจองเขียนเป็นไทย = ใช้ชื่อสถานี+ทางออกภาษาจีน   // คนปักเอง ที่เที่ยวในแอป หรือผู้ใช้หลายคนปักตรงกัน = ใช้พิกัดนำทางได้
const pinSoft = p => ["area", "shop", "crowd", "stn"].includes(pinKind(p));
const pinBare = (p, only) => { const k = pinKind(p); return p.ll && !pinSure(p) && (!only || k === only) ? Object.assign({}, p, { ll: null, zh: pinZh(p) }) : p; };
/* ส่งหมุดออกนอกแอป (เปิดทั้งวันใน Amap / แชร์วันนี้): หมุดที่ยังไม่แน่ต้องบอกในชื่อ ไม่ให้คนรับเข้าใจว่าตรง */
const pinOut = l => l.map(p => pinKind(p) === "stn2" ? Object.assign({}, p, { zh: pinZh(p) }) : pinSoft(p) ? Object.assign({}, p, { zh: pinZh(p) + "(大概位置)" }) : p);
const amapOpen = p => NAV.pin(pinBare(p), placeCountry(p));   // จีน = หมุด Amap (เหมือนเดิม) · ประเทศอื่น = Google Maps
const googleOpen = p => pinSure(p) ? GEO.googleUrl(p.ll) : "https://www.google.com/maps/search/?api=1&query=" + enc(pinZh(p));
const navPt = p => /^(?:area|stn)/.test(pinKind(p)) ? pinBare(p) : p;   // หมุดกลางสถานี/ย่าน ไม่ใช้เป็นจุดหมายจริง
const navMode = (a, b, mode) => NAV.route(a && navPt(a), navPt(b), mode, placeCountry(b));

/* สนามบินที่อยู่ไกลจากที่พัก/เมืองของวันเกิน 200 กม. = อีกฝั่งของเที่ยวบิน */
function farAir(day, air, from) {
  if (!air || !air.ll) return false;
  const c = CITIES[day.city || cityOf(activeTrip())], ref = (from && from.ll) || (c && GEO.wgs2gcj(c.center));
  return !!ref && km(ref, air.ll) > 200;
}
const flewOut = day => { const z = day.points[day.points.length - 1]; return !!z && z.kind === "air" && z.leg === "flight"; };
/* วันบินมาถึง: ไม่ได้เริ่มวันจากที่พัก · วันบินกลับ: ไม่ได้จบวันที่ที่พัก (ข้อมูลที่พักยังเก็บอยู่ครบ ลบเที่ยวบินแล้วกลับมาเอง) */
function dayEnds(day) {
  const [a, b] = day.points, z = day.points[day.points.length - 1];
  const flyIn = !!a && a.kind === "air" && !!b && b.kind === "air" && b.leg === "flight";
  return {
    start: flyIn && day.start && farAir(day, a, day.start) ? null : day.start,
    end: day.end && flewOut(day) && farAir(day, z, day.end) ? null : day.end
  };
}
/* จุดที่เพิ่มใหม่ในวันบินกลับต้องอยู่ก่อนไปสนามบิน ไม่ใช่ต่อท้ายหลังบินออกไปแล้ว */
function dayAddPoint(day, item) {
  const p = day.points; let at = p.length;
  /* วันบินหลายเที่ยว: ที่เที่ยวใกล้สนามบินที่เพิ่งลง (ไม่ใช่ปลายทางสุดท้าย) = อยู่ระหว่างสองเที่ยวบิน */
  if (item.ll && p.length && p[at - 1].kind === "air" && p[at - 1].ll && km(p[at - 1].ll, item.ll) > 100) {
    let k = -1; p.forEach((q, i) => { if (i < at - 1 && q.kind === "air" && q.leg === "flight" && q.ll && km(q.ll, item.ll) <= 100) k = i; });
    if (k >= 0) { if (p[k + 1] && p[k + 1].leg === "flight" && typeof rpSplit === "function") rpSplit(day, k); do k++; while (k < p.length && p[k].kind !== "air"); p.splice(k, 0, item); return; }
  }
  if (item.ll && p.length && p[at - 1].kind === "air" && p[at - 1].leg === "flight" && p[at - 1].ll && km(p[at - 1].ll, item.ll) <= 100) return void p.push(item);   // ที่เที่ยวในเมืองที่เพิ่งลง = หลังเครื่องลง
  if (flewOut(day) && farAir(day, p[at - 1])) while (at > 0 && p[at - 1].kind === "air") at--;
  p.splice(at, 0, item);
}

function sequence(day) {
  const s = [], e = dayEnds(day);
  if (e.start) s.push(Object.assign({}, e.start, { leg: undefined, legText: undefined, _ho: "start" }));   // _ho = ช่องที่พักของวัน (ปุ่มปักหมุดที่พักใช้)
  day.points.forEach((p, idx) => s.push(Object.assign({ kind: "stop" }, p, { _pi: idx })));   // _pi = ลำดับจริงใน day.points (การ์ดสนามบินใช้เอาออก/เปลี่ยน)
  if (e.end) s.push(Object.assign({}, e.end, { _ho: "end" }));
  let n = 0; s.forEach(p => { if (p.kind === "stop") p.no = ++n; });
  return s;
}

/* ===== ไอคอนคน "ตามแผน ตอนนี้อยู่ที่ไหน" =====
   จุดที่ติ๊ก "ไปแล้ว" ล่าสุด (ตามเวลาที่ติ๊ก · ข้อมูลเก่าที่เก็บเป็น true ใช้จุดท้ายสุดตามลำดับ) ยังไม่ติ๊ก = จุดเริ่มต้นของวัน */
function hereOf(day, seq) {
  let p = null, at = 0;
  seq.forEach(q => { if (q.kind !== "stop" || !q.ll) return; const v = S.done && S.done[day.id + "|" + q.zh]; if (v && +v >= at) { p = q; at = +v; } });
  const ticked = !!p;
  if (!p) p = day.start && day.start.ll && seq[0] && seq[0].kind !== "air" ? seq[0] : seq.find(q => q.kind === "stop" && q.ll) || seq.find(q => q.ll);
  if (!p) return null;
  const name = String(p.name).split(" · ")[0];
  return { p, id: p.kind === "stop" ? "stop-" + p.no : "", label: ticked ? `ตามแผน: อยู่ที่จุดที่ ${p.no} ${name}` : `ตามแผน: จุดเริ่มต้นของวัน ${name}` };
}
/* ช่วงถัดไปจากจุดที่อยู่เดินทางด้วยอะไร: ขับรถ = หมุดเป็นรูปรถ ไม่ใช่คนเดิน */
function hereMode(day, seq) { const h = hereOf(day, seq), i = h ? seq.indexOf(h.p) : -1, n = i >= 0 ? seq[i + 1] : null, e = n ? legEstimate(h.p, n) : null; return e ? e.mode : ""; }
const CAR_PATH = '<path fill="currentColor" d="M5.2 11 6.7 6.6A2.4 2.4 0 0 1 9 5h6a2.4 2.4 0 0 1 2.3 1.6L18.8 11A2.2 2.2 0 0 1 20.5 13.100v4.400a1 1 0 0 1-1 1h-1.300a1 1 0 0 1-1-1v-.8H6.800v.8a1 1 0 0 1-1 1H4.500a1 1 0 0 1-1-1v-4.400A2.2 2.2 0 0 1 5.200 11Zm2.200-.2h9.200l-1.100-3.300a.6.6 0 0 0-.6-.4H9.100a.6.6 0 0 0-.6.4L7.400 10.800Zm-.2 4.200a1.150 1.150 0 1 0 0-2.300 1.150 1.150 0 0 0 0 2.300Zm9.600 0a1.150 1.150 0 1 0 0-2.300 1.150 1.150 0 0 0 0 2.300Z"/>', carIcon = () => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${CAR_PATH}</svg>`;
/* แตะไอคอนคน = เลื่อนไปการ์ดของจุดนั้น (จุดเริ่มต้นที่ไม่ใช่จุดเที่ยว = การ์ดใบแรก) */
function goHere(id) {
  const el = id ? document.getElementById(id) : document.querySelector("#v-days .list > .stop");
  if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1400); }
}
const onHere = e => { const h = e.target.closest && e.target.closest("[data-here]"); if (h && !pickCb) goHere(h.dataset.here); };
document.addEventListener("click", onHere);
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("g[data-here]")) { e.preventDefault(); onHere(e); } });
/* แผนที่ไทม์ไลน์บนมือถือสูง 190px (ตรงกับ style.css บล็อก exp) */
const tlCompact = () => document.documentElement.classList.contains("ui-tl") && matchMedia("(max-width:640px)").matches;
/* ผัง SVG กว้าง 640 หน่วย: คืนจำนวนหน่วยต่อ 1px บนจอ เพื่อให้ไอคอนมีขนาดเท่าบนแผนที่ถนน */
const svgUnit = () => 640 / (Math.min(640, document.documentElement.clientWidth || 375) - 58);
function hereSVG(x, y, h, side) {   // ไอคอนอยู่ข้างจุด (side = ด้านที่ไม่มีป้ายชื่อ) ถ้าด้านนั้นล้นผังจะขึ้นไปอยู่ด้านบน · พื้นที่แตะ 44×44px
  const u = svgUnit(), fits = { left: x - 52 * u >= 0, right: x + 52 * u <= 640 };
  let s = side || (fits.right ? "right" : "left");
  if (s !== "up" && !fits[s]) s = "up";
  const f = s === "left" ? -1 : 1, up = s === "up", cx = up ? 0 : 28 * f, cy = up ? -28 : 0;
  const box = up ? 'x="-22" y="-52"' : `x="${f > 0 ? 8 : -52}" y="-22"`;
  const tail = up ? "M-6,-15 L0,-8 L6,-15 Z" : `M${15 * f},-6 L${8 * f},0 L${15 * f},6 Z`;
  return `<g class="here-svg" data-here="${h.id}" role="button" tabindex="0" aria-label="${esc(h.label)}" transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${u.toFixed(3)})"><rect ${box} width="44" height="44" fill="transparent"/><path class="here-tail" d="${tail}"/><circle class="here-c" cx="${cx}" cy="${cy}" r="15"/><g transform="translate(${cx - 9},${cy - 9}) scale(.75)">${h.mode === "car" ? CAR_PATH : PERSON_PATH}</g></g>`;
}

/* ===== map (SVG ออฟไลน์) ===== */
/* ov = มีแถบสรุป (บน) และการ์ดลำดับจุด (ล่าง) ลอยทับ จึงเว้นที่บน-ล่างให้หมุดไม่ถูกบัง */
function drawMap(day, seq, ov) {
  const cmp = ov && tlCompact(), u = svgUnit();   // cmp = ไทม์ไลน์มือถือ: ผังต้องพอดีความสูง 190px
  const W = 640, P = 56, H = cmp ? Math.round(190 * u) : ov ? 640 : 480, PT = ov ? Math.round(66 * u) : P, PB = cmp ? Math.round(22 * u) : ov ? 176 : P;
  const extras = (day.extra || []).filter(p => p.ll).map(p => Object.assign({}, p));
  const all = seq.filter(p => p.ll).concat(extras);
  if (all.length < 1) return "";
  const lats = all.map(p => p.ll[1]), lngs = all.map(p => p.ll[0]);
  const latC = (Math.min(...lats) + Math.max(...lats)) / 2, kx = Math.cos(latC * Math.PI / 180);
  const minX = Math.min(...lngs) * kx, maxX = Math.max(...lngs) * kx, minY = -Math.max(...lats), maxY = -Math.min(...lats);
  const spanX = Math.max(maxX - minX, 1e-4), spanY = Math.max(maxY - minY, 1e-4);
  const s = Math.min((W - 2 * P) / spanX, (H - PT - PB) / spanY);
  const ox = (W - spanX * s) / 2, oy = PT + (H - PT - PB - spanY * s) / 2;
  const proj = ll => [ox + (ll[0] * kx - minX) * s, oy + (-ll[1] - minY) * s];
  const nodes = [];
  all.forEach(p => {
    const key = p.ll.join(",") + p.kind;
    let n = nodes.find(n => n.key === key);
    if (!n) { n = { key, p, xy: proj(p.ll) }; nodes.push(n); }
    p._n = n;
  });
  nodes.forEach((n, i) => {
    for (let it = 0; it < 40; it++) {
      let moved = false;
      for (let j = 0; j < i; j++) {
        const o = nodes[j].xy, dx = n.xy[0] - o[0], dy = n.xy[1] - o[1], d = Math.hypot(dx, dy);
        if (d < 27) { const a = d > .01 ? Math.atan2(dy, dx) : i * 1.7; n.xy = [o[0] + Math.cos(a) * 28, o[1] + Math.sin(a) * 28]; moved = true; }
      }
      if (!moved) break;
    }
    n.xy = [Math.min(W - 22, Math.max(22, n.xy[0])), Math.min(H - Math.max(16, PB - 30), Math.max(PT - 30, n.xy[1]))];
  });
  const placed = seq.filter(p => p._n);
  let halo = "", line = "";
  for (let i = 1; i < placed.length; i++) {
    const a = placed[i - 1]._n.xy, b = placed[i]._n.xy;
    if (a[0] === b[0] && a[1] === b[1]) continue;
    const fl = placed[i].leg === "flight", dr = placed[i].leg === "drive";
    let d;
    if (fl || dr) {
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], k = fl ? .22 : .1;
      d = `M${a[0].toFixed(1)},${a[1].toFixed(1)} Q${(mx - dy * k).toFixed(1)},${(my + dx * k).toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`;
    } else d = `M${a[0].toFixed(1)},${a[1].toFixed(1)} L${b[0].toFixed(1)},${b[1].toFixed(1)}`;
    const col = fl ? "var(--sky)" : day.c;
    halo += `<path d="${d}" fill="none" stroke="var(--halo)" stroke-width="7" stroke-linecap="round" opacity=".7"/>`;
    line += `<path d="${d}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round" opacity=".35"/><path class="route-anim" d="${d}" fill="none" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`;
  }
  let m = "";
  nodes.forEach(n => {
    const p = n.p, [x, y] = n.xy, X = x.toFixed(1), Y = y.toFixed(1);
    if (p.kind === "hotel") m += `<g><rect x="${(x - 12).toFixed(1)}" y="${(y - 12).toFixed(1)}" width="24" height="24" rx="7" fill="var(--jade)" stroke="var(--halo)" stroke-width="2.5"/><text class="m-num" x="${X}" y="${(y + 4).toFixed(1)}" text-anchor="middle">H</text></g>`;
    else if (p.kind === "air") m += `<g><rect x="${(x - 21).toFixed(1)}" y="${(y - 12).toFixed(1)}" width="42" height="24" rx="7" fill="var(--sky)" stroke="var(--halo)" stroke-width="2.5"/><text class="m-num" x="${X}" y="${(y + 4).toFixed(1)}" text-anchor="middle">${esc(p.code)}</text></g>`;
    else if (p.kind === "extra") m += `<g><circle cx="${X}" cy="${Y}" r="11" fill="var(--map)" stroke="var(--muted)" stroke-width="2" stroke-dasharray="3 2"/><text class="m-num" x="${X}" y="${(y + 4).toFixed(1)}" text-anchor="middle" style="fill:var(--muted)">+</text></g>`;
    else m += `<g class="mk" data-no="${p.no}"><circle cx="${X}" cy="${Y}" r="18" fill="transparent"/><circle cx="${X}" cy="${Y}" r="13" fill="${day.c}" stroke="var(--halo)" stroke-width="2.5"/><text class="m-num" x="${X}" y="${(y + 4).toFixed(1)}" text-anchor="middle">${p.no}</text>${S.done && S.done[day.id + "|" + p.zh] ? `<circle cx="${(x + 11).toFixed(1)}" cy="${(y + 11).toFixed(1)}" r="8" fill="var(--jade)" stroke="var(--halo)" stroke-width="1.5"/><path d="M${(x + 7).toFixed(1)},${(y + 11).toFixed(1)} l3,3 l5,-6" fill="none" stroke="var(--pin-ring)" stroke-width="2"/>` : ""}</g>`;
  });
  let labs = "";
  if (nodes.length <= 6) nodes.forEach(n => {
    const p = n.p, [x, y] = n.xy;
    if (nodes.some(o => o !== n && Math.hypot(o.xy[0] - x, o.xy[1] - y) < 64)) return;
    const name = p.kind === "air" ? p.name : String(p.name).split(" · ")[0];
    const right = x < W * .6, dx = p.kind === "air" ? 27 : 19;
    n.lab = right ? "right" : "left";
    labs += `<text class="m-lab" x="${(right ? x + dx : x - dx).toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="${right ? "start" : "end"}">${esc(name)}</text>`;
  });
  const h = hereOf(day, seq); if (h) h.mode = hereMode(day, seq);
  const here = h && h.p._n ? hereSVG(h.p._n.xy[0], h.p._n.xy[1], h, { right: "left", left: "right" }[h.p._n.lab]) : "";
  const kmPerPx = km([minX / kx, -maxY], [(minX + 100 / s) / kx, -maxY]) / 100;
  const nice = [.1, .2, .5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
  const bk = nice.filter(v => v / kmPerPx <= 130).pop() || .1, bp = bk / kmPerPx;
  const scale = `<g transform="translate(${(W - bp - 20).toFixed(1)},${ov ? 86 : H - 30})"><rect x="-8" y="-16" width="${(bp + 16).toFixed(1)}" height="28" rx="8" fill="var(--surface)" opacity=".9"/><path d="M0,0 v6 h${bp.toFixed(1)} v-6" fill="none" stroke="var(--fg)" stroke-width="1.6"/><text class="m-grid" x="${(bp / 2).toFixed(1)}" y="-4" text-anchor="middle" style="fill:var(--fg);opacity:1">${bk < 1 ? bk * 1000 + " ม." : bk + " กม."}</text></g>`;
  const north = `<g transform="translate(${ov ? W - 30 : 30},34)"><circle r="16" fill="var(--surface)" opacity=".9"/><path d="M0,-10 L5,5 L0,2 L-5,5 Z" fill="var(--fg)"/></g>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="แผนที่เส้นทาง ${esc(day.date)}"><defs><radialGradient id="bg-${day.id}" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="var(--map)"/><stop offset="1" stop-color="var(--map-2)"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#bg-${day.id})"/>${halo}${line}${m}${labs}${here}${north}${scale}</svg>`;
}

/* ===== views ===== */
let cur = 0, view = "days", editing = false;
const pad = n => n;

function renderHero() {
  const t = activeTrip(), di = tripDayIndex(), n = S.days.length;
  $("#hero-title").textContent = t.name; { const mb = document.getElementById("mb-title"); if (mb) mb.textContent = t.name; }

  $("#hero-sub").textContent = di < 0 ? `อีก ${-di} วันก่อนออกเดินทาง` : di < n ? `วันนี้คือ DAY ${di + 1} · ${S.days[di].title}` : "ทริปจบแล้ว ขอบคุณที่ใช้ด้วยกัน";
  const stops = S.days.reduce((a, d) => a + d.points.length, 0), hotels = tripHotels().length;
  /* ส่วนหัวบรรทัดเดียว: วันที่ · n วัน · n จุดเที่ยว (ตัดชิปสถิติเดิมออก ประหยัดความสูง) */
  const cdTxt = di < 0 ? `อีก ${-di} วัน` : di < n ? `วันนี้ DAY ${di + 1}` : "ทริปจบแล้ว";
  $("#hero-kicker").innerHTML = `<span>${esc(rangeText(t.start, n))}</span><i>·</i><b>${n}</b> <span>วัน</span><i>·</i><span class="kc">${cdTxt}</span>${t.sample ? `<i>·</i><span>ตัวอย่าง</span>` : ""}`;
  $("#stats").innerHTML = "";
}
/* แถบเลื่อนแนวนอน (แท็บหมวด/ชิปวัน): เลื่อนอันที่เลือกมากลาง และขอบขวาจางเมื่อยังมีให้เลื่อนต่อ (ไม่เปลี่ยนชุดปุ่ม) */
const railHint = el => { el.classList.toggle("lm", el.scrollLeft > 4); el.classList.toggle("more", el.scrollWidth > el.clientWidth + 2 && el.scrollLeft + el.clientWidth < el.scrollWidth - 4); };
const railCenter = (el, on) => { if (!el || !on) return; const a = on.getBoundingClientRect(), b = el.getBoundingClientRect(); if (b.width) el.scrollLeft += (a.left + a.width / 2) - (b.left + b.width / 2); railHint(el); };
document.addEventListener("scroll", e => { const t = e.target; if (t && t.id && (t.id === "chips" || t.id === "subnav")) railHint(t); }, true);
function renderChips() {
  const ro = typeof stReadOnly === "function" && stReadOnly();
  $("#chips").innerHTML = S.days.map((d, i) => `<button class="chip ${i === cur ? "on" : ""}" data-i="${i}" style="--c:${d.c}"><span class="d">${esc(d.short)}${(w => w ? ` <small class="cw">${w}</small>` : "")(typeof wxIcon === "function" ? wxIcon(i) : "")}</span><span class="t">${esc(d.title)}</span></button>`).join("") + (ro ? "" : `<button class="chip add" data-addday="1" aria-label="เพิ่มวัน"><span class="d">＋</span><span class="t">เพิ่มวัน</span></button>`);
  railCenter($("#chips"), $("#chips .on"));
}

const DAYTXT_OPEN = new Set();   // ข้อความวันที่กางอยู่ (เฉพาะรอบนี้ ไม่บันทึก)
function dayTextHTML(day) {
  const t = [day.date, day.sum].filter(Boolean).join(" · "), long = t.length > 64, open = DAYTXT_OPEN.has(day.id);
  return `<p class="dh-p${long && !open ? " clamp" : ""}">${esc(t)}</p>${long ? `<button class="dh-more" type="button" data-dhmore="${esc(day.id)}" aria-expanded="${open}">${open ? "ย่อ" : "ดูเพิ่ม"}</button>` : ""}`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-dhmore]"); if (!b) return;
  const k = b.dataset.dhmore; if (DAYTXT_OPEN.has(k)) DAYTXT_OPEN.delete(k); else DAYTXT_OPEN.add(k);
  const y = scrollY; renderDays(); scrollTo(0, y);
});
const OPEN_CARDS = new Set();   // การ์ดที่กางรายละเอียดอยู่ (เฉพาะรอบนี้ ไม่บันทึก)
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-opencard]"); if (!b) return;
  const k = b.dataset.opencard; if (OPEN_CARDS.has(k)) OPEN_CARDS.delete(k); else OPEN_CARDS.add(k);
  const y = scrollY; renderDays(); scrollTo(0, y);
});
/* v164: ชื่อหลัก · ชื่อจีน · ชื่ออังกฤษ อย่างละบรรทัด ไม่พิมพ์ซ้ำ (ชื่อหลักเป็นจีนอยู่แล้ว = บรรทัดรองเป็นอังกฤษ) */
function cardNames(p) {
  const [head, ...rs] = String(p.name).split(" · "), rest = rs.join(" · "), en = p.kind === "air" ? "" : enOf(p), shown = (x, ...o) => o.some(y => y && String(y).trim().toLowerCase() === String(x).trim().toLowerCase());
  return { head, rest, en, shown, sub: shown(p.zh || "", head) ? rest || (p.en && !shown(p.en, head) ? p.en : "") : p.zh };
}
/* v171: ค้นหาใบจองที่พักที่ตรงกับการ์ดโรงแรม + แสดงวันเข้า-ออก เลขใบจอง ปุ่มคัดลอก โชว์คนขับตัวใหญ่ */
function stayNights(a, b) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a || "") || !/^\d{4}-\d{2}-\d{2}$/.test(b || "") || b <= a) return 0;
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8))) / 864e5);
}
function hotelRsvOf(p) {
  if (!p || p.kind !== "hotel" || typeof rsvLoad !== "function") return null;
  const list = rsvLoad().filter(r => r && r.type === "hotel" && r.status !== "cancel");
  if (!list.length) return null;
  if (p.rsv) { const hit = list.find(r => r.id === p.rsv); if (hit) return hit; }
  const norm = s => String(s || "").trim().toLowerCase(), ks = new Set([p.zh, p.name, String(p.name || "").replace(/\s*\([^)]*\)\s*$/, "")].map(norm).filter(Boolean));
  return list.find(r => [r.nameZh, r.title, r.nameEn, r.nameTh].map(norm).some(x => x && ks.has(x))) || null;
}
const hoSafeTel = s => {
  const t = String(s || "").trim();
  if (!/^\+?[0-9()\-. ]{3,30}$/.test(t) || t.lastIndexOf("+") > 0) return "";
  const d = t.replace(/\D/g, "");
  return d.length >= 3 && d.length <= 20 ? (t[0] === "+" ? "+" : "") + d : "";
};
function hotelStayRange(it) {
  if (!it) return "";
  const dLab = s => typeof rsvDateLabel === "function" ? rsvDateLabel(s) : s;
  const ci = [it.date ? dLab(it.date) : "", it.time || ""].filter(Boolean).join(" ");
  const co = [it.endDate ? dLab(it.endDate) : "", it.endTime || ""].filter(Boolean).join(" ");
  const n = stayNights(it.date, it.endDate);
  if (!ci && !co) return "";
  return [ci, co].filter(Boolean).join(" → ") + (n > 0 ? " · " + n + " คืน" : "");
}
function hotelCardInfoHTML(p, it) {
  const ro = typeof stReadOnly === "function" && stReadOnly();
  const zh = (it && it.nameZh) || p.zh || (it && it.title) || p.name || "";
  const nm = (it && (it.nameTh || it.title || it.nameEn)) || p.name || "ที่พัก";
  const addr = (it && it.address) || "";
  if (!it) {
    return `<div class="ho-info"><div class="ho-acts">${zh ? `<button type="button" class="btn sm" data-show-zh="${esc(zh)}" data-show-n="${esc(nm)}" data-show-addr="">🗣️ โชว์คนขับตัวใหญ่</button>` : ""}${!ro && typeof rsvForm === "function" ? `<button type="button" class="btn sm" data-ho-add="${esc(p.name || "")}" data-ho-zh="${esc(p.zh || "")}">➕ ใส่เลขใบจอง</button>` : ""}</div></div>`;
  }
  const stay = hotelStayRange(it), dLab = s => typeof rsvDateLabel === "function" ? rsvDateLabel(s) : s;
  const row = (l, v) => v ? `<div class="ho-row"><span>${l}</span><b>${v}</b></div>` : "";
  const codeRow = it.code
    ? `<div class="ho-code"><span>เลขใบจอง</span><b>${esc(it.code)}</b><button type="button" class="btn sm ho-cp" data-copy="${esc(it.code)}" aria-label="คัดลอกเลขใบจอง">📋 คัดลอก</button></div>`
    : `<div class="ho-row"><span>เลขใบจอง</span><span class="mut">ยังไม่ใส่เลขใบจอง</span></div>`;
  const tel = hoSafeTel(it.phone);
  return `<div class="ho-info">
    ${stay ? `<div class="ho-row"><span>🗓️ เข้าพัก</span><b>${esc(stay)}</b></div>` : ""}
    ${codeRow}
    ${row("ที่อยู่", it.address ? esc(it.address) : "")}
    ${row("โทรศัพท์", tel ? `<a href="tel:${esc(tel)}" style="text-decoration:underline">${esc(it.phone)}</a>` : "")}
    ${row("ราคา", it.price ? esc(it.price) : "")}
    ${row("ยกเลิกฟรีถึง", it.freeCancel ? esc(dLab(it.freeCancel)) : "")}
    ${row("ของใคร", it.who ? esc(it.who) : "")}
    ${row("โน้ต", it.note ? esc(it.note) : "")}
    <div class="ho-acts">
      ${zh ? `<button type="button" class="btn sm" data-show-zh="${esc(zh)}" data-show-n="${esc(nm)}" data-show-addr="${esc(addr)}">🗣️ โชว์คนขับตัวใหญ่</button>` : ""}
      ${tel ? `<a class="btn sm" href="tel:${esc(tel)}">📞 โทร</a>` : ""}
      <button type="button" class="btn sm" data-rv-copy="${esc(it.id)}">📋 คัดลอกใบจอง</button>
      ${ro ? "" : `<button type="button" class="btn sm" data-rv-edit="${esc(it.id)}">✏️ แก้ไข</button>`}
    </div>
  </div>`;
}
function stopHTML(p, prev, i, total, isExtra) {
  const k = p.kind || "stop";
  const badge = k === "hotel" ? "H" : k === "air" ? esc(p.code) : k === "extra" ? "+" : p.no;
  const cls = k === "hotel" ? "hotel" : k === "air" ? "air" : k === "extra" ? "extra" : "";
  const tag = p.tag ? `<span class="tag ${p.tag}">${TAGI[p.tag] || ""} ${TAG[p.tag]}</span>` : k === "hotel" ? `<span class="tag">ที่พัก</span>` : "";
  /* การ์ดแบบย่อ: เห็นแค่ชื่อ เวลา และปุ่ม แตะชื่อเพื่อดูรายละเอียด (คำอธิบาย สถานีใกล้ ชื่ออังกฤษ เลขใบจอง) */
  const openKey = S.days[cur].id + "|" + (p.zh || p.name) + "|" + k, open = OPEN_CARDS.has(openKey);
  const hRsv = k === "hotel" ? hotelRsvOf(p) : null;
  const metro = k !== "air" && open ? M().hintHTML(p) : "";
  let acts = "", more = "";
  if (k !== "air" || p.code === "CTU") {
    SHEETS.push({ p, prev, i, k, isExtra });
    acts = `<a class="btn go" href="${esc(goUrl(p, isExtra ? null : prev))}" target="_blank" rel="noopener" aria-label="พาไปเลย"><span class="gi" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg></span><span>พาไปเลย</span></a><button class="btn more-btn" data-sheet="${SHEETS.length - 1}" aria-label="ตัวเลือกเพิ่มเติม">⋯</button>`;
  }
  else if (k === "air" && !isExtra) {
    SHEETS.push({ p, prev, i, k, isExtra });
    acts = `<button class="btn more-btn" data-sheet="${SHEETS.length - 1}" aria-label="ตัวเลือกสนามบิน">⋯</button>`;
  }
  const dk = S.days[cur].id + "|" + p.zh, isDone = k === "stop" && S.done && S.done[dk];
  let ed = "";
  if (editing && !isExtra && k === "stop") {
    ed = `<div class="edit-row"><button class="btn sm" data-mv="-1" data-i="${i}" ${i === 0 ? "disabled" : ""}>↑</button><button class="btn sm" data-mv="1" data-i="${i}" ${i === total - 1 ? "disabled" : ""}>↓</button>${S.days.length > 1 && typeof mvdOpen === "function" ? `<button class="btn sm" data-mday="${i}">ย้ายวัน</button>` : ""}<button class="btn sm ghost" data-del="${i}">ลบ</button></div>`;
  }
  const ro = typeof stReadOnly === "function" && stReadOnly();
  if (isExtra && !ro) ed = `<div class="edit-row"><button class="btn sm primary" data-addx="${i}">+ เพิ่มเข้าแผนวันนี้</button></div>`;
  const bdg = k === "stop" ? `<button class="badge ${isDone ? "done" : ""}" data-done="${esc(dk)}" aria-label="ไปแล้ว" aria-pressed="${!!isDone}">${isDone ? "✓" : badge}</button>` : `<span class="badge ${cls}">${badge}</span>`;
  const drag = !ro && k === "stop" && !isExtra && total > 1 ? `<span class="drag" aria-hidden="true" title="ลากเพื่อสลับลำดับ">⠿</span>` : "";
  const { head, sub, rest, en, shown } = cardNames(p);
  const descOut = k === "air" ? airDesc(p.desc) : (k === "hotel" && hRsv ? "" : p.desc);
  return `<li class="stop ${isDone ? "is-done" : ""}${open ? " is-open" : ""}" id="${k === "stop" ? "stop-" + p.no : ""}" ${drag ? `data-pi="${i}"` : ""} style="--c:${S.days[cur].c}">${drag}${bdg}<div class="body"><div class="stop-head"><div class="head-l"><button class="top-row name-tog" type="button" data-opencard="${esc(openKey)}" aria-expanded="${open}"><span class="name">${esc(String(p.name).split(" · ")[0])}</span>${tag}<span class="tog-i" aria-hidden="true">${open ? "▴" : "▾"}</span></button>${sub ? `<div class="cn">${esc(sub)}</div>` : ""}${!open && hRsv && hRsv.code ? `<div class="ho-mini">🔖 ${esc(hRsv.code)}</div>` : ""}${open ? farBadgeHTML(p, prev) : ""}</div>${isExtra || typeof timeMiniHTML !== "function" ? "" : timeMiniHTML(p, p._t, i)}${acts ? `<div class="acts">${acts}</div>` : ""}</div>${open ? "" : farBadgeHTML(p, prev)}${ro ? "" : k === "stop" && !isExtra ? pinNoteHTML(p, i, open) : k === "hotel" && p._ho && typeof hoNoteHTML === "function" ? hoNoteHTML(p) : ""}${typeof seasonHTML === "function" ? seasonHTML(p, cur, S.days[cur].id) : ""}${p.ptNote ? `<div class="pt-note">📸 ${esc(p.ptNote)}</div>` : ""}${open ? `<div class="stop-more">${isExtra ? "" : timeChipHTML(p, p._t, i)}${rest && !shown(rest, head, sub) ? `<div class="en">${esc(rest)}</div>` : ""}${en && !shown(en, head, sub, rest) ? `<div class="en">${esc(en)}</div>` : ""}${descOut ? `<p class="desc">${esc(descOut)}</p>` : ""}${k === "hotel" ? hotelCardInfoHTML(p, hRsv) : ""}${typeof promoHTML === "function" ? promoHTML(p) : ""}${metro}${more ? `<div class="more">${more}</div>` : ""}</div>` : ""}${ed}</div></li>`;
}
/* คำอธิบายการ์ดสนามบิน: ตัดวลีเวลา (ออก/ถึง/ต่อเครื่อง HH:MM) ที่ซ้ำกับป้ายเวลาของการ์ดอยู่แล้ว เหลือแต่ข้อความอื่น เช่น ขามา/ขากลับ */
const airDesc = d => String(d || "").split(" · ").filter(x => x && !/^(?:ออก|ถึง|ต่อเครื่อง) \d{1,2}:\d{2}$/.test(x.trim())).join(" · ");
/* ===== แผ่นเมนู "⋯" ของการ์ดสถานที่ ===== */
let SHEETS = [];
/* วิธีเดินทางของช่วงที่จะไปถึงจุดนี้ (ที่ผู้ใช้เลือกหรืออัตโนมัติ) → โหมดของแอปนำทาง: ไกล/นอกเมือง = รถยนต์ ใกล้ = เดิน ที่เหลือ = ขนส่งสาธารณะ */
const legNavMode = (prev, p) => { const from = prev && !prev.ll && p._pl ? p._pl : prev, e = from ? legEstimate(from, p) : null; return e && (e.mode === "car" || e.mode === "walk") ? e.mode : "bus"; };
const goUrl = (p, prev) => pinSure(p) ? NAV.route(null, p, legNavMode(prev, p), placeCountry(p)) : amapOpen(p);
function openSheet(idx) {
  const s = SHEETS[idx]; if (!s) return; LAST_SHEET = idx;
  const { p, prev, i, k, isExtra } = s;
  /* เมนูแบบกลุ่ม: แต่ละกลุ่มเป็นปุ่มสี่เหลี่ยมเล็กเรียงกัน แทนรายการยาวทีละบรรทัด */
  const G = { nav: [], info: [], lang: [] };
  const A = (g, ic, txt, href) => G[g].push(`<a class="sh-tile" href="${esc(href)}" target="_blank" rel="noopener"><i>${ic}</i><span>${txt}</span></a>`);
  const B = (g, ic, txt, attr) => G[g].push(`<button class="sh-tile" type="button" ${attr}><i>${ic}</i><span>${txt}</span></button>`);
  let from = "";
  const pc = placeCountry(p), jp = pc !== "cn";   // นำทางตามประเทศของจุดปลายทาง
  A("nav", "📍", "หมุด " + navName(pc), amapOpen(p));
  if (prev && prev.ll && p.ll && prev.kind !== "air" && k !== "air" && km(prev.ll, p.ll) > .03) {
    from = prev.kind === "hotel" ? "ที่พัก" : "จุด " + (prev.no || "ก่อนหน้า");
    if (km(prev.ll, p.ll) < 1.5) A("nav", "🚶", "เดิน", navMode(prev, p, "walk"));
    A("nav", "🚇", jp ? "ขนส่ง<br>สาธารณะ" : "รถไฟฟ้า/บัส", navMode(prev, p, "bus"));
    A("nav", "🚗", "รถยนต์", navMode(prev, p, "car"));
  }
  if (p.ll && M().city) { PLAN.push({ p, prev }); B("nav", "🗺️", "สายรถไฟฟ้า<br>ในแอป", `data-mtplan="${PLAN.length - 1}"`); }
  if (p.ll && prev && prev.ll && k !== "air") B("nav", "🧭", "นำทางในแอป ⭐", `data-navin="${idx}"`);
  if (!jp) A("nav", "🌐", "Google Maps", googleOpen(p));   // ญี่ปุ่น: หมุดด้านบนก็คือ Google Maps อยู่แล้ว
  if (k !== "air") { if (jp) A("info", "⭐", "รีวิว<br>Google Maps", amapOpen(p)); else { if (k === "hotel") A("info", "⭐", "รีวิว<br>Trip.com", tripcomUrl(p.zh)); A("info", "📕", "รีวิว<br>小红书", xhsUrl(p.zh)); } }   // Trip.com เฉพาะที่พัก · ที่เที่ยว/ร้านอาหาร/คาเฟ่ใช้ 小红书
  if (p.ll && !isExtra && (k === "stop" || k === "hotel")) B("info", "📌", "ที่เที่ยว<br>ใกล้ๆ", `data-near="${idx}"`);
  if (!jp && k === "stop" && !isExtra && (p.tag === "eat" || p.tag === "cafe")) B("info", "🍽️", "จองร้าน ⭐", `data-book="${idx}"`);
  if (k !== "air") B("lang", "💬", jp ? "ถามทาง<br>ภาษาญี่ปุ่น" : "ถามทาง<br>ภาษาจีน", `data-ask="${esc(p.zh)}"`);
  B("lang", "📋", jp ? "คัดลอก<br>ชื่อญี่ปุ่น" : "คัดลอก<br>ชื่อจีน", `data-copy="${esc(p.zh)}"`);
  if (k !== "air" && enName(p)) B("lang", "🔤", "คัดลอก<br>ชื่ออังกฤษ", `data-copy="${esc(enName(p))}"`);
  const grp = (t, items) => items.length ? `<div class="sh-g"><div class="sh-gh">${t}</div><div class="sh-grid">${items.join("")}</div></div>` : "";
  const airG = k === "air" && !isExtra && typeof airMenuHTML === "function" ? airMenuHTML(p) : "";
  const ro = typeof stReadOnly === "function" && stReadOnly();
  const edit = ro ? "" : k === "stop" && !isExtra ? `<button class="sh-item sh-edit" data-edit="${i}"><i>✏️</i>แก้ไขสถานที่นี้</button>${typeof pinPriv === "function" && (p.kind || "stop") === "stop" ? `<button class="sh-item sh-edit" data-pin="${i}"><i>📍</i>${jp ? "แก้หมุดบนแผนที่" : "แก้หมุด / ให้ตรงกับ Amap"}</button>` : ""}${S.days.length > 1 && typeof mvdOpen === "function" ? `<button class="sh-item sh-edit" data-mday="${i}"><i>📅</i>ย้ายไปวันอื่น</button>` : ""}` : k === "hotel" && p._ho && !isExtra && typeof hoNoteHTML === "function" ? `<button class="sh-item sh-edit" data-hpin="${p._ho}"><i>📍</i>${p.ll ? "แก้หมุดที่พัก" : "ปักหมุดที่พัก"}</button>` : "";
  sheet(`<div class="sh-h">${esc(String(p.name).split(" · ")[0])}</div><div class="sh-s">${esc(k === "air" ? p.zh : cardNames(p).sub || p.zh)}</div>${airG}${grp("🧭 ไปที่นี่" + (from ? ` <small>จาก${esc(from)}</small>` : ""), G.nav)}${grp("ℹ️ ข้อมูล & รีวิว", G.info)}${typeof sxHTML === "function" ? sxHTML(p.zh, !jp) : ""}${!jp && typeof cnBookHTML === "function" ? cnBookHTML(p) : ""}${grp(jp ? "🗣️ ภาษาญี่ปุ่น" : "🗣️ ภาษาจีน", G.lang)}${edit}<p class="sh-note">⭐ = สำหรับสมาชิก${jp ? "" : " · Google Maps ต้องมี eSIM/VPN · 小红书 ต้องมีแอป/ล็อกอิน"}</p>`);
}
/* ปุ่ม "← ย้อนกลับ" ในหน้าต่างของสถานที่: ปกติปิดกลับหน้าแผน ถ้าเปิดต่อจากเมนู ⋯ ให้กลับไปเมนูนั้น */
let DLG_NEXT = null, DLG_BACK = null, LAST_SHEET = -1;
const backBarHTML = () => `<button class="dlg-back" data-dback="1" type="button">← ย้อนกลับ</button>`;
const sheetGripHTML = () => `<div class="sh-grip" aria-hidden="true"></div>`;   // แถบขีดบนสุด: แตะ/ดึงลง = ปิด (sheet-grip.js)
function sheet(html) { const d = $("#dlg"); DLG_BACK = null; d.className = "sheet"; d.style.transform = ""; d.style.transition = ""; d.innerHTML = sheetGripHTML() + backBarHTML() + html; if (!d.open) d.showModal(); d.scrollTop = 0; }   // v122: เปิดหน้าต่างใหม่แล้วเลื่อนกลับบนสุด ปุ่ม "← ย้อนกลับ" ไม่ถูกตัดครึ่ง

function legHTML(prev, p) {
  if (typeof legRowHTML === "function") return legRowHTML(prev, p);
  if (p.leg === "flight") return `<li class="leg flight">✈ ${esc(p.legText || "")}</li>`;
  if (!prev || !prev.ll || !p.ll) return "";
  const d = km(prev.ll, p.ll);
  if (d < .03) return "";
  return `<li class="leg">${esc(p.legText || fmtKm(d) + " เส้นตรง")}</li>`;
}

/* ===== สรุปวันนี้: ไปไหนบ้าง ระยะทางรวม เวลาเดินทางรวม (ค่าประมาณ) ===== */
/* สนามบินสองแห่งที่ห่างกันไกลและไม่มีเที่ยวบินต่อกัน (เช่น วันเดียวมีเที่ยวบิน SZX→BKK กับ TFU→BKK แยกกัน) = ไม่ใช่ช่วงเดินทางบนพื้นดิน ห้ามคิดเวลา/วาดเส้นตรงเชื่อม */
const AIR_GAP_KM = 100;
function airGap(a, b) { return !!(a && b && a.kind === "air" && b.kind === "air" && b.leg !== "flight" && a.ll && b.ll && km(a.ll, b.ll) > AIR_GAP_KM); }
function legEstimate(a, b) {
  if (!a.ll || !b.ll || b.leg === "flight" || airGap(a, b)) return null;
  if (typeof legInfo === "function" && !(b.legText && !b.legMode)) { const x = legInfo(a, b); if (x) return { km: x.km, min: x.min, mode: x.mode }; }   // ใช้วิธีเดินทางที่เลือก/อัตโนมัติชุดเดียวกับแถวในแผน
  const t = b.legText || "", mk = t.match(/([\d.]+)\s*กม/);
  if (mk) {   // ช่วงที่มีตัวเลขจาก Amap อยู่แล้ว (เช่น รถยนต์ขึ้นเขา)
    const h = t.match(/(\d+)\s*ชม/), mi = t.match(/(\d+)\s*นาที/);
    const min = (h ? +h[1] * 60 : 0) + (mi ? +mi[1] : 0);
    return { km: +mk[1], min: min || Math.round(+mk[1] / 40 * 60), mode: "car", src: "amap" };
  }
  const d = km(a.ll, b.ll); if (d < .03) return null;
  const road = d * 1.3;
  if (d < 1.2) return { km: road, min: Math.max(3, Math.round(road / 4.5 * 60)), mode: "walk" };
  if (d >= 15) return { km: road, min: Math.round(road / 50 * 60 + 10), mode: "car" };   // ไกล/นอกเมือง: รถยนต์ ~50 กม./ชม.
  return { km: road, min: Math.round(road / 20 * 60 + 5), mode: "ride" };
}
const fmtMin = m => m >= 60 ? Math.floor(m / 60) + " ชม." + (m % 60 ? " " + (m % 60) + " นาที" : "") : m + " นาที";
const legIcon = e => e.flight ? "✈️" : e.mode === "walk" ? "🚶" : e.mode === "car" ? "🚗" : e.mode === "metro" ? "🚇" : e.mode === "taxi" ? "🚗" : "🚇🚗";
function computeSummary(seq) {
  const stops = seq.filter(p => p.kind === "stop");
  let tk = 0, tm = 0, fk = 0, flights = 0, est = false; const legs = [];
  for (let i = 1; i < seq.length; i++) {
    if (seq[i].leg === "flight") { flights++; legs[i] = { flight: true }; if (seq[i - 1].ll && seq[i].ll) fk += km(seq[i - 1].ll, seq[i].ll); continue; }
    const e = legEstimate(seq[i - 1], seq[i]); legs[i] = e;
    if (e) { tk += e.km; tm += e.min; if (!e.src) est = true; }
  }
  const counts = {}; stops.forEach(p => { if (p.tag) counts[p.tag] = (counts[p.tag] || 0) + 1; });
  const cnt = Object.keys(TAG).filter(k => counts[k]).map(k => `${TAGI[k]} ${TAG[k]} ${counts[k]}`).join(" · ");
  return { stops, tk, tm, fk, flights, est, legs, cnt };
}
const estNote = () => `<details class="est"><summary aria-label="วิธีคำนวณเวลาเดินทาง"><i aria-hidden="true">i</i><span>วิธีคำนวณเวลา</span></summary><p class="mut">ระยะทาง/เวลาเป็นค่าประมาณจากระยะเส้นตรง ×1.3 (เดิน 4.5 กม./ชม. รถไฟฟ้าหรือรถในเมือง ~20 กม./ชม. + รอ 5 นาที ไกลเกิน 15 กม. คิดแบบรถยนต์ ~50 กม./ชม.) ไม่รวมเวลาเที่ยวในแต่ละจุด เช็กเวลาจริงใน ${navName(typeof tripCountry === "function" ? tripCountry() : "cn")}</p></details>`;
/* โหมดแผนที่ถนน: สรุปลอยบนแผนที่ + การ์ดลำดับจุดเลื่อนซ้าย-ขวาที่ขอบล่างแผนที่ */
function mapOverlayHTML(seq) {
  const s = computeSummary(seq), pts = seq.filter(p => p.ll);
  if (!s.stops.length && !s.flights) return "";
  const steps = pts.map((p, i) => {
    const nx = pts[i + 1], e = nx ? legEstimate(p, nx) : null;
    const lab = p.kind === "hotel" ? `<span class="tl-n h">H</span>` : p.kind === "air" ? `<span class="tl-n a">${esc(p.code)}</span>` : `<span class="tl-n">${p.no}</span>`;
    const tm = p._t ? (p.kind === "hotel" && p._t.dep != null ? "ออก " + hhmm(p._t.dep) : p._t.arr != null ? hhmm(p._t.arr) : p._t.dep != null ? hhmm(p._t.dep) : "") : "";
    return `<button class="step" data-step="${i}">${lab}<span class="st-b">${tm ? `<span class="st-tm">🕘 ${tm}</span>` : ""}<span class="st-t">${p.tag ? TAGI[p.tag] + " " : ""}${esc(String(p.name).split(" · ")[0])}</span>${e ? `<span class="st-l">ต่อไป ${legIcon(e)} ${fmtMin(e.min)}</span>` : nx && airGap(p, nx) ? "" : nx ? `<span class="st-l">ต่อไป ${nx.leg === "flight" ? "✈️ " + esc(String(nx.legText || "บิน").split(" · ")[0]) : "→"}</span>` : `<span class="st-l">จุดสุดท้าย</span>`}</span></button>`;
  }).join("");
  const stat = s.flights
    ? `<b>✈ ${s.flights} เที่ยวบิน</b><i>·</i><b>~${(Math.round(s.fk / 10) * 10).toLocaleString("en-US")} กม.</b>${s.stops.length ? `<i>·</i>${s.stops.length} จุด` : ""}`
    : `<b>${Math.round(s.tk)} กม.</b><i>·</i><b>${fmtMin(s.tm)}</b><i>·</i>${s.stops.length} จุด`;
  return `<div class="map-stats">${stat}</div><div class="steps">${steps}</div>`;
}
function flyToStep(i) {
  const pts = sequence(S.days[cur]).filter(p => p.ll), p = pts[i]; if (!p) return;
  if (p.kind === "air" && !daySeqMap(sequence(S.days[cur])).some(x => x.kind === "air")) {   // แผนที่เมืองไม่มีหมุดสนามบิน: ไม่เลื่อนแผนที่ พาไปดูแผนที่เส้นบินแทน
    document.querySelectorAll(".step.on, .nmk.on, .mapwrap svg .on").forEach(x => x.classList.remove("on"));
    const fm = document.querySelector("#v-days .fl-map"); if (fm) fm.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const flat = !document.querySelector("#v-days .bmap"), o = flat ? null : BM.get("day");
  if (!flat && (!o || !o.loaded)) return;
  const btn = document.querySelector(`.step[data-step="${i}"]`);
  if (btn && btn.classList.contains("on") && p.kind === "stop") {   // แตะซ้ำ = ไปที่การ์ดรายละเอียด
    const el = document.getElementById("stop-" + p.no); if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1400); }
    return;
  }
  document.querySelectorAll(".step.on").forEach(x => x.classList.remove("on")); if (btn) { btn.classList.add("on"); btn.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }
  document.querySelectorAll(".nmk.on, .mapwrap svg .on").forEach(x => x.classList.remove("on"));
  if (flat) {   // ผังเส้นตรง: เน้นหมุดที่เลือก (แตะซ้ำ = ไปที่การ์ด)
    const g = p.kind === "stop" ? document.querySelector(`.mapwrap svg .mk[data-no="${p.no}"]`) : p.kind === "air" ? document.querySelector(`.mapwrap svg .fm-ap[data-code="${CSS.escape(p.code || "")}"]`) : null;
    if (g) g.classList.add("on");
    return;
  }
  const mk = o.el.querySelector(`.nmk[data-pi="${i}"]`); if (mk) mk.classList.add("on");
  o.map.easeTo({ center: GEO.gcj2wgs(p.ll), zoom: Math.max(o.map.getZoom(), 15), padding: { bottom: 90 }, duration: 500 });
}

/* v113: การ์ด "จุดต่อไป" ใบใหญ่ใต้หัววัน: ที่ไหน กี่โมง เดินทางกี่นาที + ปุ่มพาไปเลย (ปุ่มหลักปุ่มเดียวของหน้า) */
function nextStopHTML(seq, day) {
  const stops = seq.filter(p => p.kind === "stop");
  if (!stops.length) return "";
  const isDone = p => !!(S.done && S.done[day.id + "|" + p.zh]), left = stops.filter(p => !isDone(p)), nx = left[0];
  const auto = `<button class="nx-auto" type="button" data-autotick aria-pressed="${autoOn()}">${autoOn() ? "📍 ติ๊กให้เองเมื่อถึง: เปิดอยู่" : "📍 ติ๊กให้เองเมื่อถึง: ปิด"}</button>`;
  if (!nx) return `<div class="nx fin"><div class="nx-k"><span>ครบทุกจุดของวันนี้แล้ว</span></div>${autoOn() ? auto : ""}</div>`;
  const prev = seq[seq.indexOf(nx) - 1] || null, e = prev ? legEstimate(prev, nx) : null;
  const tm = nx._t ? (nx._t.arr != null ? nx._t.arr : nx._t.dep) : null;
  return `<div class="nx"><div class="nx-k"><span>จุดต่อไป</span><b>${stops.length - left.length + 1}/${stops.length}</b></div>
    <div class="nx-r"><span class="tl-n" style="--c:${day.c}">${nx.no}</span><div class="nx-b"><div class="nx-n">${esc(String(nx.name).split(" · ")[0])}</div>${(s => s ? `<div class="cn">${esc(s)}</div>` : "")(cardNames(nx).sub)}</div></div>
    <div class="nx-m">${tm != null ? `<b class="nx-t">${hhmm(tm)}</b>` : ""}${e ? `<span>เดินทาง</span> <b>${fmtMin(e.min)}</b>` : ""}</div>
    <a class="btn primary nx-go" href="${esc(goUrl(nx, prev))}" target="_blank" rel="noopener">พาไปเลย</a>
    ${auto}</div>`;
}
/* วันบินที่มีที่เที่ยวด้วย: แผนที่โชว์เมืองที่เที่ยว ไม่ปักสนามบิน (เส้นบินอยู่ในหัวข้อเที่ยวบินด้านล่าง) · จุดเที่ยว/ที่พักกระจายหลายเมือง = ใช้แผนที่ภาพรวมเหมือนเดิม */
function daySeqMap(seq) {
  const st = seq.filter(p => p.kind === "stop" && p.ll);
  if (!hasFlight(seq) || !st.length || !flightsForDay(cur).length || seq.some(p => p.kind !== "air" && p.ll && km(p.ll, st[0].ll) > 80)) return seq;
  const out = seq.filter(p => p.kind !== "air");
  out.local = true; return out;
}
let PLAN = [];
function renderDays() {
  PLAN = []; SHEETS = []; if (typeof LEGROWS !== "undefined") LEGROWS = [];
  const day = S.days[cur], seq = sequence(day);
  const TL = dayTimeline(day, cur); seq.forEach((p, i) => { p._t = TL[i]; });   // เวลาถึง/ออกของแต่ละจุด
  const withLl = seq.filter(p => p.ll);
  const dayCountry = tripCountry();
  const allLink = withLl.length ? NAV.all(pinOut(withLl), dayCountry) : "";
  let items = "", lastLl = null;
  seq.forEach(p => { p._pl = lastLl; if (p.ll) lastLl = p; });   // จุดก่อนหน้าที่รู้พิกัด (จุดคั่นที่ไม่มีพิกัดใช้บอกระยะไม่ได้)
  seq.forEach((p, i) => {
    const prev = i > 0 ? seq[i - 1] : null;
    if (prev) items += legHTML(prev, p);
    const stopIdx = p.kind === "stop" ? p._pi : -1;   // v159: ลำดับจริงใน day.points (เดิมนับเฉพาะสถานที่ วันที่มีสนามบินนำหน้า แก้/ลบ/ตั้งเวลา/ลาก ไปโดนรายการอื่น)
    items += stopHTML(p, prev, stopIdx, day.points.length, false);
  });
  let extras = "";
  if (day.extra && day.extra.length) extras = `<div class="section-title">ตัวเลือกเพิ่มเติม (คาเฟ่ใกล้เคียง)</div><ul class="list">${day.extra.map((p, i) => stopHTML(Object.assign({ kind: "extra" }, p), null, i, 0, true)).join("")}</ul>`;
  const city = tripCity(), ci = CITIES[city];
  const mapSeq = daySeqMap(seq);
  const inCity = !!ci && mapReady(ci) && seq.length > 0 && mapSeq.every(p => !p.ll || inBBox(p.ll, ci.bbox));
  const fly = hasFlight(mapSeq) && !mapSeq.local, canGL = BM.ok() && !fly && (!day.flightMap || (withLl.length > 0 && inCity));
  const cityDead = canGL && inCity && MAP_DEAD.has(city), cityMap = canGL && inCity && !cityDead;   // cityDead = แผนที่เมืองโหลดไม่ได้ ใช้ผังเส้นตรง + ปุ่มลองใหม่
  // นอกเขตแผนที่ออฟไลน์ (เช่น เที่ยวนอกเมือง หรือเมืองอื่น) ใช้แผนที่ออนไลน์ ถ้าไม่มีเน็ต/โหลดไม่ได้ ค่อยเป็นผังเส้นตรง
  const webMap = canGL && !inCity && mapSeq.some(p => p.ll) && navigator.onLine !== false && !WEBMAP_DEAD;
  const flyOnly = !fly && !withLl.length && !!dayFlightMapHTML(cur);   // v129/v141: วันที่มีแต่เที่ยวบินหรือจุดยังไม่มีพิกัด = คงแผนที่เส้นบินไว้ (ไม่กลายเป็นกล่องว่าง)
  const useGL = (cityMap || webMap) && !flyOnly;
  const noCoords = !useGL && !fly && !flyOnly && !withLl.length && seq.length > 0;
  const ro = typeof stReadOnly === "function" && stReadOnly();
  if (!seq.length) items = ro ? `<li class="empty-li">ยังไม่มีสถานที่ในวันนี้</li>` : `<li class="empty-li">ยังไม่มีสถานที่ในวันนี้<br><button class="btn primary" data-addplace="1" style="margin:12px auto 6px">⭐ เลือกจากที่เที่ยวฮิต</button><br>หรือเพิ่มเอง ${ci ? "แล้วปักหมุดบนแผนที่" : "ด้วยลิงก์ Amap/Google Maps หรือพิกัด"}</li>`;
  const mapNote = cityMap || cityDead || !seq.length ? "" : noCoords ? "" : webMap ? `แผนที่ออนไลน์ (${ci && !mapReady(ci) ? "แผนที่ออฟไลน์ของ" + ci.th + "ยังไม่เปิดให้ดาวน์โหลด" : "วันนี้มีจุดนอกเขตแผนที่ออฟไลน์" + (ci ? "ของ" + ci.th : "")}) ต้องใช้เน็ต ถ้าไม่มีเน็ตจะแสดงเป็นผังเส้นตรงแทน` : fly ? "แผนที่ภาพรวม เส้นโค้งไม่ใช่เส้นทางบินจริง" : flyOnly ? "แผนที่ภาพรวม เส้นโค้งไม่ใช่เส้นทางบินจริง" : !ci ? `ผังเส้นตรงแบบย่อ (แผนที่ถนนและรถไฟฟ้ามีเฉพาะ ${offlineCityNames()}) ไม่ใช่ถนนจริง` : "ผังเส้นตรงแบบย่อ (วันนี้มีจุดนอกเขตแผนที่เมืองหรือเป็นวันบิน) ไม่ใช่ถนนจริง";
  const note = S.notes[day.id] || "", sumInfo = computeSummary(seq);
  // สรุปเวลาทั้งวัน: เริ่ม -> จบ + คำเตือน
  const tFirst = TL.find(r => r.dep != null || r.arr != null), tLast = [...TL].reverse().find(r => r.arr != null || r.dep != null);
  const tWarn = TL.filter(r => r.warn || r.late).length, tEnd = tLast ? tLast.arr ?? tLast.dep : null;
  const lateEnd = tEnd != null && tEnd > 23 * 60 && !fly;
  const dcNote = tWarn ? `<span class="dc-w">⚠️ ${tWarn} จุดต้องดูเวลา</span>` : lateEnd ? `<span class="dc-w">แผนแน่น จบดึก ลดเวลาบางจุดหรือย้ายไปวันอื่น</span>` : `<span class="mut">แตะเพื่อปรับเวลาเริ่ม · แตะเวลาที่การ์ดเพื่อปรับเวลาอยู่</span>`;
  const dayClock = seq.length && tFirst ? `<button class="dayclock" data-tstart="1"><span>🕘 เริ่ม <b>${hhmm(tFirst.dep ?? tFirst.arr)}</b> → จบ ~<b>${hhmm(tEnd)}</b></span>${dcNote}</button>` : "";
  const tickable = day.points.filter(p => !p.kind || p.kind === "stop");   // สนามบิน/ที่พักติ๊กไม่ได้ ไม่นับ
  const stopsAll = tickable.length, doneN = tickable.filter(p => S.done && S.done[day.id + "|" + p.zh]).length;
  const prog = stopsAll ? `<div class="prog"><div class="prog-bar"><i style="width:${Math.round(doneN / stopsAll * 100)}%"></i></div><span>ไปแล้ว ${doneN}/${stopsAll} จุด</span></div>` : "";
  const pager = `<div class="pager">${cur > 0 ? `<button class="btn" data-go="${cur - 1}">← ${esc(S.days[cur - 1].short)}</button>` : "<span></span>"}${cur < S.days.length - 1 ? `<button class="btn" style="--c:${S.days[cur + 1].c}" data-go="${cur + 1}">${esc(S.days[cur + 1].short)} ${esc(S.days[cur + 1].title)} →</button>` : ""}</div>`;
  $("#v-days").innerHTML = `${typeof wizBannerHTML === "function" ? wizBannerHTML() : ""}<div class="card" style="--c:${day.c}">
    <div class="day-head">${/^วันที่\s*\d+$/.test(day.title) ? "" : `<span class="no">DAY ${esc(day.no)}</span>`}<h2>${esc(day.title)} <span id="wx-box">${typeof wxPill === "function" ? wxPill(cur) : ""}</span></h2></div>${typeof holidayLineHTML === "function" ? holidayLineHTML(cur) : ""}${airportCardHTML(cur)}${nextStopHTML(seq, day)}
    <div class="mapbox" style="padding:0 10px">${useGL ? `<div class="mapwrap"><div id="daymap-ph"></div>${mapOverlayHTML(seq)}</div>${cityMap ? offlineBarHTML() : ""}` : noCoords ? `<div class="warn" style="margin:6px 0">จุดวันนี้ยังไม่มีพิกัด — แตะ "พาไปเลย" เพื่อให้ ${navName(dayCountry)} หาตำแหน่งให้</div>` : `<div class="mapwrap flat">${fly ? flightMapSVG(day, seq, true) : drawMap(day, mapSeq, sumInfo.stops.length > 0)}${mapOverlayHTML(seq)}</div>${cityDead ? offlineBarHTML() : ""}`}${sumInfo.est ? estNote() : ""}</div>
    ${mapNote ? `<p class="mut map-note">${mapNote}</p>` : ""}
    <div class="toolbar" style="--c:${day.c}">
      ${allLink ? `<a class="btn" href="${esc(allLink)}" target="_blank" rel="noopener">${IC.pin}${dayCountry === "cn" ? "เปิดทั้งวันใน Amap" : "เปิดเส้นทางทั้งวันใน " + navName(dayCountry)}</a>` : ""}
      ${ro ? "" : `<button class="btn" id="b-edit">${editing ? "เสร็จการแก้ไข" : "แก้ไขลำดับ"}</button><button class="btn" id="b-editday">✏️ แก้ไขวัน</button>`}
      ${seq.length ? `<button class="btn" data-share="1">📤 แชร์วันนี้</button>` : ""}
    </div></div>
    ${day.note ? `<div class="warn" style="margin-top:12px">${esc(day.note)}</div>` : ""}
    ${(h => h ? h + `<div class="section-title">ลำดับวันนี้</div>` : "")(dayFlightsHTML(cur, !fly && !flyOnly))}
    <ul class="list">${items}</ul>${extras}
    <div class="section-title">โน้ตของวันนี้</div>
    <textarea class="note-box" id="daynote" placeholder="${ro ? "ยังไม่มีโน้ตของวันนี้" : "จดอะไรไว้ก็ได้ เช่น ร้านที่อยากแวะ เวลานัด"}"${ro ? " readonly disabled" : ""}>${esc(note)}</textarea>${pager}`;
  const ta = $("#daynote"); if (ta && !ro) ta.oninput = () => { S.notes[day.id] = ta.value; save(); };
  const fab = $("#fab-add"); if (fab) fab.classList.toggle("hide", view !== "days" || ro);
  if (flyOnly) {
    const mb = document.querySelector("#v-days .mapbox"), fh = mb && dayFlightMapHTML(cur);
    if (fh) { mb.innerHTML = fh; document.querySelectorAll("#v-days .fl-map").forEach(e => { if (!mb.contains(e)) e.remove(); }); }
  }
  if (useGL) {
    const first = seq.find(p => p.ll);
    BM.attach("day", document.getElementById("daymap-ph"), { height: 300, city: webMap ? "_web" : city, center: first && GEO.gcj2wgs(first.ll), onFail: () => { if (webMap) WEBMAP_DEAD = true; if (view === "days") renderDays(); } }, dayMapInit);
    dayMapUpdate();
  }
  if (cityMap || cityDead) refreshOfflineBars();
  const di = cur;
  loadWeather(() => { const b = document.getElementById("wx-box"); if (b && cur === di) b.innerHTML = wxPill(di); wxChipsSync(); }); wxChipsSync();   // แผนของวันเปลี่ยน (เช่น เพิ่มจุดบนเขา) อุณหภูมิบนปุ่มวันต้องตาม
  if (!ro) pinKick();   // v164: สถานที่ที่ยังไม่มีหมุด แอปหาให้เอง
}
function wxChipsSync() { const g = S.days.map((_, i) => wxIcon(i)).join("|"); if (g !== wxChipsSig) { wxChipsSig = g; const c = $("#chips"), x = c.scrollLeft, had = !!c.firstChild; renderChips(); if (had) c.scrollLeft = x; } }
let WEBMAP_DEAD = false, wxChipsSig = "";   // แผนที่ออนไลน์โหลดไม่ได้ในรอบนี้ (ไม่มีเน็ต/ถูกบล็อก) ลองใหม่เมื่อกลับมาออนไลน์
window.addEventListener("online", () => { if (WEBMAP_DEAD) { WEBMAP_DEAD = false; if (view === "days") renderDays(); } });

/* ป้ายเวลาที่ทับหมุด ไอคอนคน หรือป้ายอื่น: ขยับขึ้น/ลง ถ้ายังทับก็ซ่อน (เวลายังดูได้ในรายการข้างล่าง) */
function legTidy(o) {
  const box = e => e.getBoundingClientRect(), hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const all = (o.markers || []).map(mk => [mk, mk.getElement()]), used = [];
  all.forEach(([, e]) => { if (!e.classList.contains("leglab")) used.push(box(e.querySelector(".here-pin") || e)); });
  all.forEach(([mk, e]) => {
    if (!e.classList.contains("leglab")) return;
    e.style.visibility = "";
    const free = [0, -24, 24, -40, 40].some(dy => { mk.setOffset([0, dy]); const r = box(e); if (!r.width) return true; if (used.some(u => hit(r, u))) return false; used.push(r); return true; });
    if (!free) { mk.setOffset([0, 0]); e.style.visibility = "hidden"; }
  });
}

function dayMapInit(o) {
  const m = o.map;
  m.on("click", e => { if (pickCb) pickCb(GEO.wgs2gcj([e.lngLat.lng, e.lngLat.lat])); });
  addLocateButton(o, () => daySeqMap(sequence(S.days[cur])).filter(p => p.ll).map(p => GEO.gcj2wgs(p.ll)));
  const legVis = () => o.el.classList.toggle("show-legs", m.getZoom() >= 14.3);   // ป้ายเวลาบนเส้นทาง แสดงเมื่อซูมเข้าเท่านั้น
  m.on("zoom", legVis); legVis();
  m.on("moveend", () => legTidy(o));
  if (window.ResizeObserver) new ResizeObserver(() => { if (o.fit && o.el.clientWidth && o.el.clientWidth + "x" + o.el.clientHeight !== o.fitSize) o.fit(); }).observe(o.el);
  m.addSource("dl", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  m.addLayer({ id: "dl-case", type: "line", source: "dl", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#fff", "line-width": 9, "line-opacity": .85 } });
  m.addLayer({ id: "dl-line", type: "line", source: "dl", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "c"], "line-width": 4.5 } });
}
function dayMapUpdate() {
  BM.whenReady("day", o => { try {
    const m = o.map, day = S.days[cur], full = sequence(day), all = full.filter(p => p.ll), seq = daySeqMap(full).filter(p => p.ll);   // all = ลำดับเดียวกับชิปใต้แผนที่ (รวมสนามบิน)
    o.markers.forEach(x => x.remove()); o.markers = [];
    const add = (p, cls, txt, extra, pi) => {
      const el = document.createElement("div"); el.className = "mk nmk " + cls + (pinSoft(p) ? " approx" : ""); el.textContent = txt; el.style.setProperty("--c", day.c);
      if (extra) el.dataset.no = extra;
      if (pi !== undefined) el.dataset.pi = pi;
      if (p.kind === "stop" && S.done && S.done[day.id + "|" + p.zh]) el.classList.add("is-done");
      o.markers.push(new maplibregl.Marker({ element: el }).setLngLat(GEO.gcj2wgs(p.ll)).addTo(m));
    };
    (day.extra || []).forEach((p, xi) => { if (!p.ll) return; add(p, "xtra", "+"); const el = o.markers[o.markers.length - 1].getElement(); el.title = String(p.name).split(" · ")[0]; el.style.cursor = "pointer"; el.addEventListener("click", ev => { ev.stopPropagation(); if (typeof extraSheet === "function") extraSheet(xi); }); });
    seq.forEach((p, i) => add(p, p.kind === "hotel" ? "hotel" : p.kind === "air" ? "air" : "", p.kind === "hotel" ? "H" : p.kind === "air" ? p.code : p.no, p.kind === "stop" ? String(p.no) : "", all.indexOf(p)));
    /* เส้นแต่ละช่วงตามวิธีเดินทาง: เดิน = เส้นประรอยเท้า, รถไฟฟ้า = สีของสาย, รถยนต์ = ตามถนน (เมื่อโหลดเส้นทางแล้ว) */
    if (!m.getSource("dw")) {
      m.addSource("dw", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      m.addLayer({ id: "dw-line", type: "line", source: "dw", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": ["get", "c"], "line-width": 4.5, "line-dasharray": [0.2, 1.8] } });
    }
    const lineF = [], walkF = [], coords = seq.map(p => GEO.gcj2wgs(p.ll));
    for (let i = 1; i < seq.length; i++) {
      const a = seq[i - 1], b = seq[i], x = typeof legInfo === "function" && !(b.legText && !b.legMode) ? legInfo(a, b) : null, e = legEstimate(a, b);
      let mid = null;
      if (x && x.geo) {
        x.geo.forEach(g => { const f = { type: "Feature", properties: { c: g.k === "line" ? g.c : g.k === "car" ? "#2d2a26" : day.c }, geometry: { type: "LineString", coordinates: g.coords } }; (g.k === "walk" ? walkF : lineF).push(f); });
        const main = x.geo.find(g => g.k !== "walk") || x.geo[0]; mid = main.coords[Math.floor(main.coords.length / 2)];
        if (main.coords.length === 2) mid = [(main.coords[0][0] + main.coords[1][0]) / 2, (main.coords[0][1] + main.coords[1][1]) / 2];
      } else if (a.ll && b.ll && b.leg !== "flight") {
        lineF.push({ type: "Feature", properties: { c: day.c }, geometry: { type: "LineString", coordinates: [GEO.gcj2wgs(a.ll), GEO.gcj2wgs(b.ll)] } });
        const p1 = GEO.gcj2wgs(a.ll), p2 = GEO.gcj2wgs(b.ll); mid = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
      }
      if (!e || !mid) continue;
      const el = document.createElement("div"); el.className = "leglab"; el.textContent = (e.mode === "walk" ? "👣" : legIcon(e)) + " " + fmtMin(e.min);
      o.markers.push(new maplibregl.Marker({ element: el }).setLngLat(mid).addTo(m));
    }
    const h = hereOf(day, seq);   // ไอคอนคนตามแผน (ใส่ท้ายสุดให้อยู่บนหมุดและป้ายเวลา · วางข้างหมุด ไม่ให้ชนแถบสรุปด้านบน)
    if (h) {
      const cur = h.id && o.markers.find(mk => mk.getElement().dataset.no === h.id.slice(5));
      if (cur) cur.getElement().classList.add("is-here");   // ดันหมุดจุดปัจจุบันขึ้นหน้า ไม่ให้หมุดข้างเคียงบังเลข
      const el = document.createElement("button"); el.type = "button"; el.className = "here-mk"; el.dataset.here = h.id;
      el.innerHTML = `<span class="here-pin">${hereMode(day, seq) === "car" ? carIcon() : personIcon()}</span>`;
      o.markers.push(new maplibregl.Marker({ element: el, anchor: "left", offset: [12, 0] }).setLngLat(GEO.gcj2wgs(h.p.ll)).addTo(m));
      el.setAttribute("aria-label", h.label);   // ต้องตั้งหลังสร้าง Marker (MapLibre เขียนทับเป็น "Map marker")
    }
    m.getSource("dl").setData({ type: "FeatureCollection", features: lineF });
    m.getSource("dw").setData({ type: "FeatureCollection", features: walkF });
    if (!coords.length) { o.fit = null; const ci = CITIES[o.city] || CITIES.chengdu; m.jumpTo({ center: ci.center, zoom: ci.zoom }); return; }   // วันว่าง: แสดงใจกลางเมือง
    const xs = coords.map(c => c[0]), ys = coords.map(c => c[1]);
    o.fit = () => {   // จำขนาดกล่องตอนจัดกรอบไว้ ถ้าตอนนั้นซ่อนอยู่ (ขนาดผิด) ResizeObserver ใน dayMapInit จะจัดใหม่เมื่อมองเห็น
      o.fitSize = o.el.clientWidth + "x" + o.el.clientHeight; if (o.el.clientWidth) m.resize();
      m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: tlCompact() ? { top: 66, bottom: 44, left: 28, right: 64 } : { top: 64, bottom: 132, left: 32, right: 64 }, maxZoom: 15.5, duration: 0 });
      requestAnimationFrame(() => legTidy(o));
    };
    o.fit();
  } catch (err) { console.warn("day map", err); } });
}


/* การ์ดโชว์ = ที่พักของทริป + การ์ดที่เพิ่มเอง */
const showCards = () => tripHotels().map(h => ({ n: String(h.name).split(" · ").pop() || "ที่พัก", zh: h.zh })).concat((S.shows || []).map((x, i) => ({ n: x.n, zh: x.zh, own: i })));
/* v171: สรุปที่พักและเลขใบจองทั้งหมดของทริปในหน้าบันทึก */
function tripStaySummaryHTML() {
  const ro = typeof stReadOnly === "function" && stReadOnly();
  const rList = typeof rsvLoad === "function" ? rsvLoad().filter(r => r && r.type === "hotel" && r.status !== "cancel") : [];
  const sorted = (typeof rsvSort === "function" ? rsvSort(rList) : rList).slice();
  const matched = new Set(), items = [];
  sorted.forEach(it => { items.push({ it, p: null }); matched.add(it.id); });
  tripHotels().forEach(p => {
    const hit = hotelRsvOf(p);
    if (hit && matched.has(hit.id)) { const x = items.find(y => y.it && y.it.id === hit.id); if (x && !x.p) x.p = p; return; }
    items.push({ it: null, p });
  });
  const dLab = s => typeof rsvDateLabel === "function" ? rsvDateLabel(s) : s;
  const row = (l, v) => v ? `<div class="ho-row"><span>${l}</span><b>${v}</b></div>` : "";
  const body = items.length ? items.map(({ it, p }) => {
    if (it) {
      const title = it.nameEn || it.title || (p && p.name) || "ที่พัก";
      const subTh = it.nameTh && it.nameTh !== title ? it.nameTh : "";
      const zh = it.nameZh || (p && p.zh) || "";
      const stay = hotelStayRange(it);
      const tel = hoSafeTel(it.phone);
      const mapHref = it.address && typeof rsvMapUrl === "function" ? rsvMapUrl(it.address) : (p ? amapOpen(p) : "");
      return `<div class="ho-sum-item">
        <div class="ho-sum-h"><b>${esc(title)}${subTh ? ` (${esc(subTh)})` : ""}</b>${it.status === "wait" ? `<span class="tag">⏳ รอยืนยัน</span>` : ""}</div>
        ${zh && zh !== title ? `<div class="cn" style="color:var(--muted)">${esc(zh)}</div>` : ""}
        ${stay ? `<div class="ho-row"><span>🗓️ เข้าพัก</span><b>${esc(stay)}</b></div>` : ""}
        ${it.code ? `<div class="ho-code"><span>เลขใบจอง</span><b>${esc(it.code)}</b><button type="button" class="btn sm ho-cp" data-copy="${esc(it.code)}" aria-label="คัดลอกเลขใบจอง">📋 คัดลอก</button></div>` : `<div class="ho-row"><span>เลขใบจอง</span><span class="mut">ยังไม่ใส่เลขใบจอง</span></div>`}
        ${row("ที่อยู่", it.address ? esc(it.address) : "")}
        ${row("โทรศัพท์", tel ? `<a href="tel:${esc(tel)}" style="text-decoration:underline">${esc(it.phone)}</a>` : "")}
        ${row("ราคา", it.price ? esc(it.price) : "")}
        ${row("ยกเลิกฟรีถึง", it.freeCancel ? esc(dLab(it.freeCancel)) : "")}
        ${row("ของใคร", it.who ? esc(it.who) : "")}
        ${row("โน้ต", it.note ? esc(it.note) : "")}
        <div class="ho-acts">
          ${zh || title ? `<button type="button" class="btn sm" data-show-zh="${esc(zh || title)}" data-show-n="${esc(subTh || title)}" data-show-addr="${esc(it.address || "")}">🗣️ โชว์ตัวใหญ่</button>` : ""}
          ${mapHref ? `<a class="btn sm" href="${esc(mapHref)}" target="_blank" rel="noopener">🗺️ แผนที่</a>` : ""}
          ${tel ? `<a class="btn sm" href="tel:${esc(tel)}">📞 โทร</a>` : ""}
          <button type="button" class="btn sm" data-rv-copy="${esc(it.id)}">📋 คัดลอกใบจอง</button>
          ${ro ? "" : `<button type="button" class="btn sm" data-rv-edit="${esc(it.id)}">✏️ แก้ไข</button>`}
        </div>
      </div>`;
    }
    const name = String(p.name || "ที่พัก").split(" · ").pop() || "ที่พัก";
    return `<div class="ho-sum-item">
      <div class="ho-sum-h"><b>${esc(name)}</b></div>
      ${p.zh && p.zh !== name ? `<div class="cn" style="color:var(--muted)">${esc(p.zh)}</div>` : ""}
      ${p.desc ? `<div class="ho-row"><span>รายละเอียด</span><b>${esc(p.desc)}</b></div>` : ""}
      <div class="ho-row"><span>เลขใบจอง</span><span class="mut">ยังไม่ใส่เลขใบจอง</span></div>
      <div class="ho-acts">
        ${p.zh ? `<button type="button" class="btn sm" data-show-zh="${esc(p.zh)}" data-show-n="${esc(name)}" data-show-addr="">🗣️ โชว์ตัวใหญ่</button>` : ""}
        ${p.ll || p.zh ? `<a class="btn sm" href="${esc(amapOpen(p))}" target="_blank" rel="noopener">🗺️ แผนที่</a>` : ""}
        ${!ro && typeof rsvForm === "function" ? `<button type="button" class="btn sm" data-ho-add="${esc(name)}" data-ho-zh="${esc(p.zh || "")}">➕ ใส่เลขใบจอง</button>` : ""}
      </div>
    </div>`;
  }).join("") : `<p class="mut" style="margin:0 0 8px">ยังไม่มีข้อมูลที่พักของทริปนี้</p>${ro ? "" : `<button type="button" class="btn" data-go-rsv="1">➕ เพิ่มที่พัก / สแกนใบจอง</button>`}`;
  return `<div class="section-title">🏨 ที่พัก &amp; ใบจองของทริป</div><div class="card"><div class="panel">${body}</div></div>`;
}
function renderNotes() {
  const total = S.expenses.reduce((a, e) => a + (+e.amt || 0), 0);
  const CK = checklistKey(tripCountry()); S[CK] = S[CK] || {};
  const FC = tripCountry() === "cn" ? "จีน" : "ญี่ปุ่น", CL = tripCountry() === "cn" ? CHECKLIST : CHECKLIST_JP;
  const shows = showCards();
  const ro = typeof stReadOnly === "function" && stReadOnly();
  const tcs = new Set((activeTrip().cities && activeTrip().cities.length > 1 ? activeTrip().cities.map(c => c.city) : S.days.map(d => d.city).filter(Boolean)).map(countryOfCity)); const mixNote = tcs.size > 1 ? `<p class="mut" style="margin:0 2px 10px;font-size:15px">🌏 ทริปนี้มีหลายประเทศ · ตอนนี้แสดงของ${FC} (ตามวันที่เปิดอยู่) เปิดวันของอีกประเทศเพื่อดูของประเทศนั้น</p>` : ""; const done = CL.filter((_, i) => S[CK][i]).length;
  $("#v-notes").innerHTML = `
  ${ro ? `<div class="rv-priv" style="margin-bottom:10px">👀 ทริปร่วมนี้เป็นสิทธิ์ดูอย่างเดียว · ดูและคัดลอกข้อมูลได้ครบทุกส่วน</div>` : ""}
  ${mixNote}<div class="card"><div class="panel"><h3>เช็กลิสต์ก่อนเดินทาง <span style="font-weight:400;font-size:15px;color:var(--muted)">${done}/${CL.length}</span></h3>
    ${CL.map((t, i) => `<label class="chk"><input type="checkbox" data-chk="${i}" ${S[CK][i] ? "checked" : ""} ${ro ? "disabled" : ""}><span>${esc(t)}</span></label>`).join("")}</div></div>
  ${tripCountry() === "cn" && typeof cnGuideHTML === "function" ? cnGuideHTML() : ""}
  ${tripStaySummaryHTML()}
  <div class="section-title">การ์ดโชว์ (โชว์ตอนเช็กอินหรือยื่นให้คนในพื้นที่ดู)</div>
  <div class="card"><div class="panel">${shows.map((h, i) => `<div style="margin-bottom:12px"><div style="font-size:15px;color:var(--muted)">${esc(h.n)}</div><div class="cn" style="font-size:18px;color:var(--fg)">${esc(h.zh)}</div><div class="acts"><button class="btn sm" data-show="${i}">โชว์ตัวใหญ่</button><button class="btn sm ghost" data-copy="${esc(h.zh)}">${IC.cp}คัดลอก</button>${!ro && h.own !== undefined ? `<button class="btn sm ghost" data-shdel="${h.own}" aria-label="ลบ">✕</button>` : ""}</div></div>`).join("") || `<p class="mut" style="margin:0 0 10px">ยังไม่มีการ์ด${ro ? "" : ` เพิ่มชื่อที่พักหรือที่อยู่ภาษา${FC}ไว้โชว์ได้ด้านล่าง`}</p>`}
    ${ro ? "" : `<div class="row2"><input class="fld" id="sh-n" placeholder="ชื่อ เช่น โรงแรม"><input class="fld" id="sh-z" placeholder="ชื่อ/ที่อยู่ภาษา${FC}"></div>
    <button class="btn" id="sh-add">+ เพิ่มการ์ดโชว์</button>`}</div></div>
  <div class="section-title">เบอร์ฉุกเฉิน (${FC})</div>
  <div class="card"><div class="panel">${FC !== "จีน" ? jpEmergencyHTML() : `<table class="tbl"><tr><td>ตำรวจ</td><td><a href="tel:110" style="text-decoration:underline">110</a></td></tr><tr><td>รถพยาบาล</td><td><a href="tel:120" style="text-decoration:underline">120</a></td></tr><tr><td>ดับเพลิง</td><td><a href="tel:119" style="text-decoration:underline">119</a></td></tr></table>`}
    <label style="font-size:15px;color:var(--muted);display:block;margin-top:10px">เบอร์สถานกงสุลไทย/ประกันเดินทาง (กรอกเองหลังตรวจจากแหล่งทางการ)</label>
    <input class="fld" id="emg" placeholder="เช่น ชื่อ + เบอร์โทร" value="${esc(S.emg || "")}"${ro ? " readonly disabled" : ""}></div></div>
  ${ro ? "" : `<button class="btn primary br-big" style="--c:var(--accent)" data-bkread="1"><span style="font-size:22px">📥</span><span><b>อ่านใบจอง</b><br><small style="font-weight:400">ตั๋วเครื่องบิน รถไฟ โรงแรม จากอีเมลหรือรูป</small></span></button>`}
  ${flightsSectionHTML()}
  <div class="section-title">การจองอื่นๆ</div>
  <div class="card"><div class="panel">${S.bookings.length ? `<table class="tbl">${S.bookings.map((b, i) => `<tr><td>${esc(b.d)}</td><td style="text-align:left;font-weight:400">${esc(b.t)}</td><td>${ro ? "" : `<button class="btn sm ghost" data-bkdel="${i}" aria-label="ลบ">✕</button>`}</td></tr>`).join("")}</table>` : `<p class="mut" style="margin:0 0 10px">ยังไม่มีรายการจอง</p>`}
    ${ro ? "" : `<div class="row2" style="margin-top:10px"><input class="fld" id="bk-d" placeholder="วันที่ เช่น 3 ม.ค."><input class="fld" id="bk-t" placeholder="รายละเอียด เช่น เที่ยวบิน/โรงแรม"></div>
    <button class="btn" id="bk-add">+ เพิ่มรายการจอง</button>`}</div></div>
  <div class="section-title">ค่าใช้จ่าย</div>
  <div class="card"><div class="panel">
    ${ro ? "" : `<div class="row2"><input class="fld" id="e-n" placeholder="รายการ"><input class="fld" id="e-a" type="number" inputmode="decimal" placeholder="จำนวน (¥)"></div>
    <button class="btn primary" id="e-add" style="--c:var(--accent)">เพิ่มรายการ</button>`}
    <table class="tbl" style="margin-top:10px">${S.expenses.map((e, i) => `<tr><td>${esc(e.n)}</td><td>¥${(+e.amt).toLocaleString()} ${ro ? "" : `<button class="btn sm ghost" data-ex="${i}" aria-label="ลบ">✕</button>`}</td></tr>`).join("")}<tr><td><b>รวม</b></td><td>¥${total.toLocaleString()}</td></tr></table>
  </div></div>
  <div class="section-title">เรื่องควรรู้</div>
  <div class="card"><div class="panel"><div class="warn">${FC === "จีน" ? "Google Maps ใช้ในจีนแผ่นดินใหญ่ได้เฉพาะเมื่อมี eSIM/ซิมต่างประเทศหรือ VPN ปุ่ม Amap เป็นปุ่มหลัก ปุ่ม Google Maps เป็นตัวรอง แอปนี้ทำงานออฟไลน์ได้เอง แต่ลิงก์แผนที่ต้องมีเน็ต" : "ทริปญี่ปุ่นใช้ Google Maps เป็นปุ่มนำทางหลัก แอปนี้ทำงานออฟไลน์ได้เอง (แผนที่ต้องดาวน์โหลดเก็บไว้ก่อน) แต่ลิงก์ Google Maps ต้องมีเน็ต"}</div></div></div>
  <div class="section-title">สำรองข้อมูล (ทุกทริป)</div>
  <div class="card"><div class="panel"><p style="margin:0 0 10px;font-size:15px;color:var(--muted)">${ACCT && cloudOn() ? "ทริปของบัญชีนี้ซิงก์กับคลาวด์เมื่อมีเน็ต แต่ควรสำรองไว้เองอีกชั้นก่อนเดินทาง" : "ข้อมูลที่แก้ไขเก็บไว้ในเครื่องนี้เท่านั้น (ไม่ได้อยู่บนคลาวด์)"} ถ้าเปลี่ยนเครื่อง เปลี่ยนเบราว์เซอร์ หรือย้ายจากเบราว์เซอร์ไปแอปที่ติดตั้งลงหน้าจอโฮม (ทั้ง iPhone และ Android) ข้อมูลจะไม่ตามไป ให้กด "คัดลอกข้อมูลสำรอง" แล้วนำเข้าที่เครื่อง/แอปใหม่</p>
    <div class="acts"><button class="btn" id="bk-exp">คัดลอกข้อมูลสำรอง</button>${ro ? "" : `<button class="btn" id="bk-imp">นำเข้าข้อมูลสำรอง</button><button class="btn ghost" id="bk-rst">รีเซ็ตทริปนี้</button>`}</div></div></div>
  <div class="section-title">เกี่ยวกับแอป</div>
  <div class="card"><div class="panel about"><a href="privacy.html">🔒 นโยบายความเป็นส่วนตัว</a><a href="credits.html">📚 แหล่งข้อมูลและเครดิต</a><span class="about-brand"><img class="logo-l" src="brand/Wanla-logo.png" alt="Wanla"><img class="logo-d" src="brand/Wanla-logo-dark.png" alt="Wanla"><span class="mut">玩啦 · เวอร์ชัน ${APP_VERSION}</span></span></div></div>`;
  if (!ro && $("#emg")) $("#emg").oninput = e => { S.emg = e.target.value; save(); };
  if (!ro && $("#sh-add")) $("#sh-add").onclick = () => { const n = $("#sh-n").value.trim(), z = $("#sh-z").value.trim(); if (!z) return toast("ใส่ชื่อ/ที่อยู่ภาษา" + (tripCountry() === "cn" ? "จีน" : "ญี่ปุ่น")); S.shows.push({ n: n || "การ์ดโชว์", zh: z }); save(); renderNotes(); };
  if (!ro && $("#bk-add")) $("#bk-add").onclick = () => { const d = $("#bk-d").value.trim(), t = $("#bk-t").value.trim(); if (!t) return toast("ใส่รายละเอียดการจอง"); S.bookings.push({ d, t }); save(); renderNotes(); };
  if (!ro && $("#e-add")) $("#e-add").onclick = () => { const n = $("#e-n").value.trim(), a = parseFloat($("#e-a").value); if (!n || isNaN(a)) return toast("กรอกรายการและจำนวน"); S.expenses.push({ n, amt: a }); save(); renderNotes(); };
  $("#bk-exp").onclick = () => { copy(JSON.stringify(ALL)); };
  if (!ro && $("#bk-imp")) $("#bk-imp").onclick = () => {
    dlg(`<h3 style="margin-top:0">นำเข้าข้อมูลสำรอง</h3><p class="mut" style="margin:0 0 8px;font-size:15px">ถ้าเป็นข้อมูลสำรองทุกทริป จะแทนที่ทริปทั้งหมดในเครื่องนี้ ถ้าเป็นข้อมูลรุ่นเก่า (ทริปเดียว) จะแทนที่ทริปที่เปิดอยู่</p><textarea class="note-box" id="imp-t" placeholder="วางข้อมูลที่คัดลอกไว้"></textarea><div class="acts" style="margin-top:12px"><button class="btn primary" id="imp-ok" style="--c:var(--accent)">นำเข้า</button><button class="btn" id="imp-x">ยกเลิก</button></div>`);
    $("#imp-x").onclick = () => $("#dlg").close();
    $("#imp-ok").onclick = () => {
      try {
        const o = JSON.parse($("#imp-t").value);
        if (Array.isArray(o.trips) && o.trips.length && o.trips.every(t => t && t.id && t.data && Array.isArray(t.data.days))) { ALL = o; o.trips.forEach(t => normalize(t.data)); if (!o.trips.some(t => t.id === o.active)) o.active = o.trips[0].id; setActiveData(activeTrip().data); }
        else if (o && o.addTrip && o.addTrip.data && Array.isArray(o.addTrip.data.days) && o.addTrip.data.days.length) {   // ไฟล์ทริปเดียว: เพิ่มเป็นทริปใหม่ ไม่แทนที่ทริปเดิมในเครื่อง
          const nt = o.addTrip; nt.id = uid("t"); nt.name = String(nt.name || "ทริปนำเข้า"); nt.start = nt.start || isoOf(new Date()); nt.city = nt.city || "chengdu"; normalize(nt.data);
          ALL.trips.push(nt); ALL.active = nt.id; setActiveData(nt.data);
        }
        else if (Array.isArray(o.days) && o.days.length) { setActiveData(o); }
        else throw 0;
        if (typeof rsvHydrateAll === "function") rsvHydrateAll();
        if (typeof insHydrateAll === "function") insHydrateAll();
        cur = 0; save(); $("#dlg").close(); renderAll(); toast("นำเข้าแล้ว");
      } catch (e) { toast("ข้อมูลไม่ถูกต้อง"); }
    };
  };
  if (!ro && $("#bk-rst")) $("#bk-rst").onclick = async () => {
    const t = activeTrip();
    if (await askYes("รีเซ็ตทริป \"" + t.name + "\" (แผน โน้ต ค่าใช้จ่าย ฯลฯ) กลับเป็นค่าเริ่มต้น? ย้อนกลับไม่ได้", "รีเซ็ต", "ยกเลิก", true)) { setActiveData(t.sample ? sampleData(t.start) : blankData(t.start, S.days.length)); cur = 0; save(); renderAll(); toast("รีเซ็ตแล้ว"); }
  };
}

/* ===== ภาษา ===== */
let langPlace = "";
function placeList() {
  const seen = new Set(), out = [];
  tripHotels().forEach(h => { if (!seen.has(h.zh)) { seen.add(h.zh); out.push({ zh: h.zh, name: "ที่พัก: " + String(h.name).split(" · ").pop() }); } });
  S.days.forEach(d => d.points.forEach(p => { if (p.zh && !seen.has(p.zh)) { seen.add(p.zh); out.push({ zh: p.zh, name: String(p.name).split(" · ")[0] }); } }));
  return out.length ? out : [{ zh: tripCountry() === "cn" ? "这里" : "ここ", name: "ที่นี่ (ยังไม่มีสถานที่ในทริป)" }];
}
function renderLang() {
  const PH = phrasesNow(), jp = tripCountry() !== "cn", pl = placeList();
  if (!langPlace || !pl.some(p => p.zh === langPlace)) langPlace = pl[0].zh;
  $("#v-lang").innerHTML = `<div class="card"><div class="panel"><h3>${jp ? "ภาษาญี่ปุ่นที่ใช้บ่อย" : "ภาษาจีนที่ใช้บ่อย"}</h3>
    <p style="margin:0 0 10px;font-size:15px;color:var(--muted)">${jp ? "แตะประโยคเพื่อเปิดตัวใหญ่ให้คนญี่ปุ่นดู (ยังไม่มีเสียงอ่าน · เขียนโดยทีมพัฒนา ยังไม่ได้ให้เจ้าของภาษาตรวจ) ประโยคที่มี [สถานที่นี้] จะใส่ชื่อญี่ปุ่นของสถานที่ที่เลือกให้" : "แตะประโยคเพื่อเปิดตัวใหญ่ให้คนจีนดู หรือกดฟังเสียง ประโยคที่มี [สถานที่นี้] จะใส่ชื่อจีนของสถานที่ที่เลือกให้"}</p>
    <label style="font-size:15px;color:var(--muted)">สถานที่ที่จะถามถึง</label>
    <select class="fld" id="lang-place">${pl.map(p => `<option value="${esc(p.zh)}" ${p.zh === langPlace ? "selected" : ""}>${esc(p.name)} · ${esc(p.zh)}</option>`).join("")}</select></div></div>
    ${PH.map((g, gi) => `<div class="section-title">${esc(g.title)}</div><ul class="list">${g.items.map((ph, ii) => { const f = fillPhrase(ph, langPlace); return `<li><button class="phrase" data-pg="${gi}" data-pi="${ii}"><span class="p-th">${esc(ph.th)}</span><span class="p-zh">${esc(f.zh)}</span><span class="p-py">${esc(f.py)}</span></button></li>`; }).join("")}</ul>`).join("")}`;
  $("#lang-place").onchange = e => { langPlace = e.target.value; renderLang(); };
}
/* เสียงอ่านภาษาจีน: ใช้ไฟล์เสียงที่ติดมากับแอป (ออฟไลน์ได้) ถ้ามี ไม่มีค่อยใช้เสียงของเครื่อง */
let PH_AUDIO = null;
const phraseFile = zh => typeof PHRASE_AUDIO !== "undefined" && PHRASE_AUDIO[zh] ? "audio/zh/" + PHRASE_AUDIO[zh] : null;
function showPhrase(f) {
  const jpMode = tripCountry() !== "cn";   // ญี่ปุ่น: ข้อความอย่างเดียว ยังไม่มีเสียง (รอตรวจสัญญาอนุญาต)
  const file = jpMode ? null : phraseFile(f.zh), canSpeak = !jpMode && (!!file || "speechSynthesis" in window);
  dlg(`<div class="big-zh"${jpMode ? ' lang="ja"' : ""}>${esc(f.zh)}</div><div class="big-py">${esc(f.py)}</div><div class="big-th">${esc(f.th)}</div>
    <div class="acts" style="margin-top:14px">${canSpeak ? `<button class="btn primary" id="ph-say" style="--c:var(--accent)">ฟังเสียง</button>` : ""}<button class="btn" id="ph-cp">คัดลอก</button><button class="btn ghost" id="ph-x">ปิด</button></div>`);
  $("#ph-x").onclick = () => $("#dlg").close();
  $("#ph-cp").onclick = () => copy(f.zh);
  const say = $("#ph-say");
  if (say && file) say.onclick = () => { try { if (PH_AUDIO) PH_AUDIO.pause(); PH_AUDIO = new Audio(file); PH_AUDIO.play().catch(() => toast("เล่นเสียงไม่ได้")); } catch (e) { toast("เล่นเสียงไม่ได้"); } };
  else if (say) say.onclick = () => { if (!hasChineseVoice()) toast(VOICE_HELP); try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(f.zh); u.lang = "zh-CN"; u.rate = .85; speechSynthesis.speak(u); } catch (e) { toast("เล่นเสียงไม่ได้"); } };
}

/* กล่องยืนยันในแอป (แทน confirm() ของเบราว์เซอร์ ซึ่งบางหน้าต่าง/เว็บวิวบล็อกไว้เงียบๆ ทำให้ปุ่มลบดูเหมือนกดไม่ติด) */
function askYes(msg, yes, no, danger) {
  return new Promise(res => {
    const d = document.getElementById("dlg"); let done = false;
    const fin = v => { if (done) return; done = true; d.removeEventListener("close", onClose); if (d.open) d.close(); res(v); };
    const onClose = () => { if (!d.open) fin(false); };   // v142: event close ยิงช้ากว่า d.close() ถ้าเปิดคำถามใหม่ต่อทันที close ของรอบก่อนจะมาถึงตอนหน้าต่างเปิดอยู่ = ไม่ใช่การปิดคำถามนี้
    DLG_BACK = null; DLG_NEXT = null; d.className = "";
    d.innerHTML = `<p style="margin:0 0 14px;line-height:1.6;white-space:pre-line">${esc(msg)}</p><div class="acts"><button class="btn ${danger ? "danger" : "primary"}" id="ay-y" type="button">${esc(yes || "ตกลง")}</button><button class="btn" id="ay-n" type="button">${esc(no || "ยกเลิก")}</button></div>`;
    if (!d.open) d.showModal(); d.addEventListener("close", onClose);
    document.getElementById("ay-y").onclick = () => fin(true); document.getElementById("ay-n").onclick = () => fin(false);
  });
}
const confirmAsync = msg => askYes(msg, "ลบ / ตกลง", "ยกเลิก", true);
/* v157: หน้าต่าง/การลาก/การปักหมุด/การพิมพ์ที่ค้างอยู่ ถือข้อมูลชุดก่อนไว้ · ข้อมูลที่มาจากเพื่อนหรืออีกเครื่องต้องรอให้ว่างก่อนค่อยใส่ ไม่งั้นสิ่งที่กดบันทึกหลังจากนั้นหาย */
let UI_TYPED = 0, UI_TIMER = 0; const UI_WAIT = new Map();
document.addEventListener("input", () => { UI_TYPED = Date.now(); }, true);
function uiBusy() {
  const d = document.getElementById("dlg"), a = document.activeElement;
  return !!(d && d.open) || !!DRAG || (typeof pickCb !== "undefined" && !!pickCb) || (Date.now() - UI_TYPED < 4000 && !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName));
}
/* v158: ช่องที่พิมพ์ค้างไว้ในหน้า (ยังไม่กดเพิ่ม) · วาดหน้าใหม่แล้วใส่กลับพร้อมตำแหน่งที่พิมพ์อยู่ */
const uiDraft = () => { const o = {}; document.querySelectorAll(".view.on input[id],.view.on textarea[id]").forEach(e => { if (!/^(checkbox|radio|file)$/.test(e.type) && !["daynote", "emg"].includes(e.id) && e.value !== e.defaultValue) o[e.id] = e.value; }); return o; };
function uiTyped() {
  const o = uiDraft(), a = document.activeElement, f = a && a.id && a.closest(".view.on") && /^(INPUT|TEXTAREA)$/.test(a.tagName) ? { id: a.id, s: a.selectionStart } : null;
  return () => {
    Object.keys(o).forEach(id => { const e = document.getElementById(id); if (e && e.value !== o[id]) e.value = o[id]; });
    const e = f && document.getElementById(f.id); if (e && document.activeElement !== e && !document.getElementById("dlg").open) { e.focus({ preventScroll: true }); try { if (f.s != null) e.setSelectionRange(f.s, f.s); } catch (x) { } }
  };
}
const uiDrafting = () => uiBusy() || (view === "notes" && Object.keys(uiDraft()).length > 0);   // จะโหลดแอปใหม่ทั้งหน้า = ต้องไม่มีช่องที่พิมพ์ค้างด้วย
function uiIdle(key, fn, busy) {
  UI_WAIT.set(key, [fn, busy || uiBusy]); if (UI_TIMER) return;
  UI_TIMER = setInterval(() => { [...UI_WAIT].forEach(([k, [f, b]]) => { if (!b()) { UI_WAIT.delete(k); f(); } }); if (!UI_WAIT.size) { clearInterval(UI_TIMER); UI_TIMER = 0; } }, 400);
}
function confirmDlg(msg, onYes, yes) { askYes(msg, yes || "ลบ", "ยกเลิก", true).then(ok => { if (ok) onYes(); }); }
function dlg(html, noBack) { const d = $("#dlg"), nx = DLG_NEXT; DLG_NEXT = null; DLG_BACK = nx; d.className = ""; d.innerHTML = (nx || !(noBack || html.startsWith('<div class="big-zh">')) ? backBarHTML() : "") + html; if (!d.open) { d.showModal(); d.scrollTop = 0; } }


/* วาดเฉพาะหน้าที่เปิดอยู่ (หน้าอื่นวาดตอนเปิด) — เดิมวาดหน้ารถไฟฟ้าทุกครั้ง ทำให้มีแผนที่ซ่อนอยู่อีกอันและแอปหน่วงบนมือถือ */
function renderAll() { renderSubnav(view); renderHero(); renderChips(); renderDays(); if (view === "metro") renderMetro(); if (view === "lang") renderLang(); if (view === "rsv" && typeof renderRsv === "function") renderRsv(); if (view === "notes") renderNotes(); if (typeof renderAcct === "function") { if (view === "acct") renderAcct(); if (view === "cal") renderCal(); } }
/* แถบหมวดในแท็บทริป */
const SUBNAV = [["days", "📅 แผนรายวัน"], ["notes", "🧳 กระเป๋า"], ["rsv", "🧾 การจอง"], ["lang", "🗣️ พูดจีน"], ["ai", "✨ AI & สมาชิก"]];
const subnavLabel = (k, l) => tripCountry() === "jp" ? (k === "lang" ? "🗣️ พูดญี่ปุ่น" : l) : l;   // ญี่ปุ่น: ปุ่มรถไฟ/ภาษาเปลี่ยนชื่อ (จีนเหมือนเดิม)
const subnavHint = el => railHint(el);   // ขอบจางด้านขวา = ยังเลื่อนดูปุ่มต่อได้
function renderSubnav(v) {
  const el = $("#subnav"); if (!el) return;
  const inTrip = v === "metro" || SUBNAV.some(x => x[0] === v); el.classList.toggle("hide", !inTrip); if (!inTrip) return;
  el.innerHTML = SUBNAV.map(([k, l]) => `<button class="${k === v ? "on" : ""}" data-sn="${k}">${subnavLabel(k, l)}${typeof gated === "function" && gated(k) ? " 🔒" : ""}</button>`).join(""); railCenter(el, el.querySelector(".on")); subnavHint(el);
}
function show(v) {
  const want = v;
  if (!hasTrips() && (v === "days" || SUBNAV.some(x => x[0] === v))) { v = "trips"; if (want !== "days") toast("ยังไม่มีทริป สร้างทริปก่อน"); }   // ยังไม่มีทริป: หน้าในแท็บทริปพาไปหน้ารายการทริป (ว่าง)
  document.body.classList.toggle("no-trips", !hasTrips());
  if (typeof pushViewState === "function") pushViewState(want === "days" ? "days" : v);   // ปุ่มย้อนกลับของ Android กลับมาแท็บทริปได้ (หน้ารายการทริปที่ว่างทำหน้าที่เป็นหน้าแรก: ไม่ push ไม่งั้นปุ่มย้อนวนอยู่ที่เดิม)
  view = v;
  document.querySelectorAll(".view").forEach(e => e.classList.toggle("on", e.id === "v-" + v));
  const tabOf = v === "cal" || v === "acct" || v === "community" ? v : "days";   // แถบล่างมี 3 ปุ่ม: ปฏิทิน · ทริป · บัญชี (รถไฟฟ้า/กระเป๋า/พูดจีนอยู่ในแท็บทริป)
  document.querySelectorAll(".tab").forEach(e => e.classList.toggle("on", e.dataset.v === tabOf));
  $("#chips").classList.toggle("hide", v !== "days"); if (v === "days") railCenter($("#chips"), $("#chips .on"));
  document.body.classList.toggle("v-trips", v === "trips"); document.body.classList.toggle("v-cal", v === "cal"); document.body.classList.toggle("v-acct", v === "acct"); document.body.classList.toggle("v-community", v === "community");
  renderSubnav(v);
  if (v === "days" && daysStale) { daysStale = false; renderDays(); }   // มีการติ๊กอัตโนมัติ/ขึ้นวันใหม่ตอนอยู่หน้าอื่น
  if (v === "trips") renderTrips();
  if (v === "cal") renderCal();
  if (v === "acct") renderAcct();
  if (v === "community" && typeof renderCommunity === "function") renderCommunity();   // v116 ทดลอง: เปิดด้วย communityOn
  if (v === "ai" && typeof renderAI === "function") renderAI();
  if (v === "lang") renderLang();
  if (v === "notes") renderNotes();
  if (v === "rsv" && typeof renderRsv === "function") renderRsv();
  if (v === "metro") renderMetro();   // ให้วันในหน้ารถไฟฟ้าตามวันที่เปิดอยู่ในแท็บทริป
  if (typeof BM !== "undefined") BM.resizeAll();
  $("#fab-add").classList.toggle("hide", v !== "days" || (typeof stReadOnly === "function" && stReadOnly()));
  if (v !== "days" && typeof cancelPick === "function") cancelPick();
  window.scrollTo(0, 0);
}

/* ===== ลากที่จับ ⠿ เพื่อสลับลำดับสถานที่ในวัน (ลากใกล้ขอบจอแล้วเลื่อนจอตามให้) ===== */
let DRAG = null;
function dragMove() {
  const d = DRAG; if (!d) return;
  d.li.style.transform = `translateY(${d.lastY - d.y0 + scrollY - d.sy0}px)`;
  const others = d.stops.filter(s => s !== d.li);
  let to = 0; others.forEach(s => { const r = s.getBoundingClientRect(); if (d.lastY > r.top + r.height / 2) to++; });
  d.to = to;
  others.forEach(s => s.classList.remove("drop-before", "drop-after"));
  if (to < others.length) others[to].classList.add("drop-before"); else others[others.length - 1].classList.add("drop-after");
}
document.addEventListener("pointerdown", e => {
  const h = e.target.closest && e.target.closest(".drag"); if (!h || DRAG) return;
  if (typeof stReadOnly === "function" && stReadOnly()) return;
  const li = h.closest("li.stop"), stops = [...document.querySelectorAll("#v-days .list li.stop[data-pi]")];
  if (!li || stops.length < 2) return;
  e.preventDefault();
  try { h.setPointerCapture(e.pointerId); } catch (err) { }
  DRAG = { li, from: stops.indexOf(li), to: stops.indexOf(li), stops, y0: e.clientY, sy0: scrollY, lastY: e.clientY };
  li.classList.add("dragging"); document.body.classList.add("is-dragging");
  const loop = () => {
    if (!DRAG) return;
    const y = DRAG.lastY; if (y < 110) scrollBy(0, -9); else if (y > innerHeight - 150) scrollBy(0, 9);
    dragMove(); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
document.addEventListener("pointermove", e => { if (DRAG) { DRAG.lastY = e.clientY; dragMove(); } });
function endDrag() {
  if (!DRAG) return;
  const { from, to, stops } = DRAG; DRAG = null; document.body.classList.remove("is-dragging");
  if (to !== from) {   // from/to = ลำดับในการ์ดสถานที่ · สนามบินที่คั่นอยู่ไม่ขยับ
    const pts = S.days[cur].points, all = stops.map(s => pts[+s.dataset.pi]), p = all[from], rest = all.filter(x => x !== p), ref = rest[to];
    pts.splice(pts.indexOf(p), 1); pts.splice(ref ? pts.indexOf(ref) : pts.indexOf(rest[rest.length - 1]) + 1, 0, p); if (typeof rpJoin === "function") rpJoin(S.days[cur]); save(); haptic(); toast("สลับลำดับแล้ว"); }
  const y = scrollY; renderDays(); scrollTo(0, y);
}
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);

document.addEventListener("change", e => {
  const c = e.target; if (c.dataset && c.dataset.chk !== undefined) { if (typeof stReadOnly === "function" && stReadOnly()) return; const ck = checklistKey(tripCountry()); S[ck] = S[ck] || {}; S[ck][c.dataset.chk] = c.checked; save(); renderNotes(); }
});
document.addEventListener("click", e => {
  const mk = e.target.closest(".mk");
  if (mk && mk.dataset.no && !pickCb) {
    if (view !== "days") show("days");
    const el = document.getElementById("stop-" + mk.dataset.no);
    if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1400); }
    return;
  }
  const t = e.target.closest("button,a"); if (!t) return;
  if (typeof stReadOnly === "function" && stReadOnly() && (t.id === "fab-add" || t.id === "b-edit" || t.id === "b-add" || t.dataset.addplace !== undefined || t.dataset.edit !== undefined || t.dataset.hoAdd !== undefined || t.dataset.shdel !== undefined || t.dataset.stay !== undefined || t.dataset.tstart !== undefined || t.dataset.fledit !== undefined || t.dataset.bkread !== undefined || t.dataset.flimp !== undefined || t.dataset.fladd !== undefined || t.dataset.addap !== undefined || t.dataset.apedit !== undefined || t.dataset.aprm !== undefined || t.dataset.apchg !== undefined || t.dataset.flrm !== undefined || t.dataset.bkdel !== undefined || t.dataset.ex !== undefined || t.dataset.mv !== undefined || t.dataset.del !== undefined || t.dataset.addx !== undefined)) return toast("ทริปนี้ดูอย่างเดียว แก้ไขไม่ได้");
  if (t.dataset.sheet !== undefined) return openSheet(+t.dataset.sheet);
  if (t.closest("dialog.sheet")) { if (LAST_SHEET >= 0 && (t.dataset.edit !== undefined || t.dataset.near !== undefined || t.dataset.ask)) { const li = LAST_SHEET; DLG_NEXT = () => openSheet(li); } if (t.tagName === "A") setTimeout(() => { const d = $("#dlg"); if (d.open && d.classList.contains("sheet")) d.close(); }, 0); else $("#dlg").close(); }   // เลือกเมนูแล้วปิดแผ่นก่อน (การกระทำถัดไปอาจเปิดหน้าต่างใหม่) · ลิงก์ (รีวิว/หมุด) ปิดหลังเบราว์เซอร์เริ่มเปิดลิงก์แล้ว ไม่ซ่อนลิงก์ทิ้งก่อนเปิด
  if (t.dataset.step !== undefined) return flyToStep(+t.dataset.step);
  if (t.dataset.addday !== undefined) return;   // จัดการใน trips.js
  if (t.dataset.jump) { const el = document.getElementById("stop-" + t.dataset.jump); if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1400); } return; }
  if (t.id === "fab-add" || t.dataset.addplace !== undefined) return placeForm(null);
  if (t.id === "pick-x") return cancelPick();
  if (t.dataset.edit !== undefined) return placeForm(+t.dataset.edit);
  if (t.dataset.mtplan) { const x = PLAN[+t.dataset.mtplan]; if (x) M().planTo(x.p, x.prev && x.prev.kind !== "air" ? x.prev : null); return; }
  if (t.dataset.done) { S.done = S.done || {}; if (S.done[t.dataset.done]) delete S.done[t.dataset.done]; else S.done[t.dataset.done] = Date.now(); save(); haptic(); const y = window.scrollY; renderDays(); window.scrollTo(0, y); return; }
  if (t.classList.contains("chip")) { cur = +t.dataset.i; editing = false; renderChips(); renderDays(); return; }
  if (t.classList.contains("tab")) return show(t.dataset.v);
  if (t.dataset.copy) return copy(t.dataset.copy);
  if (t.dataset.showZh) return showPhrase({ zh: t.dataset.showZh, py: t.dataset.showAddr || "", th: (t.dataset.showN || "ที่พัก") + " · กรุณาพาไปที่นี่" });
  if (t.dataset.hoAdd !== undefined) { if (typeof rsvForm === "function") rsvForm(null, "hotel", { f: { title: t.dataset.hoAdd, nameZh: t.dataset.hoZh || "" } }); return; }
  if (t.dataset.goRsv !== undefined) return show("rsv");
  if (t.dataset.show) { const h = showCards()[+t.dataset.show]; if (h) showPhrase({ zh: h.zh, py: "", th: h.n + " · กรุณาพาไปที่นี่" }); return; }
  if (t.dataset.shdel) { S.shows.splice(+t.dataset.shdel, 1); save(); renderNotes(); return; }
  if (t.dataset.share !== undefined) return shareDay(cur);
  if (t.dataset.stay !== undefined) return stayDialog(+t.dataset.stay);
  if (t.dataset.tstart !== undefined) return startTimeDialog();
  if (t.dataset.near !== undefined) {   // ที่เที่ยวใกล้ๆ: แทรกหลังจุดนี้ (ที่พักต้นวัน = แทรกต้นวัน, ท้ายวัน = ต่อท้าย)
    const s = SHEETS[+t.dataset.near]; if (!s) return;
    const at = s.k === "stop" ? s.i + 1 : s.prev ? S.days[cur].points.length : 0;
    return nearbyDialog(s.p.ll, String(s.p.name).split(" · ")[0], at);
  }
  if (t.dataset.fledit !== undefined) return flightForm(+t.dataset.fledit);
  if (t.dataset.bkread !== undefined) return bookReadDialog();
  if (t.dataset.flimp !== undefined) return flightImport();
  if (t.dataset.fladd !== undefined) return flightForm(null);
  if (t.dataset.addap !== undefined) return addAirportDlg(+t.dataset.addap);
  if (t.dataset.apedit !== undefined) return flightForm(+t.dataset.apedit);   // เมนูสนามบินในหน้าวัน
  if (t.dataset.aprm !== undefined) { const pi = +t.dataset.aprm; return void setTimeout(() => airRemove(pi), 60); }   // รอแผ่นเมนูปิดก่อน (เหตุการณ์ close ของแผ่นเดิมจะได้ไม่ไปปิดกล่องยืนยันใหม่)
  if (t.dataset.apchg !== undefined) return airChange(+t.dataset.apchg);
  if (t.dataset.flrm !== undefined) { const k = +t.dataset.flrm; return void setTimeout(() => flightRemoveAsk(k), 60); }
  if (t.dataset.bkdel) { S.bookings.splice(+t.dataset.bkdel, 1); save(); renderNotes(); return; }
  if (t.dataset.ask) return showPhrase(fillPhrase(phrasesNow()[0].items[0], t.dataset.ask));
  if (t.dataset.pg) return showPhrase(fillPhrase(phrasesNow()[+t.dataset.pg].items[+t.dataset.pi], langPlace));
  if (t.dataset.go) { cur = +t.dataset.go; renderChips(); renderDays(); show("days"); return; }
  if (t.dataset.mv) { const i = +t.dataset.i, by = +t.dataset.mv, a = S.days[cur].points; let j = i + by; if (j < 0 || j >= a.length) return; if (a[j].kind === "air") while (a[j + by] && a[j + by].kind === "air") j += by;   // ข้ามสนามบินทั้งชุด ไม่แทรกกลางเที่ยวบิน
    const [p] = a.splice(i, 1); a.splice(j, 0, p); if (typeof rpJoin === "function") rpJoin(S.days[cur]); save(); renderDays(); return; }
  if (t.dataset.del) { const a = S.days[cur].points, i = +t.dataset.del; confirmDlg("ลบ \"" + a[i].name + "\" ออกจากแผนวันนี้?", () => { if (typeof flAirOff === "function") flAirOff(a[i]); a.splice(i, 1); if (typeof rpJoin === "function") rpJoin(S.days[cur]); save(); renderDays(); }); return; }
  if (t.dataset.addx) {   // แทรกต่อจากจุดที่ใกล้ที่สุดในวัน (ไม่ต่อท้ายเสมอ กันเส้นทางวิ่งกลับไปกลับมา)
    const day = S.days[cur], x = day.extra.splice(+t.dataset.addx, 1)[0]; delete x.kind;
    let at = day.points.length;
    if (x.ll) { let bd = 1e9; day.points.forEach((p, i) => { if (p.ll) { const d = km(p.ll, x.ll); if (d < bd) { bd = d; at = i + 1; } } }); }
    day.points.splice(at, 0, x); save(); renderDays(); toast("เพิ่มเข้าแผนแล้ว (ต่อจากจุดที่ใกล้ที่สุด ลาก ⠿ ย้ายได้)"); return;
  }
  if (t.dataset.ex) { S.expenses.splice(+t.dataset.ex, 1); save(); renderNotes(); return; }
  if (t.id === "b-edit") { editing = !editing; renderDays(); return; }
  if (t.id === "b-add") return addPlaceDialog();
});

{ const di = tripDayIndex(); if (di >= 0 && di < S.days.length) cur = di; }
renderAll(); show("days");
/* เปิดแอปค้างข้ามคืน: ขยับ "วันนี้" ตามวันจริง */
let dayStamp = isoOf(new Date());
function dayRollover() {
  const now = isoOf(new Date()); if (now === dayStamp || document.hidden || editing || typing() || $("#dlg").open) return;
  dayStamp = now; const di = hasTrips() ? tripDayIndex() : -1;
  if (di >= 0 && di < S.days.length) cur = di;
  if (!hasTrips()) return;
  renderHero(); renderChips(); if (view === "days") renderDays(); else daysStale = true;
}
setInterval(dayRollover, 30000); document.addEventListener("visibilitychange", dayRollover);
{ const hero = document.querySelector(".hero"); if (hero && "IntersectionObserver" in window) new IntersectionObserver(es => document.body.classList.toggle("scrolled", !es[0].isIntersecting), { threshold: 0 }).observe(hero); }   // หัวใหญ่พ้นจอ = แสดงแถบหัวย่อ
if ("serviceWorker" in navigator && location.protocol !== "file:" && !isNative) {   // แอปจริงมีไฟล์ทั้งหมดในตัวแอปแล้ว ไม่ต้องใช้ service worker
  const hadSW = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js").catch(() => {});
  // มีเวอร์ชันใหม่ติดตั้งเสร็จ: บอกผู้ใช้ให้แตะโหลดใหม่ (แทนการต้องเปิดแอป 2 ครั้ง)
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadSW || window.__cdReloading || document.getElementById("updbar")) return;
    const b = document.createElement("div"); b.id = "updbar"; b.className = "pickbar";
    b.innerHTML = `<span>มีเวอร์ชันใหม่ของแอปแล้ว</span><button onclick="location.reload()">โหลดใหม่</button>`;
    document.body.appendChild(b);
  });
}
{   // v115: เลื่อนลง = ซ่อนปุ่ม + ชั่วคราว เลื่อนขึ้น/หยุดนิ่ง = แสดง (ไม่บังการ์ดสถานที่)
  let y0 = window.scrollY, tm = 0; const fab = document.getElementById("fab-add");
  addEventListener("scroll", () => { const y = window.scrollY, f = fab; if (!f) return; if (y > y0 + 6 && y > 120) f.classList.add("fab-away"); else if (y < y0 - 6) f.classList.remove("fab-away"); y0 = y; clearTimeout(tm); tm = setTimeout(() => f.classList.remove("fab-away"), 900); }, { passive: true });
}
// ขอให้เบราว์เซอร์เก็บข้อมูลถาวร (ลดโอกาสถูกล้างเมื่อพื้นที่เครื่องเหลือน้อย)
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}

/* v113: ลิงก์ Amap (uri.amap.com) บนมือถือ → ลองเปิดแอป Amap ตรง ๆ ก่อน ถ้าแอปไม่เปิดภายใน ~1.6 วินาที ค่อยเปิดหน้าเว็บ
   v130: ลิงก์ค้นหา 小红书 (www.xiaohongshu.com/search_result) ทำแบบเดียวกัน → xhsdiscover://search/result?keyword= ก่อน
   (เว็บ 小红书 บังคับล็อกอิน เลยดูรีวิวไม่ได้) ถ้าแอปไม่เปิดใน ~1.6 วิ คัดลอกคำค้นหา + แจ้งสั้น ๆ แล้วเปิดหน้าเว็บสำรอง */
document.addEventListener("click", e => {
  if (typeof isNative !== "undefined" && isNative) return; /* แอป Capacitor: native.js จัดการเปิดลิงก์เอง ไม่ยิงซ้อน */
  const a = e.target.closest && e.target.closest('a[href^="https://uri.amap.com/"],a[href^="https://www.xiaohongshu.com/search_result"]'); if (!a) return;
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/i.test(ua), and = /Android/i.test(ua); if (!ios && !and) return;
  let u; try { u = new URL(a.href); } catch (_) { return; }
  const q = u.searchParams, sch = ios ? "iosamap://" : "androidamap://", app = "sourceApplication=wanla";
  let native = "";
  const xhs = u.hostname === "www.xiaohongshu.com", kw = xhs ? (q.get("keyword") || "") : "";
  if (xhs) { if (kw) native = "xhsdiscover://search/result?keyword=" + encodeURIComponent(kw); }
  else if (u.pathname === "/navigation" && q.get("to")) {
    const [lon, lat, ...nm] = q.get("to").split(","), t = { car: 0, bus: 1, walk: 2 }[q.get("mode")] ?? 1;
    native = `${sch}${ios ? "path" : "route"}?${app}&dlat=${lat}&dlon=${lon}&dname=${encodeURIComponent(nm.join(","))}&dev=0&t=${t}`;
  } else if (u.pathname === "/marker" && q.get("position")) {
    const [lon, lat] = q.get("position").split(",");
    native = `${sch}viewMap?${app}&poiname=${encodeURIComponent(q.get("name") || "")}&lat=${lat}&lon=${lon}&dev=0`;
  } else if (u.pathname === "/search" && q.get("keyword")) {
    native = `${sch}poi?${app}&keywords=${encodeURIComponent(q.get("keyword"))}&dev=0`;
  }
  if (!native) return;
  e.preventDefault();
  let left = false, copied = false; const onHide = () => { left = true; };
  document.addEventListener("visibilitychange", onHide); window.addEventListener("pagehide", onHide);
  if (kw) { try { navigator.clipboard.writeText(kw).then(() => { copied = true; }, () => {}); } catch (_) {} }
  location.href = native;
  setTimeout(() => {
    document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onHide);
    if (left || document.hidden) return;
    if (!xhs) { location.assign(a.href); return; }
    toast(copied ? "เปิดแอป 小红书 ไม่ได้ · คัดลอกคำค้นหาแล้ว วางค้นหาในแอปได้" : "เปิดแอป 小红书 ไม่ได้ · เปิดหน้าเว็บแทน (อาจต้องล็อกอิน)");
    setTimeout(() => location.assign(a.href), 900);
  }, 1600);
}, true);

/* v113: การ์ดสนามบิน (วันแรก = มาถึง · วันสุดท้าย = ขากลับ) ข้อมูลเฉพาะที่ตรวจแหล่งได้ · ตัวเลขที่แหล่งไม่ตรงกันใส่ "ไม่ยืนยัน" */
function airportCodesForDay(di) {
  const last = di === S.days.length - 1, out = [], fl = flightsForDay(di);
  /* แหล่งเดียว: วันที่มีเที่ยวบิน = คำนวณจากเที่ยวบินที่เหลือจริงเท่านั้น (จุดสนามบินในวันเป็นสำเนา อาจค้างจากเที่ยวที่ลบ) · วันที่ไม่มีเที่ยวบิน = ใช้สนามบินที่ผู้ใช้ปักไว้เอง */
  if (fl.length) fl.forEach(x => { const c = last ? x.f.from : x.f.to; if (c && AIRPORTS[c] && !out.includes(c)) out.push(c); });
  else { const d = S.days[di]; (d.points || []).concat(d.end ? [d.end] : []).forEach(p => { if (p.kind === "air" && AIRPORTS[p.code] && !out.includes(p.code)) out.push(p.code); }); }
  const d = S.days[di];
  if (!out.length) { const city = d.city || cityOf(activeTrip()); if (city === "chengdu") out.push("CTU", "TFU"); else if (city === "tokyo") out.push("NRT", "HND"); else if (city === "sendai") out.push("SDJ"); }
  return out;
}
function airportCardHTML(di) {
  const n = S.days.length; if (di !== 0 && di !== n - 1) return "";
  const codes = airportCodesForDay(di), arrive0 = di === 0, ro = typeof stReadOnly === "function" && stReadOnly();
  const addBtn = ro ? "" : `<button class="btn apc-add" data-addap="${di}">➕ ${arrive0 ? "เพิ่มสนามบินที่ขึ้นเครื่อง/ลงเครื่อง" : "เพิ่มสนามบินขากลับ"}</button>`;
  if (!codes.length) return ro ? "" : `<div class="apc apc-empty"><b>✈️ ${arrive0 ? "สนามบินวันแรก" : "สนามบินวันสุดท้าย"}</b><span class="mut">ยังไม่มีสนามบินในวันนี้ เพิ่มเพื่อให้ขึ้นการ์ดและแผนที่</span>${addBtn}</div>`;
  const arrive = di === 0, c = dayCountryOf(di), isCN = c === "cn";
  const one = code => {
    const a = AIRPORTS[code], I = AP_INFO[code] || null, ll = apLL(code), p = { zh: a[3], ll };
    return `<div class="apc-a"><div class="apc-n"><b>${esc(a[2])}</b> <span class="mut">${code}</span></div>
      ${I ? `<div class="apc-r"><span>วิธีไป</span>${esc(I.how)}</div>
      <div class="apc-r"><span>เวลา</span>${esc(I.time)}</div>` : `<div class="apc-r mut">ยังไม่มีข้อมูลวิธีไป/เวลาของสนามบินนี้ เปิดแผนที่ดูเส้นทางได้</div>`}
      <a class="lnk" href="${esc(NAV.pin(p, c))}" target="_blank" rel="noopener">เปิดใน ${isCN ? "Amap" : "Google Maps"}</a></div>`;
  };
  return `<details class="apc"><summary><b>✈️ ${arrive ? "สนามบินขามา" : "สนามบินขากลับ"}</b><span class="mut">${codes.map(k => AIRPORTS[k][2]).join(" / ")}</span></summary>
    ${codes.map(one).join("")}
    ${arrive ? "" : `<div class="apc-r"><span>ถึงสนามบิน</span>ก่อนเครื่องออกกี่ชั่วโมง ไม่ยืนยัน เช็กกับสายการบิน</div>`}
    <div class="apc-r"><span>เช็กก่อนไป</span>${arrive ? "พาสปอร์ต · วีซ่า/ยกเว้นวีซ่า · eSIM หรือซิม · ที่อยู่ที่พักไว้โชว์ตม." : "พาสปอร์ต · บอร์ดดิ้งพาส · ของเหลวในกระเป๋าขึ้นเครื่อง · ใบเสร็จขอคืนภาษี (ถ้ามี)"}</div>
    <div class="mut apc-s">${(srcs => srcs.length ? `ที่มา: ${srcs.join(", ")} · ตัวเลขเป็นค่าประมาณ ตรวจซ้ำก่อนเดินทาง` : "ตรวจข้อมูลกับสนามบิน/สายการบินก่อนเดินทาง")([...new Set(codes.flatMap(k => AP_INFO[k] ? AP_INFO[k].src.split(", ") : []))])}</div>${addBtn}</details>`;
}
