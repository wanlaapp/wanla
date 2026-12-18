/* ===== ลุยเมือง 3D (ทดลอง) =====
   โหมดเกมผจญภัยท่องเที่ยว 3D (ฉายภาพเองบน Canvas 2D ไม่ใช้ WebGL/รูป/เน็ต): เอาจุดเที่ยวของ "วันนั้น" ในทริปจริงมาวาดเป็นด่านในเมืองสามมิติ
   ตัวละครเดินไปเช็กอินทีละด่าน · ความคืบหน้าเก็บเฉพาะในเครื่อง (localStorage) แยกจากทริป
   ห้าม: แก้/ลบจุดในทริป, เขียน S.done, เรียกเน็ต/API · ทุกค่าที่แสดงต้อง escape HTML
   ส่วนแกน (Q2DCORE) เป็นฟังก์ชันล้วน ทดสอบด้วย scripts/check-quest2d.mjs ได้โดยไม่ต้องมีหน้าจอ */
(function () {
  "use strict";
  var G = typeof globalThis !== "undefined" ? globalThis : window;
  var KEY = "wanla-quest2d-v1", XP_STOP = 100, XP_DAY = 50, XP_LV = 300;

  /* ---------- แกน (ล้วน ไม่แตะหน้าจอ) ---------- */
  function escH(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function rng(seed) {
    var h = 2166136261, s = String(seed);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    var a = h >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  var fin = function (v) { return typeof v === "number" && isFinite(v); };
  function validLL(p) { return !!(p && Array.isArray(p.ll) && fin(p.ll[0]) && fin(p.ll[1])); }

  /* วางหมุดด่านลงผืนผ้าใบ w×h: เรียงตามตำแหน่งจริง (เหนืออยู่บน) แล้วดันไม่ให้ซ้อนกัน (ห่างอย่างน้อย d) และไม่ชนจุดเริ่มต้น */
  function layout(pts, w, h, o) {
    o = o || {};
    var m = o.m || 28, spawn = o.spawn || { x: m - 4, y: h - m + 4 }, n = pts.length, D = o.d || 46;
    if (!n) return { pins: [], spawn: spawn, d: D };
    var cap = function (d) { return (Math.floor((w - 2 * m) / d) + 1) * (Math.floor((h - 2 * m) / d) + 1) - 1; };
    while (D > 24 && cap(D) < n + 2) D -= 2;
    var xs = pts.map(function (p) { return p.ll[0]; }), ys = pts.map(function (p) { return p.ll[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    var pins = pts.map(function (p, i) {
      var nx = x1 - x0 > 1e-9 ? (xs[i] - x0) / (x1 - x0) : .5, ny = y1 - y0 > 1e-9 ? 1 - (ys[i] - y0) / (y1 - y0) : .5;
      return { x: m + nx * (w - 2 * m), y: m + ny * (h - 2 * m) };
    });
    var clamp = function (p) { p.x = Math.min(w - m, Math.max(m, p.x)); p.y = Math.min(h - m, Math.max(m, p.y)); };
    for (var it = 0; it < 500; it++) {
      var moved = false;
      for (var i = 0; i < n; i++) {
        for (var j = i + 1; j < n; j++) {
          var dx = pins[j].x - pins[i].x, dy = pins[j].y - pins[i].y, dist = Math.sqrt(dx * dx + dy * dy);
          if (dist >= D) continue;
          if (dist < 1e-6) { var an = i * 2.399963 + j; dx = Math.cos(an); dy = Math.sin(an); dist = 1; }
          var push = (D - dist) / 2 + .02, ux = dx / dist, uy = dy / dist;
          pins[i].x -= ux * push; pins[i].y -= uy * push; pins[j].x += ux * push; pins[j].y += uy * push; moved = true;
        }
        var sx = pins[i].x - spawn.x, sy = pins[i].y - spawn.y, sd = Math.sqrt(sx * sx + sy * sy);
        if (sd < D) { if (sd < 1e-6) { sx = 1; sy = -1; sd = 1.414; } var pp = D - sd + .02; pins[i].x += sx / sd * pp; pins[i].y += sy / sd * pp; moved = true; }
      }
      pins.forEach(clamp);
      if (!moved) break;
    }
    var good = function () {
      for (var i = 0; i < n; i++) {
        if (Math.hypot(pins[i].x - spawn.x, pins[i].y - spawn.y) < D - .5) return false;
        for (var j = i + 1; j < n; j++) if (Math.hypot(pins[i].x - pins[j].x, pins[i].y - pins[j].y) < D - .5) return false;
      }
      return true;
    };
    if (!good()) {   // ถ้าดันไม่ลง ใช้ตารางเรียงแถว (ห่างกันไม่ต่ำกว่า d แน่นอน)
      var cols = Math.floor((w - 2 * m) / D) + 1, rows = Math.floor((h - 2 * m) / D) + 1, cells = [];
      for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) cells.push({ x: m + (cols > 1 ? c * (w - 2 * m) / (cols - 1) : (w - 2 * m) / 2), y: m + (rows > 1 ? r * (h - 2 * m) / (rows - 1) : (h - 2 * m) / 2) });
      cells = cells.filter(function (c) { return Math.hypot(c.x - spawn.x, c.y - spawn.y) >= D - .5; });
      var order = pts.map(function (_, i) { return i; }).sort(function (a, b) { return ys[b] - ys[a] || xs[a] - xs[b] || a - b; });
      order.forEach(function (idx, k) { pins[idx] = { x: cells[k].x, y: cells[k].y }; });
    }
    return { pins: pins, spawn: spawn, d: D };
  }

  /* เส้นทางเดินแบบถนนตั้งฉาก: a → b (ไม่มีช่วงยาวศูนย์) */
  function route(a, b) {
    var dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y), r = [{ x: a.x, y: a.y }];
    if (dx > .5 && dy > .5) { r.push(dx >= dy ? { x: b.x, y: a.y } : { x: a.x, y: b.y }); r.push({ x: b.x, y: b.y }); }
    else if (dx > .5) r.push({ x: b.x, y: a.y });   // เกือบแนวเดียวกัน: ตัดส่วนต่างไม่ถึงครึ่งพิกเซลทิ้ง ให้เส้นตั้งฉากเสมอ
    else if (dy > .5) r.push({ x: a.x, y: b.y });
    return r;
  }

  /* ความคืบหน้าในเครื่อง */
  function emptyStore() { return { done: {}, bonus: {} }; }
  function sane(o) {
    var s = emptyStore();
    if (o && typeof o === "object") {
      ["done", "bonus"].forEach(function (k) { var v = o[k]; if (v && typeof v === "object" && !Array.isArray(v)) Object.keys(v).forEach(function (q) { if (fin(v[q])) s[k][q] = v[q]; }); });
    }
    return s;
  }
  function stopKey(tripId, day, p) { return String(tripId || "t") + "|" + String(day && day.id != null ? day.id : "d") + "|" + String(p && (p.zh || p.name) || "?"); }
  function dayKey(tripId, day) { return String(tripId || "t") + "|" + String(day && day.id != null ? day.id : "d"); }
  function xpOf(st) { return Object.keys(st.done).length * XP_STOP + Object.keys(st.bonus).length * XP_DAY; }
  function levelOf(xp) { var lv = Math.floor(xp / XP_LV) + 1; return { lv: lv, into: xp % XP_LV, need: XP_LV }; }
  var TITLES = ["นักเดินทางมือใหม่", "นักสำรวจ", "นักลุยเมือง", "ตัวท็อปสายเที่ยว", "ตำนานแห่งเมือง"];
  var titleOf = function (lv) { return TITLES[Math.min(TITLES.length, Math.max(1, lv)) - 1]; };
  /* เช็กอินด่าน: คืน {added, bonus, dayDone}; เช็กซ้ำไม่ได้ XP เพิ่ม */
  function checkin(st, key, dkey, allKeys, now) {
    if (st.done[key]) return { added: 0, bonus: 0, dayDone: false, dup: true };
    st.done[key] = fin(now) ? now : 0;
    var all = allKeys.every(function (k) { return !!st.done[k]; }), bonus = 0;
    if (all && allKeys.length && !st.bonus[dkey]) { st.bonus[dkey] = st.done[key]; bonus = XP_DAY; }
    return { added: XP_STOP, bonus: bonus, dayDone: all };
  }
  function resetDay(st, dkey, allKeys) { allKeys.forEach(function (k) { delete st.done[k]; }); delete st.bonus[dkey]; }

  var MISSION = { see: "ถ่ายรูปมุมที่ชอบ 1 ใบ", eat: "สั่งเมนูเด็ดของร้าน 1 อย่าง", shop: "หาของฝากที่ถูกใจ 1 ชิ้น", cafe: "จิบเครื่องดื่มพักเหนื่อยสักแก้ว" };
  var TAGNAME = { see: "เที่ยว", eat: "กิน", shop: "ช้อป", cafe: "คาเฟ่" };
  var missionOf = function (p) { return MISSION[p && p.tag] || "เดินสำรวจรอบๆ จุดนี้สักรอบ"; };
  var isStop = function (p) { return !!p && (!p.kind || p.kind === "stop") && validLL(p); };

  var tx = function (s) { return typeof tl === "function" ? tl(s) : s; };
  var CARD_W = 1080, CARD_H = 1920, CFONT = "Kanit, system-ui, sans-serif";
  G.Q2DCORE = { paintCard: function (c, I, scn) { paintCard(c, I, scn); }, layout: layout, route: route, rng: rng, esc: escH, emptyStore: emptyStore, sane: sane, stopKey: stopKey, dayKey: dayKey, xpOf: xpOf, levelOf: levelOf, titleOf: titleOf, checkin: checkin, resetDay: resetDay, missionOf: missionOf, isStop: isStop, XP_STOP: XP_STOP, XP_DAY: XP_DAY, XP_LV: XP_LV, KEY: KEY };

  if (typeof document === "undefined") return;   // เทสต์แบบไม่มีหน้าจอหยุดแค่นี้

  /* ---------- หน้าจอ ---------- */
  var esc = escH;
  var Q = { open: false, day: 0, sel: 0, store: emptyStore(), stops: [], pins: [], spawn: { x: 0, y: 0 }, w: 0, h: 0, ch: { x: 0, y: 0, face: 1, walk: 0, dir: "d", hd: -.8, ph: 0, h: 0 }, prints: [], dust: [], jump: 0, river: null, bridgeX: [], lamps: [], compass: null, stepAcc: 0, spins: [], hint: 0, drag: null, path: [], held: {}, until: {}, parts: [], floats: [], scene: null, sceneKey: "", raf: 0, last: 0, resetAt: 0, msg: "", stamp: null, lastDone: -1, cardBlob: null, cardUrl: "", cardInfo: null };
  var CV, CX, DPR = 1, SPEED = 150;

  function loadStore() { try { Q.store = sane(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (e) { Q.store = emptyStore(); } }
  function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(Q.store)); } catch (e) { } }
  var tripId = function () { try { var t = typeof activeTrip === "function" ? activeTrip() : null; return t && t.id || "t"; } catch (e) { return "t"; } };
  var curDay = function () { return typeof S !== "undefined" && S.days ? S.days[Q.day] : null; };
  var keyOfStop = function (p) { return stopKey(tripId(), curDay(), p); };
  var dKey = function () { return dayKey(tripId(), curDay()); };
  var isDone = function (i) { return !!Q.stops[i] && !!Q.store.done[keyOfStop(Q.stops[i].p)]; };
  var doneCount = function () { var n = 0; for (var i = 0; i < Q.stops.length; i++) if (isDone(i)) n++; return n; };
  var reduced = function () { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  function buildStops() {
    var day = curDay(), out = [];
    if (!day) { Q.stops = out; return; }
    var seq = []; try { seq = typeof sequence === "function" ? sequence(day) : day.points; } catch (e) { seq = day.points || []; }
    var TL = []; try { TL = typeof dayTimeline === "function" ? dayTimeline(day, Q.day) : []; } catch (e) { TL = []; }
    seq.forEach(function (p, i) { if (isStop(p)) out.push({ p: p, t: TL[i] || null }); });
    Q.stops = out;
  }
  var hm = function (m) { return typeof hhmm === "function" ? hhmm(m) : ""; };

  /* ----- ผืนผ้าใบ ----- */
  function isDark() {
    try { var c = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(), m = /^#([0-9a-f]{6})$/i.exec(c); if (m) { var v = parseInt(m[1], 16); return ((v >> 16) * 299 + ((v >> 8) & 255) * 587 + (v & 255) * 114) / 1000 < 110; } } catch (e) { }
    return matchMedia("(prefers-color-scheme: dark)").matches;
  }
  var PAL = {
    light: { ground: "#E9DEC6", block: "#F2EAD8", road: "#FFFDF6", edge: "#CDBE9F", dash: "#E7DCC1", bld: ["#D9B99B", "#C9A27E", "#E3C9A8", "#BFA58C"], roof: "#A98562", win: "#FFF4D6", park: "#A8CD8C", tree: "#6FA861", ink: "#3B1D0E", pop: "#FFFDF6", water: "#9CC9D8" },
    dark: { ground: "#211A14", block: "#2A2119", road: "#4B3E32", edge: "#17120E", dash: "#6A5846", bld: ["#4B3B2E", "#5A4838", "#3E3228", "#54443A"], roof: "#2E241C", win: "#F5CD7A", park: "#2F4A2C", tree: "#3E6B3A", ink: "#F6E9DA", pop: "#33281F", water: "#2C4A57" }
  };
  var TAGC = { see: "#2A9D8F", eat: "#E4572E", shop: "#E9A23B", cafe: "#9B6BC4" };
  var pal = function () { return PAL[isDark() ? "dark" : "light"]; };

  function segHit(ax, ay, bx, by, x, y, r) {   // จุด (x,y) อยู่ในระยะ r จากเส้นตั้งฉาก a-b ไหม
    var lx = Math.min(ax, bx) - r, hx = Math.max(ax, bx) + r, ly = Math.min(ay, by) - r, hy = Math.max(ay, by) + r;
    return x >= lx && x <= hx && y >= ly && y <= hy;
  }
  function rectHitsRoads(rc, roads, pad) {
    for (var i = 0; i < roads.length; i++) {
      var s = roads[i], lx = Math.min(s[0], s[2]) - pad, hx = Math.max(s[0], s[2]) + pad, ly = Math.min(s[1], s[3]) - pad, hy = Math.max(s[1], s[3]) + pad;
      if (rc.x < hx && rc.x + rc.w > lx && rc.y < hy && rc.y + rc.h > ly) return true;
    }
    return false;
  }
  var NATURE = /ภูเขา|เขา|สวน|อุทยาน|ทะเลสาบ|แม่น้ำ|น้ำตก|ป่า|park|lake|mountain|river|garden|falls|forest/i, PHOTO = /จุดชมวิว|ชมวิว|ถ่ายรูป|view|photo|tower|หอ/i;
  function iconOf(p) {
    var nm = String(p && (p.name || "") + " " + (p && p.zh || ""));
    if (p && p.tag === "eat") return "eat"; if (p && p.tag === "shop") return "shop"; if (p && p.tag === "cafe") return "cafe";
    if (NATURE.test(nm)) return "nature"; if (PHOTO.test(nm)) return "photo"; return "temple";
  }
  /* ----- ชุดสีฉากผจญภัย (ทั้งหมดวาดบน Canvas ไม่ใช้รูป) ----- */
  var AD = {
    light: { river: "#8EC5D6", riverHi: "#D9F0F6", bank: "#D8C9A3", mount: ["#BFCDB6", "#A9BDA2"], snow: "#F6F8F3", wood: "#9B6B3F", woodD: "#6E4A2A", stone: "#CFC4AA", red: "#C8402A", gold: "#E3A92F", bamboo: "#7FB35B", bambooD: "#5E9443", pine: "#4F8A57", trail: "#D2572B", cloud: "#FFFFFF" },
    dark: { river: "#27485A", riverHi: "#5E93AA", bank: "#17120E", mount: ["#2A3640", "#34444E"], snow: "#5C7080", wood: "#7A5230", woodD: "#47301B", stone: "#5E5042", red: "#C8402A", gold: "#F5CD7A", bamboo: "#3F6B3A", bambooD: "#2C4F2A", pine: "#2F5A3A", trail: "#F0925F", cloud: "#8FA3B5" }
  };
  function lampGlow(x, px, py, r, a) {
    var g = x.createRadialGradient(px, py, 1, px, py, r); g.addColorStop(0, "rgba(255,196,102," + a + ")"); g.addColorStop(1, "rgba(255,196,102,0)");
    x.save(); x.globalCompositeOperation = "lighter"; x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.restore();
  }
  /* ======================= โหมด 3D ฉายภาพเอง บน Canvas 2D (ไม่ใช้ WebGL / รูป / เครือข่าย) =======================
     พิกัดโลก: x ไปทางขวา, y ไปทางใต้ (เหมือนเดิม), h = ความสูง · กล้องหมุนรอบจุดกลางโลก (yaw) และก้มเงย (pitch)
     เรียงลำดับวาดจากไกลมาใกล้ (painter) และใช้ความลึกแบบเพอร์สเปกทีฟ */
  var CAM = { yaw: .45, yawT: .45, pitch: .95, pitchT: .95, S: 1, ox: 0, oy: 0, D: 900, fresh: true };
  var CT = { cy: 1, sy: 0, cp: 1, sp: 0 };
  var CHS = 1, FP, FA, FD = false, FT = 0, STILL = false, CC = {}, CCN = 0;
  function trig() { CT.cy = Math.cos(CAM.yaw); CT.sy = Math.sin(CAM.yaw); CT.cp = Math.cos(CAM.pitch); CT.sp = Math.sin(CAM.pitch); }
  function pr(x, y, h) {
    if (CHS !== 1) { x = Q.ch.x + (x - Q.ch.x) * CHS; y = Q.ch.y + (y - Q.ch.y) * CHS; h *= CHS; }
    var dx = x - Q.w / 2, dz = Q.h / 2 - y, rx = dx * CT.cy - dz * CT.sy, rz = dx * CT.sy + dz * CT.cy, v = h * CT.cp + rz * CT.sp, wd = CAM.D + rz * CT.cp - h * CT.sp, k = CAM.D / wd;
    return { x: CAM.ox + CAM.S * rx * k, y: CAM.oy - CAM.S * v * k, z: rz, k: CAM.S * k };
  }
  var rzOf = function (x, y) { return (x - Q.w / 2) * CT.sy + (Q.h / 2 - y) * CT.cy; };
  function sh(c, f) {
    var key = c + f.toFixed(2); if (CC[key]) return CC[key]; if (++CCN > 1500) { CC = {}; CCN = 0; }
    var n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, m = function (v) { return Math.max(0, Math.min(255, Math.round(v * f))); };
    return (CC[key] = "rgb(" + m(r) + "," + m(g) + "," + m(b) + ")");
  }
  var shadeN = function (nx, ny) { return .56 + .44 * Math.max(0, nx * -.49 + ny * .87); };
  function poly(pts, fill, stroke, lw) {
    CX.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) CX.lineTo(pts[i].x, pts[i].y); else CX.moveTo(pts[i].x, pts[i].y); } CX.closePath();
    if (fill) { CX.fillStyle = fill; CX.fill(); } if (stroke) { CX.strokeStyle = stroke; CX.lineWidth = lw || 1; CX.stroke(); }
  }
  function windows(A, B, h0, h1, lit) {
    var L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.floor((L - 4) / 9), rows = Math.floor((h1 - h0 - 8) / 11); if (n < 1 || rows < 1) return;
    var u = 2.3 / L, col = lit ? FP.win : (FD ? "#3A4650" : "#6F8DA0");
    for (var r = 0; r < rows; r++) for (var k = 0; k < n; k++) {
      var c = (k + .5) / n, ha = h0 + 7 + r * 11, hb = ha + 5.5, x0 = A[0] + (B[0] - A[0]) * (c - u), y0 = A[1] + (B[1] - A[1]) * (c - u), x1 = A[0] + (B[0] - A[0]) * (c + u), y1 = A[1] + (B[1] - A[1]) * (c + u);
      poly([pr(x0, y0, ha), pr(x1, y1, ha), pr(x1, y1, hb), pr(x0, y0, hb)], col);
    }
  }
  /* กล่อง 3 หน้า (หน้าข้างที่หันเข้าหากล้อง + หลังคา) หมุนได้ด้วย rot */
  function box(cx, cy, hw, hd, rot, h0, h1, col, o) {
    o = o || {}; var cs = Math.cos(rot), sn = Math.sin(rot), lc = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]], nl = [[0, -1], [1, 0], [0, 1], [-1, 0]], W = [], a = [], b = [], i;
    for (i = 0; i < 4; i++) { var wx = cx + lc[i][0] * cs - lc[i][1] * sn, wy = cy + lc[i][0] * sn + lc[i][1] * cs; W.push([wx, wy]); a.push(pr(wx, wy, h0)); b.push(pr(wx, wy, h1)); }
    for (i = 0; i < 4; i++) {
      var nx = nl[i][0] * cs - nl[i][1] * sn, ny = nl[i][0] * sn + nl[i][1] * cs;
      if (nx * CT.sy - ny * CT.cy >= 0) continue;
      var j = (i + 1) % 4; poly([a[i], a[j], b[j], b[i]], sh(col, shadeN(nx, ny)));
      if (o.win) windows(W[i], W[j], h0, h1, FD);
    }
    if (!o.notop) poly(b, sh(o.top || col, 1.12));
  }
  /* หลังคาทรงปั้นหยา (หมุนได้) วาดจากไกลไปใกล้ */
  function roof(cx, cy, hw, hd, rot, h, rh, over, col) {
    var cs = Math.cos(rot), sn = Math.sin(rot), bw = hw + over, bd = hd + over, tw = Math.max(.8, hw * .28), td = Math.max(.8, hd * .28), S4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]], nl = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    var cor = function (w_, d_, hh) { return S4.map(function (s) { var lx = s[0] * w_, ly = s[1] * d_; return pr(cx + lx * cs - ly * sn, cy + lx * sn + ly * cs, hh); }); };
    var A = cor(bw, bd, h), B = cor(tw, td, h + rh), fs = [], i;
    for (i = 0; i < 4; i++) { var nx = nl[i][0] * cs - nl[i][1] * sn, ny = nl[i][0] * sn + nl[i][1] * cs; fs.push({ i: i, nx: nx, ny: ny, z: rzOf(cx + nx * hw, cy + ny * hd) }); }
    fs.sort(function (p, q) { return q.z - p.z; });
    fs.forEach(function (f) { var j = (f.i + 1) % 4; poly([A[f.i], A[j], B[j], B[f.i]], sh(col, .62 + .42 * Math.max(0, f.nx * -.49 + f.ny * .87))); });
    poly(B, sh(col, 1.18));
  }
  function ell(x, y, h, r, fill, al) {   // วงรีแบนบนพื้น (เงา/วงหมุด)
    var g = pr(x, y, h); CX.globalAlpha = al == null ? 1 : al; CX.fillStyle = fill; CX.beginPath(); CX.ellipse(g.x, g.y, r * g.k, r * g.k * CT.sp, 0, 0, 7); CX.fill(); CX.globalAlpha = 1;
  }
  function line3(x, y, h0, h1, col, wd) { var a = pr(x, y, h0), b = pr(x, y, h1); CX.strokeStyle = col; CX.lineWidth = Math.max(1.2, wd * a.k); CX.lineCap = "round"; CX.beginPath(); CX.moveTo(a.x, a.y); CX.lineTo(b.x, b.y); CX.stroke(); }

  /* ----- กล้อง: ปรับขนาด/ตำแหน่งให้เห็นหมุดทุกอัน + ตามตัวละครเบาๆ ----- */
  function camFit(dt, snap) {
    var W = Q.w, H = Q.h; if (!W || !H) return;
    CAM.D = Math.max(W, H) * 3.3;
    var a = 1 - Math.exp(-dt * 10); if (snap || reduced() || CAM.fresh) a = 1;
    CAM.yaw += (CAM.yawT - CAM.yaw) * a; CAM.pitch += (CAM.pitchT - CAM.pitch) * a; trig();
    var S0 = CAM.S, ox0 = CAM.ox, oy0 = CAM.oy; CAM.S = 1; CAM.ox = 0; CAM.oy = 0;
    var bb = function (pts) { var r = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; pts.forEach(function (p) { var q = pr(p[0], p[1], p[2]); r.x0 = Math.min(r.x0, q.x); r.x1 = Math.max(r.x1, q.x); r.y0 = Math.min(r.y0, q.y); r.y1 = Math.max(r.y1, q.y); }); return r; };
    var kp = []; Q.pins.forEach(function (p) { kp.push([p.x, p.y, 0], [p.x, p.y, 94]); }); kp.push([Q.spawn.x, Q.spawn.y, 0], [Q.ch.x, Q.ch.y, 0], [Q.ch.x, Q.ch.y, 58]);
    var bc = bb([[0, 0, 0], [W, 0, 0], [W, H, 0], [0, H, 0]]), bp = bb(kp), L = 24, R = W - 24, T = 58, B = H - 12;
    var s0 = Math.min((R - L) / (bc.x1 - bc.x0), (B - T) / (bc.y1 - bc.y0)), sf = Math.min((R - L) / Math.max(1, bp.x1 - bp.x0), (B - T) / Math.max(1, bp.y1 - bp.y0)), S = Math.min(sf, s0 * 1.35);
    var cxx = (bp.x0 + bp.x1) / 2, cyy = (bp.y0 + bp.y1) / 2, rcx = (L + R) / 2, rcy = (T + B) / 2, ox = rcx - S * cxx, oy = rcy - S * cyy, chp = pr(Q.ch.x, Q.ch.y, 0);
    ox += (rcx - (S * chp.x + ox)) * .3; oy += (rcy - (S * chp.y + oy)) * .3;
    var lo = L - S * bp.x0, hi = R - S * bp.x1; ox = lo <= hi ? Math.min(hi, Math.max(lo, ox)) : (lo + hi) / 2;
    lo = T - S * bp.y0; hi = B - S * bp.y1; oy = lo <= hi ? Math.min(hi, Math.max(lo, oy)) : (lo + hi) / 2;
    if (CAM.fresh) a = 1;
    CAM.S = S0 + (S - S0) * a; CAM.ox = ox0 + (ox - ox0) * a; CAM.oy = oy0 + (oy - oy0) * a; CAM.fresh = false; trig();
    Q.spins = Q.pins.map(function (p) { var g = pr(p.x, p.y, 0), t = pr(p.x, p.y, 68); return { x: g.x, y: g.y, bx: t.x, by: t.y }; });
  }

  /* ----- ฉาก 3D: สร้างครั้งเดียวต่อวัน/ขนาด/โหมดสี ----- */
  function buildScene() {
    var dark = isDark(), key = dKey() + "|" + Q.w + "x" + Q.h + "|" + dark;
    if (Q.sceneKey === key && Q.scene) return;
    var R = rng(key), w = Q.w, h = Q.h, roads = [], keyPts = Q.pins.concat([Q.spawn]), objs = [];
    var sc = { roads: roads, blocks: [], parks: [], pond: null, river: null, bridges: [], lamps: [], objs: objs, mount: [], stones: [], stars: [], clouds: [], flies: [], gr: Math.max(w, h) * .5 + 100, arches: 0, trees: 0 };
    Q.river = null; Q.bridgeX = []; Q.lamps = [];
    for (var i = 1; i < Q.pins.length; i++) { var rt = route(Q.pins[i - 1], Q.pins[i]); for (var k = 1; k < rt.length; k++) roads.push([rt[k - 1].x, rt[k - 1].y, rt[k].x, rt[k].y]); }
    if (Q.pins.length) { var rs = route(Q.spawn, Q.pins[0]); for (var k2 = 1; k2 < rs.length; k2++) roads.push([rs[k2 - 1].x, rs[k2 - 1].y, rs[k2].x, rs[k2].y]); }
    var nearKey = function (px, py, d) { for (var q = 0; q < keyPts.length; q++) if (Math.hypot(keyPts[q].x - px, keyPts[q].y - py) < d) return true; return false; };
    var gx = 54 + Math.floor(R() * 14), gy = 54 + Math.floor(R() * 14), ox = Math.floor(R() * 30), oy = Math.floor(R() * 30);
    for (var yy = oy - gy - 100; yy < h + 100; yy += gy) for (var xx = ox - gx - 100; xx < w + 100; xx += gx) sc.blocks.push([xx + 6, yy + 6, gx - 12, gy - 12]);
    var occ = [], free = function (rc, padR) {
      if (rc.x < -66 || rc.y < -66 || rc.x + rc.w > w + 66 || rc.y + rc.h > h + 66) return false;
      if (rectHitsRoads(rc, roads, 13)) return false;
      for (var q = 0; q < keyPts.length; q++) if (keyPts[q].x > rc.x - padR && keyPts[q].x < rc.x + rc.w + padR && keyPts[q].y > rc.y - padR && keyPts[q].y < rc.y + rc.h + padR) return false;
      for (var o = 0; o < occ.length; o++) { var b = occ[o]; if (rc.x < b.x + b.w + 4 && rc.x + rc.w + 4 > b.x && rc.y < b.y + b.h + 4 && rc.y + rc.h + 4 > b.y) return false; }
      return true;
    };
    // แม่น้ำคดเคี้ยวขวางเมือง + สะพานไม้ตรงที่ถนนตั้งฉากข้าม
    var yr = -1;
    for (var tr = 0; tr < 30 && yr < 0; tr++) {
      var cyr = 64 + R() * Math.max(1, h - 128), okr = h > 190;
      for (var q1 = 0; q1 < keyPts.length && okr; q1++) if (Math.abs(keyPts[q1].y - cyr) < 40) okr = false;
      for (var q2 = 0; q2 < roads.length && okr; q2++) { var s2 = roads[q2]; if (Math.abs(s2[1] - s2[3]) < 1 && Math.abs(s2[1] - cyr) < 32) okr = false; }
      if (okr) yr = cyr;
    }
    if (yr >= 0) {
      sc.river = { y: yr, ph: R() * 6 }; Q.river = sc.river; occ.push({ x: -80, y: yr - 20, w: w + 160, h: 40 });
      roads.forEach(function (s) { if (Math.abs(s[0] - s[2]) > 1) return; var ya = Math.min(s[1], s[3]), yb = Math.max(s[1], s[3]); if (ya < yr && yb > yr) { var bx = s[0]; if (!sc.bridges.some(function (b) { return Math.abs(b.x - bx) < 1; })) { sc.bridges.push({ x: bx, y: yr }); Q.bridgeX.push(bx); } } });
    } else {
      for (var t = 0; t < 14 && !sc.pond; t++) { var wr = { x: -10 + R() * (w - 60), y: 10 + R() * (h - 50), w: 48 + R() * 30, h: 28 + R() * 16 }; if (free(wr, 24)) { occ.push(wr); sc.pond = wr; } }
    }
    var wob = function (xv) { return sc.river ? sc.river.y + Math.sin(xv / 23 + sc.river.ph) * 3 : 0; }; sc.wob = wob;
    // สวน
    for (var t2 = 0, parks = 0; t2 < 40 && parks < 2; t2++) {
      var pr_ = { x: -20 + R() * (w - 30), y: -20 + R() * (h - 20), w: 44 + R() * 26, h: 36 + R() * 22 };
      if (!free(pr_, 22)) continue; occ.push(pr_); parks++; sc.parks.push(pr_);
      for (var tt = 0; tt < 3; tt++) { objs.push({ t: "tree", x: pr_.x + 10 + R() * (pr_.w - 20), y: pr_.y + 8 + R() * (pr_.h - 16), s: .9 + R() * .5 }); sc.trees++; }
    }
    // ตึกบ้านเรือน + ศาลเจ้า (ทรงกล่อง 3 หน้า + หลังคา)
    for (var tb = 0, nb = 0; tb < 160 && nb < 30; tb++) {
      var bw = 18 + R() * 16, bd = 16 + R() * 14, rc = { x: -64 + R() * (w + 128 - bw), y: -64 + R() * (h + 128 - bd), w: bw, h: bd };
      if (!free(rc, 24)) continue; occ.push(rc); nb++;
      var tem = R() < .24; objs.push({ t: tem ? "temple" : "house", x: rc.x + bw / 2, y: rc.y + bd / 2, hw: bw / 2, hd: bd / 2, h: tem ? 17 + R() * 5 : 20 + R() * 26, ci: Math.floor(R() * 4) });
    }
    // ซุ้มประตู (ตั้งขวางถนนยาวๆ)
    var cand = roads.map(function (s, i) { return [Math.hypot(s[2] - s[0], s[3] - s[1]), i]; }).sort(function (a, b) { return b[0] - a[0]; });
    for (var ci = 0; ci < cand.length && sc.arches < 2; ci++) {
      var s = roads[cand[ci][1]], len = cand[ci][0]; if (len < 62) break;
      var u = .42 + R() * .16, mx = s[0] + (s[2] - s[0]) * u, my = s[1] + (s[3] - s[1]) * u, hor = Math.abs(s[1] - s[3]) < 1;
      if (nearKey(mx, my, 34) || (sc.river && Math.abs(my - sc.river.y) < 34)) continue;
      if (objs.some(function (o) { return o.t === "archP" && Math.hypot(o.x - mx, o.y - my) < 60; })) continue;
      var rot = hor ? Math.PI / 2 : 0, off = hor ? [0, 15] : [15, 0];
      objs.push({ t: "archP", x: mx - off[0], y: my - off[1] }, { t: "archP", x: mx + off[0], y: my + off[1] }, { t: "archB", x: mx, y: my, rot: rot, zb: -9 }); sc.arches++;
    }
    // แผงโคมไฟ/ตลาดริมทาง
    for (var ts = 0, ns = 0; ts < 60 && ns < 4 && roads.length; ts++) {
      var rd = roads[Math.floor(R() * roads.length)], uu = R(), sx = rd[0] + (rd[2] - rd[0]) * uu, sy_ = rd[1] + (rd[3] - rd[1]) * uu, sg = R() < .5 ? -1 : 1, hz = Math.abs(rd[1] - rd[3]) < 1;
      var px = sx + (hz ? 0 : sg * 23), py = sy_ + (hz ? sg * 23 : 0), rc2 = { x: px - 9, y: py - 7, w: 18, h: 14 };
      if (!free(rc2, 14)) continue; occ.push(rc2); ns++; objs.push({ t: "stall", x: px, y: py, ci: ns % 2 });
    }
    // เสาโคมไฟริมถนน
    roads.forEach(function (s) {
      var L2 = Math.hypot(s[2] - s[0], s[3] - s[1]); if (L2 < 40) return; var hz = Math.abs(s[1] - s[3]) < 1, side = 1;
      for (var d = 22; d < L2 - 16; d += 46) {
        var cx2 = s[0] + (s[2] - s[0]) * d / L2, cy2 = s[1] + (s[3] - s[1]) * d / L2; side = -side;
        var lx = cx2 + (hz ? 0 : side * 14), ly = cy2 + (hz ? side * 14 : 0);
        if (sc.lamps.length >= 16 || nearKey(lx, ly, 18) || (sc.river && Math.abs(ly - sc.river.y) < 24)) continue;
        sc.lamps.push({ x: lx, y: ly }); objs.push({ t: "lamp", x: lx, y: ly });
      }
    });
    Q.lamps = sc.lamps.slice();
    sc.bridges.forEach(function (b) { objs.push({ t: "bridge", x: b.x, y: b.y }); });
    // ต้นไม้ สน ไผ่
    var plant = function (type, cnt, fn) {
      for (var t3 = 0, n = 0; t3 < 90 && n < cnt; t3++) { var px = -62 + R() * (w + 124), py = -62 + R() * (h + 124), rc = { x: px - 6, y: py - 6, w: 12, h: 12 }; if (!free(rc, 16)) continue; occ.push(rc); n++; var o = fn(px, py); o.t = type; objs.push(o); }
    };
    plant("tree", 14, function (px, py) { sc.trees++; return { x: px, y: py, s: .85 + R() * .6 }; });
    plant("pine", 8, function (px, py) { return { x: px, y: py, s: .9 + R() * .5 }; });
    plant("bamboo", 4, function (px, py) { return { x: px, y: py, s: .9 + R() * .3 }; });
    // หินปูทาง
    roads.forEach(function (s) { var L3 = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.floor(L3 / 9); for (var m = 0; m < n; m++) { var u2 = (m + .5) / n, off = (R() - .5) * 11, px = s[0] + (s[2] - s[0]) * u2, py = s[1] + (s[3] - s[1]) * u2; if (Math.abs(s[2] - s[0]) < 1) px += off; else py += off; sc.stones.push([px, py, 2.3 + R() * 1.5]); } });
    // ภูเขาล้อมเมือง (ไกลสุด) ดาว เมฆ หิ่งห้อย
    for (var mi = 0; mi < 18; mi++) { var an = mi / 18 * 6.2832 + R() * .2, rr = sc.gr - 6 - R() * 26; sc.mount.push({ x: w / 2 + Math.cos(an) * rr * 1.05, y: h / 2 + Math.sin(an) * rr * 1.05, wd: 90 + R() * 80, ht: 80 + R() * 80, c: mi % 2, sn: R() < .55 }); }
    for (var si = 0; si < 46; si++) sc.stars.push([R(), R() * .22, R()]);
    for (var cl = 0; cl < 5; cl++) sc.clouds.push({ x: R(), y: 8 + R() * 34, r: 14 + R() * 12, sp: 6 + R() * 10 });
    for (var fi = 0; fi < 16; fi++) sc.flies.push({ x: -10 + R() * (w + 20), y: -10 + R() * (h + 20), h: 6 + R() * 18, ph: R() * 6 });
    Q.scene = sc; Q.sceneKey = key;
  }

  /* ----- หมุดด่าน: ไอคอนตามหมวด + แสงเป้าหมาย/ธง ----- */
  function drawIcon(x, kind, px, py) {
    x.save(); x.translate(px, py); x.fillStyle = "#fff"; x.strokeStyle = "#fff"; x.lineWidth = 1.8; x.lineCap = "round"; x.lineJoin = "round";
    if (kind === "temple") { x.beginPath(); x.moveTo(-9, -1); x.lineTo(-4.5, -5); x.lineTo(4.5, -5); x.lineTo(9, -1); x.closePath(); x.fill(); x.beginPath(); x.moveTo(-5.5, -5.5); x.lineTo(-2.5, -9.5); x.lineTo(2.5, -9.5); x.lineTo(5.5, -5.5); x.closePath(); x.fill(); x.fillRect(-4.5, -1, 9, 8); }
    else if (kind === "nature") { x.beginPath(); x.moveTo(-10, 7); x.lineTo(-3, -6); x.lineTo(2, 2); x.lineTo(5, -2); x.lineTo(10, 7); x.closePath(); x.fill(); x.beginPath(); x.arc(5.5, -7, 2.3, 0, 7); x.fill(); }
    else if (kind === "eat") { x.beginPath(); x.arc(0, 0, 8, 0, Math.PI); x.closePath(); x.fill(); x.beginPath(); x.moveTo(-3, -3); x.lineTo(4, -10); x.moveTo(0, -3); x.lineTo(7, -9); x.stroke(); }
    else if (kind === "shop") { x.fillRect(-7, -2, 14, 10); x.beginPath(); x.arc(0, -2, 4.5, Math.PI, 0); x.stroke(); }
    else if (kind === "cafe") { x.fillRect(-6, -3, 10, 10); x.beginPath(); x.arc(5, 1.5, 3.4, -1.4, 1.4); x.stroke(); x.beginPath(); x.moveTo(-3, -5); x.quadraticCurveTo(-1.5, -7, -3, -9); x.moveTo(1, -5); x.quadraticCurveTo(2.5, -7, 1, -9); x.stroke(); }
    else { x.fillRect(-9, -4, 18, 12); x.fillRect(-4, -7, 8, 3.2); x.globalCompositeOperation = "destination-out"; x.beginPath(); x.arc(0, 2, 4, 0, 7); x.fill(); x.globalCompositeOperation = "source-over"; x.beginPath(); x.arc(0, 2, 2, 0, 7); x.fill(); }
    x.restore();
  }

  /* ----- ตัวช่วยวาดวัตถุ 3 มิติแต่ละชนิด ----- */
  var DR = {
    house: function (o) {
      var P = FP, col = P.bld[o.ci % P.bld.length];
      box(o.x, o.y, o.hw, o.hd, 0, 0, o.h, col, { win: true });
      if (o.ci % 2) roof(o.x, o.y, o.hw, o.hd, 0, o.h, 9, 2.4, P.roof); else box(o.x, o.y, o.hw + 1.6, o.hd + 1.6, 0, o.h, o.h + 2.4, P.roof);
    },
    temple: function (o) {
      var A = FA; box(o.x, o.y, o.hw, o.hd, 0, 0, o.h, A.red);
      roof(o.x, o.y, o.hw, o.hd, 0, o.h, 8, 5, A.gold);
      box(o.x, o.y, o.hw * .55, o.hd * .55, 0, o.h + 7, o.h + 15, A.red); roof(o.x, o.y, o.hw * .55, o.hd * .55, 0, o.h + 15, 7, 3.6, A.gold);
      var g = pr(o.x, o.y, o.h + 24); CX.fillStyle = A.gold; CX.beginPath(); CX.arc(g.x, g.y, Math.max(1.6, 2.2 * g.k), 0, 7); CX.fill();
      if (FD) { var d = pr(o.x, o.y + o.hd, 8); lampGlow(CX, d.x, d.y, 14 * d.k, .35); }
    },
    archP: function (o) { box(o.x, o.y, 2.3, 2.3, 0, 0, 32, FA.red); box(o.x, o.y, 3.4, 3.4, 0, 0, 3, FA.stone); },
    archB: function (o) {
      var A = FA; box(o.x, o.y, 19, 2.6, o.rot, 26, 32, A.red); box(o.x, o.y, 19.5, 2.9, o.rot, 24, 26, A.gold);
      roof(o.x, o.y, 15, 2.8, o.rot, 32, 6, 4, A.gold);
    },
    stall: function (o) {
      var A = FA; box(o.x, o.y, 8, 5, 0, 0, 8, A.wood); box(o.x - 7, o.y + 5, .9, .9, 0, 8, 18, A.woodD); box(o.x + 7, o.y + 5, .9, .9, 0, 8, 18, A.woodD);
      box(o.x - 7, o.y - 5, .9, .9, 0, 8, 18, A.woodD); box(o.x + 7, o.y - 5, .9, .9, 0, 8, 18, A.woodD);
      roof(o.x, o.y, 8, 5.6, 0, 17, 4, 2.4, o.ci ? A.red : A.gold);
      [-5, 5].forEach(function (dx) { var g = pr(o.x + dx, o.y + 7, 12); CX.fillStyle = A.red; CX.beginPath(); CX.arc(g.x, g.y, Math.max(1.8, 2.5 * g.k), 0, 7); CX.fill(); if (FD) lampGlow(CX, g.x, g.y, 13 * g.k, .6); });
    },
    lamp: function (o) {
      var g = pr(o.x, o.y, 0); line3(o.x, o.y, 0, 21, FD ? "#7C6A58" : "#4A3A2C", 1.8);
      box(o.x, o.y, 2.3, 2.3, 0, 21, 27, FD ? FA.gold : "#E9A23B", { top: FA.gold });
    },
    bridge: function (o) {
      var A = FA; box(o.x, o.y, 11.5, 19, 0, 0, 3.6, A.wood, { top: A.wood });
      box(o.x - 10.5, o.y, .8, 19, 0, 3.6, 8.5, A.woodD); box(o.x + 10.5, o.y, .8, 19, 0, 3.6, 8.5, A.woodD);
      for (var k = -1; k <= 1; k += 2) { box(o.x - 10.5, o.y + k * 18, 1.3, 1.3, 0, 3.6, 11, A.red); box(o.x + 10.5, o.y + k * 18, 1.3, 1.3, 0, 3.6, 11, A.red); }
    },
    tree: function (o) {
      var s = o.s, g = pr(o.x, o.y, 0); line3(o.x, o.y, 0, 13 * s, FA.woodD, 3);
      [[-4, 21, 8], [4, 22, 8.5], [0, 29, 9.5]].forEach(function (c, i) { var q = pr(o.x + c[0] * s * .6, o.y, c[1] * s); CX.fillStyle = sh(FP.tree, i === 2 ? 1.18 : i ? .98 : .82); CX.beginPath(); CX.arc(q.x, q.y, c[2] * s * q.k, 0, 7); CX.fill(); });
    },
    pine: function (o) {
      var s = o.s; line3(o.x, o.y, 0, 9 * s, FA.woodD, 3);
      [[7, 9, 10], [14, 7.2, 10], [21, 5, 10]].forEach(function (l, i) { var b = pr(o.x, o.y, l[0] * s), t = pr(o.x, o.y, (l[0] + l[2] + 2) * s), hw = l[1] * s * b.k; CX.fillStyle = sh(FA.pine, .8 + i * .14); CX.beginPath(); CX.moveTo(t.x, t.y); CX.lineTo(b.x + hw, b.y); CX.lineTo(b.x - hw, b.y); CX.closePath(); CX.fill(); });
    },
    bamboo: function (o) {
      var sw = STILL ? 0 : Math.sin(FT / 700 + o.x) * 1.6;
      [[-3, 0, 32], [2, 1.5, 38], [4.5, -1, 29]].forEach(function (c, i) {
        var a = pr(o.x + c[0], o.y + c[1], 0), b = pr(o.x + c[0] + sw, o.y + c[1], c[2] * o.s); CX.strokeStyle = i % 2 ? FA.bamboo : FA.bambooD; CX.lineWidth = Math.max(1.6, 2 * a.k); CX.lineCap = "round"; CX.beginPath(); CX.moveTo(a.x, a.y); CX.lineTo(b.x, b.y); CX.stroke();
        CX.fillStyle = FA.bamboo; CX.beginPath(); CX.ellipse(b.x + 3 * a.k, b.y + 2 * a.k, 5 * a.k, 1.7 * a.k, -.5, 0, 7); CX.ellipse(b.x - 3 * a.k, b.y + 3 * a.k, 5 * a.k, 1.7 * a.k, .5, 0, 7); CX.fill();
      });
    },
    mount: function (m) {
      var b = pr(m.x, m.y, 0), wd = m.wd * b.k, ht = m.ht * b.k, A = FA, g = CX.createLinearGradient(0, b.y - ht, 0, b.y + 4);
      g.addColorStop(0, A.mount[m.c]); g.addColorStop(1, FD ? "#2A2440" : "#EADFC9");
      CX.fillStyle = g; CX.beginPath(); CX.moveTo(b.x - wd / 2, b.y + 4); CX.lineTo(b.x - wd * .08, b.y - ht); CX.lineTo(b.x + wd * .12, b.y - ht * .93); CX.lineTo(b.x + wd / 2, b.y + 4); CX.closePath(); CX.fill();
      CX.fillStyle = sh(A.mount[m.c], .78); CX.beginPath(); CX.moveTo(b.x + wd * .02, b.y - ht * .97); CX.lineTo(b.x + wd * .12, b.y - ht * .93); CX.lineTo(b.x + wd / 2, b.y + 4); CX.lineTo(b.x + wd * .1, b.y + 4); CX.closePath(); CX.fill();
      if (m.sn) { CX.fillStyle = A.snow; CX.beginPath(); CX.moveTo(b.x - wd * .08, b.y - ht); CX.lineTo(b.x + wd * .12, b.y - ht * .93); CX.lineTo(b.x + wd * .2, b.y - ht * .72); CX.lineTo(b.x + wd * .05, b.y - ht * .8); CX.lineTo(b.x - wd * .05, b.y - ht * .7); CX.lineTo(b.x - wd * .2, b.y - ht * .72); CX.closePath(); CX.fill(); }
    }
  };

  /* ----- นักสำรวจ 3 มิติ: หมวก ผ้าพันคอปลิว เป้ กล้อง แขนขาแกว่ง เงาใต้เท้า ----- */
  function addChar(add, t) {
    var c = Q.ch, hd = c.hd, ca = Math.cos(hd), sa = Math.sin(hd), mv = c.walk ? 1 : 0, sw = Math.sin(c.ph || 0) * mv, jmp = Q.jump > 0, jh = jmp ? Math.abs(Math.sin((.7 - Q.jump) / .7 * 6.283)) * 13 : 0, base = (c.h || 0) + jh;
    var Wd = function (a, b) { return [c.x + a * ca - b * sa, c.y + a * sa + b * ca]; };
    var part = function (a, b, hh, f) { var p = Wd(a, b); add(rzOf(p[0], p[1]) - (base + hh) * .35, function () { CHS = 1.6; try { f(); } finally { CHS = 1; } }); };
    var JK = "#D9692F", SK = "#F2C79E", PT = "#5B4636";
    [-1, 1].forEach(function (s) {
      var a = s * sw * 3.8, p = Wd(a, s * 2.7); part(a, s * 2.7, 6, function () { box(p[0], p[1], 1.9, 2.2, hd, base + 3, base + 11.5, PT); box(p[0], p[1], 2.1, 2.5, hd, base, base + 3.2, "#33261C"); });
      var aa = jmp ? 0.5 : -s * sw * 3.6, q = Wd(aa, s * 6.7); part(aa, s * 6.7, 16, function () { box(q[0], q[1], 1.6, 1.7, hd, base + (jmp ? 19 : 12), base + (jmp ? 28 : 20.5), JK); });
    });
    var tp = Wd(0, 0); part(0, 0, 16, function () { box(tp[0], tp[1], 3.5, 5.2, hd, base + 11, base + 21, JK); box(tp[0], tp[1], 3.7, 5.4, hd, base + 11, base + 12.6, "#7A4A2A"); });
    var bp = Wd(-5.6, 0); part(-5.6, 0, 17, function () { box(bp[0], bp[1], 2.7, 4.1, hd, base + 11.5, base + 22, "#3F7D6B"); box(bp[0], bp[1], 2.5, 4.7, hd, base + 22, base + 25.4, "#C9A06A"); box(bp[0] - ca * 2.8, bp[1] - sa * 2.8, .8, 2.2, hd, base + 13, base + 18, "#2E5E50"); });
    var cm = Wd(4, -1.7); part(4, -1.7, 15, function () { box(cm[0], cm[1], 1.6, 2.7, hd, base + 13, base + 17.8, "#2B2B2B"); var l = Wd(5.9, -1.7); box(l[0], l[1], .9, 1.2, hd, base + 14.2, base + 16.6, "#9AA7B0"); });
    part(0, 0, 21, function () { box(tp[0], tp[1], 4.7, 4.9, hd, base + 19.4, base + 22.2, "#D8452E"); });
    var fx = ca * CT.sy - sa * CT.cy;
    part(0, 0, 25, function () {
      box(tp[0], tp[1], 4.3, 4.5, hd, base + 21.5, base + 29.6, SK);
      if (fx < -.05) { [-1, 1].forEach(function (s) { var e = Wd(4.4, s * 1.9), g = pr(e[0], e[1], base + 26); CX.fillStyle = "#2B1A10"; CX.beginPath(); CX.arc(g.x, g.y, Math.max(.9, 1.05 * g.k), 0, 7); CX.fill(); }); }
    });
    part(0, 0, 31, function () {
      var ring = []; for (var i = 0; i < 14; i++) { var an = i / 14 * 6.2832; ring.push(pr(tp[0] + Math.cos(an) * 7.6, tp[1] + Math.sin(an) * 7.6, base + 29.6)); }
      poly(ring, "#B98B52", "#8A6638", 1);
      box(tp[0], tp[1], 4.6, 4.8, hd, base + 29.6, base + 34.4, "#C9A06A"); box(tp[0], tp[1], 4.85, 5.05, hd, base + 29.6, base + 31.6, "#B33A28", { notop: true });
    });
    part(-6, 2.2, 20, function () {
      var top = [], bot = [], N = 6;
      for (var i = 0; i <= N; i++) {
        var fl = STILL ? 0 : Math.sin(t / 130 + i * .95), a = -3.6 - i * 3.3 - (mv ? i * .5 : 0), b = 2.2 + fl * (.6 + i * .5) * (mv ? 1.5 : .9), hh = base + 20.4 - i * .5 + (STILL ? 0 : Math.cos(t / 150 + i) * i * .45), wv = 2.5 - i * .3, p = Wd(a, b);
        top.push(pr(p[0], p[1], hh + wv)); bot.push(pr(p[0], p[1], hh - wv));
      }
      poly(top.concat(bot.reverse()), "#E24A31", "#A8301D", .8);
    });
  }

  var RANKI = ["🥾", "🧭", "🏙️", "⭐", "👑"];
  function rrect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function star4(c, x, y, r) { c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.closePath(); c.fill(); }
  function rankText() { var lv = levelOf(xpOf(Q.store)).lv; return RANKI[Math.min(RANKI.length, lv) - 1] + " " + tx(titleOf(lv)); }
  function drawRank() {
    var t = rankText(); CX.font = "700 12px Kanit, system-ui, sans-serif"; CX.textAlign = "left"; CX.textBaseline = "middle";
    var w = CX.measureText(t).width + 18; CX.fillStyle = FD ? "rgba(20,14,10,.8)" : "rgba(255,253,246,.9)"; CX.strokeStyle = FD ? "#F5CD7A" : "#8A3A12"; CX.lineWidth = 1.4; rrect(CX, 10, 58, w, 24, 12); CX.fill(); CX.stroke();
    CX.fillStyle = FD ? "#F5E6C8" : "#3A2412"; CX.fillText(t, 19, 70.5);
  }
  function drawStamp() {
    var m = Q.stamp; if (!m) return; var a = m.age, W = Q.w, H = Q.h;
    var sc = STILL ? 1 : a < .2 ? 2.4 - a / .2 * 1.4 : 1 + Math.max(0, .35 - (a - .2)) * .25, al = Math.min(1, a / .08) * (a > 1.9 ? Math.max(0, 1 - (a - 1.9) / .5) : 1);
    CX.save(); CX.globalAlpha = Math.max(0, al);
    if (!STILL && a < .7) { var rg = a / .7; CX.strokeStyle = "rgba(245,205,122," + (1 - rg) + ")"; CX.lineWidth = 4 * (1 - rg) + 1; CX.beginPath(); CX.arc(m.x, m.y, 14 + rg * 70, 0, 7); CX.stroke(); }
    m.sp.forEach(function (p) { var d = STILL ? 30 : 16 + Math.min(1, a / .9) * p.d, r = (STILL ? 5 : 3 + 5 * Math.sin(Math.min(1, a / 1.2) * 3.14)) * p.s; CX.fillStyle = p.c; CX.globalAlpha = Math.max(0, al) * (STILL ? .8 : Math.max(0, 1 - a / 1.6)); star4(CX, m.x + Math.cos(p.a) * d, m.y + Math.sin(p.a) * d, r + 1); });
    CX.globalAlpha = Math.max(0, al); CX.translate(W / 2, H * .42); CX.rotate(-.2); CX.scale(sc, sc);
    CX.font = "900 30px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; var tw = CX.measureText("CHECKED IN").width + 28;
    CX.fillStyle = "rgba(255,255,255,.78)"; rrect(CX, -tw / 2, -26, tw, 52, 10); CX.fill(); CX.strokeStyle = "#D9362B"; CX.lineWidth = 4; CX.stroke(); CX.lineWidth = 1.5; rrect(CX, -tw / 2 + 5, -21, tw - 10, 42, 7); CX.stroke();
    CX.fillStyle = "#D9362B"; CX.fillText("CHECKED IN", 0, 2);
    CX.restore();
  }
  function pinColor(i) { return TAGC[Q.stops[i].p.tag] || "#7A6A5A"; }
  function drawPinOverlay(i, t) {
    var p = Q.pins[i], col = pinColor(i), done = isDone(i), cur = i === Q.sel, g = pr(p.x, p.y, 0), b = pr(p.x, p.y, 68), r = Math.max(10, Math.min(15, 13 * b.k)), kind = iconOf(Q.stops[i].p.tag ? Q.stops[i].p : Q.stops[i].p), bob = STILL ? 0 : Math.sin(t / 240);
    if (cur && !done) {   // แสงสาดลงมาจากฟ้าที่ด่านเป้าหมาย
      var top = pr(p.x, p.y, 130), gr = CX.createLinearGradient(0, g.y, 0, top.y); gr.addColorStop(0, col + "AA"); gr.addColorStop(1, col + "00");
      CX.fillStyle = gr; CX.beginPath(); CX.moveTo(g.x - 10 * g.k, g.y); CX.lineTo(g.x + 10 * g.k, g.y); CX.lineTo(top.x + 5 * g.k, top.y); CX.lineTo(top.x - 5 * g.k, top.y); CX.closePath(); CX.fill();
    }
    CX.save(); CX.fillStyle = done ? "#3FA34D" : col; CX.strokeStyle = "#fff"; CX.lineWidth = 2.4; CX.beginPath(); CX.arc(b.x, b.y, r, 0, 7); CX.fill(); CX.stroke();
    if (done) { CX.strokeStyle = "#fff"; CX.lineWidth = 3; CX.lineCap = "round"; CX.lineJoin = "round"; CX.beginPath(); CX.moveTo(b.x - r * .42, b.y + r * .02); CX.lineTo(b.x - r * .1, b.y + r * .34); CX.lineTo(b.x + r * .46, b.y - r * .3); CX.stroke(); }
    else { CX.translate(b.x, b.y); CX.scale(r / 13, r / 13); drawIcon(CX, kind, 0, 0); }
    CX.restore();
    var nx = b.x + r * .85, ny = b.y - r * .85; CX.fillStyle = "#fff"; CX.strokeStyle = done ? "#3FA34D" : col; CX.lineWidth = 2; CX.beginPath(); CX.arc(nx, ny, 7.5, 0, 7); CX.fill(); CX.stroke();
    CX.fillStyle = "#2A1A0E"; CX.font = "700 11px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.fillText(String(i + 1), nx, ny + .5);
    if (cur && !done) {   // ลูกศรชี้ลงเด้งขึ้นลง
      var ay = b.y - r - 9 - bob * 3; CX.fillStyle = "#fff"; CX.strokeStyle = col; CX.lineWidth = 2; CX.beginPath(); CX.moveTo(b.x - 6, ay - 7); CX.lineTo(b.x + 6, ay - 7); CX.lineTo(b.x, ay + 2); CX.closePath(); CX.fill(); CX.stroke();
    }
    if (done) {   // ธงปักบนด่านที่เสร็จแล้ว
      var f0 = pr(p.x + 10, p.y, 0), f1 = pr(p.x + 10, p.y, 34), wv = STILL ? 0 : Math.sin(t / 200) * 2.2;
      CX.strokeStyle = "#6E4A2A"; CX.lineWidth = Math.max(1.4, 1.8 * f0.k); CX.beginPath(); CX.moveTo(f0.x, f0.y); CX.lineTo(f1.x, f1.y); CX.stroke();
      CX.fillStyle = col; CX.beginPath(); CX.moveTo(f1.x, f1.y); CX.quadraticCurveTo(f1.x + 8 * f0.k, f1.y - 1 + wv, f1.x + 15 * f0.k, f1.y + 3 * f0.k + wv); CX.lineTo(f1.x, f1.y + 10 * f0.k); CX.closePath(); CX.fill();
    }
  }

  function draw(t) {
    if (!CX) return;
    FD = isDark(); FP = PAL[FD ? "dark" : "light"]; FA = AD[FD ? "dark" : "light"]; FT = t; STILL = reduced();
    var W = Q.w, H = Q.h, sc = Q.scene; CX.setTransform(DPR, 0, 0, DPR, 0, 0); CX.clearRect(0, 0, W, H); trig();
    var sg = CX.createLinearGradient(0, 0, 0, H * .6);
    if (FD) { sg.addColorStop(0, "#070B1A"); sg.addColorStop(.55, "#1B1A38"); sg.addColorStop(1, "#3A2B45"); } else { sg.addColorStop(0, "#86CBEA"); sg.addColorStop(.6, "#C9E8F2"); sg.addColorStop(1, "#F7E9CB"); }
    CX.fillStyle = sg; CX.fillRect(0, 0, W, H);
    if (!sc) return;
    { var sx0 = W * .8 - CAM.yaw * 26, sy0 = 46, sgl = CX.createRadialGradient(sx0, sy0, 2, sx0, sy0, FD ? 70 : 120); sgl.addColorStop(0, FD ? "rgba(255,244,214,.55)" : "rgba(255,240,180,.95)"); sgl.addColorStop(1, "rgba(255,240,180,0)"); CX.fillStyle = sgl; CX.fillRect(0, 0, W, H * .5); CX.fillStyle = FD ? "#FFF4D6" : "#FFF6CF"; CX.beginPath(); CX.arc(sx0, sy0, FD ? 13 : 17, 0, 7); CX.fill(); }
    // ดาว/เมฆบนท้องฟ้า (เลื่อนตามการหมุนกล้อง)
    var par = CAM.yaw * 70;
    if (FD) { sc.stars.forEach(function (s, i) { var x = ((s[0] * (W + 140) - par) % (W + 140) + W + 140) % (W + 140) - 70; CX.globalAlpha = STILL ? .8 : .4 + .5 * Math.sin(t / 420 + i * 1.7); CX.fillStyle = "#FFF4D6"; CX.fillRect(x, 4 + s[1] * H * .5, 1.8, 1.8); }); CX.globalAlpha = 1; }
    else {
      CX.fillStyle = FA.cloud; CX.globalAlpha = .6;
      sc.clouds.forEach(function (c) { var x = ((c.x * (W + 120) - par * .6 + (STILL ? 0 : t / 1000 * c.sp)) % (W + 120) + W + 120) % (W + 120) - 60; CX.beginPath(); CX.ellipse(x, c.y, c.r * 1.5, c.r * .45, 0, 0, 7); CX.ellipse(x - c.r * .7, c.y + 3, c.r * .8, c.r * .4, 0, 0, 7); CX.ellipse(x + c.r * .8, c.y + 3, c.r * .9, c.r * .4, 0, 0, 7); CX.fill(); });
      CX.globalAlpha = 1;
    }
    // พื้นดินวงกลมใหญ่ (ขอบฟ้า) + บล็อกถนน สวน แม่น้ำ ถนน
    var gp = [], i; for (i = 0; i < 44; i++) { var an = i / 44 * 6.2832; gp.push(pr(W / 2 + Math.cos(an) * sc.gr * 1.05, H / 2 + Math.sin(an) * sc.gr * 1.05, 0)); }
    poly(gp, FP.ground);
    sc.blocks.forEach(function (b) { poly([pr(b[0], b[1], 0), pr(b[0] + b[2], b[1], 0), pr(b[0] + b[2], b[1] + b[3], 0), pr(b[0], b[1] + b[3], 0)], FP.block); });
    sc.parks.forEach(function (p) { var pts = []; for (var k = 0; k < 18; k++) { var a2 = k / 18 * 6.2832; pts.push(pr(p.x + p.w / 2 + Math.cos(a2) * p.w / 2, p.y + p.h / 2 + Math.sin(a2) * p.h / 2, 0)); } poly(pts, FP.park); });
    if (sc.pond) { var pd = sc.pond, pp = []; for (var k3 = 0; k3 < 18; k3++) { var a3 = k3 / 18 * 6.2832; pp.push(pr(pd.x + pd.w / 2 + Math.cos(a3) * pd.w / 2, pd.y + pd.h / 2 + Math.sin(a3) * pd.h / 2, 0)); } poly(pp, FP.water); }
    if (sc.river) {
      var band = function (hw, col) { var u = [], d = []; for (var xv = -90; xv <= W + 90; xv += 10) { u.push(pr(xv, sc.wob(xv) - hw, .2)); d.push(pr(xv, sc.wob(xv) + hw, .2)); } poly(u.concat(d.reverse()), col); };
      band(17, FA.bank); band(12, FA.river);
      CX.strokeStyle = FA.riverHi; CX.lineWidth = 1.6; CX.lineCap = "round"; CX.globalAlpha = FD ? .7 : .85;
      for (var wi = 0; wi < 16; wi++) {
        var wx = STILL ? wi * 29 - 60 : ((t / 38 + wi * 29) % (W + 140)) - 70, wy = sc.wob(wx) + ((wi % 3) - 1) * 5.5; if (sc.bridges.some(function (b) { return Math.abs(wx - b.x) < 22; })) continue;
        var a0 = pr(wx - 4, wy, .3), a1 = pr(wx + 4, wy, .3); CX.beginPath(); CX.moveTo(a0.x, a0.y); CX.lineTo(a1.x, a1.y); CX.stroke();
      }
      CX.globalAlpha = 1;
    }
    var seg = function (s, hw) {
      var x0 = Math.min(s[0], s[2]) - hw, x1 = Math.max(s[0], s[2]) + hw, y0 = Math.min(s[1], s[3]) - hw, y1 = Math.max(s[1], s[3]) + hw;
      return [pr(x0, y0, .4), pr(x1, y0, .4), pr(x1, y1, .4), pr(x0, y1, .4)];
    };
    sc.roads.forEach(function (s) { poly(seg(s, 11.5), FP.edge); }); sc.roads.forEach(function (s) { poly(seg(s, 9.5), FP.road); });
    CX.fillStyle = FA.stone; CX.globalAlpha = FD ? .55 : .8; sc.stones.forEach(function (s) { var g = pr(s[0], s[1], .5); CX.beginPath(); CX.ellipse(g.x, g.y, s[2] * g.k, s[2] * g.k * .6 * CT.sp + .4, 0, 0, 7); CX.fill(); }); CX.globalAlpha = 1;
    CX.strokeStyle = FA.trail; CX.globalAlpha = FD ? .85 : .9; CX.lineWidth = 2.6; CX.setLineDash([2, 8]); CX.lineCap = "round"; CX.beginPath();
    sc.roads.forEach(function (s) { var a = pr(s[0], s[1], .6), b = pr(s[2], s[3], .6); CX.moveTo(a.x, a.y); CX.lineTo(b.x, b.y); }); CX.stroke(); CX.setLineDash([]); CX.globalAlpha = 1;
    // เงาของวัตถุบนพื้น
    CX.globalAlpha = FD ? .3 : .2; CX.fillStyle = "#000";
    sc.objs.forEach(function (o) {
      if (o.t === "house" || o.t === "temple") { var v = [o.hw, o.hd, o.h * .45, o.h * .35], q = function (x, y) { return pr(x, y, .3); }; poly([q(o.x - v[0], o.y - v[1]), q(o.x + v[0], o.y - v[1]), q(o.x + v[0] + v[2], o.y - v[1] + v[3]), q(o.x + v[0] + v[2], o.y + v[1] + v[3]), q(o.x + v[0], o.y + v[1]), q(o.x - v[0], o.y + v[1])], "#000"); }
      else if (o.t === "tree" || o.t === "pine") { var g = pr(o.x + 5, o.y + 3, .3); CX.beginPath(); CX.ellipse(g.x, g.y, 10 * o.s * g.k, 10 * o.s * g.k * CT.sp, 0, 0, 7); CX.fill(); }
      else if (o.t === "stall" || o.t === "archP") { var g2 = pr(o.x + 5, o.y + 3, .3); CX.beginPath(); CX.ellipse(g2.x, g2.y, 8 * g2.k, 5 * g2.k * CT.sp, 0, 0, 7); CX.fill(); }
    });
    var cg = pr(Q.ch.x, Q.ch.y, (Q.ch.h || 0)); CX.globalAlpha = .34 * Math.max(.4, 1 - (Q.jump > 0 ? .5 : 0)); CX.beginPath(); CX.ellipse(cg.x, cg.y, 14 * cg.k, 14 * cg.k * CT.sp, 0, 0, 7); CX.fill(); CX.globalAlpha = 1;
    // รอยเท้า
    Q.prints.forEach(function (f) { var g = pr(f.x, f.y, .6); CX.globalAlpha = Math.max(0, f.life) * (FD ? .55 : .5); CX.fillStyle = FD ? "#0E0A07" : "#8C6B4A"; CX.beginPath(); CX.ellipse(g.x, g.y, 2.2 * g.k, 3.2 * g.k * CT.sp, 0, 0, 7); CX.fill(); }); CX.globalAlpha = 1;
    // วัตถุ 3 มิติทั้งหมด เรียงจากไกลมาใกล้
    var list = [], add = function (z, f) { list.push([z, f]); }, glows = [];
    sc.mount.forEach(function (m) { var z = rzOf(m.x, m.y); if (z < 20) return; add(z + 2000, function () { DR.mount(m); }); });
    sc.objs.forEach(function (o) {
      var g = pr(o.x, o.y, 0); if (g.x < -120 || g.x > W + 120 || g.y < -150 || g.y > H + 130) return;
      add(rzOf(o.x, o.y) + (o.zb || 0), function () { DR[o.t](o); if (o.t === "lamp" && FD) { var h = pr(o.x, o.y, 24); glows.push([h.x, h.y, h.k]); } });
    });
    Q.pins.forEach(function (p, i) {
      var col = pinColor(i), done = isDone(i), cur = i === Q.sel;
      add(rzOf(p.x, p.y) + 1, function () {
        var g = pr(p.x, p.y, 0); CX.globalAlpha = .3; CX.fillStyle = done ? "#3FA34D" : col; CX.beginPath(); CX.ellipse(g.x, g.y, 17 * g.k, 17 * g.k * CT.sp, 0, 0, 7); CX.fill(); CX.globalAlpha = 1;
        CX.strokeStyle = done ? "#3FA34D" : col; CX.lineWidth = cur ? 3 : 2; CX.beginPath(); CX.ellipse(g.x, g.y, (cur && !STILL ? 14 + Math.sin(t / 240) * 2 : 14) * g.k, (cur && !STILL ? 14 + Math.sin(t / 240) * 2 : 14) * g.k * CT.sp, 0, 0, 7); CX.stroke();
        line3(p.x, p.y, 0, 60, done ? "#3FA34D" : col, 2.2);
      });
    });
    addChar(add, t);
    list.sort(function (a, b) { return b[0] - a[0]; }); list.forEach(function (e) { e[1](); });
    // ฝุ่นที่เท้า
    Q.dust.forEach(function (d) { var g = pr(d.x, d.y, d.h); CX.globalAlpha = Math.max(0, d.life) * .55; CX.fillStyle = FD ? "#8C7A66" : "#E9DAB8"; CX.beginPath(); CX.arc(g.x, g.y, d.r * g.k * 1.4, 0, 7); CX.fill(); }); CX.globalAlpha = 1;
    // แสงโคมไฟกลางคืน + หิ่งห้อย
    if (FD) {
      glows.forEach(function (g) { lampGlow(CX, g[0], g[1], 30 * g[2], .5); });
      sc.flies.forEach(function (f) { var fx = f.x + (STILL ? 0 : Math.sin(t / 1300 + f.ph) * 14), fy = f.y + (STILL ? 0 : Math.cos(t / 1700 + f.ph) * 12), g = pr(fx, fy, f.h + (STILL ? 0 : Math.sin(t / 900 + f.ph) * 3)); CX.globalAlpha = STILL ? .7 : .45 + .45 * Math.sin(t / 380 + f.ph * 2); lampGlow(CX, g.x, g.y, 8, .8); CX.fillStyle = "#E8FF9A"; CX.beginPath(); CX.arc(g.x, g.y, 1.4, 0, 7); CX.fill(); }); CX.globalAlpha = 1;
    }
    // หมอกระยะไกล + ขอบมืด (มิติแบบเกมใหม่)
    var fg = CX.createLinearGradient(0, 0, 0, H * .5); fg.addColorStop(0, FD ? "rgba(46,36,84,.6)" : "rgba(214,234,244,.7)"); fg.addColorStop(1, "rgba(0,0,0,0)"); CX.fillStyle = fg; CX.fillRect(0, 0, W, H * .5);
    var vg = CX.createRadialGradient(W / 2, H * .55, Math.min(W, H) * .42, W / 2, H * .55, Math.max(W, H) * .78); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, FD ? "rgba(0,0,0,.5)" : "rgba(70,40,20,.2)"); CX.fillStyle = vg; CX.fillRect(0, 0, W, H);
    // ป้ายหมุด (อยู่เหนือสิ่งก่อสร้างเสมอ เพื่อให้แตะง่าย)
    Q.pins.map(function (p, i) { return [rzOf(p.x, p.y), i]; }).sort(function (a, b) { return b[0] - a[0]; }).forEach(function (e) { drawPinOverlay(e[1], t); });
    // เข็มทิศมุมซ้ายบน (เข็มชี้ทิศเหนือตามการหมุนกล้อง)
    if (!Q.snap) {
    var cx0 = 32, cy0 = 32, nv = [-CT.sy, -CT.cy * CT.sp]; CX.fillStyle = FD ? "rgba(20,14,10,.78)" : "rgba(255,253,246,.88)"; CX.strokeStyle = FD ? "#F5CD7A" : "#8A3A12"; CX.lineWidth = 1.6; CX.beginPath(); CX.arc(cx0, cy0, 19, 0, 7); CX.fill(); CX.stroke();
    var nl2 = Math.hypot(nv[0], nv[1]) || 1, ux = nv[0] / nl2, uy = nv[1] / nl2;
    CX.fillStyle = "#D9452E"; CX.beginPath(); CX.moveTo(cx0 + ux * 14, cy0 + uy * 14); CX.lineTo(cx0 - uy * 4.5, cy0 + ux * 4.5); CX.lineTo(cx0 + uy * 4.5, cy0 - ux * 4.5); CX.closePath(); CX.fill();
    CX.fillStyle = FD ? "#D8CBB8" : "#6B5A4A"; CX.beginPath(); CX.moveTo(cx0 - ux * 14, cy0 - uy * 14); CX.lineTo(cx0 - uy * 4.5, cy0 + ux * 4.5); CX.lineTo(cx0 + uy * 4.5, cy0 - ux * 4.5); CX.closePath(); CX.fill();
    Q.compass = { x: cx0, y: cy0, r: 19 };
    drawRank(); }
    drawStamp();
    // เอฟเฟกต์ฉลอง
    Q.parts.forEach(function (p) { CX.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); CX.fillStyle = p.c; if (p.star) { CX.save(); CX.translate(p.x, p.y); CX.rotate(p.rot); CX.fillRect(-p.s, -p.s / 3, p.s * 2, p.s * .66); CX.fillRect(-p.s / 3, -p.s, p.s * .66, p.s * 2); CX.restore(); } else CX.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s * .6); });
    CX.globalAlpha = 1;
    Q.floats.forEach(function (f) { CX.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4)); CX.fillStyle = f.c; CX.font = "700 " + f.sz + "px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.strokeStyle = "rgba(0,0,0,.45)"; CX.lineWidth = 3; var hw = CX.measureText(f.t).width / 2 + 6, fx = Math.max(hw, Math.min(Q.w - hw, f.x)); CX.strokeText(f.t, fx, f.y); CX.fillText(f.t, fx, f.y); });
    CX.globalAlpha = 1;
    if (Q.hint > 0) { var ha = Math.min(1, Q.hint), tt2 = tx("ลากนิ้วบนฉากเพื่อหมุนมุมกล้อง"); CX.globalAlpha = ha * .85; CX.font = "600 12px Kanit, system-ui, sans-serif"; var hw2 = CX.measureText(tt2).width / 2 + 10; CX.fillStyle = "rgba(0,0,0,.55)"; CX.beginPath(); CX.roundRect ? CX.roundRect(W / 2 - hw2, H - 30, hw2 * 2, 22, 11) : CX.rect(W / 2 - hw2, H - 30, hw2 * 2, 22); CX.fill(); CX.fillStyle = "#fff"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.fillText(tt2, W / 2, H - 19); CX.globalAlpha = 1; }
  }


  /* ----- เคลื่อนที่ ----- */
  var pinDist = function (i) { var p = Q.pins[i]; return p ? Math.hypot(Q.ch.x - p.x, Q.ch.y - p.y) : 1e9; };
  var near = function (i) { return pinDist(i) <= 26; };
  function walkTo(i) {
    if (!Q.pins[i]) return;
    Q.sel = i; Q.path = route({ x: Q.ch.x, y: Q.ch.y }, Q.pins[i]).slice(1); Q.msg = ""; syncUI();
  }
  function nextTarget() {
    var n = Q.stops.length; if (!n) return -1;
    if (!isDone(Q.sel) && !near(Q.sel)) return Q.sel;
    for (var k = 1; k <= n; k++) { var i = (Q.sel + k) % n; if (!isDone(i)) return i; }
    return -1;
  }
  function turnTo(c, ang, dt) {
    var d = ang - c.hd; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832;
    c.hd += reduced() ? d : d * (1 - Math.exp(-dt * 14));
  }
  function step(dt) {
    var c = Q.ch, now = performance.now(), ix = 0, iz = 0, moving = false, mx = 0, my = 0;
    if (Q.held.l || now < (Q.until.l || 0)) ix -= 1; if (Q.held.r || now < (Q.until.r || 0)) ix += 1;
    if (Q.held.u || now < (Q.until.u || 0)) iz += 1; if (Q.held.d || now < (Q.until.d || 0)) iz -= 1;
    if (ix || iz) {   // ปุ่มทิศทางสัมพันธ์กับหน้าจอ (ขึ้น = เดินเข้าไปในฉาก) ไม่ว่าจะหมุนกล้องไปทางไหน
      Q.path = []; var len = Math.hypot(ix, iz), rx = ix / len, rz = iz / len, wx = rx * CT.cy + rz * CT.sy, wz = -rx * CT.sy + rz * CT.cy, s = SPEED * dt;
      mx = wx; my = -wz; c.x = Math.min(Q.w - 10, Math.max(10, c.x + mx * s)); c.y = Math.min(Q.h - 14, Math.max(24, c.y + my * s)); moving = true;
      var b = -1, bd = 22; Q.pins.forEach(function (p, i) { var d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd && !isDone(i)) { bd = d; b = i; } });
      if (b >= 0 && b !== Q.sel) { Q.sel = b; syncUI(); }
    } else if (Q.path.length) {
      var tg = Q.path[0], vx = tg.x - c.x, vy = tg.y - c.y, d = Math.hypot(vx, vy), st = SPEED * dt; moving = true; mx = vx / (d || 1); my = vy / (d || 1);
      if (d <= st) { c.x = tg.x; c.y = tg.y; Q.path.shift(); if (!Q.path.length) { moving = false; syncUI(); } } else { c.x += vx / d * st; c.y += vy / d * st; }
    }
    if (moving) {
      turnTo(c, Math.atan2(my, mx), dt); c.ph += dt * 11;
      var sxr = mx * CT.cy + my * CT.sy, szr = mx * CT.sy - my * CT.cy; if (Math.abs(sxr) > .05) c.face = sxr > 0 ? 1 : -1;
      c.dir = Math.abs(sxr) >= Math.abs(szr) ? (sxr > 0 ? "r" : "l") : (szr > 0 ? "u" : "d");
    }
    var onB = Q.scene && Q.scene.bridges.some(function (br) { return Math.abs(c.x - br.x) < 12 && Math.abs(c.y - br.y) < 16; });
    c.h += ((onB ? 3.6 : 0) - c.h) * Math.min(1, dt * 14);
    var was = c.walk; c.walk = moving ? 1 : 0; if (was !== c.walk) syncUI();
  }
  function celebrate(x, y, big) {
    var n = reduced() ? 10 : big ? 90 : 46, cols = ["#F07A45", "#F5CD7A", "#2A9D8F", "#9B6BC4", "#3FA34D", "#fff"], R = Math.random;
    for (var i = 0; i < n; i++) { var a = R() * 6.283, v = 60 + R() * 170; Q.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, s: 4 + R() * 5, c: cols[i % cols.length], life: 1, star: i % 3 === 0, rot: R() * 3 }); }
  }
  function tickFx(dt) {
    var g = 260; Q.parts = Q.parts.filter(function (p) { p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 5; p.life -= dt * (reduced() ? 1.6 : .8); return p.life > 0; });
    if (Q.jump > 0) Q.jump = Math.max(0, Q.jump - dt);
    if (Q.hint > 0) Q.hint = Math.max(0, Q.hint - dt);
    if (Q.stamp) { Q.stamp.age += dt; if (Q.stamp.age > 2.4) Q.stamp = null; }
    Q.prints = Q.prints.filter(function (f) { f.life -= dt * .5; return f.life > 0; });
    Q.dust = Q.dust.filter(function (d) { d.x += d.vx * dt; d.y += d.vy * dt; d.h += d.vh * dt; d.r += dt * 3.5; d.life -= dt * 1.8; return d.life > 0; });
    if (Q.ch.walk) { Q.stepAcc += dt; if (Q.stepAcc > .16) { Q.stepAcc = 0; var cc = Q.ch, ca = Math.cos(cc.hd), sa = Math.sin(cc.hd); Q.stepSide = -(Q.stepSide || 1); if (Q.prints.length < 40) Q.prints.push({ x: cc.x - sa * Q.stepSide * 2.6, y: cc.y + ca * Q.stepSide * 2.6, side: Q.stepSide, life: 1 }); if (!reduced() && Q.dust.length < 24) Q.dust.push({ x: cc.x - ca * 5, y: cc.y - sa * 5, h: 1, vx: (Math.random() - .5) * 8 - ca * 6, vy: (Math.random() - .5) * 8 - sa * 6, vh: 5 + Math.random() * 6, r: 1.2 + Math.random() * 1.2, life: .8 }); } }
    Q.floats = Q.floats.filter(function (f) { f.y -= 28 * dt; f.life -= dt * .7; return f.life > 0; });
  }
  function loop(ts) {
    if (!Q.open) { Q.raf = 0; return; }
    var dt = Math.min(.05, (ts - (Q.last || ts)) / 1000); Q.last = ts;
    step(dt); tickFx(dt); camFit(dt, false); draw(ts); Q.raf = requestAnimationFrame(loop);
  }

  /* ----- ส่วนหน้าจอ HTML ----- */
  var root;
  function css() {
    if (document.getElementById("q2d-css")) return;
    var s = document.createElement("style"); s.id = "q2d-css";
    s.textContent = ".q2d-entry{display:flex;align-items:center;gap:8px;margin:8px 12px 2px;padding:10px 14px;min-height:44px;border:2px solid var(--accent);border-radius:12px;background:var(--accent-2,#FFE8D8);color:var(--accent-ink,#8A3A12);font:600 16px var(--font);cursor:pointer;width:calc(100% - 24px);text-align:left}.q2d-entry small{margin-left:auto;font-size:12px;padding:2px 8px;border-radius:999px;background:var(--accent);color:#fff}" +
      "#q2d{position:fixed;inset:0;z-index:2500;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);font-family:var(--font);padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);overflow:hidden}#q2d[hidden]{display:none}" +
      ":where(#q2d) button{font-family:inherit;color:inherit}" +
      ".q2-top{display:flex;align-items:center;gap:8px;padding:6px 10px;min-height:48px;border-bottom:1px solid var(--line)}.q2-top b{font-size:18px}.q2-x{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--surface);font-size:18px;cursor:pointer}.q2-beta{font-size:12px;padding:1px 8px;border-radius:999px;background:var(--accent);color:#fff}.q2-xp{margin-left:auto;font-size:14px;text-align:right;line-height:1.15}.q2-xp i{display:block;font-style:normal;font-size:12px;color:var(--muted)}" +
      ".q2-days{display:flex;gap:6px;overflow-x:auto;padding:6px 10px;min-height:44px;scrollbar-width:none}.q2-days button{flex:0 0 auto;min-height:36px;padding:4px 12px;border-radius:999px;border:1px solid var(--line);background:var(--surface);font-size:14px;cursor:pointer}.q2-days button.on{background:var(--accent);border-color:var(--accent);color:#fff}.q2-days small{opacity:.8;margin-left:4px}" +
      ".q2-prog{display:flex;align-items:center;gap:8px;padding:2px 12px 6px;font-size:14px}.q2-bar{flex:1;height:10px;border-radius:99px;background:var(--surface-2);border:1px solid var(--line);overflow:hidden}.q2-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#F07A45,#F5CD7A);transition:width .4s}" +
      ".q2-stage{position:relative;flex:1;min-height:180px;margin:0 8px;border-radius:14px;overflow:hidden;border:1px solid var(--line);touch-action:none}.q2-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}" +
      ".q2-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:18px;text-align:center;background:var(--surface);font-size:16px}.q2-empty[hidden]{display:none}.q2-empty b{font-size:18px}" +
      ".q2-card{margin:8px 8px 0;padding:8px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);font-size:14px;line-height:1.35;min-height:82px}.q2-card h3{margin:0 0 2px;font-size:17px;display:flex;align-items:center;gap:8px}.q2-no{display:inline-flex;width:24px;height:24px;border-radius:50%;align-items:center;justify-content:center;background:var(--accent);color:#fff;font-size:14px;flex:0 0 auto}.q2-tg{font-size:12px;padding:1px 8px;border-radius:999px;border:1px solid var(--line);font-weight:400;color:var(--muted)}.q2-card p{margin:0}.q2-card .st{color:var(--muted)}" +
      ".q2-ctl{display:flex;align-items:center;gap:10px;padding:8px 10px 10px}.q2-pad{display:grid;grid-template-columns:repeat(3,44px);grid-template-rows:repeat(3,40px);gap:3px}.q2-pad button{border-radius:10px;border:1px solid var(--line);background:var(--surface);font-size:18px;cursor:pointer;touch-action:none;padding:0}.q2-pad button:active{background:var(--accent);color:#fff}" +
      ".q2-act{flex:1;display:flex;flex-direction:column;gap:6px}.q2-act button{min-height:48px;border-radius:12px;border:2px solid var(--accent);background:var(--surface);font-size:16px;font-weight:600;cursor:pointer}.q2-act button.go{background:var(--accent);color:#fff}.q2-act button[aria-disabled=true]{opacity:.45}.q2-mini{background:none;border:0;font-size:13px;color:var(--muted);text-decoration:underline;min-height:28px;cursor:pointer}" +
      ".q2-cam{position:absolute;top:8px;right:8px;display:flex;flex-direction:column;gap:6px}.q2-cam button{width:42px;height:42px;border-radius:50%;border:1px solid var(--line);background:var(--surface);color:var(--fg);font-size:20px;line-height:1;cursor:pointer;padding:0;box-shadow:0 1px 6px rgba(0,0,0,.25)}.q2-cam button:active{background:var(--accent);color:#fff}.q2-live{position:absolute;left:62px;right:62px;top:8px;width:max-content;max-width:calc(100% - 124px);margin:0 auto;text-wrap:balance;padding:5px 12px;border-radius:16px;text-align:center;line-height:1.25;pointer-events:none;font-weight:700;font-size:14px;background:var(--surface);color:var(--accent-ink);border:1px solid var(--accent);box-shadow:0 2px 8px rgba(0,0,0,.25)}.q2-live:empty{display:none}.q2-cam button.rst{font-size:17px}.q2-act .q2-sharebtn{min-height:44px;font-size:15px;border-style:dashed}.q2-act .q2-sharebtn.hot{border-style:solid;box-shadow:0 0 0 3px rgba(240,122,69,.4);animation:q2pulse 1.4s ease-in-out infinite}@keyframes q2pulse{50%{box-shadow:0 0 0 7px rgba(240,122,69,.12)}}.q2-share{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;background:rgba(10,8,16,.95);padding:10px}.q2-share[hidden]{display:none}.q2-sh-in{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;height:100%;min-height:0;color:#fff}.q2-sh-in b{font-size:17px}.q2-sh-in img{flex:1 1 auto;min-height:0;max-width:100%;object-fit:contain;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.5)}.q2-sh-btns{display:flex;gap:8px;width:100%}.q2-sh-btns button{flex:1;min-height:46px;border-radius:12px;border:2px solid #fff;background:transparent;color:#fff;font-size:15px;font-weight:600;cursor:pointer}.q2-sh-btns button.go{background:var(--accent);border-color:var(--accent);color:#fff}.q2-sh-in p{margin:0;min-height:20px;font-size:13px;color:#F5CD7A;text-align:center}@media (prefers-reduced-motion:reduce){.q2-bar i{transition:none}.q2-act .q2-sharebtn.hot{animation:none}}";
    document.head.appendChild(s);
  }
  function build() {
    if (root) return;
    css(); root = document.createElement("div"); root.id = "q2d"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", tx("ลุยเมือง 3D"));
    root.innerHTML = '<div class="q2-top"><button class="q2-x" type="button" data-q2="close" aria-label="' + esc(tx("ปิด")) + '">✕</button><b>' + esc(tx("ลุยเมือง 3D")) + '</b><span class="q2-beta">' + esc(tx("ทดลอง")) + '</span><span class="q2-xp" id="q2-xp"></span></div>' +
      '<div class="q2-days" id="q2-days"></div><div class="q2-prog"><div class="q2-bar"><i id="q2-bar"></i></div><span id="q2-ptxt"></span></div>' +
      '<div class="q2-stage" id="q2-stage"><canvas id="q2-cv" role="img" aria-label="' + esc(tx("แผนที่เมือง 3D")) + '"></canvas><div class="q2-cam"><button type="button" data-q2="camL" aria-label="' + esc(tx("หมุนกล้องซ้าย")) + '">⟲</button><button type="button" data-q2="camR" aria-label="' + esc(tx("หมุนกล้องขวา")) + '">⟳</button><button type="button" class="rst" data-q2="camO" aria-label="' + esc(tx("รีเซ็ตมุมกล้อง")) + '">◎</button></div><div class="q2-empty" id="q2-empty" hidden></div><div class="q2-live" id="q2-live" role="status" aria-live="polite"></div></div>' +
      '<div class="q2-card" id="q2-card"></div>' +
      '<div class="q2-ctl"><div class="q2-pad" id="q2-pad"><span></span><button type="button" data-dir="u" aria-label="' + esc(tx("เดินขึ้น")) + '" style="grid-column:2">▲</button><span></span><button type="button" data-dir="l" aria-label="' + esc(tx("เดินซ้าย")) + '">◀</button><span></span><button type="button" data-dir="r" aria-label="' + esc(tx("เดินขวา")) + '">▶</button><span></span><button type="button" data-dir="d" aria-label="' + esc(tx("เดินลง")) + '" style="grid-column:2">▼</button></div>' +
      '<div class="q2-act"><button type="button" data-q2="next">' + esc(tx("เดินลุยด่านถัดไป")) + '</button><button type="button" class="go" data-q2="checkin" id="q2-ci">' + esc(tx("เช็กอินด่านนี้!")) + '</button><button type="button" class="q2-sharebtn" data-q2="share" id="q2-sh">' + esc(tx("📸 การ์ดแชร์โซเชียล")) + '</button></div></div>' +
      '<div class="q2-share" id="q2-share" hidden role="dialog" aria-modal="true" aria-label="' + esc(tx("การ์ดแชร์โซเชียล")) + '"><div class="q2-sh-in"><b>' + esc(tx("การ์ดแชร์โซเชียล")) + '</b><img id="q2-shimg" alt="' + esc(tx("ตัวอย่างการ์ดเช็กอิน")) + '"><div class="q2-sh-btns"><button type="button" class="go" data-q2="shareDo">' + esc(tx("แชร์")) + '</button><button type="button" data-q2="shareSave">' + esc(tx("บันทึกรูป PNG")) + '</button><button type="button" data-q2="shareClose">' + esc(tx("ปิดการ์ด")) + '</button></div><p id="q2-shmsg" aria-live="polite"></p></div></div>';
    document.body.appendChild(root); CV = root.querySelector("#q2-cv"); CX = CV.getContext("2d");
    root.addEventListener("click", onClick);
    var pad = root.querySelector("#q2-pad");
    var dirOf = function (e) { var b = e.target.closest && e.target.closest("[data-dir]"); return b && b.dataset.dir; };
    pad.addEventListener("pointerdown", function (e) { var d = dirOf(e); if (!d) return; e.preventDefault(); Q.held[d] = true; Q.until[d] = performance.now() + 170; try { e.target.setPointerCapture(e.pointerId); } catch (x) { } });
    var rel = function (e) { var d = dirOf(e); if (d) Q.held[d] = false; else Q.held = {}; };
    pad.addEventListener("pointerup", rel); pad.addEventListener("pointercancel", function () { Q.held = {}; }); pad.addEventListener("lostpointercapture", rel);
    CV.addEventListener("pointerdown", onCanvas); CV.addEventListener("pointermove", onDrag); CV.addEventListener("pointerup", onCanvasUp); CV.addEventListener("pointercancel", function () { Q.drag = null; });
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", function (e) { var d = KEYS[e.key]; if (d) Q.held[d] = false; });
    window.addEventListener("resize", function () { if (Q.open) fit(true); });
    try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { Q.sceneKey = ""; }); } catch (e) { }
  }
  var KEYS = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", w: "u", s: "d", a: "l", d: "r", W: "u", S: "d", A: "l", D: "r" };
  function onKey(e) {
    if (!Q.open) return;
    var shw = root.querySelector("#q2-share");
    if (e.key === "Escape") { if (shw && !shw.hidden) closeCard(); else close(); return; }
    if (shw && !shw.hidden) return;
    var d = KEYS[e.key]; if (d) { e.preventDefault(); Q.held[d] = true; Q.until[d] = performance.now() + 170; }
  }
  /* ลากนิ้ว = หมุน/เอียงกล้อง · แตะหมุด = เดินไปหมุดนั้น */
  function onCanvas(e) {
    Q.drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }; try { CV.setPointerCapture(e.pointerId); } catch (x) { }
  }
  function onDrag(e) {
    var d = Q.drag; if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) d.moved = true;
    if (d.moved) { e.preventDefault(); CAM.yawT += (e.clientX - d.lx) * .012; CAM.pitchT = Math.max(.6, Math.min(1.25, CAM.pitchT + (e.clientY - d.ly) * .004)); CAM.yaw = CAM.yawT; CAM.pitch = CAM.pitchT; }
    d.lx = e.clientX; d.ly = e.clientY;
  }
  function onCanvasUp(e) {
    var d = Q.drag; Q.drag = null; if (!d || d.moved) return;
    var r = CV.getBoundingClientRect(), x = (e.clientX - r.left) * (Q.w / r.width), y = (e.clientY - r.top) * (Q.h / r.height), b = -1, bd = 30;
    Q.spins.forEach(function (p, i) { var d1 = Math.min(Math.hypot(x - p.x, y - p.y), Math.hypot(x - p.bx, y - p.by)); if (d1 < bd) { bd = d1; b = i; } });
    if (b >= 0) { e.preventDefault(); walkTo(b); }
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest("[data-q2]"); if (!b) { var ch = e.target.closest && e.target.closest("[data-q2day]"); if (ch) setDay(+ch.dataset.q2day); return; }
    var a = b.dataset.q2;
    if (a === "close") close();
    else if (a === "camL") CAM.yawT -= .5;
    else if (a === "camR") CAM.yawT += .5;
    else if (a === "camO") { CAM.yawT = .45; CAM.pitchT = .95; }
    else if (a === "share") openCard();
    else if (a === "shareDo") shareCard();
    else if (a === "shareSave") { downloadCard(); shMsg(tx("บันทึกรูปแล้ว")); }
    else if (a === "shareClose") closeCard();
    else if (a === "next") { if (!Q.stops.length) { say(tx("ยังไม่มีด่านให้ลุย")); return; } var i = nextTarget(); if (i >= 0) walkTo(i); else say(tx("ครบทุกด่านของวันนี้แล้ว!")); }
    else if (a === "checkin") doCheckin();
    else if (a === "reset") { var now = Date.now(); if (now - Q.resetAt < 3500) { var keys = Q.stops.map(function (s) { return keyOfStop(s.p); }); resetDay(Q.store, dKey(), keys); saveStore(); Q.resetAt = 0; Q.sel = 0; syncUI(); say(tx("ล้างความคืบหน้าของวันนี้แล้ว")); } else { Q.resetAt = now; syncUI(); } }
    else if (a === "nextday") { for (var k = 1; k < S.days.length; k++) { var di = (Q.day + k) % S.days.length; if (dayStopCount(di) > 0) { setDay(di); return; } } setDay((Q.day + 1) % S.days.length); }
  }
  /* ===== การ์ดเช็กอินแชร์โซเชียล (1080x1920 · ออฟไลน์ · ไม่มีข้อมูลส่วนตัวของผู้ใช้) ===== */
  function snapScene() {
    var k = 3, oc = document.createElement("canvas"); oc.width = Q.w * k; oc.height = Q.h * k;
    var sx = CX, sd = DPR, sh = Q.hint, shs = Q.stamp, shp = Q.parts, shf = Q.floats; CX = oc.getContext("2d"); DPR = k; Q.hint = 0; Q.snap = true; Q.stamp = null; Q.parts = []; Q.floats = [];
    try { draw(performance.now()); } finally { CX = sx; DPR = sd; Q.hint = sh; Q.snap = false; Q.stamp = shs; Q.parts = shp; Q.floats = shf; }
    return oc;
  }
  function wrapLines(c, text, maxW, maxLines) {
    var out = [], cur = "", i; for (i = 0; i < text.length; i++) { var t = cur + text[i]; if (c.measureText(t).width > maxW && cur) { out.push(cur); cur = text[i]; if (out.length === maxLines) break; } else cur = t; }
    if (out.length < maxLines && cur) out.push(cur); else if (out.length === maxLines && i < text.length) out[maxLines - 1] = out[maxLines - 1].replace(/.$/, "…");
    return out;
  }
  function cardInfo() {
    var i = Q.lastDone >= 0 && Q.stops[Q.lastDone] && isDone(Q.lastDone) ? Q.lastDone : Q.sel, st = Q.stops[i] || Q.stops[0], p = st.p, d = S.days[Q.day], city = "";
    try { var ck = typeof tripCity === "function" ? tripCity() : ""; if (ck && typeof CITIES !== "undefined" && CITIES[ck]) city = tx(CITIES[ck].th); } catch (e) { }
    var xp = xpOf(Q.store), lv = levelOf(xp);
    return { no: i + 1, name: String(p.name || p.zh || ""), city: city, date: String(d && d.short || ""), done: isDone(i), dn: doneCount(), tot: Q.stops.length, xp: xp, rank: rankText(), lv: lv.lv };
  }
  function makeCard() { var I = cardInfo(), cv = document.createElement("canvas"); cv.width = CARD_W; cv.height = CARD_H; paintCard(cv.getContext("2d"), I, snapScene()); Q.cardInfo = I; return cv; }
  function paintCard(c, I, scn) {
    var W = CARD_W, H = CARD_H;
    var bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1B2A4A"); bg.addColorStop(.55, "#2E2250"); bg.addColorStop(1, "#4A2244"); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var gl = c.createRadialGradient(W * .85, 120, 10, W * .85, 120, 700); gl.addColorStop(0, "rgba(245,205,122,.32)"); gl.addColorStop(1, "rgba(245,205,122,0)"); c.fillStyle = gl; c.fillRect(0, 0, W, 900);
    for (var s = 0; s < 40; s++) { c.fillStyle = "rgba(255,244,214," + (.25 + (s % 5) * .1) + ")"; c.fillRect((s * 197) % W, 12 + (s * 83) % 170, 3, 3); }
    // โลโก้ Wanla (วาดเอง) + ชื่อโหมด
    c.fillStyle = "#F5CD7A"; c.beginPath(); c.arc(112, 120, 50, 0, 7); c.fill(); c.fillStyle = "#1B2A4A"; c.beginPath(); c.arc(112, 120, 40, 0, 7); c.fill();
    c.fillStyle = "#D9452E"; c.beginPath(); c.moveTo(112, 84); c.lineTo(100, 124); c.lineTo(124, 124); c.closePath(); c.fill(); c.fillStyle = "#F4EBDD"; c.beginPath(); c.moveTo(112, 156); c.lineTo(100, 116); c.lineTo(124, 116); c.closePath(); c.fill();
    c.fillStyle = "#fff"; c.font = "800 70px " + CFONT; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText("Wanla", 184, 112);
    c.fillStyle = "#F5CD7A"; c.font = "600 34px " + CFONT; c.textAlign = "right"; c.fillText(tx("ลุยเมือง 3D"), W - 60, 120);
    // ภาพฉาก 3D (ครอปกึ่งกลางให้เต็มกรอบ)
    var bx = 40, by = 230, bw = 1000, bh = 1000, k = Math.max(bw / scn.width, bh / scn.height), iw = scn.width * k, ih = scn.height * k;
    c.save(); rrect(c, bx, by, bw, bh, 48); c.clip(); c.drawImage(scn, bx + (bw - iw) / 2, by + (bh - ih) / 2, iw, ih); c.restore();
    c.strokeStyle = "#F5CD7A"; c.lineWidth = 8; rrect(c, bx, by, bw, bh, 48); c.stroke();
    // ตราประทับ
    c.save(); c.translate(W / 2, by + bh - 130); c.rotate(-.14); var stT = I.done ? "CHECKED IN" : "EXPLORING", col = I.done ? "#D9362B" : "#1E8C7E";
    c.font = "900 118px " + CFONT; c.textAlign = "center"; c.textBaseline = "middle"; var tw = c.measureText(stT).width + 90;
    c.fillStyle = "rgba(255,255,255,.88)"; rrect(c, -tw / 2, -92, tw, 184, 26); c.fill(); c.strokeStyle = col; c.lineWidth = 12; c.stroke(); c.lineWidth = 4; rrect(c, -tw / 2 + 20, -72, tw - 40, 144, 14); c.stroke(); c.fillStyle = col; c.fillText(stT, 0, 8); c.restore();
    c.fillStyle = "#fff"; c.globalAlpha = .9; [[150, 330, 30], [920, 400, 22], [880, 300, 16], [200, 520, 18]].forEach(function (q) { star4(c, q[0], q[1], q[2]); }); c.globalAlpha = 1;
    // ข้อมูลด่าน
    c.fillStyle = "rgba(255,255,255,.1)"; rrect(c, 40, 1270, 1000, 520, 40); c.fill(); c.strokeStyle = "rgba(245,205,122,.55)"; c.lineWidth = 3; c.stroke();
    c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = "#F5CD7A"; c.font = "600 42px " + CFONT; var where = [I.city, I.date].filter(Boolean).join(" · "); c.fillText("📍 " + where, 90, 1356);
    c.fillStyle = "#fff"; c.font = "800 84px " + CFONT; var tl2 = wrapLines(c, I.name, 900, 2); tl2.forEach(function (ln, n) { c.fillText(ln, 90, 1464 + n * 100); });
    if (tl2.length === 1) { c.fillStyle = "#F5CD7A"; c.font = "700 50px " + CFONT; c.fillText("★ " + I.no + "/" + I.tot, 90, 1552); }
    var py = 1630, pw = 900; c.fillStyle = "rgba(255,255,255,.2)"; rrect(c, 90, py, pw, 36, 18); c.fill(); var fr = I.tot ? I.dn / I.tot : 0; if (fr > 0) { var pg = c.createLinearGradient(90, 0, 990, 0); pg.addColorStop(0, "#F07A45"); pg.addColorStop(1, "#F5CD7A"); c.fillStyle = pg; rrect(c, 90, py, Math.max(36, pw * fr), 36, 18); c.fill(); }
    c.fillStyle = "#fff"; c.font = "600 36px " + CFONT; c.fillText(tx("เช็กอินแล้ว") + " " + I.dn + "/" + I.tot + " " + (typeof LANG !== "undefined" && LANG === "en" ? "stages" : "ด่าน"), 90, 1736);
    c.textAlign = "right"; c.fillStyle = "#F5CD7A"; c.fillText(I.rank + " · " + I.xp + " XP", 990, 1736);
    c.textAlign = "center"; c.fillStyle = "rgba(255,255,255,.7)"; c.font = "500 34px " + CFONT; c.fillText(tx("ลุยเที่ยวแบบเกมกับ Wanla"), W / 2, 1856);
  }
  function shMsg(t) { var m = root.querySelector("#q2-shmsg"); if (m) m.textContent = t; }
  function openCard() {
    if (!Q.stops.length) { say(tx("ยังไม่มีด่านให้ลุย")); return; }
    var cv; try { cv = makeCard(); } catch (e) { say(tx("สร้างการ์ดไม่สำเร็จ")); return; }
    cv.toBlob(function (b) {
      if (!b) { say(tx("สร้างการ์ดไม่สำเร็จ")); return; }
      if (Q.cardUrl) URL.revokeObjectURL(Q.cardUrl); Q.cardBlob = b; Q.cardUrl = URL.createObjectURL(b);
      var im = root.querySelector("#q2-shimg"); im.src = Q.cardUrl; shMsg(""); var bx = root.querySelector("#q2-share"); bx.hidden = false;
      var f = bx.querySelector("[data-q2=shareDo]"); try { f.focus({ preventScroll: true }); } catch (e) { }
    }, "image/png");
    var hb = root.querySelector("#q2-sh"); if (hb) hb.classList.remove("hot");
  }
  function closeCard() {
    if (!root) return; var bx = root.querySelector("#q2-share"); if (!bx || bx.hidden) return; bx.hidden = true; var im = root.querySelector("#q2-shimg"); im.removeAttribute("src");
    if (Q.cardUrl) { URL.revokeObjectURL(Q.cardUrl); Q.cardUrl = ""; } Q.cardBlob = null;
    var hb = root.querySelector("#q2-sh"); if (hb) try { hb.focus({ preventScroll: true }); } catch (e) { }
  }
  function downloadCard() {
    if (!Q.cardUrl) return; var a = document.createElement("a"); a.href = Q.cardUrl; a.download = "wanla-checkin.png"; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove();
  }
  function shareCard() {
    if (!Q.cardBlob) return; var f; try { f = new File([Q.cardBlob], "wanla-checkin.png", { type: "image/png" }); } catch (e) { downloadCard(); shMsg(tx("บันทึกรูปแล้ว")); return; }
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [f] })) {
      navigator.share({ files: [f], title: "Wanla", text: tx("ลุยเที่ยวแบบเกมกับ Wanla") }).then(function () { shMsg(tx("แชร์แล้ว")); }, function (e) { if (!e || e.name !== "AbortError") shMsg(tx("แชร์ไม่ได้ ลองบันทึกรูปแทน")); });
    } else { downloadCard(); shMsg(tx("เครื่องนี้แชร์ตรงไม่ได้ จึงบันทึกรูปให้แทน")); }
  }
  /* ===== จบส่วนการ์ดแชร์ ===== */
  function say(t) { Q.msg = t; var l = root.querySelector("#q2-live"); l.textContent = t; clearTimeout(say.t); say.t = setTimeout(function () { l.textContent = ""; }, 2200); }
  function doCheckin() {
    var i = Q.sel, s = Q.stops[i]; if (!s) return;
    if (isDone(i)) { say(tx("ด่านนี้เช็กอินแล้ว")); return; }
    if (!near(i)) { say(tx("เดินไปที่หมุดก่อน แล้วค่อยเช็กอิน")); return; }
    var keys = Q.stops.map(function (z) { return keyOfStop(z.p); }), res = checkin(Q.store, keyOfStop(s.p), dKey(), keys, Date.now());
    saveStore(); var pin = Q.spins[i] || { bx: Q.w / 2, by: Q.h / 2 };
    celebrate(pin.bx, pin.by, res.dayDone); Q.jump = .7; Q.lastDone = i; var spc = ["#F5CD7A", "#fff", "#F07A45", "#7BE0D1"], spk = []; for (var sk = 0; sk < 14; sk++) spk.push({ a: sk / 14 * 6.283 + sk * .3, d: 26 + (sk % 4) * 14, s: .7 + (sk % 3) * .35, c: spc[sk % 4] });
    Q.stamp = { x: pin.bx, y: pin.by, age: 0, sp: spk }; var shb = root.querySelector("#q2-sh"); if (shb) shb.classList.add("hot");
    Q.floats.push({ x: pin.bx, y: pin.by - 26, t: "+" + res.added + " XP", c: "#F5CD7A", sz: 20, life: 1 });
    if (res.bonus) Q.floats.push({ x: Q.w / 2, y: Q.h / 2, t: tx("ครบทุกด่าน!") + " +" + res.bonus + " XP", c: "#fff", sz: 22, life: 1.4 });
    say(res.dayDone ? tx("ครบทุกด่านของวันนี้แล้ว!") : tx("เช็กอินสำเร็จ!"));
    for (var k = 1; k <= Q.stops.length; k++) { var j = (i + k) % Q.stops.length; if (!isDone(j)) { Q.sel = j; break; } }
    syncUI();
  }
  var dayStopCount = function (di) { var d = S.days[di], n = 0; try { (typeof sequence === "function" ? sequence(d) : d.points).forEach(function (p) { if (isStop(p)) n++; }); } catch (e) { } return n; };
  function setDay(di) {
    if (!(di >= 0 && di < S.days.length)) return;
    Q.day = di; Q.path = []; Q.held = {}; clearTimeout(say.t); Q.msg = ""; var lv = root.querySelector("#q2-live"); if (lv) lv.textContent = ""; buildStops(); var f = 0; for (var i = 0; i < Q.stops.length; i++) if (!isDone(i)) { f = i; break; } Q.sel = f; Q.sceneKey = ""; fit(false); syncUI();
  }
  function fit(keep) {
    var st = root.querySelector("#q2-stage"), w = Math.max(200, Math.round(st.clientWidth)), h = Math.max(160, Math.round(st.clientHeight)), fx = Q.w ? Q.ch.x / Q.w : 0, fy = Q.h ? Q.ch.y / Q.h : 0;
    DPR = Math.min(2, window.devicePixelRatio || 1); Q.w = w; Q.h = h; CV.width = Math.round(w * DPR); CV.height = Math.round(h * DPR);
    var L = layout(Q.stops.map(function (s) { return s.p; }), w, h); Q.pins = L.pins; Q.spawn = L.spawn;
    if (keep && fx) { Q.ch.x = fx * w; Q.ch.y = fy * h; } else { Q.ch.x = L.spawn.x; Q.ch.y = L.spawn.y; }
    Q.path = []; Q.sceneKey = ""; buildScene();
    if (Q.pins[0]) Q.ch.hd = Math.atan2(Q.pins[0].y - Q.ch.y, Q.pins[0].x - Q.ch.x);
    CAM.fresh = true; camFit(0, true);
  }

  function syncUI() {
    if (!root) return;
    var S_ = S.days, tot = Q.stops.length, dn = doneCount(), xp = xpOf(Q.store), lv = levelOf(xp);
    root.querySelector("#q2-xp").innerHTML = "Lv." + lv.lv + " · " + esc(tx(titleOf(lv.lv))) + "<i>" + xp + " XP (" + lv.into + "/" + lv.need + ")</i>";
    root.querySelector("#q2-days").innerHTML = S_.map(function (d, i) { var n = dayStopCount(i), dd = 0; if (i === Q.day) dd = dn; else { try { (typeof sequence === "function" ? sequence(d) : d.points).forEach(function (p) { if (isStop(p) && Q.store.done[stopKey(tripId(), d, p)]) dd++; }); } catch (e) { } } return '<button type="button" class="' + (i === Q.day ? "on" : "") + '" data-q2day="' + i + '" aria-pressed="' + (i === Q.day) + '">' + esc(d.short) + '<small>' + dd + "/" + n + "</small></button>"; }).join("");
    root.querySelector("#q2-bar").style.width = tot ? Math.round(dn / tot * 100) + "%" : "0%";
    root.querySelector("#q2-ptxt").textContent = tx("เช็กอินแล้ว") + " " + dn + "/" + tot + " " + (typeof LANG !== "undefined" && LANG === "en" ? "stages" : "ด่าน");
    var shb2 = root.querySelector("#q2-sh"); if (shb2) shb2.setAttribute("aria-disabled", tot ? "false" : "true");
    var empty = root.querySelector("#q2-empty"), card = root.querySelector("#q2-card"), ci = root.querySelector("#q2-ci"), nx = root.querySelector('[data-q2="next"]');
    if (!tot) {
      empty.hidden = false; empty.innerHTML = '<span style="font-size:42px" aria-hidden="true">🗺️</span><b>' + esc(tx("วันนี้ยังไม่มีจุดเที่ยว")) + '</b><span>' + esc(tx("เพิ่มที่เที่ยวในวันนี้ก่อน หรือสลับไปวันอื่น")) + '</span><button type="button" class="go" data-q2="nextday" style="min-height:48px;padding:0 18px;border-radius:12px;border:2px solid var(--accent);background:var(--accent);color:#fff;font-size:16px;font-weight:600;cursor:pointer">' + esc(tx("ไปวันถัดไป")) + '</button>';
      card.innerHTML = '<p class="st">' + esc(tx("ยังไม่มีด่านให้ลุย")) + '</p>'; ci.setAttribute("aria-disabled", "true"); nx.setAttribute("aria-disabled", "true"); nx.textContent = tx("เดินลุยด่านถัดไป"); return;
    }
    nx.setAttribute("aria-disabled", "false");
    empty.hidden = true;
    var s = Q.stops[Q.sel] || Q.stops[0], p = s.p, done = isDone(Q.sel), nr = near(Q.sel), t = s.t, time = t && (t.arr != null || t.dep != null) ? "🕘 " + hm(t.arr != null ? t.arr : t.dep) + (t.dep != null && t.arr != null ? "–" + hm(t.dep) : "") : "🕘 " + tx("ยังไม่กำหนดเวลา");
    var stt = done ? "✅ " + tx("เช็กอินแล้ว") : nr ? "📍 " + tx("ถึงแล้ว พร้อมเช็กอิน") : Q.ch.walk ? "🚶 " + tx("กำลังเดินไปด่านนี้…") : "🧭 " + tx("เดินไปที่หมุดก่อน");
    card.innerHTML = '<h3><span class="q2-no">' + (Q.sel + 1) + '</span><span>' + esc(p.name || p.zh) + '</span><span class="q2-tg">' + esc(tx(TAGNAME[p.tag] || "จุดแวะ")) + '</span></h3><p>' + esc(time) + '</p><p>🎯 ' + esc(tx("มินิภารกิจ")) + ': ' + esc(tx(missionOf(p))) + '</p><p class="st">' + esc(stt) + ' <button type="button" class="q2-mini" data-q2="reset">' + esc(Q.resetAt && Date.now() - Q.resetAt < 3500 ? tx("แตะอีกครั้งเพื่อล้าง") : tx("ล้างวันนี้")) + '</button></p>';
    ci.setAttribute("aria-disabled", done || !nr ? "true" : "false");
    nx.textContent = tx(nextTarget() === Q.sel && !near(Q.sel) && !done ? "เดินไปด่านนี้" : "เดินลุยด่านถัดไป");
  }

  function open() {
    if (typeof S === "undefined" || !S.days || !S.days.length) return;
    build(); loadStore(); Q.open = true; root.hidden = false; document.documentElement.style.overflow = "hidden"; root.setAttribute("aria-label", tx("ลุยเมือง 3D")); CAM.yaw = CAM.yawT = .45; CAM.pitch = CAM.pitchT = .95; CAM.fresh = true; Q.hint = 5; Q.drag = null; Q.ch.h = 0; Q.ch.ph = 0;
    Q.day = typeof cur === "number" && S.days[cur] ? cur : 0; Q.held = {}; Q.until = {}; Q.parts = []; Q.floats = []; Q.prints = []; Q.dust = []; Q.jump = 0; clearTimeout(say.t); Q.msg = ""; root.querySelector("#q2-live").textContent = "";
    buildStops(); var f = 0; for (var i = 0; i < Q.stops.length; i++) if (!isDone(i)) { f = i; break; } Q.sel = f; Q.sceneKey = "";
    fit(false); syncUI(); Q.last = 0; if (!Q.raf) Q.raf = requestAnimationFrame(loop);
    var x = root.querySelector(".q2-x"); try { x.focus({ preventScroll: true }); } catch (e) { }
  }
  function close() { if (!Q.open) return; closeCard(); Q.open = false; root.hidden = true; document.documentElement.style.overflow = ""; Q.held = {}; Q.path = []; var b = document.querySelector(".q2d-entry"); if (b) try { b.focus({ preventScroll: true }); } catch (e) { } }

  /* ปุ่มทางเข้าในหน้าทริป (วัน) · ใส่ตามหลังหัวข้อวัน ไม่แตะข้อมูลทริป */
  function mount() {
    var v = document.getElementById("v-days"); if (!v) return;
    var head = v.querySelector(".day-head");
    if (!head || v.querySelector(".q2d-entry")) return;
    css();
    var b = document.createElement("button"); b.type = "button"; b.className = "q2d-entry"; b.setAttribute("data-q2d-open", "1");
    b.innerHTML = '<span aria-hidden="true">🎮</span><span>' + esc(tx("ลุยเมือง 3D")) + '</span><small>' + esc(tx("ทดลอง")) + '</small>';
    head.insertAdjacentElement("afterend", b);
  }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-q2d-open]"); if (b) open(); });
  var v0 = document.getElementById("v-days");
  if (v0) { new MutationObserver(function () { mount(); }).observe(v0, { childList: true }); mount(); }

  G.Q2D = { open: open, close: close, card: function () { return Q.cardInfo ? { info: Q.cardInfo, w: CARD_W, h: CARD_H, open: !!(root && !root.querySelector("#q2-share").hidden) } : null; }, setDay: function (i) { if (Q.open) setDay(i); }, get: function () { return { open: Q.open, day: Q.day, sel: Q.sel, w: Q.w, h: Q.h, ch: { x: Q.ch.x, y: Q.ch.y, walk: Q.ch.walk, dir: Q.ch.dir, hd: Q.ch.hd, h: Q.ch.h }, chs: (function () { var g = pr(Q.ch.x, Q.ch.y, 0); return { x: g.x, y: g.y }; })(), cam: { yaw: CAM.yaw, yawT: CAM.yawT, pitch: CAM.pitch, pitchT: CAM.pitchT }, spins: Q.spins.map(function (p) { return { x: p.x, y: p.y, bx: p.bx, by: p.by }; }), objs: Q.scene ? Q.scene.objs.length : 0, mounts: Q.scene ? Q.scene.mount.length : 0, arches: Q.scene ? Q.scene.arches : 0, jump: Q.jump, prints: Q.prints.length, dust: Q.dust.length, compass: Q.compass, river: !!Q.river, bridges: Q.bridgeX.length, lamps: Q.lamps.length, pins: Q.pins.map(function (p) { return { x: p.x, y: p.y }; }), spawn: Q.spawn, stops: Q.stops.length, done: doneCount(), pathLen: Q.path.length, stamp: !!Q.stamp, parts: Q.parts.length, xp: xpOf(Q.store) }; } };
})();
