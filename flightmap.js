/* แผนที่วันบิน: โครงประเทศไทย-จีน (world.js) + เส้นโค้งเส้นทางบิน + เครื่องบินบินตามเส้น
   ภาพรวมเท่านั้น ไม่ใช่เส้นทางบินจริง */
const PLANE = "M15,0 Q15,-2 11,-2 L4,-2 L-3,-11 L-6,-11 L-2,-2 L-9,-2 L-12,-6 L-14,-6 L-12,0 L-14,6 L-12,6 L-9,2 L-2,2 L-6,11 L-3,11 L4,2 L11,2 Q15,2 15,0 Z";
const hasFlight = seq => seq.some(p => p.leg === "flight");

function flightMapSVG(day, seq, ov) {
  let W = 640, H = ov ? 640 : 520, P = 70, PT = ov ? 118 : P, PB = ov ? 236 : P;   // ov: เว้นล่างให้การ์ดลำดับจุด (สูง ~93px ≈ 188 หน่วย) + ขอบ + ครึ่งหมุด ไม่ให้หมุดสนามบินปลายทางถูกบัง
  if (ov && typeof tlCompact === "function" && tlCompact()) { const u = svgUnit(); H = Math.round(190 * u); PT = Math.round(66 * u); PB = Math.round(22 * u); }   // ไทม์ไลน์มือถือ: แผนที่สูง 190px ไม่มีการ์ดลำดับจุด
  else if (ov && typeof svgUnit === "function") PT = Math.max(PT, Math.round(66 * svgUnit()));   // ไม่ให้ไอคอนคนชนแถบสรุปด้านบน
  const pts = seq.filter(p => p.ll); if (!pts.length) return "";
  const lats = pts.map(p => p.ll[1]), lngs = pts.map(p => p.ll[0]);
  const latC = (Math.min(...lats) + Math.max(...lats)) / 2, kx = Math.cos(latC * Math.PI / 180);
  let minX = Math.min(...lngs) * kx, maxX = Math.max(...lngs) * kx, minY = -Math.max(...lats), maxY = -Math.min(...lats);
  const grow = (a, b, m) => { const c = (a + b) / 2, h = Math.max((b - a) / 2, m); return [c - h, c + h]; };
  [minX, maxX] = grow(minX, maxX, 5); [minY, maxY] = grow(minY, maxY, 5);   // อย่างน้อย ~10° ให้เห็นภาพประเทศ
  const s = Math.min((W - 2 * P) / (maxX - minX), (H - PT - PB) / (maxY - minY));
  const ox = (W - (maxX - minX) * s) / 2, oy = PT + (H - PT - PB - (maxY - minY) * s) / 2;
  const pj = (lng, lat) => [ox + (lng * kx - minX) * s, oy + (-lat - minY) * s];
  const f = v => v.toFixed(1);

  // ประเทศ (ข้ามวงที่อยู่นอกกรอบภาพ)
  const proj = {};
  const ringPath = (r, k) => {
    let d = "", x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const xy = [];
    for (let i = 0; i < r.length; i += 2) {
      const [x, y] = pj(r[i], r[i + 1]); xy.push([x, y]);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      d += (i ? "L" : "M") + f(x) + "," + f(y);
    }
    if (x1 < 0 || x0 > W || y1 < 0 || y0 > H) return "";
    (proj[k] = proj[k] || []).push(xy);
    return d + "Z";
  };
  const land = k => (typeof WORLD !== "undefined" ? WORLD[k] : []).map(r => ringPath(r, k)).join("");
  const dO = land("o"), dTH = land("th"), dCN = land("cn"), dJP = land("jp");

  // จุดโค้งของเส้นทางบิน (ใช้ทั้งวาดเส้น/เครื่องบิน และกันชื่อประเทศไม่ให้ทับ)
  const legs = [], avoid = pts.map(p => pj(p.ll[0], p.ll[1]));
  for (let i = 1; i < pts.length; i++) {
    const a = avoid[i - 1], b = avoid[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    if (L < 2) continue;
    if (pts[i].leg !== "flight") { if (!airGap(pts[i - 1], pts[i])) legs.push({ a, b, L, ground: true }); continue; }   // สนามบินไกลกันที่ไม่มีเที่ยวบินต่อกัน = ไม่วาดเส้นตรง
    let cx = (a[0] + b[0]) / 2 - dy * .2, cy = (a[1] + b[1]) / 2 + dx * .2;
    if (cy > (a[1] + b[1]) / 2) { cx = (a[0] + b[0]) / 2 + dy * .2; cy = (a[1] + b[1]) / 2 - dx * .2; }   // โค้งขึ้นเหมือนเส้นทางบิน
    legs.push({ a, b, cx, cy, L });
    for (let t = .1; t < 1; t += .1) avoid.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * cx + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * cy + t * t * b[1]]);
  }

  // ชื่อประเทศ: หาจุดในประเทศ (ที่เห็นในภาพ) ที่ห่างสนามบิน/เส้นทางที่สุด และไม่อยู่ใต้แถบสรุป/การ์ด
  const inside = (rings, x, y) => rings.some(r => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; });
  const lab = (k, txt, cls) => {
    const rings = proj[k]; if (!rings) return "";
    let best = null, bs = 30;   // ต้องห่างอย่างน้อย 30 หน่วย
    for (let y = 60; y <= H - PB + 6; y += 16) for (let x = 72; x <= W - 72; x += 16) {
      if (ov && y < 118 && (x < 400 || x > W - 150)) continue;
      if (!inside(rings, x, y) || !inside(rings, x - 26, y - 8) || !inside(rings, x + 26, y - 8)) continue;   // ทั้งคำอยู่ในประเทศ
      const sc = Math.min(140, ...avoid.map(a => Math.hypot(a[0] - x, a[1] - (y - 10))));
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    if (!best && k === "jp") {   // ประเทศเล็กบนภาพ (ญี่ปุ่น): ใส่ป้ายใต้ปลายล่างของประเทศแทน
      const pts = rings.flat(), mx = (Math.min(...pts.map(q => q[0])) + Math.max(...pts.map(q => q[0]))) / 2, my = Math.max(...pts.map(q => q[1])) + 18;
      if (mx > 40 && mx < W - 40 && my < H - PB) best = [mx, my];
    }
    return best ? `<text class="fm-cty ${cls}" x="${best[0]}" y="${best[1]}" text-anchor="middle">${txt}</text>` : "";
  };
  const labels = lab("th", "ไทย", "fm-lt") + lab("cn", "จีน", "fm-lc") + (countryShown("jp") ? lab("jp", "ญี่ปุ่น", "fm-lj") : "");

  // เส้นทาง
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let arcs = "", planes = "", ground = "";
  for (const { a, b, cx, cy, L, ground: gr } of legs) {
    if (gr) { ground += `<path d="M${f(a[0])},${f(a[1])}L${f(b[0])},${f(b[1])}" stroke="var(--muted)" stroke-width="2.5" stroke-linecap="round"/>`; continue; }
    const d = `M${f(a[0])},${f(a[1])} Q${f(cx)},${f(cy)} ${f(b[0])},${f(b[1])}`;
    arcs += `<path class="fm-arc" d="${d}"/>`;
    if (reduce) {
      const t = .5, x = (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * cx + t * t * b[0], y = (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * cy + t * t * b[1];
      const ang = Math.atan2(2 * (1 - t) * (cy - a[1]) + 2 * t * (b[1] - cy), 2 * (1 - t) * (cx - a[0]) + 2 * t * (b[0] - cx)) * 180 / Math.PI;
      planes += `<path class="fm-plane" d="${PLANE}" transform="translate(${f(x)},${f(y)}) rotate(${ang.toFixed(0)}) scale(1.3)"/>`;
    } else {
      planes += `<g><path class="fm-plane" d="${PLANE}" transform="scale(1.3)"/><animateMotion dur="${Math.max(3, L / 90).toFixed(1)}s" repeatCount="indefinite" rotate="auto" path="${d}"/></g>`;
    }
  }

  // สนามบิน (ไม่ซ้ำรหัส) + จุดอื่นเป็นจุดเล็ก
  const seen = new Set(); let aps = "", names = "", dots = "";
  pts.forEach(p => {
    const [x, y] = pj(p.ll[0], p.ll[1]);
    if (p.kind === "air") {
      if (seen.has(p.code)) return; seen.add(p.code);
      aps += `<g class="fm-ap" data-code="${esc(p.code)}"><rect x="${f(x - 24)}" y="${f(y - 13)}" width="48" height="26" rx="8" fill="var(--sky)" stroke="var(--halo)" stroke-width="2.5"/><text class="m-num" x="${f(x)}" y="${f(y + 5)}" text-anchor="middle">${esc(p.code)}</text></g>`;
      const right = x < W * .62;
      names += `<text class="m-lab" x="${f(right ? x + 30 : x - 30)}" y="${f(y + 6)}" text-anchor="${right ? "start" : "end"}">${esc(String(p.name).split(" · ")[0])}</text>`;
    } else if (!avoid.slice(0, pts.length).some((q, j) => pts[j].kind === "air" && Math.hypot(q[0] - x, q[1] - y) < 26)) {
      dots += `<circle cx="${f(x)}" cy="${f(y)}" r="8" fill="${p.kind === "hotel" ? "var(--jade)" : day.c}" stroke="var(--halo)" stroke-width="2"/>`;
    }
  });

  const h = typeof hereOf === "function" ? hereOf(day, seq) : null;   // ไอคอนคนตามแผน
  const at = h && pj(h.p.ll[0], h.p.ll[1]), ap = at && pts.map(p => p.kind === "air" && pj(p.ll[0], p.ll[1])).find(q => q && Math.hypot(q[0] - at[0], q[1] - at[1]) < 40);   // อยู่ที่/ติดสนามบิน = วางฝั่งที่ไม่มีชื่อสนามบิน
  const here = h ? hereSVG(...pj(h.p.ll[0], h.p.ll[1]), h, ap ? (ap[0] < W * .62 ? "left" : "right") : "") : "";

  // มาตราส่วน (1 หน่วยฉาย = 1° ละติจูด ≈ 111 กม.)
  const kmPerPx = 111.32 / s, nice = [10, 20, 50, 100, 200, 500, 1000, 2000];
  const bk = nice.filter(v => v / kmPerPx <= 130).pop() || 10, bp = bk / kmPerPx;
  const sy = ov ? 86 : H - 30;
  const scale = `<g transform="translate(${f(W - bp - 20)},${sy})"><rect x="-8" y="-16" width="${f(bp + 16)}" height="28" rx="8" fill="var(--surface)" opacity=".9"/><path d="M0,0 v6 h${f(bp)} v-6" fill="none" stroke="var(--fg)" stroke-width="1.6"/><text class="m-grid" x="${f(bp / 2)}" y="-4" text-anchor="middle" style="fill:var(--fg);opacity:1">${bk} กม.</text></g>`;
  const north = `<g transform="translate(${ov ? W - 30 : 30},34)"><circle r="16" fill="var(--surface)" opacity=".9"/><path d="M0,-10 L5,5 L0,2 L-5,5 Z" fill="var(--fg)"/></g>`;

  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="แผนที่เส้นทางบิน ${esc(day.date)}"><rect class="fm-sea" width="${W}" height="${H}"/><path class="fm-o" d="${dO}"/><path class="fm-th" d="${dTH}"/><path class="fm-cn" d="${dCN}"/><path class="fm-jp" d="${dJP}"/>${labels}${ground}${arcs}${dots}${aps}${names}${planes}${north}${here}${scale}</svg>`;
}
