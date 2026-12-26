/* ===== วิธีเดินทางระหว่างสถานที่ (เลือกได้ต่อช่วง): เดิน · รถไฟฟ้า · รถยนต์ · อัตโนมัติ =====
   p.legMode = วิธีไปถึงจุด p จากจุดก่อนหน้า
   - เดิน: ระยะ x1.3 ความเร็ว 4.5 กม./ชม. แผนที่เป็นเส้นประแบบรอยเท้า
   - รถไฟฟ้า: ใช้ตัวค้นเส้นทางรถไฟฟ้าในแอป บอกขึ้น-ลงสถานีไหน สายอะไร แผนที่เป็นสีของสาย
   - รถยนต์: เส้นทางตามถนนจริงจาก OSRM (OpenStreetMap) เมื่อมีเน็ต เก็บไว้ใช้ซ้ำ ไม่มีเน็ต = ประมาณจากระยะ
     (เซิร์ฟเวอร์สาธารณะของ OSRM ใช้ทดสอบเท่านั้น ก่อนขายจริงต้องเปลี่ยนเป็นเซิร์ฟเวอร์ของเราเองหรือ API ของ Amap) */
/* ไม่มีโหมดเรียก Didi/แท็กซี่ในแอป (ผู้ใช้เรียกรถในแอปภายนอกเอง ผ่านปุ่มนำทาง Amap/Google Maps) · "car" = ประมาณเวลารถยนต์ตามถนน */
const legModes = () => [["auto", "✨", "อัตโนมัติ"], ["walk", "🚶", "เดิน"], ["metro", "🚇", "รถไฟฟ้า"], ["car", "🚗", "รถยนต์"]];
const ROUTE_KEY = "cd-route-v1";
let ROUTES = {}; try { ROUTES = JSON.parse(localStorage.getItem(ROUTE_KEY)) || {}; } catch (e) { ROUTES = {}; }
const routeInflight = new Set(); let _routeRerender = 0;
const rk = (a, b) => a.ll.map(x => x.toFixed(4)).join(",") + ";" + b.ll.map(x => x.toFixed(4)).join(",");
const fmtM = d => d < 1 ? Math.round(d * 1000 / 10) * 10 + " ม." : d.toFixed(1) + " กม.";
const wgs = p => GEO.gcj2wgs(p.ll);

function carRoute(a, b, fetchIt) {
  const k = rk(a, b); if (ROUTES[k]) return ROUTES[k];
  if (!fetchIt || navigator.onLine === false || routeInflight.has(k)) return null;   // โหมดอัตโนมัติไม่โหลดเส้นทาง (ใช้ค่าประมาณ) โหลดเมื่อเลือกรถยนต์เอง
  routeInflight.add(k);
  const [x1, y1] = wgs(a), [x2, y2] = wgs(b);
  const ctl = new AbortController(); setTimeout(() => ctl.abort(), 9000);
  fetch(`https://router.project-osrm.org/route/v1/driving/${x1.toFixed(6)},${y1.toFixed(6)};${x2.toFixed(6)},${y2.toFixed(6)}?overview=simplified&geometries=geojson`, { signal: ctl.signal })
    .then(r => r.ok ? r.json() : null).then(j => {
      const r = j && j.routes && j.routes[0]; if (!r) return;
      ROUTES[k] = { km: r.distance / 1000, min: Math.round(r.duration / 60), coords: r.geometry.coordinates };
      const keys = Object.keys(ROUTES); if (keys.length > 300) keys.slice(0, keys.length - 300).forEach(x => delete ROUTES[x]);
      try { localStorage.setItem(ROUTE_KEY, JSON.stringify(ROUTES)); } catch (e) { }
      clearTimeout(_routeRerender); _routeRerender = setTimeout(() => { if (view === "days") { const y = scrollY; renderDays(); scrollTo(0, y); } }, 400);
    }).catch(() => { }).finally(() => routeInflight.delete(k));
  return null;
}
const _mplan = new Map();
function metroPlan(a, b) {
  const m = M(); if (!m.planBetween) return null;
  const k = m.city + "|" + rk(a, b); if (!_mplan.has(k)) _mplan.set(k, m.planBetween(a, b)); return _mplan.get(k);
}

/* ข้อมูลช่วงทาง: mode, km, min, icon, text, detail(HTML), geo=[{k:"walk"|"line"|"car", c, coords}] */
function legInfo(a, b, force) {
  if (!a || !b || !a.ll || !b.ll || b.leg === "flight" || (typeof airGap === "function" && airGap(a, b))) return null;
  const d = km(a.ll, b.ll); if (d < .03) return null;
  let mode = force || b.legMode || "auto"; if (mode === "taxi") mode = "car";   // ข้อมูลเก่าที่เคยตั้ง taxi
  const straight = [wgs(a), wgs(b)];
  const walkInfo = () => { const road = d * 1.3, min = Math.max(2, Math.round(road / 4.5 * 60)); return { mode: "walk", km: road, min, icon: "🚶", text: `เดิน ${fmtM(road)} · ~${min} นาที`, geo: [{ k: "walk", coords: straight }] }; };
  const carInfo = fetchIt => {
    const r = carRoute(a, b, fetchIt);
    if (r) return { mode: "car", km: r.km, min: r.min + 4, icon: "🚗", text: `รถยนต์ ~${r.min + 4} นาที · ${fmtM(r.km)} ตามถนน`, geo: [{ k: "car", coords: r.coords }] };
    const road = d * 1.3, min = Math.round(d >= 15 ? road / 50 * 60 + 10 : road / 25 * 60 + 5);
    return { mode: "car", km: road, min, icon: "🚗", text: `รถยนต์ ~${min} นาที · ~${fmtM(road)} (ประมาณ${fetchIt && navigator.onLine !== false ? " กำลังโหลดเส้นทางถนน" : ""})`, geo: [{ k: "car", coords: straight }] };
  };
  if (mode === "walk") return walkInfo();
  if (mode === "car") return carInfo(true);
  /* ญี่ปุ่นในเมืองยังไม่มีข้อมูลสายรถไฟในแอป: บอกว่าไปรถไฟ ให้ดูสายใน Google Maps */
  const transitInfo = () => { const road = d * 1.3, min = Math.round(road >= 30 ? road + 20 : road / 20 * 60 + 10); return { mode: "transit", km: road, min, icon: "🚇", text: `รถไฟ / เดินทาง ~${min} นาที · ${fmtM(road)} (ดูสายใน Google Maps)`, geo: [{ k: "car", coords: straight }] }; };
  if (mode === "metro") {
    const pl = metroPlan(a, b);
    if (!pl && placeCountry(b) === "jp") return transitInfo();
    if (!pl) return Object.assign(carInfo(false), { note: "เมืองนี้/ช่วงนี้ไม่มีรถไฟฟ้าที่ใช้ได้ จึงแสดงแบบรถยนต์แทน" });
    if (!pl.legs) return Object.assign(walkInfo(), { mode: "metro", icon: "🚶", note: "ใกล้มาก เดินเร็วกว่ารถไฟฟ้า" });
    const first = pl.legs[0], last = pl.legs[pl.legs.length - 1], hops = pl.legs.reduce((s, g) => s + g.n, 0);
    const geo = [{ k: "walk", coords: [wgs(a), pl.fromP] }].concat(pl.legs.map(g => ({ k: "line", c: g.c, coords: g.path })), [{ k: "walk", coords: [pl.toP, wgs(b)] }]);
    const chip = g => `<span class="lchip" style="background:${g.c}">${esc(g.id)}</span>`;
    const detail = pl.legs.map((g, i) => `<div class="mt-step">${chip(g)} ${i ? "ต่อสาย" : "ขึ้นที่"} <b>${esc(g.from)}</b>${g.fromE ? " " + esc(g.fromE) : ""} → ลง <b>${esc(g.to)}</b>${g.toE ? " " + esc(g.toE) : ""} <span class="mut">(${g.n} ป้าย)</span></div>`).join("") + `<div class="mut" style="font-size:15px">เดินไปสถานี ~${pl.wa} นาที · เดินจากสถานีถึงที่หมาย ~${pl.wb} นาที</div>`;
    return { mode: "metro", km: d * 1.3, min: pl.min, icon: "🚇", text: `${first.id === last.id ? "สาย " + first.id : "สาย " + pl.legs.map(g => g.id).join(" → ")} · ${first.from} → ${last.to} (${hops} ป้าย) · ~${pl.min} นาที`, detail, geo };
  }
  // อัตโนมัติ: ใกล้ = เดิน, ไกลมาก = รถ, ที่เหลือ = รถไฟฟ้าถ้ามี ไม่งั้นรถยนต์
  if (d < 1.2) return Object.assign(walkInfo(), { auto: true });
  if (d >= 15 && placeCountry(b) !== "jp") return Object.assign(carInfo(), { auto: true });   // v119: ญี่ปุ่นไปต่อที่เงื่อนไขรถไฟ ไม่ตกเป็นรถยนต์ตั้งแต่ 15 กม.
  const pl = metroPlan(a, b);
  if (pl && pl.legs) return Object.assign(legInfo(a, b, "metro"), { auto: true });
  if (placeCountry(b) === "jp") {   // v115: ญี่ปุ่นในเมืองยังไม่มีข้อมูลสายรถไฟในแอป → ไม่ขึ้นเป็นรถยนต์ บอกว่าไปรถไฟ/เดินทางสาธารณะ ให้ดูสายใน Google Maps (จีนไม่เปลี่ยน)
    return Object.assign(transitInfo(), { auto: true });
  }
  return Object.assign(carInfo(), { auto: true });
}

/* แถวระหว่างการ์ด: แตะเพื่อเลือกวิธีเดินทาง */
let LEGROWS = [];
function legRowHTML(prev, p) {
  if (p.leg === "flight") return `<li class="leg flight">✈ ${esc(p.legText || "")}</li>`;
  if (!prev || !prev.ll || !p.ll || (typeof airGap === "function" && airGap(prev, p))) return "";
  if (p.legText && !p.legMode) return `<li class="leg">${esc(p.legText)}</li>`;   // ช่วงที่มีข้อความจากแผนเดิม (เช่น รถยนต์ขึ้นเขา)
  const x = legInfo(prev, p); if (!x) return "";
  LEGROWS.push({ prev, p });
  return `<li class="leg"><button class="leg-btn" data-legi="${LEGROWS.length - 1}"><span class="lg-i">${x.icon}</span><span class="lg-t">${esc(x.text)}${x.auto ? ` <span class="mut">· อัตโนมัติ</span>` : ""}</span><span class="lg-e">เปลี่ยน ▾</span></button></li>`;
}
function legDialog(k) {
  const r = LEGROWS[k]; if (!r) return; const { prev, p } = r, cur0 = p.legMode === "taxi" ? "car" : (p.legMode || "auto");
  const nm = q => esc(String(q.name).split(" · ")[0]);
  const opts = legModes().map(([m, ic, l]) => {
    const x = legInfo(prev, p, m); if (!x) return "";
    return `<button class="leg-opt${m === cur0 ? " on" : ""}" data-lm="${m}"><span class="lo-h">${ic} ${l}${m === cur0 ? " ✓" : ""}</span><span class="lo-t">${esc(x.text)}${x.note ? " · " + esc(x.note) : ""}</span>${m === "metro" && x.detail ? `<span class="lo-d">${x.detail}</span>` : ""}</button>`;
  }).join("");
  const amap = m => navMode(prev, p, m);
  dlg(`<h3 style="margin-top:0">ไปยังไง</h3><p class="mut" style="margin:-4px 0 10px">${nm(prev)} → <b>${nm(p)}</b> · ${fmtM(km(prev.ll, p.ll))} เส้นตรง</p>${opts}
    <div class="acts" style="margin-top:10px"><a class="btn" href="${esc(amap("walk"))}" target="_blank" rel="noopener">🚶 ${navName(placeCountry(p))}</a><a class="btn" href="${esc(amap("bus"))}" target="_blank" rel="noopener">🚇 ${navName(placeCountry(p))}</a><a class="btn" href="${esc(amap("car"))}" target="_blank" rel="noopener">🚗 ${navName(placeCountry(p))}</a></div>
    <p class="mut" style="font-size:15px;margin:8px 0 0">เวลาเป็นค่าประมาณ รถไฟฟ้าคิดจากจำนวนป้ายและการเปลี่ยนสาย (ไม่ใช่ตารางเดินรถจริง) เส้นทางรถยนต์ตามถนนต้องมีเน็ต · เส้นทาง © OpenStreetMap / OSRM</p>`);
  /* sequence() คืนสำเนา ต้องบันทึกลงข้อมูลจริงของวัน (จุดในแผน หรือที่พักท้ายวัน) */
  const day = S.days[cur], src = p._pi != null ? day.points[p._pi] : day.end && p.zh === day.end.zh ? day.end : null;
  document.querySelectorAll("[data-lm]").forEach(b => b.onclick = () => { const m = b.dataset.lm; if (!src) return toast("ช่วงนี้ตั้งวิธีเดินทางไม่ได้"); if (m === "auto") delete src.legMode; else src.legMode = m; save(); document.getElementById("dlg").close(); const y = scrollY; renderDays(); scrollTo(0, y); toast("ตั้งวิธีเดินทางแล้ว"); });
}

/* หมุด "+" บนแผนที่ (ตัวเลือกเพิ่มเติมของวัน): แตะเพื่อดูว่าคืออะไร และเพิ่มเข้าแผนได้ */
function extraSheet(xi) {
  const p = (S.days[cur].extra || [])[xi]; if (!p) return;
  sheet(`<div class="sh-h">${esc(String(p.name).split(" · ")[0])}</div><div class="sh-s">${esc(p.zh || "")}</div>${p.desc ? `<p style="margin:6px 4px 10px;font-size:15px">${esc(p.desc)}</p>` : ""}
    <div class="sh-list"><button class="sh-item" data-addx="${xi}"><i>➕</i>เพิ่มเข้าแผนวันนี้</button><a class="sh-item" href="${esc(goUrl(p))}" target="_blank" rel="noopener"><i>🧭</i>พาไปเลย (${navName(placeCountry(p))})</a><a class="sh-item" href="${esc(amapOpen(p))}" target="_blank" rel="noopener"><i>📍</i>ดูหมุดใน ${navName(placeCountry(p))}</a></div>`);
}

document.addEventListener("click", e => {
  const lb = e.target.closest && e.target.closest("[data-legi]"); if (lb) return legDialog(+lb.dataset.legi);
});
