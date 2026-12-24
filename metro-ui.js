/* รถไฟฟ้า: ค้นเส้นทาง + แผนที่ + สถานีใกล้สถานที่ (ข้อมูลจาก metro-<เมือง>.js / OSM) — สร้างแยกต่อเมือง */
const mtBackHTML = `<button class="btn ghost" type="button" data-mtback style="margin:0 0 10px">← กลับไปแผนรายวัน</button>`;   // หน้านี้เปิดจากการ์ดสถานที่ ไม่มีแท็บแล้ว
function makeMT(CITY) {
  const METRO = METRO_DATA[CITY], CI = CITIES[CITY];
  const HOP = 2.5, XFER = 5;           // นาที: ค่าประมาณเอง ไม่ใช่ตารางเดินรถจริง
  const st = METRO.stations, lines = METRO.lines;
  const lname = i => lines[i].n || ("สาย " + lines[i].id);
  const lum = c => { if (typeof c !== "string") return 0; let h = c.trim(); if (/^#[0-9a-f]{3}$/i.test(h)) h = "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; if (!/^#[0-9a-f]{6}$/i.test(h)) return 0; const n = parseInt(h.slice(1), 16), f = x => { x /= 255; return x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }; return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255); };
  const txt = c => { const l = lum(c); return (1.05 / (l + 0.05)) >= ((l + 0.05) / 0.05) ? "#fff" : "#000"; };
  const lchip = i => `<span class="lchip" style="background:${lines[i].c};color:${txt(lines[i].c)}">${esc(lines[i].id)}</span>`;
  const label = s => `${s.e ? s.e + " · " : ""}${s.z}`;

  // กราฟ: โหนด = สถานี×สาย
  const adj = new Map(), key = (s, l) => s * 64 + l;
  const addE = (a, b, w) => { if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []); adj.get(a).push([b, w]); adj.get(b).push([a, w]); };
  lines.forEach((L, li) => {
    L.edges.forEach(([a, b]) => addE(key(a, li), key(b, li), HOP));
    if (L.loop && L.seq.length > 2) addE(key(L.seq[0], li), key(L.seq[L.seq.length - 1], li), HOP);
  });
  st.forEach((s, si) => { for (let i = 0; i < s.l.length; i++) for (let j = i + 1; j < s.l.length; j++) addE(key(si, s.l[i]), key(si, s.l[j]), XFER); });

  function route(a, b) {
    if (a === b) return null;
    const dist = new Map(), prev = new Map(), pq = [];
    st[a].l.forEach(l => { dist.set(key(a, l), 0); pq.push([0, key(a, l)]); });
    const goal = new Set(st[b].l.map(l => key(b, l)));
    let end = null;
    while (pq.length) {
      pq.sort((x, y) => x[0] - y[0]);
      const [d, u] = pq.shift();
      if (d > (dist.get(u) ?? 1e9)) continue;
      if (goal.has(u)) { end = u; break; }
      for (const [v, w] of adj.get(u) || []) {
        const nd = d + w;
        if (nd < (dist.get(v) ?? 1e9)) { dist.set(v, nd); prev.set(v, u); pq.push([nd, v]); }
      }
    }
    if (end == null) return null;
    const path = []; for (let c = end; c != null; c = prev.get(c)) path.push(c); path.reverse();
    const nodes = path.map(k => [Math.floor(k / 64), k % 64]);
    // รวมเป็นช่วงต่อสาย
    const legs = [];
    nodes.forEach(([s, l], i) => {
      const last = legs[legs.length - 1];
      if (i === 0) { legs.push({ l, stops: [s] }); return; }
      if (nodes[i - 1][0] === s && nodes[i - 1][1] !== l) { legs.push({ l, stops: [s] }); return; }
      last.stops.push(s);
    });
    const real = legs.filter(g => g.stops.length > 1);
    return { legs: real, minutes: Math.round(dist.get(end)), nodes: nodes.map(n => n[0]).filter((s, i, arr) => i === 0 || s !== arr[i - 1]) };
  }

  // สถานีใกล้สถานที่ (ระยะเส้นตรง ใช้พิกัด WGS-84 ที่แปลงจาก Amap)
  function nearest(p) {
    if (!p || !p.ll) return null;
    const w = GEO.gcj2wgs(p.ll);
    let best = -1, bd = 1e9;
    st.forEach((s, i) => { const d = km(w, s.p); if (d < bd) { bd = d; best = i; } });
    return { i: best, s: st[best], d: bd };
  }

  /* ----- แผนที่ ----- */
  const SC = 1000, LAT0 = CI.center[1], LNG0 = CI.center[0], KX = Math.cos(LAT0 * Math.PI / 180);
  const px = p => [(p[0] - LNG0) * KX * SC, -(p[1] - LAT0) * SC];
  let mv = { cx: 0, cy: 0, w: 240 }, hl = null, hiRoute = null, showTrip = true;
  /* ----- สถานที่ในทริปตามวัน (tday = ลำดับวัน, -1 = ทุกวัน) ----- */
  let tday = -1, dayPicked = false;
  function tripPlaces() {
    const days = tday == null || tday < 0 ? S.days.map((d, i) => i) : [tday];
    const out = [], seen = new Set();
    days.forEach(di => {
      const d = S.days[di]; if (!d) return;
      sequence(d).forEach(p => {
        if (!p.ll || p.kind === "air") return;
        const k = p.ll.join(",") + (tday >= 0 ? "" : di); if (seen.has(k)) return; seen.add(k);
        out.push({ name: String(p.name).split(" · ")[0], zh: p.zh, ll: p.ll, no: p.kind === "hotel" ? "H" : p.no, hotel: p.kind === "hotel", c: d.c, day: di });
      });
    });
    return out;
  }
  const dayHotel = () => { if (tday == null || tday < 0) return base(); const d = S.days[tday]; return [d.start, d.end].find(p => p && p.kind === "hotel" && p.ll) || base(); };
  /* ----- ปลายทางแบบสถานที่: A/B = { st: ลำดับสถานี } หรือ { p: สถานที่ } ----- */
  let A = null, B = null, plan = null, selP = null;
  const epName = e => !e ? "" : e.p ? e.p.name : st[e.st].z;
  function stCands(e) {
    if (e.st != null) return [{ i: e.st, d: 0 }];
    const w = GEO.gcj2wgs(e.p.ll);
    return st.map((s, i) => ({ i, d: km(w, s.p) })).sort((a, b) => a.d - b.d).slice(0, 3).filter((c, k) => k === 0 || c.d < 2.5);
  }
  function makePlan() {
    if (!A || !B) return null;
    if (A.p && B.p && km(A.p.ll, B.p.ll) < 1) return { walkOnly: km(A.p.ll, B.p.ll) };
    let best = null;
    stCands(A).forEach(a => stCands(B).forEach(b => {
      if (a.i === b.i) return;
      const r = route(a.i, b.i); if (!r) return;
      const wa = a.d ? walkMin(a.d) : 0, wb = b.d ? walkMin(b.d) : 0, tot = wa + r.minutes + wb;
      if (!best || tot < best.tot) best = { r, a, b, wa, wb, tot };
    }));
    // เทียบกับเดินทั้งหมด: ถ้าเดินเร็วกว่าหรือพอๆ กัน แนะนำให้เดิน
    const wd = A.p && B.p ? km(A.p.ll, B.p.ll) : null, walkAll = wd != null ? walkMin(wd) : null;
    if (walkAll != null && (!best || walkAll <= best.tot + 3)) return { walkOnly: wd, alt: best };
    if (best && walkAll != null && walkAll <= 35) best.walkAll = walkAll;
    return best;
  }
  function mapSVG(svgW, svgH) {
    const pxW = svgW || 360, h = mv.w * (svgH / pxW), x0 = mv.cx - mv.w / 2, y0 = mv.cy - h / 2, u = mv.w / pxW;   // u = หน่วยแผนที่ต่อพิกเซล
    let s = `<svg id="mtsvg" viewBox="${x0.toFixed(2)} ${y0.toFixed(2)} ${mv.w.toFixed(2)} ${h.toFixed(2)}" role="img" aria-label="แผนที่รถไฟฟ้า${CI.th}" style="touch-action:none;display:block;width:100%;height:${svgH}px;background:var(--map);border-radius:16px">`;
    lines.forEach((L, li) => {
      const dim = hl != null && hl !== li || (hiRoute && hl == null);
      (METRO.ways[L.id] || []).forEach(w => {
        let d = ""; for (let i = 0; i < w.length; i += 2) { const [x, y] = px([w[i], w[i + 1]]); d += (i ? "L" : "M") + x.toFixed(2) + "," + y.toFixed(2); }
        s += `<path d="${d}" fill="none" stroke="${L.c}" stroke-width="${dim ? 2 : 4}" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" opacity="${dim ? .22 : .95}"/>`;
      });
    });
    if (hiRoute) {
      let d = ""; hiRoute.nodes.forEach((si, i) => { const [x, y] = px(st[si].p); d += (i ? "L" : "M") + x.toFixed(2) + "," + y.toFixed(2); });
      s += `<path d="${d}" fill="none" stroke="var(--halo)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path d="${d}" fill="none" stroke="#111" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" stroke-dasharray="1 9" />`;
    }
    const rS = 4.5 * u, rI = 6.5 * u, fs = 11 * u, showLab = mv.w < 38;
    st.forEach((q, i) => {
      const [x, y] = px(q.p), inter = q.l.length > 1;
      if (x < x0 - 20 || x > x0 + mv.w + 20 || y < y0 - 20 || y > y0 + h + 20) return;
      const onR = hiRoute && hiRoute.nodes.includes(i);
      if (hl != null && !q.l.includes(hl) && !onR && !inter) return;
      s += `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(onR ? rI : inter ? rI : rS).toFixed(2)}" fill="var(--surface)" stroke="${onR ? "#111" : "var(--fg)"}" stroke-width="${inter || onR ? 2.2 : 1.4}" vector-effect="non-scaling-stroke" data-st="${i}" style="cursor:pointer"/>`;
      if (showLab || (mv.w < 70 && inter) || onR) s += `<text x="${(x + rI + 2 * u).toFixed(2)}" y="${(y + fs * .35).toFixed(2)}" font-size="${fs.toFixed(2)}" class="mt-lab">${esc(q.z)}</text>`;
    });
    if (plan && plan.r) {   // เส้นเดินจาก/ไปสถานี
      [[A, plan.a.i], [B, plan.b.i]].forEach(([e, si]) => { if (!e.p) return; const [x1, y1] = px(GEO.gcj2wgs(e.p.ll)), [x2, y2] = px(st[si].p); s += `<path d="M${x1.toFixed(2)},${y1.toFixed(2)}L${x2.toFixed(2)},${y2.toFixed(2)}" stroke="#111" stroke-width="3" stroke-dasharray="2 6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`; });
    }
    if (showTrip) {
      const num = tday != null && tday >= 0;
      tripPlaces().forEach((p, k) => {
        const [x, y] = px(GEO.gcj2wgs(p.ll));
        if (x < x0 - 5 || x > x0 + mv.w + 5 || y < y0 - 5 || y > y0 + h + 5) return;
        const r = (num ? 9 : 5.5) * u, fill = p.hotel ? "var(--jade)" : p.c;
        s += `<g data-tp="${k}" style="cursor:pointer"><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${r.toFixed(2)}" fill="${fill}" stroke="#fff" stroke-width="1.8" vector-effect="non-scaling-stroke" data-tp="${k}"/>${num || p.hotel ? `<text x="${x.toFixed(2)}" y="${(y + 3.6 * u).toFixed(2)}" font-size="${(10 * u).toFixed(2)}" text-anchor="middle" fill="#fff" font-weight="700" data-tp="${k}">${esc(p.no)}</text>` : ""}</g>`;
      });
    }
    [[A, "A"], [B, "B"]].forEach(([e, t]) => {
      if (!e) return; const [x, y] = px(e.p ? GEO.gcj2wgs(e.p.ll) : st[e.st].p);
      s += `<g><circle cx="${x.toFixed(2)}" cy="${(y - 16 * u).toFixed(2)}" r="${(9 * u).toFixed(2)}" fill="${t === "B" ? "var(--sky)" : "var(--accent)"}" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/><text x="${x.toFixed(2)}" y="${(y - 12.4 * u).toFixed(2)}" font-size="${(11 * u).toFixed(2)}" text-anchor="middle" fill="#fff" font-weight="700">${t}</text></g>`;
    });
    return s + "</svg>";
  }
  function svgRedraw() {
    const box = document.getElementById("mtmap"); if (!box) return;
    const w = box.clientWidth || 360, h = 420;
    box.innerHTML = mapSVG(w, h);
  }
  const glOK = () => BM.ok() && !MAP_DEAD.has(CITY);   // โหลดแผนที่ถนนไม่ได้ = ใช้ผังเส้นทาง SVG
  const redraw = () => glOK() ? updateGL() : svgRedraw();

  /* ----- แผนที่ถนนจริง (MapLibre) ----- */
  let pendingFit = null, labelMarkers = [];
  const emptyGJ = { type: "FeatureCollection", features: [] };
  const linesGJ = () => ({ type: "FeatureCollection", features: lines.flatMap(L => (METRO.ways[L.id] || []).map(w => { const c = []; for (let i = 0; i < w.length; i += 2) c.push([w[i], w[i + 1]]); return { type: "Feature", properties: { id: L.id, c: L.c }, geometry: { type: "LineString", coordinates: c } }; })) });
  const stationsGJ = () => ({ type: "FeatureCollection", features: st.map((s, i) => ({ type: "Feature", properties: { i, z: s.z, inter: s.l.length > 1, ls: "," + s.l.map(l => lines[l].id).join(",") + "," }, geometry: { type: "Point", coordinates: s.p } })) });
  const numbered = () => tday != null && tday >= 0;
  const tripGJ = () => ({ type: "FeatureCollection", features: numbered() ? [] : tripPlaces().map((p, k) => ({ type: "Feature", properties: { c: p.hotel ? "#0F7A70" : p.c, k }, geometry: { type: "Point", coordinates: GEO.gcj2wgs(p.ll) } })) });
  const walkGJ = () => ({ type: "FeatureCollection", features: plan && plan.r ? [[A, plan.a.i], [B, plan.b.i]].filter(([e]) => e.p).map(([e, si]) => ({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [GEO.gcj2wgs(e.p.ll), st[si].p] } })) : [] });
  function initGL(o) {
    const m = o.map, lay = { "line-cap": "round", "line-join": "round" };
    m.addSource("ml", { type: "geojson", data: linesGJ() });
    m.addLayer({ id: "ml-case", type: "line", source: "ml", layout: lay, paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 10, 3.5, 15, 8], "line-opacity": .9 } });
    m.addLayer({ id: "ml-line", type: "line", source: "ml", layout: lay, paint: { "line-color": ["get", "c"], "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 15, 5], "line-opacity": .95 } });
    m.addSource("mw", { type: "geojson", data: emptyGJ });
    m.addLayer({ id: "mw-line", type: "line", source: "mw", layout: lay, paint: { "line-color": "#111", "line-width": 3.5, "line-dasharray": [.5, 2] } });
    m.addSource("mr", { type: "geojson", data: emptyGJ });
    m.addLayer({ id: "mr-case", type: "line", source: "mr", layout: lay, paint: { "line-color": "#fff", "line-width": 11 } });
    m.addLayer({ id: "mr-line", type: "line", source: "mr", layout: lay, paint: { "line-color": "#111", "line-width": 5 } });
    m.addSource("ms", { type: "geojson", data: stationsGJ() });
    m.addLayer({ id: "ms-c", type: "circle", source: "ms", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 2.2, 14, 4.5, 16, 7], "circle-color": "#fff", "circle-stroke-color": "#222", "circle-stroke-width": ["case", ["get", "inter"], 2.2, 1.3] } });
    m.addSource("mt", { type: "geojson", data: tripGJ() });
    m.addLayer({ id: "mt-c", type: "circle", source: "mt", paint: { "circle-radius": 6, "circle-color": ["get", "c"], "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
    m.on("click", "ms-c", e => { const i = +e.features[0].properties.i; pickStation(i); m.easeTo({ center: st[i].p, duration: 300 }); });
    addLocateButton(o);
    m.on("click", "mt-c", e => { const k = +e.features[0].properties.k; pickPlace(tripPlaces()[k]); });
    m.on("mouseenter", "ms-c", () => m.getCanvas().style.cursor = "pointer");
    m.on("mouseleave", "ms-c", () => m.getCanvas().style.cursor = "");
    m.on("moveend", refreshLabels);
    updateGL();
  }
  function mk(html, cls, lngLat, o) { const el = document.createElement("div"); el.className = cls; el.innerHTML = html; const mm = new maplibregl.Marker({ element: el, anchor: "left", offset: [9, 0] }).setLngLat(lngLat).addTo(o.map); labelMarkers.push(mm); }
  function refreshLabels() {
    const o = BM.get("metro"); if (!o || !o.loaded) return;
    labelMarkers.forEach(x => x.remove()); labelMarkers = [];
    const m = o.map, z = m.getZoom(), b = m.getBounds(), want = new Set();
    if (hiRoute) hiRoute.nodes.forEach(i => want.add(i));
    if (sel != null) want.add(sel);
    if (z >= 13.2) { let n = 0; for (let i = 0; i < st.length && n < 70; i++) { const p = st[i].p; if (b.contains(p) && (z >= 14.2 || st[i].l.length > 1)) { want.add(i); n++; } } }
    want.forEach(i => mk(esc(st[i].z), "mlab" + (hiRoute && hiRoute.nodes.includes(i) ? " strong" : ""), st[i].p, o));
    const pin = (cls, text, ll, color, onTap, anchor) => {
      const el = document.createElement("div"); el.className = cls; el.textContent = text; if (color) el.style.setProperty("--c", color);
      if (onTap) el.addEventListener("click", ev => { ev.stopPropagation(); onTap(); });
      labelMarkers.push(new maplibregl.Marker({ element: el, anchor: anchor || "center" }).setLngLat(ll).addTo(m));
    };
    if (showTrip && numbered()) tripPlaces().forEach(p => pin("mk nmk" + (p.hotel ? " hotel" : ""), p.no, GEO.gcj2wgs(p.ll), p.c, () => pickPlace(p)));
    [[A, "A"], [B, "B"]].forEach(([e, t]) => e && pin("ab-pin" + (t === "B" ? " b" : ""), t, e.p ? GEO.gcj2wgs(e.p.ll) : st[e.st].p, null, null, "bottom"));
  }
  function updateGL() {
    const o = BM.get("metro"); if (!o || !o.loaded) return;
    const m = o.map, id = hl != null ? lines[hl].id : null;
    const sel2 = (a, b) => ["case", ["==", ["get", "id"], id], a, b];
    m.setPaintProperty("ml-line", "line-opacity", id ? sel2(.95, .12) : hiRoute ? .4 : .95);
    m.setPaintProperty("ml-case", "line-opacity", id ? sel2(.9, .08) : hiRoute ? .25 : .9);
    m.setFilter("ms-c", id ? ["in", "," + id + ",", ["get", "ls"]] : null);
    m.getSource("mr").setData(hiRoute ? { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: hiRoute.nodes.map(i => st[i].p) } } : emptyGJ);
    m.getSource("mt").setData(tripGJ());
    m.getSource("mw").setData(walkGJ());
    m.setLayoutProperty("mt-c", "visibility", showTrip ? "visible" : "none");
    if (pendingFit) {
      const pts = pendingFit, xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); pendingFit = null;
      m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 50, maxZoom: 15, duration: 500 });
    }
    refreshLabels();
  }
  let raf = 0; const sched = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; redraw(); }); };
  function bindMap() {
    const box = document.getElementById("mtmap"); if (!box) return;
    const ptrs = new Map(); let lastD = 0, moved = 0;
    const pxW = () => box.clientWidth || 360;
    box.onpointerdown = e => { box.setPointerCapture && box.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); lastD = 0; moved = 0; };
    box.onpointermove = e => {
      if (!ptrs.has(e.pointerId)) return;
      const p0 = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 1) { const u = mv.w / pxW(); mv.cx -= (e.clientX - p0[0]) * u; mv.cy -= (e.clientY - p0[1]) * u; moved += Math.abs(e.clientX - p0[0]) + Math.abs(e.clientY - p0[1]); sched(); }
      else if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (lastD) { mv.w = Math.min(600, Math.max(12, mv.w * lastD / d)); sched(); }
        lastD = d; moved += 10;
      }
    };
    const end = e => {
      const wasTap = ptrs.size === 1 && moved < 6; ptrs.delete(e.pointerId); lastD = 0;
      if (wasTap) {
        const t = document.elementFromPoint(e.clientX, e.clientY), g = t && t.closest && t.closest("[data-tp]");
        if (g) pickPlace(tripPlaces()[+g.dataset.tp]);
        else if (t && t.dataset && t.dataset.st !== undefined) pickStation(+t.dataset.st);
      }
    };
    box.onpointerup = end; box.onpointercancel = e => { ptrs.delete(e.pointerId); lastD = 0; };
    box.onwheel = e => { e.preventDefault(); mv.w = Math.min(600, Math.max(12, mv.w * (e.deltaY > 0 ? 1.15 : .87))); sched(); };
  }

  /* ----- สถานะ UI ----- */
  let sel = null;
  const stByText = t => { t = (t || "").trim().toLowerCase(); if (!t) return null; let i = st.findIndex(s => s.z === t || (s.e || "").toLowerCase() === t); if (i < 0) i = st.findIndex(s => s.z.startsWith(t) || (s.e || "").toLowerCase().startsWith(t)); if (i < 0) i = st.findIndex(s => s.z.includes(t) || (s.e || "").toLowerCase().includes(t)); return i < 0 ? null : i; };
  function pickStation(i) { sel = i; selP = null; renderSel(); if (glOK()) refreshLabels(); }
  function pickPlace(p) { if (!p) return; selP = p; sel = null; renderSel(); const el = document.getElementById("mtsel"); if (el) el.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
  function renderSel() {
    const el = document.getElementById("mtsel"); if (!el) return;
    const ab = `<button class="btn sm primary" style="--c:var(--accent)" data-mt="from">A เริ่มที่นี่</button><button class="btn sm primary" style="--c:var(--sky)" data-mt="to">B ไปที่นี่</button>`;
    if (selP) {
      const n = nearest(selP), d = n ? (n.d < 1 ? Math.round(n.d * 100) * 10 + " ม." : n.d.toFixed(1) + " กม.") : "";
      el.innerHTML = `<div class="sel"><div><b>${esc(selP.name)}</b> <span style="color:var(--muted)">${esc(selP.zh || "")}</span>${n ? `<div class="mut" style="font-size:15px">สถานีใกล้สุด ${esc(n.s.z)} ${n.s.l.map(lchip).join(" ")} · ${d}</div>` : ""}</div><div class="acts">${ab}</div></div>`;
      return;
    }
    if (sel == null) { el.innerHTML = ""; return; }
    const s = st[sel];
    el.innerHTML = `<div class="sel"><div><b>${esc(s.z)}</b> <span style="color:var(--muted)">${esc(s.e || "")}</span><div>${s.l.map(lchip).join(" ")}</div></div>
      <div class="acts">${ab}<button class="btn sm ghost" data-copy="${esc(s.z + "站")}">${IC.cp}ชื่อจีน</button></div></div>`;
  }
  const fmtD = d => d < 1 ? Math.round(d * 100) * 10 + " ม." : d.toFixed(1) + " กม.";
  const amapBus = () => {
    const ll = e => e.p ? e.p.ll : GEO.wgs2gcj(st[e.st].p), nm = e => e.p ? (e.p.zh || e.p.name) : st[e.st].z + "站";
    const a = ll(A), b = ll(B);
    return `https://uri.amap.com/navigation?from=${a[0]},${a[1]},${enc(nm(A))}&to=${b[0]},${b[1]},${enc(nm(B))}&mode=bus&policy=1&coordinate=gaode&callnative=1`;
  };
  function resultHTML() {
    if (!A || !B) return A || B ? `<p class="mut" style="margin:0">${A ? "เลือกจุด B (ปลายทาง) ต่อ" : "เลือกจุด A (ต้นทาง) ต่อ"} จากแผนที่ รายการด้านล่าง หรือพิมพ์ชื่อสถานี</p>` : "";
    const amap = `<a class="btn sm" href="${esc(amapBus())}" target="_blank" rel="noopener">${IC.pin}เปิดเส้นทางนี้ใน Amap (เวลาจริง)</a>`;
    if (!plan) return `<div class="warn">ไม่พบเส้นทางรถไฟฟ้าระหว่างสองจุดนี้</div><div class="acts" style="margin-top:8px">${amap}</div>`;
    if (plan.walkOnly != null) return `<div class="res"><div class="res-h"><b>เดินได้เลย ~${walkMin(plan.walkOnly)} นาที</b> · ${fmtD(plan.walkOnly)} (เส้นตรง)</div><p class="mut" style="margin:4px 0 8px">${plan.alt ? `เดินเร็วกว่าหรือพอๆ กับนั่งรถไฟฟ้า (รถไฟฟ้ารวมเดินไป-กลับสถานี ~${plan.alt.tot} นาที)` : "สองจุดอยู่ใกล้กัน นั่งรถไฟฟ้าไม่คุ้ม"} ถ้าเหนื่อยหรือฝนตก เลือกไปด้วยรถระยะสั้นในแอปแผนที่ได้</p>${amap}</div>`;
    const { r, a, b, wa, wb, tot } = plan, far = Math.max(a.d, b.d) > 2;
    let h = `<div class="res"><div class="res-h"><b>ประมาณ ${tot} นาที</b> · ${r.legs.reduce((x, g) => x + g.stops.length - 1, 0)} สถานี · เปลี่ยนสาย ${Math.max(0, r.legs.length - 1)} ครั้ง${wa + wb ? ` · เดินรวม ~${wa + wb} นาที` : ""}</div>`;
    if (plan.walkAll) h += `<p class="mut" style="margin:0 0 6px;font-size:15px">หรือเดินทั้งหมด ~${plan.walkAll} นาที</p>`;
    if (far) h += `<div class="warn" style="margin:6px 0">มีช่วงที่สถานีอยู่ไกล (${fmtD(Math.max(a.d, b.d))}) ไปด้วยรถอาจสะดวกกว่า (เปิดในแอปแผนที่)</div>`;
    if (A.p) h += `<div class="leg-row"><div class="walk-ic">🚶</div><div class="leg-b"><div><b>เดินจาก</b> ${esc(A.p.name)}</div><div class="mut">ไปสถานี ${esc(st[a.i].z)} ${esc(st[a.i].e || "")} · ${fmtD(a.d)} ~${wa} นาที</div></div></div>`;
    r.legs.forEach((g, i) => {
      const x = st[g.stops[0]], y = st[g.stops[g.stops.length - 1]];
      h += `<div class="leg-row"><div>${lchip(g.l)}</div><div class="leg-b"><div><b>${i === 0 ? "ขึ้นที่" : "เปลี่ยนสายที่"}</b> ${esc(x.z)} <span class="mut">${esc(x.e || "")}</span></div><div class="mut">นั่ง ${g.stops.length - 1} สถานี (${lname(g.l)})</div><div><b>ลงที่</b> ${esc(y.z)} <span class="mut">${esc(y.e || "")}</span></div></div></div>`;
    });
    if (B.p) h += `<div class="leg-row"><div class="walk-ic">🚶</div><div class="leg-b"><div><b>เดินไป</b> ${esc(B.p.name)}</div><div class="mut">จากสถานี ${esc(st[b.i].z)} · ${fmtD(b.d)} ~${wb} นาที</div></div></div>`;
    return h + `<div class="acts" style="margin-top:8px">${amap}</div><p class="mut" style="margin:8px 0 0;font-size:15px">เวลาเป็นค่าประมาณ (${HOP} นาที/สถานี + ${XFER} นาที/เปลี่ยนสาย + เดินจากระยะเส้นตรง) ไม่ใช่ตารางเดินรถ และไม่รวมทางออก ตรวจเวลาจริงใน Amap ก่อนใช้</p></div>`;
  }
  function abBar() {
    const el = document.getElementById("mt-ab"); if (!el) return;
    el.innerHTML = `<div class="ab-row"><span class="ab-dot a">A</span><span class="ab-t">${A ? esc(epName(A)) : `<i class="mut">แตะหมุดบนแผนที่ หรือเลือกจากรายการ</i>`}</span>${A ? `<button class="btn sm ghost" data-mtclr="A" aria-label="ล้าง A">✕</button>` : ""}</div>
      <div class="ab-row"><span class="ab-dot b">B</span><span class="ab-t">${B ? esc(epName(B)) : `<i class="mut">ปลายทาง</i>`}</span>${B ? `<button class="btn sm ghost" data-mtclr="B" aria-label="ล้าง B">✕</button>` : ""}</div>`;
  }
  function doSearch() {
    plan = makePlan(); hiRoute = plan && plan.r ? plan.r : null; hl = null;
    abBar();
    const el = document.getElementById("mtres"); if (el) el.innerHTML = resultHTML();
    const fitPts = [];
    if (hiRoute) hiRoute.nodes.forEach(i => fitPts.push(st[i].p));
    [A, B].forEach(e => e && fitPts.push(e.p ? GEO.gcj2wgs(e.p.ll) : st[e.st].p));
    if (fitPts.length > 1) {
      if (glOK()) pendingFit = fitPts;
      else {
        const pts = fitPts.map(px), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        mv.cx = (Math.min(...xs) + Math.max(...xs)) / 2; mv.cy = (Math.min(...ys) + Math.max(...ys)) / 2;
        mv.w = Math.max(30, Math.max(Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * (360 / 420)) * 1.3);
      }
    }
    redraw();
  }
  function setAB(a, b) {
    A = a; B = b;
    const fa = document.getElementById("mt-from"), fb = document.getElementById("mt-to");
    if (fa) fa.value = A ? epName(A) : ""; if (fb) fb.value = B ? epName(B) : "";
    doSearch();
  }
  function placesListHTML() {
    if (tday == null || tday < 0) return "";
    const ps = tripPlaces(); if (!ps.length) return `<p class="mut" style="margin:6px 2px">วันนี้ยังไม่มีสถานที่ที่มีพิกัด</p>`;
    return `<div class="tp-list">${ps.map((p, k) => `<div class="tp-row"><span class="tl-n ${p.hotel ? "h" : ""}" style="--c:${p.c}">${esc(p.no)}</span><span class="tp-n">${esc(p.name)}</span><button class="btn sm" data-tpa="${k}">A</button><button class="btn sm" data-tpb="${k}">B</button></div>`).join("")}</div>`;
  }

  function render() {
    if (!dayPicked) tday = typeof cur === "number" && S.days[cur] ? cur : -1;   // ตามวันที่กำลังดูในแท็บทริป จนกว่าจะเลือกวันเองในหน้านี้
    if (tday >= S.days.length) tday = -1;
    const opts = st.map(s => `<option value="${esc(s.z)}">${esc(s.e || "")}</option>`).join("");
    document.getElementById("v-metro").innerHTML = mtBackHTML + `
    <div class="card"><div class="panel"><h3>ไปยังไงดี · รถไฟฟ้า${CI.th} <span class="mut" style="font-weight:400">${lines.length} สาย · ${st.length} สถานี</span></h3>
      <div id="mt-ab" class="ab"></div>
      <details class="mt-typed"><summary>หรือพิมพ์ชื่อสถานี</summary>
        <input class="fld" id="mt-from" list="mt-dl" placeholder="ต้นทาง (ชื่อสถานี จีนหรืออังกฤษ)" autocomplete="off">
        <input class="fld" id="mt-to" list="mt-dl" placeholder="ปลายทาง" autocomplete="off"><datalist id="mt-dl">${opts}</datalist>
        <div class="acts"><button class="btn primary" id="mt-go" style="--c:var(--accent)">ค้นเส้นทาง</button></div></details>
      <div class="acts"><button class="btn" id="mt-sw">⇅ สลับ A/B</button><button class="btn ghost" id="mt-hotel">A = ที่พัก</button><button class="btn ghost" id="mt-here">📍 A = ตรงนี้</button></div>
      <div id="mtres" style="margin-top:12px">${resultHTML()}</div></div></div>
    <div class="section-title">เลือกวัน แล้วแตะหมุดบนแผนที่เพื่อตั้ง A/B</div>
    <div class="chips daychips" id="mt-days"><button class="chip ${tday < 0 ? "on" : ""}" data-tday="-1"><span class="d">ทุกวัน</span></button>${S.days.map((d, i) => `<button class="chip ${tday === i ? "on" : ""}" data-tday="${i}" style="--c:${d.c}"><span class="d">${esc(d.short)}</span><span class="t">${esc(d.title)}</span></button>`).join("")}</div>
    <div class="card"><div class="panel" style="padding:10px">${glOK() ? `<div id="mtmap-ph"></div>${offlineBarHTML()}` : `<div id="mtmap"></div>${BM.ok() ? offlineBarHTML() : ""}`}
      <div id="mtsel"></div>
      ${placesListHTML()}
      <div class="linechips" id="mtchips"><button class="lc ${hl == null ? "on" : ""}" data-hl="">ทุกสาย</button>${lines.map((L, i) => `<button class="lc ${hl === i ? "on" : ""}" data-hl="${i}" style="--lc:${L.c};--lct:${txt(L.c)}">${esc(L.id)}</button>`).join("")}</div>
      <label class="chk" style="border:0;min-height:36px"><input type="checkbox" id="mt-trip" ${showTrip ? "checked" : ""}><span>แสดงสถานที่ในทริปบนแผนที่ (เลขตามลำดับของวัน, H = ที่พัก)</span></label>
      <p class="mut" style="margin:6px 0 0;font-size:15px">ข้อมูลสถานีและเส้นทาง: © OpenStreetMap contributors (ODbL) ดึงเมื่อ ${esc(METRO.built)} สายหรือสถานีที่เปิดใหม่อาจยังไม่มี ไม่มีข้อมูลค่าโดยสาร ทางออก และตารางเวลา</p></div></div>`;
    if (glOK()) { BM.attach("metro", document.getElementById("mtmap-ph"), { height: 420, city: CITY, onFail: () => { if (view === "metro") renderMetro(); } }, initGL); updateGL(); refreshOfflineBars(); }
    else { svgRedraw(); bindMap(); if (BM.ok()) refreshOfflineBars(); }
    renderSel(); abBar();
    const fa = document.getElementById("mt-from"), fb = document.getElementById("mt-to");
    fa.value = A ? epName(A) : ""; fb.value = B ? epName(B) : "";
    const readEP = (inp, cur) => { const v = inp.value.trim(); if (cur && v === epName(cur)) return cur; const i = stByText(v); return i == null ? null : { st: i }; };
    document.getElementById("mt-go").onclick = () => { const a = readEP(fa, A), b = readEP(fb, B); if (!a || !b) return toast("ไม่พบสถานีที่พิมพ์ ลองเลือกจากรายการ"); setAB(a, b); };
    document.getElementById("mt-sw").onclick = () => setAB(B, A);
    document.getElementById("mt-hotel").onclick = () => { const h = dayHotel(); if (!h) return toast("ทริปนี้ยังไม่มีที่พักที่มีพิกัด"); setAB({ p: { name: String(h.name).split(" · ")[0], zh: h.zh, ll: h.ll } }, B); };
    document.getElementById("mt-here").onclick = async () => {
      try { const [lng, lat] = await getMyPos(); const ll = GEO.wgs2gcj([lng, lat]); if (!nearest({ ll }) || nearest({ ll }).d > 30) return toast("ตอนนี้อยู่นอกเขตรถไฟฟ้า" + CI.th); setAB({ p: { name: "ตำแหน่งฉัน", zh: "我的位置", ll } }, B); }
      catch (e) { toast(geoErrText(e)); }
    };
    document.getElementById("mt-trip").onchange = e => { showTrip = e.target.checked; redraw(); };
    document.getElementById("mtchips").onclick = e => { const b = e.target.closest("button"); if (!b) return; hl = b.dataset.hl === "" ? null : +b.dataset.hl; hiRoute = null; render(); };
    document.getElementById("mt-days").onclick = e => { const b = e.target.closest("[data-tday]"); if (!b) return; tday = +b.dataset.tday; dayPicked = true; selP = null; render(); };
    const on = document.querySelector("#mt-days .on"); if (on && on.scrollIntoView) on.scrollIntoView({ inline: "center", block: "nearest" });
    document.getElementById("v-metro").onclick = e => {
      const c = e.target.closest("[data-mtclr]"); if (c) return c.dataset.mtclr === "A" ? setAB(null, B) : setAB(A, null);
      const ta = e.target.closest("[data-tpa]"), tb = e.target.closest("[data-tpb]");
      if (ta || tb) { const p = tripPlaces()[+(ta || tb).dataset[ta ? "tpa" : "tpb"]]; return ta ? setAB({ p }, B) : setAB(A, { p }); }
      const b = e.target.closest("[data-mt]"); if (!b) return;
      const ep = selP ? { p: selP } : sel != null ? { st: sel } : null; if (!ep) return;
      if (b.dataset.mt === "from") setAB(ep, B); else setAB(A, ep);
      document.getElementById("mtres").scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
  }

  function planTo(p, prevP) {   // จากการ์ดสถานที่: A = จุดก่อนหน้า (หรือที่พัก) B = สถานที่นี้ คิดรวมเดินไป-กลับสถานี
    const b = nearest(p);
    if (!b || b.d > 30) return toast("สถานที่นี้อยู่นอกเขตรถไฟฟ้า" + CI.th);
    const src = prevP && prevP.ll ? prevP : base();
    const ep = q => ({ p: { name: String(q.name).split(" · ")[0], zh: q.zh, ll: q.ll } });
    tday = typeof cur === "number" ? cur : -1;
    show("metro"); render(); setAB(src ? ep(src) : null, ep(p));
  }
  function hintHTML(p) {
    const n = nearest(p); if (!n || n.d > 30) return "";   // นอกเขตรถไฟฟ้าของเมือง ไม่แสดง
    const d = n.d < .1 ? "ไม่ถึง 100 ม." : n.d < 1 ? "~" + Math.round(n.d * 10) * 100 + " ม." : "~" + n.d.toFixed(1) + " กม.";
    if (n.d > 2) return `<div class="metro-line"><span class="mdot"></span><span>สถานีรถไฟฟ้าใกล้สุดอยู่ไกล (${esc(n.s.e || n.s.z)} ${d}) ไปด้วยรถจะสะดวกกว่า</span></div>`;
    return `<div class="metro-line"><span class="mdot"></span><span>🚇 ใกล้สุด <b>${esc(n.s.z)}</b> ${esc(n.s.e || "")} ${n.s.l.map(lchip).join(" ")} ห่าง ${d} <span class="status unknown">ระยะเส้นตรง ไม่รวมทางออก</span></span></div>`;
  }
  /* แผนรถไฟฟ้าระหว่างสองสถานที่ (ไม่แตะหน้ารถไฟฟ้า) ใช้กับแถววิธีเดินทางในแผนรายวัน */
  function planBetween(pa, pb) {
    const sa = A, sb = B; let r = null;
    A = { p: pa }; B = { p: pb };
    try { r = makePlan(); } finally { A = sa; B = sb; }
    if (!r) return null;
    const pack = b => ({ min: b.tot, wa: b.wa, wb: b.wb, fromP: st[b.a.i].p, toP: st[b.b.i].p,
      legs: b.r.legs.map(g => ({ id: lines[g.l].id, name: lname(g.l), c: lines[g.l].c, from: st[g.stops[0]].z, fromE: st[g.stops[0]].e || "", to: st[g.stops[g.stops.length - 1]].z, toE: st[g.stops[g.stops.length - 1]].e || "", n: g.stops.length - 1, path: g.stops.map(s => st[s].p) })) });
    if (r.walkOnly != null) return { walkOnly: r.walkOnly, alt: r.alt ? pack(r.alt) : null };
    return pack(r);
  }
  return { render, planTo, hintHTML, nearest, planBetween, city: CITY };
}
/* ตัวรถไฟฟ้าของเมืองในทริปที่เปิดอยู่ (สร้างใหม่เมื่อเปลี่ยนเมือง) */
let _mt = null;
const MT_NONE = {
  city: null, hintHTML: () => "", nearest: () => null, planBetween: () => null,
  planTo: () => toast("ทริปนี้ยังไม่มีข้อมูลรถไฟฟ้า"),
  render: () => { if (tripCountry() !== "cn") { const c = tripCity(), ci = CITIES[c], ps = (S.days[cur] ? sequence(S.days[cur]) : []).filter(p => p.ll); document.getElementById("v-metro").innerHTML = mtBackHTML + `<div class="card"><div class="panel"><h3>รถไฟ${ci ? esc(ci.th) : ""}: ใช้ Google Maps</h3><p class="mut" style="margin:0 0 10px">แอปยังไม่ทำผังรถไฟของ${ci ? esc(ci.th) : "เมืองนี้"} (ระบบรถไฟซับซ้อนและเปลี่ยนบ่อย) ใช้ปุ่ม "ขนส่งสาธารณะ" ในเมนู ⋯ ของแต่ละสถานที่ หรือกดด้านล่างเพื่อดูเส้นทางทั้งวันใน Google Maps</p>${ps.length > 1 ? `<a class="btn primary" href="${esc(NAV.all(ps, tripCountry()).replace("travelmode=walking", "travelmode=transit"))}" target="_blank" rel="noopener">เส้นทางรถไฟทั้งวันใน Google Maps</a>` : `<p class="mut" style="margin:0">เพิ่มสถานที่ในแผนของวันนี้อย่างน้อย 2 จุด แล้วปุ่มเส้นทางรถไฟทั้งวันจะขึ้นที่นี่</p>`}</div></div>`; return; } document.getElementById("v-metro").innerHTML = mtBackHTML + `<div class="card"><div class="panel"><h3>ยังไม่มีข้อมูลรถไฟฟ้าของเมืองนี้</h3><p class="mut" style="margin:0">ตอนนี้มีแผนที่ถนนออฟไลน์และรถไฟฟ้าของ ${esc(metroCityNames())} ถ้าทริปนี้ไปเมืองเหล่านี้ ให้แก้เมืองของทริปที่ "☰ ทริปทั้งหมด" แล้วกด "แก้ไข"</p></div></div>`; }
};
function M() { const c = tripCity(); if (!METRO_DATA[c] || !CITIES[c]) return MT_NONE; if (!_mt || _mt.city !== c) _mt = makeMT(c); return _mt; }
function renderMetro() { M().render(); }
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-mtback]")) show("days"); });
