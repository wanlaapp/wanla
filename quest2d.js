/* ===== ลุยเมือง 2D (ทดลอง) =====
   โหมดเกมผจญภัย 2D: เอาจุดเที่ยวของ "วันนั้น" ในทริปจริงมาวาดเป็นด่านบนแผนที่เมือง (Canvas)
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

  G.Q2DCORE = { layout: layout, route: route, rng: rng, esc: escH, emptyStore: emptyStore, sane: sane, stopKey: stopKey, dayKey: dayKey, xpOf: xpOf, levelOf: levelOf, titleOf: titleOf, checkin: checkin, resetDay: resetDay, missionOf: missionOf, isStop: isStop, XP_STOP: XP_STOP, XP_DAY: XP_DAY, XP_LV: XP_LV, KEY: KEY };

  if (typeof document === "undefined") return;   // เทสต์แบบไม่มีหน้าจอหยุดแค่นี้

  /* ---------- หน้าจอ ---------- */
  var tx = function (s) { return typeof tl === "function" ? tl(s) : s; };
  var esc = escH;
  var Q = { open: false, day: 0, sel: 0, store: emptyStore(), stops: [], pins: [], spawn: { x: 0, y: 0 }, w: 0, h: 0, ch: { x: 0, y: 0, face: 1, walk: 0, dir: "d" }, prints: [], dust: [], jump: 0, river: null, bridgeX: [], lamps: [], compass: null, stepAcc: 0, path: [], held: {}, until: {}, parts: [], floats: [], scene: null, sceneKey: "", raf: 0, last: 0, resetAt: 0, msg: "" };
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
  function buildScene() {
    var dark = isDark(), P = PAL[dark ? "dark" : "light"], A = AD[dark ? "dark" : "light"], day = curDay(), key = dKey() + "|" + Q.w + "x" + Q.h + "|" + dark;
    if (Q.sceneKey === key && Q.scene) return;
    var c = document.createElement("canvas"); c.width = Math.round(Q.w * DPR); c.height = Math.round(Q.h * DPR);
    var x = c.getContext("2d"); x.scale(DPR, DPR);
    var R = rng(key), w = Q.w, h = Q.h, roads = [], keyPts = Q.pins.concat([Q.spawn]);
    Q.river = null; Q.bridgeX = []; Q.lamps = [];
    for (var i = 1; i < Q.pins.length; i++) { var rt = route(Q.pins[i - 1], Q.pins[i]); for (var k = 1; k < rt.length; k++) roads.push([rt[k - 1].x, rt[k - 1].y, rt[k].x, rt[k].y]); }
    if (Q.pins.length) { var rs = route(Q.spawn, Q.pins[0]); for (var k2 = 1; k2 < rs.length; k2++) roads.push([rs[k2 - 1].x, rs[k2 - 1].y, rs[k2].x, rs[k2].y]); }
    var nearKey = function (px, py, d) { for (var q = 0; q < keyPts.length; q++) if (Math.hypot(keyPts[q].x - px, keyPts[q].y - py) < d) return true; return false; };
    x.fillStyle = P.ground; x.fillRect(0, 0, w, h);
    var gx = 54 + Math.floor(R() * 14), gy = 54 + Math.floor(R() * 14), ox = Math.floor(R() * 30), oy = Math.floor(R() * 30);
    x.fillStyle = P.block;
    for (var yy = oy - gy; yy < h; yy += gy) for (var xx = ox - gx; xx < w; xx += gx) x.fillRect(xx + 6, yy + 6, gx - 12, gy - 12);
    // ทิวเขาไกลๆ ริมขอบบน
    for (var ml = 0; ml < 2; ml++) {
      x.fillStyle = A.mount[ml]; x.beginPath(); x.moveTo(0, 0); var mx = -10;
      while (mx < w + 20) { var mh = (ml ? 9 : 14) + R() * (ml ? 10 : 16); x.lineTo(mx + 12 + R() * 8, mh); mx += 26 + R() * 18; x.lineTo(mx, 4 + R() * 5); }
      x.lineTo(w, 0); x.closePath(); x.fill();
    }
    x.fillStyle = A.snow; for (var sn = 0; sn < 4; sn++) { var sxn = 14 + R() * (w - 28); x.beginPath(); x.moveTo(sxn - 5, 12); x.lineTo(sxn, 5); x.lineTo(sxn + 5, 12); x.closePath(); x.globalAlpha = .7; x.fill(); x.globalAlpha = 1; }
    var occ = [];
    var free = function (rc, padR) {
      if (rc.x < 6 || rc.y < 6 || rc.x + rc.w > w - 6 || rc.y + rc.h > h - 6) return false;
      if (rectHitsRoads(rc, roads, 13)) return false;
      for (var q = 0; q < keyPts.length; q++) if (keyPts[q].x > rc.x - padR && keyPts[q].x < rc.x + rc.w + padR && keyPts[q].y > rc.y - padR && keyPts[q].y < rc.y + rc.h + padR) return false;
      for (var o = 0; o < occ.length; o++) { var b = occ[o]; if (rc.x < b.x + b.w + 4 && rc.x + rc.w + 4 > b.x && rc.y < b.y + b.h + 4 && rc.y + rc.h + 4 > b.y) return false; }
      return true;
    };
    // แม่น้ำคดเคี้ยวขวางเมือง + สะพานไม้ตรงที่ถนนข้าม (เลือกแนวที่ไม่ทับหมุด/ถนนแนวนอน)
    var yr = -1;
    for (var tr = 0; tr < 30 && yr < 0; tr++) {
      var cy = 64 + R() * Math.max(1, h - 128), okr = h > 190;
      for (var q1 = 0; q1 < keyPts.length && okr; q1++) if (Math.abs(keyPts[q1].y - cy) < 36) okr = false;
      for (var q2 = 0; q2 < roads.length && okr; q2++) { var s2 = roads[q2]; if (Math.abs(s2[1] - s2[3]) < 1 && Math.abs(s2[1] - cy) < 28) okr = false; }
      if (okr) yr = cy;
    }
    if (yr >= 0) {
      var ph0 = R() * 6, wy = function (xv) { return yr + Math.sin(xv / 23 + ph0) * 3; };
      var band = function (wd, col) { x.strokeStyle = col; x.lineWidth = wd; x.lineCap = "butt"; x.beginPath(); for (var xv = -6; xv <= w + 6; xv += 6) { if (xv === -6) x.moveTo(xv, wy(xv)); else x.lineTo(xv, wy(xv)); } x.stroke(); };
      band(28, A.bank); band(22, A.river); occ.push({ x: 0, y: yr - 16, w: w, h: 32 }); Q.river = { y: yr, ph: ph0 };
    } else {
      for (var t = 0; t < 12 && occ.length < 1; t++) { var wr = { x: 10 + R() * (w - 90), y: 10 + R() * (h - 60), w: 48 + R() * 30, h: 26 + R() * 16 }; if (free(wr, 24)) { occ.push(wr); x.fillStyle = P.water; x.beginPath(); x.ellipse(wr.x + wr.w / 2, wr.y + wr.h / 2, wr.w / 2, wr.h / 2, 0, 0, 7); x.fill(); } }
    }
    // สวน
    var parks = 0;
    for (var t2 = 0; t2 < 40 && parks < 2; t2++) {
      var pr = { x: 8 + R() * (w - 70), y: 8 + R() * (h - 60), w: 44 + R() * 26, h: 36 + R() * 22 };
      if (!free(pr, 22)) continue;
      occ.push(pr); parks++; x.fillStyle = P.park; x.beginPath(); x.ellipse(pr.x + pr.w / 2, pr.y + pr.h / 2, pr.w / 2, pr.h / 2, 0, 0, 7); x.fill();
      x.fillStyle = P.tree; for (var tt = 0; tt < 4; tt++) { x.beginPath(); x.arc(pr.x + 10 + R() * (pr.w - 20), pr.y + 8 + R() * (pr.h - 16), 4.5, 0, 7); x.fill(); }
    }
    // เส้นทางหิน + เส้นประแผนที่ผจญภัย
    var strokeRoads = function (wd, col, dash) { x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = col; x.lineWidth = wd; x.setLineDash(dash || []); x.beginPath(); roads.forEach(function (s) { x.moveTo(s[0], s[1]); x.lineTo(s[2], s[3]); }); x.stroke(); };
    strokeRoads(22, P.edge); strokeRoads(18, P.road);
    x.fillStyle = A.stone; x.globalAlpha = dark ? .55 : .8;
    roads.forEach(function (s) {
      var L = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.floor(L / 8);
      for (var m = 0; m < n; m++) { var u = (m + .5) / n, off = (R() - .5) * 11; var px = s[0] + (s[2] - s[0]) * u, py = s[1] + (s[3] - s[1]) * u; if (Math.abs(s[2] - s[0]) < 1) px += off; else py += off; x.beginPath(); x.ellipse(px, py, 2.6 + R() * 1.6, 1.8 + R(), 0, 0, 7); x.fill(); }
    });
    x.globalAlpha = 1;
    x.globalAlpha = dark ? .85 : .9; strokeRoads(2.4, A.trail, [2, 8]); x.setLineDash([]); x.globalAlpha = 1;
    // สะพานไม้ข้ามแม่น้ำ
    if (Q.river) roads.forEach(function (s) {
      if (Math.abs(s[0] - s[2]) > 1) return;
      var ya = Math.min(s[1], s[3]), yb = Math.max(s[1], s[3]); if (!(ya < yr - 12 && yb > yr + 12)) return;
      var bx = s[0], by0 = yr - 19, by1 = yr + 19; Q.bridgeX.push(bx);
      x.fillStyle = A.wood; x.fillRect(bx - 14, by0, 28, by1 - by0);
      x.strokeStyle = A.woodD; x.lineWidth = 1.2; for (var pl = by0 + 4; pl < by1; pl += 5) { x.beginPath(); x.moveTo(bx - 14, pl); x.lineTo(bx + 14, pl); x.stroke(); }
      x.strokeStyle = A.woodD; x.lineWidth = 3; x.beginPath(); x.moveTo(bx - 14, by0); x.lineTo(bx - 14, by1); x.moveTo(bx + 14, by0); x.lineTo(bx + 14, by1); x.stroke();
      x.fillStyle = A.red; [by0, by1].forEach(function (yy2) { x.fillRect(bx - 16.5, yy2 - 2.5, 5, 5); x.fillRect(bx + 11.5, yy2 - 2.5, 5, 5); });
    });
    // อาคาร (บางหลังเป็นหลังคาทรงวัด/เมืองท่องเที่ยว)
    var placed = 0;
    for (var t3 = 0; t3 < 220 && placed < 26; t3++) {
      var bw = 20 + Math.floor(R() * 26), bh = 18 + Math.floor(R() * 24), br = { x: 8 + R() * (w - bw - 16), y: 8 + R() * (h - bh - 16), w: bw, h: bh };
      if (!free(br, 20)) continue;
      occ.push(br); placed++;
      x.fillStyle = P.bld[Math.floor(R() * P.bld.length)]; x.fillRect(br.x, br.y + 5, br.w, br.h - 5);
      if (R() < .38) {
        x.fillStyle = A.red; x.beginPath(); x.moveTo(br.x - 6, br.y + 5); x.quadraticCurveTo(br.x + 1, br.y + 6, br.x + 4, br.y - 1); x.lineTo(br.x + br.w - 4, br.y - 1); x.quadraticCurveTo(br.x + br.w - 1, br.y + 6, br.x + br.w + 6, br.y + 5); x.lineTo(br.x + br.w + 2, br.y + 8); x.lineTo(br.x - 2, br.y + 8); x.closePath(); x.fill();
        x.fillStyle = A.gold; x.fillRect(br.x - 1, br.y + 8, br.w + 2, 2);
      } else { x.fillStyle = P.roof; x.fillRect(br.x - 1, br.y, br.w + 2, 7); }
      x.fillStyle = P.win; for (var wy2 = br.y + 12; wy2 < br.y + br.h - 4; wy2 += 8) for (var wx = br.x + 4; wx < br.x + br.w - 4; wx += 8) if (R() > .35) x.fillRect(wx, wy2, 3.5, 3.5);
    }
    // แผงตลาดโคมไฟ
    var stalls = 0;
    for (var t4 = 0; t4 < 120 && stalls < 3; t4++) {
      var sr = { x: 8 + R() * (w - 40), y: 14 + R() * (h - 44), w: 28, h: 22 };
      if (!free(sr, 18)) continue;
      occ.push(sr); stalls++;
      x.fillStyle = A.woodD; x.fillRect(sr.x + 2, sr.y + 11, 3, 11); x.fillRect(sr.x + sr.w - 5, sr.y + 11, 3, 11);
      x.fillStyle = A.wood; x.fillRect(sr.x + 2, sr.y + 15, sr.w - 4, 5);
      for (var st = 0; st < 5; st++) { x.fillStyle = st % 2 ? "#FFF4D6" : A.red; x.beginPath(); x.moveTo(sr.x + st * (sr.w / 5), sr.y + 12); x.lineTo(sr.x + 2 + st * (sr.w / 5), sr.y + 2); x.lineTo(sr.x + 2 + (st + 1) * (sr.w / 5), sr.y + 2); x.lineTo(sr.x + (st + 1) * (sr.w / 5), sr.y + 12); x.closePath(); x.fill(); }
      [0.2, 0.5, 0.8].forEach(function (u) { var lx = sr.x + sr.w * u, ly = sr.y + 15; x.strokeStyle = A.woodD; x.lineWidth = 1; x.beginPath(); x.moveTo(lx, sr.y + 12); x.lineTo(lx, ly - 2); x.stroke(); if (dark) lampGlow(x, lx, ly, 13, .55); x.fillStyle = "#E63B2E"; x.beginPath(); x.ellipse(lx, ly, 2.8, 3.4, 0, 0, 7); x.fill(); x.fillStyle = A.gold; x.fillRect(lx - 1, ly - 4.2, 2, 1.4); });
    }
    // ไผ่/ต้นไม้ริมขอบฉาก
    var trees = 0;
    for (var t5 = 0; t5 < 260 && trees < 12; t5++) {
      var side = R(), tx0, ty0;
      if (side < .4) { tx0 = 10 + R() * 18; ty0 = 18 + R() * (h - 36); } else if (side < .8) { tx0 = w - 28 + R() * 18; ty0 = 18 + R() * (h - 36); } else { tx0 = 14 + R() * (w - 28); ty0 = h - 26 + R() * 14; }
      var tr2 = { x: tx0 - 9, y: ty0 - 12, w: 18, h: 24 }; if (!free(tr2, 16)) continue;
      occ.push(tr2); trees++; var kind = Math.floor(R() * 3);
      x.fillStyle = "rgba(0,0,0,.18)"; x.beginPath(); x.ellipse(tx0, ty0 + 11, 9, 3, 0, 0, 7); x.fill();
      if (kind === 0) { for (var bs = -1; bs <= 1; bs++) { var bx2 = tx0 + bs * 5, bh2 = 18 + R() * 7; x.strokeStyle = A.bamboo; x.lineWidth = 3; x.lineCap = "round"; x.beginPath(); x.moveTo(bx2, ty0 + 10); x.lineTo(bx2 + bs, ty0 + 10 - bh2); x.stroke(); x.strokeStyle = A.bambooD; x.lineWidth = 1; for (var jn = 4; jn < bh2; jn += 5) { x.beginPath(); x.moveTo(bx2 - 2 + bs * jn / bh2, ty0 + 10 - jn); x.lineTo(bx2 + 2 + bs * jn / bh2, ty0 + 10 - jn); x.stroke(); } x.fillStyle = A.bamboo; x.beginPath(); x.ellipse(bx2 + bs * 4 + 3, ty0 - bh2 + 14, 5, 1.8, .5, 0, 7); x.fill(); } }
      else if (kind === 1) { x.fillStyle = A.woodD; x.fillRect(tx0 - 1.5, ty0 + 2, 3, 9); x.fillStyle = P.tree; x.beginPath(); x.arc(tx0, ty0 - 2, 9, 0, 7); x.fill(); x.fillStyle = P.park; x.beginPath(); x.arc(tx0 - 3, ty0 - 5, 4, 0, 7); x.fill(); }
      else { x.fillStyle = A.woodD; x.fillRect(tx0 - 1.5, ty0 + 6, 3, 5); x.fillStyle = A.pine; for (var lv = 0; lv < 3; lv++) { x.beginPath(); x.moveTo(tx0 - 9 + lv * 1.5, ty0 + 7 - lv * 7); x.lineTo(tx0, ty0 - 7 - lv * 7 + 7); x.lineTo(tx0 + 9 - lv * 1.5, ty0 + 7 - lv * 7); x.closePath(); x.fill(); } }
    }
    // โคมไฟถนน (โหมดมืดส่องแสงอุ่น)
    var lampN = 0;
    roads.forEach(function (s) {
      var L = Math.hypot(s[2] - s[0], s[3] - s[1]); if (L < 56) return;
      var ux = (s[2] - s[0]) / L, uy = (s[3] - s[1]) / L, nx = -uy, ny = ux;
      for (var d = 34, sd = 1; d < L - 26 && lampN < 9; d += 74, sd = -sd) {
        var lx = s[0] + ux * d + nx * 16 * sd, ly = s[1] + uy * d + ny * 16 * sd;
        if (lx < 10 || ly < 16 || lx > w - 10 || ly > h - 8 || nearKey(lx, ly, 26)) continue;
        if (Q.river && Math.abs(ly - yr) < 24) continue;
        var blocked = false; for (var o = 0; o < occ.length && !blocked; o++) { var b = occ[o]; if (lx > b.x - 2 && lx < b.x + b.w + 2 && ly > b.y - 2 && ly < b.y + b.h + 2) blocked = true; }
        if (blocked) continue;
        lampN++; Q.lamps.push({ x: lx, y: ly - 14 });
        x.fillStyle = "rgba(0,0,0,.2)"; x.beginPath(); x.ellipse(lx, ly + 1, 4, 1.6, 0, 0, 7); x.fill();
        x.strokeStyle = A.woodD; x.lineWidth = 2; x.beginPath(); x.moveTo(lx, ly); x.lineTo(lx, ly - 13); x.stroke();
        if (dark) lampGlow(x, lx, ly - 14, 30, .5);
        x.fillStyle = A.gold; x.beginPath(); x.arc(lx, ly - 14, 3.4, 0, 7); x.fill(); x.strokeStyle = A.woodD; x.lineWidth = 1; x.stroke();
      }
    });
    // ซุ้มประตูแบบเมืองท่องเที่ยว คร่อมถนนช่วงที่ยาวที่สุด
    var best = null, bl = 0; roads.forEach(function (s) { var L = Math.hypot(s[2] - s[0], s[3] - s[1]); if (L > bl) { bl = L; best = s; } });
    if (best && bl >= 70) {
      var gxp = (best[0] + best[2]) / 2, gyp = (best[1] + best[3]) / 2, vert = Math.abs(best[0] - best[2]) < 1;
      if (!(Q.river && Math.abs(gyp - yr) < 30) && !nearKey(gxp, gyp, 26)) {
        x.save(); x.translate(gxp, gyp); if (!vert) x.rotate(-Math.PI / 2);
        x.fillStyle = "rgba(0,0,0,.18)"; x.fillRect(-16, 2, 4, 3); x.fillRect(12, 2, 4, 3);
        x.fillStyle = A.red; x.fillRect(-16, -10, 4, 13); x.fillRect(12, -10, 4, 13);
        x.fillRect(-17, -7, 34, 4);
        x.beginPath(); x.moveTo(-21, -10); x.quadraticCurveTo(-14, -9, -10, -16); x.lineTo(10, -16); x.quadraticCurveTo(14, -9, 21, -10); x.lineTo(17, -7); x.lineTo(-17, -7); x.closePath(); x.fill();
        x.fillStyle = A.gold; x.fillRect(-9, -5.5, 18, 2); x.fillRect(-17, -11, 34, 1.6);
        x.restore();
      }
    }
    // ป้ายบอกทางไม้: ตรงจุดเริ่มต้นและโค้งของเส้นทาง
    var signs = 0, bends = [];
    for (var pi = 1; pi < Q.pins.length; pi++) { var rb = route(Q.pins[pi - 1], Q.pins[pi]); for (var kb = 1; kb < rb.length - 1; kb++) bends.push({ x: rb[kb].x, y: rb[kb].y, tx: Q.pins[pi].x, ty: Q.pins[pi].y }); }
    if (Q.pins.length) bends.unshift({ x: Q.spawn.x + 6, y: Q.spawn.y - 26, tx: Q.pins[0].x, ty: Q.pins[0].y });
    bends.forEach(function (bd) {
      if (signs >= 3) return;
      var sx = bd.x + (bd.x < w / 2 ? 17 : -17), sy = bd.y + (bd.y < h / 2 ? 17 : -17) + 4;
      if (bd.y === Q.spawn.y - 26) { sx = bd.x; sy = bd.y; }
      if (sx < 18 || sx > w - 18 || sy < 20 || sy > h - 10 || nearKey(sx, sy, 24) || (Q.river && Math.abs(sy - yr) < 26)) return;
      if (rectHitsRoads({ x: sx - 9, y: sy - 14, w: 18, h: 15 }, roads, 10)) return;
      var ang = Math.atan2(bd.ty - sy, bd.tx - sx), dirR = Math.cos(ang) >= 0 ? 1 : -1;
      signs++; x.fillStyle = A.woodD; x.fillRect(sx - 1.5, sy - 13, 3, 14);
      x.fillStyle = A.wood; x.beginPath(); if (dirR > 0) { x.moveTo(sx - 9, sy - 13); x.lineTo(sx + 6, sy - 13); x.lineTo(sx + 11, sy - 9.5); x.lineTo(sx + 6, sy - 6); x.lineTo(sx - 9, sy - 6); } else { x.moveTo(sx + 9, sy - 13); x.lineTo(sx - 6, sy - 13); x.lineTo(sx - 11, sy - 9.5); x.lineTo(sx - 6, sy - 6); x.lineTo(sx + 9, sy - 6); } x.closePath(); x.fill(); x.strokeStyle = A.woodD; x.lineWidth = 1; x.stroke();
    });
    // จุดเริ่มต้น (เต็นท์ + ธง)
    var sp = Q.spawn; x.fillStyle = P.edge; x.beginPath(); x.ellipse(sp.x, sp.y + 12, 15, 5, 0, 0, 7); x.fill();
    x.fillStyle = "#E4572E"; x.beginPath(); x.moveTo(sp.x - 14, sp.y + 10); x.lineTo(sp.x, sp.y - 8); x.lineTo(sp.x + 14, sp.y + 10); x.closePath(); x.fill();
    x.fillStyle = P.ink; x.fillRect(sp.x - 2, sp.y + 2, 4, 8);
    // เข็มทิศมุมแผนที่ (เลือกมุมที่ห่างหมุดมากสุด ไม่ทับหมุด/ปุ่ม/ข้อความแจ้ง)
    var cs = [[24, 24], [w - 24, 24], [w - 24, h - 24], [24, h - 24]], cb = null, cd = 0;
    cs.forEach(function (p) { var md = 1e9; keyPts.forEach(function (k) { md = Math.min(md, Math.hypot(k.x - p[0], k.y - p[1])); }); if (md > cd) { cd = md; cb = p; } });
    Q.compass = null;
    if (cb && cd >= 34) {
      var cx = cb[0], cy2 = cb[1]; Q.compass = { x: cx, y: cy2 };
      x.globalAlpha = .92; x.fillStyle = P.pop; x.beginPath(); x.arc(cx, cy2, 14, 0, 7); x.fill(); x.strokeStyle = A.wood; x.lineWidth = 2; x.stroke();
      x.fillStyle = A.red; x.beginPath(); x.moveTo(cx, cy2 - 11); x.lineTo(cx + 3.6, cy2); x.lineTo(cx - 3.6, cy2); x.closePath(); x.fill();
      x.fillStyle = P.ink; x.beginPath(); x.moveTo(cx, cy2 + 11); x.lineTo(cx + 3.6, cy2); x.lineTo(cx - 3.6, cy2); x.closePath(); x.fill();
      x.fillStyle = P.ink; x.font = "700 7px Kanit, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("N", cx, cy2 - 6.5 + (cy2 < 40 ? 0 : 0)); x.globalAlpha = 1;
    }
    Q.scene = c; Q.sceneKey = key;
  }

  /* ----- หมุดด่าน: ไอคอนตามหมวด + ธง/แสงเป้าหมาย ----- */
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
  function drawPin(x, pin, i, t, P) {
    var p = Q.stops[i].p, col = TAGC[p.tag] || "#7A6A5A", done = isDone(i), cur = i === Q.sel, r = 16, bobv = reduced() ? 0 : Math.sin(t / 240);
    if (cur && !done) {   // แสงเป้าหมาย + ลูกศรลอย
      var gl = x.createRadialGradient(pin.x, pin.y, 4, pin.x, pin.y, 38 + bobv * 3); gl.addColorStop(0, "rgba(255,214,120,.55)"); gl.addColorStop(1, "rgba(255,214,120,0)");
      x.fillStyle = gl; x.beginPath(); x.arc(pin.x, pin.y, 42, 0, 7); x.fill();
      x.strokeStyle = col; x.globalAlpha = .4; x.lineWidth = 3; x.beginPath(); x.arc(pin.x, pin.y, r + 7 + bobv * 3, 0, 7); x.stroke(); x.globalAlpha = 1;
      var up = pin.y > 52, ay = up ? pin.y - r - 9 + bobv * 3 : pin.y + r + 11 - bobv * 3, dd = up ? 1 : -1;
      x.fillStyle = "#F5CD7A"; x.strokeStyle = "#3B1D0E"; x.lineWidth = 1.6; x.beginPath(); x.moveTo(pin.x, ay + 6 * dd); x.lineTo(pin.x - 6, ay - 3 * dd); x.lineTo(pin.x + 6, ay - 3 * dd); x.closePath(); x.fill(); x.stroke();
    }
    x.fillStyle = "rgba(0,0,0,.28)"; x.beginPath(); x.ellipse(pin.x, pin.y + r + 1, r * .8, 4, 0, 0, 7); x.fill();
    x.fillStyle = done ? "#3FA34D" : col; x.beginPath(); x.arc(pin.x, pin.y, r, 0, 7); x.fill();
    x.lineWidth = cur ? 3.5 : 2.5; x.strokeStyle = done ? "#F5CD7A" : P.pop; x.stroke();
    if (done) {
      x.strokeStyle = "#fff"; x.lineWidth = 3.2; x.lineCap = "round"; x.beginPath(); x.moveTo(pin.x - 6, pin.y); x.lineTo(pin.x - 1.5, pin.y + 5); x.lineTo(pin.x + 6.5, pin.y - 5); x.stroke();
      var fw = reduced() ? 0 : Math.sin(t / 160) * 2.2;   // ธงปักด่านที่เช็กอินแล้ว
      x.strokeStyle = "#6E4A2A"; x.lineWidth = 2; x.beginPath(); x.moveTo(pin.x + 14, pin.y + 9); x.lineTo(pin.x + 14, pin.y - 17); x.stroke();
      x.fillStyle = "#F5CD7A"; x.beginPath(); x.moveTo(pin.x + 14, pin.y - 17); x.lineTo(pin.x + 25 + fw, pin.y - 13); x.lineTo(pin.x + 14, pin.y - 8); x.closePath(); x.fill(); x.strokeStyle = "#8A5A12"; x.lineWidth = 1; x.stroke();
    } else {
      drawIcon(x, iconOf(p), pin.x, pin.y);
      x.fillStyle = P.pop; x.strokeStyle = col; x.lineWidth = 1.6; x.beginPath(); x.arc(pin.x + 12, pin.y - 12, 7.5, 0, 7); x.fill(); x.stroke();
      x.fillStyle = col === "#E9A23B" ? "#7A4A00" : col; x.font = "700 10px Kanit, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(i + 1), pin.x + 12, pin.y - 11.5);
    }
  }

  /* ----- นักสำรวจ 2D: หมวกนักสำรวจ เป้ กล้อง ผ้าพันคอปลิว หันได้ 4 ทิศ ท่ากระโดดดีใจ ----- */
  function drawChar(x, t) {
    var c = Q.ch, wk = c.walk, ph = t / 85, sw = wk ? Math.sin(ph) : 0, bob = wk ? Math.abs(Math.sin(ph)) * 2 : 0, f = c.face || 1, dir = c.dir || "d", side = dir === "l" || dir === "r";
    var jp = Q.jump > 0 ? Math.abs(Math.sin((1 - Q.jump / .7) * Math.PI)) * (reduced() ? 4 : 15) : 0, up = Q.jump > 0;
    var X = c.x, Y = c.y - bob - jp, wv = Math.sin(t / 110) * (wk ? 3.2 : 1.4);
    x.fillStyle = "rgba(0,0,0," + (.3 - jp * .008) + ")"; x.beginPath(); x.ellipse(c.x, c.y + 13, 10 - jp * .3, 4 - jp * .1, 0, 0, 7); x.fill();
    var SK = "#F2C9A0", JK = "#F07A45", PT = "#4B3B6B", BR = "#8C4A2A", HAT = "#C9A66B", HB = "#B2402A", SC = "#D93A2B";
    // ขา
    x.fillStyle = PT;
    if (side) { x.fillRect(X - 3 + sw * 4.5, Y + 4, 4, 9 - Math.max(0, -sw) * 2); x.fillRect(X - 1 - sw * 4.5, Y + 4, 4, 9 - Math.max(0, sw) * 2); x.fillStyle = "#2B1B10"; x.fillRect(X - 3 + sw * 4.5 + (f > 0 ? 1 : -1), Y + 11, 4, 2.2); x.fillRect(X - 1 - sw * 4.5 + (f > 0 ? 1 : -1), Y + 11, 4, 2.2); }
    else { var la = up ? 0 : sw * 2.4; x.fillRect(X - 5.5, Y + 4 + la, 4.4, 9 - la * .3); x.fillRect(X + 1.1, Y + 4 - la, 4.4, 9 + la * .3); x.fillStyle = "#2B1B10"; x.fillRect(X - 5.5, Y + 11.6 + la, 4.4, 2); x.fillRect(X + 1.1, Y + 11.6 - la, 4.4, 2); }
    // เป้ (ด้านหลัง) / สายเป้ (ด้านหน้า)
    if (dir === "u") { x.fillStyle = BR; x.fillRect(X - 6.5, Y - 8, 13, 12); x.fillStyle = "#6E3A1F"; x.fillRect(X - 6.5, Y - 8, 13, 4); x.fillStyle = "#E4B04A"; x.fillRect(X - 1, Y - 4, 2, 3); x.fillStyle = "#3E7A5A"; x.fillRect(X - 7.5, Y - 10.5, 15, 3.2); }
    else if (side) { var bxk = f > 0 ? X - 12.5 : X + 6.5; x.fillStyle = BR; x.fillRect(bxk, Y - 7, 6, 11); x.fillStyle = "#6E3A1F"; x.fillRect(bxk, Y - 7, 6, 3.4); x.fillStyle = "#3E7A5A"; x.fillRect(bxk - .5, Y - 10, 7, 3.2); }
    // ตัว (เสื้อแจ็กเก็ต)
    x.fillStyle = JK; x.fillRect(side ? X - 5.5 : X - 7, Y - 8, side ? 11 : 14, 13);
    x.fillStyle = "rgba(0,0,0,.13)"; x.fillRect(side ? X - 5.5 : X - 7, Y + 2, side ? 11 : 14, 3);
    if (dir === "d") { x.fillStyle = "#6E3A1F"; x.fillRect(X - 5.5, Y - 8, 2, 11); x.fillRect(X + 3.5, Y - 8, 2, 11); x.fillStyle = "#1E1E26"; x.fillRect(X - 4.5, Y - 1.5, 9, 6); x.fillStyle = "#9AD0E8"; x.beginPath(); x.arc(X, Y + 1.5, 2, 0, 7); x.fill(); x.fillStyle = "#1E1E26"; x.fillRect(X - 2, Y - 3, 4, 2); }
    else if (side) { x.fillStyle = "#1E1E26"; var cmx = f > 0 ? X + 1 : X - 8; x.fillRect(cmx, Y - 1, 7, 5.5); x.fillStyle = "#9AD0E8"; x.beginPath(); x.arc(f > 0 ? X + 6.5 : X - 7.5, Y + 1.8, 1.8, 0, 7); x.fill(); }
    // แขน
    x.fillStyle = JK;
    if (up) { x.fillRect(X - 10.5, Y - 17, 3.4, 11); x.fillRect(X + 7.1, Y - 17, 3.4, 11); x.fillStyle = SK; x.fillRect(X - 10.5, Y - 19, 3.4, 3); x.fillRect(X + 7.1, Y - 19, 3.4, 3); }
    else if (side) { var ax = X - 1.5 + sw * 3.5 * f; x.fillRect(ax, Y - 7, 3.4, 9); x.fillStyle = SK; x.fillRect(ax, Y + 1.5, 3.4, 2.5); }
    else { x.fillRect(X - 10.5, Y - 7 - sw * 1.6, 3.4, 9); x.fillRect(X + 7.1, Y - 7 + sw * 1.6, 3.4, 9); x.fillStyle = SK; x.fillRect(X - 10.5, Y + 1.5 - sw * 1.6, 3.4, 2.5); x.fillRect(X + 7.1, Y + 1.5 + sw * 1.6, 3.4, 2.5); }
    // ผ้าพันคอ + ชายปลิวตามจังหวะเดิน
    x.fillStyle = SC; x.fillRect(side ? X - 5 : X - 6.5, Y - 9.6, side ? 10 : 13, 3.4);
    x.beginPath();
    if (side) { var tdx = -f; x.moveTo(X + tdx * 4, Y - 9); x.lineTo(X + tdx * (13 + wv), Y - 10 + wv * .7); x.lineTo(X + tdx * (12 + wv), Y - 5.5 + wv); x.lineTo(X + tdx * 3, Y - 6.5); }
    else if (dir === "u") { x.moveTo(X + 2, Y - 8); x.lineTo(X + 7 + wv, Y - 1); x.lineTo(X + 3 + wv, Y + 1.5); x.lineTo(X - 1, Y - 6.5); }
    else { x.moveTo(X + 3, Y - 7); x.lineTo(X + 8 + wv, Y + 1); x.lineTo(X + 4 + wv, Y + 3); x.lineTo(X + 1, Y - 5); }
    x.closePath(); x.fill();
    // หัว
    x.fillStyle = SK; x.beginPath(); x.arc(X, Y - 14.5, 6.6, 0, 7); x.fill();
    if (dir === "u") { x.fillStyle = "#4A2E1C"; x.beginPath(); x.arc(X, Y - 14.5, 6.6, 0, 7); x.fill(); }
    else if (dir === "d") { x.fillStyle = "#2B1B10"; x.fillRect(X - 3.4, Y - 15, 2, 2.6); x.fillRect(X + 1.4, Y - 15, 2, 2.6); x.fillStyle = "#D9856B"; x.fillRect(X - 1.2, Y - 11.4, 2.4, 1.2); }
    else { x.fillStyle = "#2B1B10"; x.fillRect(X + (f > 0 ? 1.8 : -3.8), Y - 15, 2, 2.6); x.fillStyle = "#4A2E1C"; x.fillRect(f > 0 ? X - 6.5 : X + 2.5, Y - 17, 4, 6); }
    // หมวกนักสำรวจ
    x.fillStyle = HAT; x.beginPath(); x.ellipse(X, Y - 19.5, 10.5, 3.3, 0, 0, 7); x.fill();
    x.fillStyle = HAT; x.beginPath(); x.moveTo(X - 6.5, Y - 19.5); x.quadraticCurveTo(X - 6.5, Y - 27, X, Y - 27); x.quadraticCurveTo(X + 6.5, Y - 27, X + 6.5, Y - 19.5); x.closePath(); x.fill();
    x.fillStyle = HB; x.fillRect(X - 6.5, Y - 22, 13, 2.6);
    x.fillStyle = "rgba(0,0,0,.14)"; x.beginPath(); x.ellipse(X, Y - 18.3, 10, 1.6, 0, 0, Math.PI); x.fill();
  }
  function draw(t) {
    if (!CX) return;
    var P = pal(), dark = isDark(), A = AD[dark ? "dark" : "light"], still = reduced(); CX.setTransform(DPR, 0, 0, DPR, 0, 0); CX.clearRect(0, 0, Q.w, Q.h);
    if (Q.scene) CX.drawImage(Q.scene, 0, 0, Q.w, Q.h);
    // คลื่นแม่น้ำเคลื่อนไหว (เว้นตรงสะพาน)
    if (Q.river) {
      CX.strokeStyle = A.riverHi; CX.lineWidth = 1.6; CX.lineCap = "round"; CX.globalAlpha = dark ? .7 : .85;
      for (var wi = 0; wi < 14; wi++) {
        var wx = still ? wi * 29 + 9 : ((t / 38 + wi * 29) % (Q.w + 24)) - 12, wyy = Q.river.y + Math.sin(wx / 23 + Q.river.ph) * 3 + ((wi % 3) - 1) * 5.5, bad = false;
        for (var bi = 0; bi < Q.bridgeX.length; bi++) if (Math.abs(wx - Q.bridgeX[bi]) < 20) bad = true;
        if (bad) continue; CX.beginPath(); CX.moveTo(wx - 4, wyy); CX.quadraticCurveTo(wx - 2, wyy - 2, wx, wyy); CX.quadraticCurveTo(wx + 2, wyy + 2, wx + 4, wyy); CX.stroke();
      }
      CX.globalAlpha = 1;
    }
    // เมฆลอย (กลางวัน) / หิ่งห้อย+ดาว (กลางคืน) · อยู่ใต้หมุดและตัวละครเสมอ
    if (!dark) {
      CX.fillStyle = A.cloud; CX.globalAlpha = .5;
      for (var ci = 0; ci < 3; ci++) { var cxp = still ? ci * 130 + 40 : ((t / (110 + ci * 40) + ci * 140) % (Q.w + 120)) - 60, cyp = 20 + ci * 11 + (ci === 1 ? 6 : 0); CX.beginPath(); CX.ellipse(cxp, cyp, 22, 7, 0, 0, 7); CX.ellipse(cxp - 12, cyp + 2, 13, 6, 0, 0, 7); CX.ellipse(cxp + 13, cyp + 2, 14, 6, 0, 0, 7); CX.fill(); }
      CX.globalAlpha = 1;
    } else {
      for (var si = 0; si < 9; si++) { var sxp = (si * 53 + 17) % Math.max(60, Q.w - 10) + 5, syp = 5 + (si * 7) % 12, tw = still ? .8 : .45 + .45 * Math.sin(t / 420 + si * 1.7); CX.globalAlpha = tw; CX.fillStyle = "#FFF4D6"; CX.fillRect(sxp, syp, 1.8, 1.8); }
      for (var fi = 0; fi < 8; fi++) { var fxp = (fi * 67 + 30) % Math.max(60, Q.w - 20) + 10 + (still ? 0 : Math.sin(t / 1300 + fi * 2.1) * 16), fyp = ((fi * 41 + 70) % Math.max(60, Q.h - 40)) + 14 + (still ? 0 : Math.cos(t / 1700 + fi) * 12); CX.globalAlpha = still ? .7 : .45 + .45 * Math.sin(t / 380 + fi * 1.3); lampGlow(CX, fxp, fyp, 7, .8); CX.fillStyle = "#E8FF9A"; CX.beginPath(); CX.arc(fxp, fyp, 1.4, 0, 7); CX.fill(); }
      CX.globalAlpha = 1;
    }
    // รอยเท้า + ฝุ่น
    Q.prints.forEach(function (f) { CX.globalAlpha = Math.max(0, f.life) * (dark ? .55 : .5); CX.fillStyle = dark ? "#0E0A07" : "#8C6B4A"; CX.beginPath(); CX.ellipse(f.x + f.side * 3, f.y, 2.1, 3, 0, 0, 7); CX.fill(); });
    Q.dust.forEach(function (d) { CX.globalAlpha = Math.max(0, d.life) * .55; CX.fillStyle = dark ? "#8C7A66" : "#E9DAB8"; CX.beginPath(); CX.arc(d.x, d.y, d.r, 0, 7); CX.fill(); });
    CX.globalAlpha = 1;
    Q.pins.forEach(function (p, i) { drawPin(CX, p, i, t, P); });
    drawChar(CX, t);
    // เอฟเฟกต์ฉลอง
    Q.parts.forEach(function (p) { CX.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); CX.fillStyle = p.c; if (p.star) { CX.save(); CX.translate(p.x, p.y); CX.rotate(p.rot); CX.fillRect(-p.s, -p.s / 3, p.s * 2, p.s * .66); CX.fillRect(-p.s / 3, -p.s, p.s * .66, p.s * 2); CX.restore(); } else CX.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s * .6); });
    CX.globalAlpha = 1;
    Q.floats.forEach(function (f) { CX.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4)); CX.fillStyle = f.c; CX.font = "700 " + f.sz + "px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.strokeStyle = "rgba(0,0,0,.45)"; CX.lineWidth = 3; var hw = CX.measureText(f.t).width / 2 + 6, fx = Math.max(hw, Math.min(Q.w - hw, f.x)); CX.strokeText(f.t, fx, f.y); CX.fillText(f.t, fx, f.y); });
    CX.globalAlpha = 1;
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
  function step(dt) {
    var c = Q.ch, now = performance.now(), dx = 0, dy = 0, moving = false;
    if (Q.held.l || now < (Q.until.l || 0)) dx -= 1; if (Q.held.r || now < (Q.until.r || 0)) dx += 1;
    if (Q.held.u || now < (Q.until.u || 0)) dy -= 1; if (Q.held.d || now < (Q.until.d || 0)) dy += 1;
    if (dx || dy) {
      Q.path = []; var len = Math.hypot(dx, dy), s = SPEED * dt;
      c.x = Math.min(Q.w - 10, Math.max(10, c.x + dx / len * s)); c.y = Math.min(Q.h - 14, Math.max(24, c.y + dy / len * s)); if (dx) c.face = dx > 0 ? 1 : -1; c.dir = Math.abs(dx) >= Math.abs(dy) && dx ? (dx > 0 ? "r" : "l") : (dy < 0 ? "u" : "d"); moving = true;
      var b = -1, bd = 22; Q.pins.forEach(function (p, i) { var d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd && !isDone(i)) { bd = d; b = i; } });
      if (b >= 0 && b !== Q.sel) { Q.sel = b; syncUI(); }
    } else if (Q.path.length) {
      var tg = Q.path[0], vx = tg.x - c.x, vy = tg.y - c.y, d = Math.hypot(vx, vy), st = SPEED * dt; moving = true;
      if (Math.abs(vx) > .1) c.face = vx > 0 ? 1 : -1; c.dir = Math.abs(vx) >= Math.abs(vy) ? (vx > 0 ? "r" : "l") : (vy < 0 ? "u" : "d");
      if (d <= st) { c.x = tg.x; c.y = tg.y; Q.path.shift(); if (!Q.path.length) { moving = false; syncUI(); } } else { c.x += vx / d * st; c.y += vy / d * st; }
    }
    var was = c.walk; c.walk = moving ? 1 : 0; if (was !== c.walk) syncUI();
  }
  function celebrate(x, y, big) {
    var n = reduced() ? 10 : big ? 90 : 46, cols = ["#F07A45", "#F5CD7A", "#2A9D8F", "#9B6BC4", "#3FA34D", "#fff"], R = Math.random;
    for (var i = 0; i < n; i++) { var a = R() * 6.283, v = 60 + R() * 170; Q.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, s: 4 + R() * 5, c: cols[i % cols.length], life: 1, star: i % 3 === 0, rot: R() * 3 }); }
  }
  function tickFx(dt) {
    var g = 260; Q.parts = Q.parts.filter(function (p) { p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 5; p.life -= dt * (reduced() ? 1.6 : .8); return p.life > 0; });
    if (Q.jump > 0) Q.jump = Math.max(0, Q.jump - dt);
    Q.prints = Q.prints.filter(function (f) { f.life -= dt * .5; return f.life > 0; });
    Q.dust = Q.dust.filter(function (d) { d.x += d.vx * dt; d.y += d.vy * dt; d.r += dt * 4; d.life -= dt * 1.8; return d.life > 0; });
    if (Q.ch.walk) { Q.stepAcc += dt; if (Q.stepAcc > .16) { Q.stepAcc = 0; var cc = Q.ch; Q.stepSide = -(Q.stepSide || 1); if (Q.prints.length < 40) Q.prints.push({ x: cc.x, y: cc.y + 11, side: Q.stepSide, life: 1 }); if (!reduced() && Q.dust.length < 24) Q.dust.push({ x: cc.x - (cc.dir === "l" ? -4 : cc.dir === "r" ? 4 : 0), y: cc.y + 12, vx: (Math.random() - .5) * 14, vy: -6 - Math.random() * 6, r: 1.6 + Math.random() * 1.4, life: .8 }); } }
    Q.floats = Q.floats.filter(function (f) { f.y -= 28 * dt; f.life -= dt * .7; return f.life > 0; });
  }
  function loop(ts) {
    if (!Q.open) { Q.raf = 0; return; }
    var dt = Math.min(.05, (ts - (Q.last || ts)) / 1000); Q.last = ts;
    step(dt); tickFx(dt); draw(ts); Q.raf = requestAnimationFrame(loop);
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
      ".q2-live{position:absolute;left:50%;top:10px;transform:translateX(-50%);max-width:calc(100% - 24px);padding:5px 14px;border-radius:999px;text-align:center;pointer-events:none;font-weight:700;font-size:14px;background:var(--surface);color:var(--accent-ink);border:1px solid var(--accent);box-shadow:0 2px 8px rgba(0,0,0,.25)}.q2-live:empty{display:none}@media (prefers-reduced-motion:reduce){.q2-bar i{transition:none}}";
    document.head.appendChild(s);
  }
  function build() {
    if (root) return;
    css(); root = document.createElement("div"); root.id = "q2d"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", tx("ลุยเมือง 2D"));
    root.innerHTML = '<div class="q2-top"><button class="q2-x" type="button" data-q2="close" aria-label="' + esc(tx("ปิด")) + '">✕</button><b>' + esc(tx("ลุยเมือง 2D")) + '</b><span class="q2-beta">' + esc(tx("ทดลอง")) + '</span><span class="q2-xp" id="q2-xp"></span></div>' +
      '<div class="q2-days" id="q2-days"></div><div class="q2-prog"><div class="q2-bar"><i id="q2-bar"></i></div><span id="q2-ptxt"></span></div>' +
      '<div class="q2-stage" id="q2-stage"><canvas id="q2-cv" role="img" aria-label="' + esc(tx("แผนที่เมือง 2D")) + '"></canvas><div class="q2-empty" id="q2-empty" hidden></div><div class="q2-live" id="q2-live" role="status" aria-live="polite"></div></div>' +
      '<div class="q2-card" id="q2-card"></div>' +
      '<div class="q2-ctl"><div class="q2-pad" id="q2-pad"><span></span><button type="button" data-dir="u" aria-label="' + esc(tx("เดินขึ้น")) + '" style="grid-column:2">▲</button><span></span><button type="button" data-dir="l" aria-label="' + esc(tx("เดินซ้าย")) + '">◀</button><span></span><button type="button" data-dir="r" aria-label="' + esc(tx("เดินขวา")) + '">▶</button><span></span><button type="button" data-dir="d" aria-label="' + esc(tx("เดินลง")) + '" style="grid-column:2">▼</button></div>' +
      '<div class="q2-act"><button type="button" data-q2="next">' + esc(tx("เดินลุยด่านถัดไป")) + '</button><button type="button" class="go" data-q2="checkin" id="q2-ci">' + esc(tx("เช็กอินด่านนี้!")) + '</button></div></div>';
    document.body.appendChild(root); CV = root.querySelector("#q2-cv"); CX = CV.getContext("2d");
    root.addEventListener("click", onClick);
    var pad = root.querySelector("#q2-pad");
    var dirOf = function (e) { var b = e.target.closest && e.target.closest("[data-dir]"); return b && b.dataset.dir; };
    pad.addEventListener("pointerdown", function (e) { var d = dirOf(e); if (!d) return; e.preventDefault(); Q.held[d] = true; Q.until[d] = performance.now() + 170; try { e.target.setPointerCapture(e.pointerId); } catch (x) { } });
    var rel = function (e) { var d = dirOf(e); if (d) Q.held[d] = false; else Q.held = {}; };
    pad.addEventListener("pointerup", rel); pad.addEventListener("pointercancel", function () { Q.held = {}; }); pad.addEventListener("lostpointercapture", rel);
    CV.addEventListener("pointerdown", onCanvas);
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", function (e) { var d = KEYS[e.key]; if (d) Q.held[d] = false; });
    window.addEventListener("resize", function () { if (Q.open) fit(true); });
    try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { Q.sceneKey = ""; }); } catch (e) { }
  }
  var KEYS = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", w: "u", s: "d", a: "l", d: "r", W: "u", S: "d", A: "l", D: "r" };
  function onKey(e) {
    if (!Q.open) return;
    if (e.key === "Escape") { close(); return; }
    var d = KEYS[e.key]; if (d) { e.preventDefault(); Q.held[d] = true; Q.until[d] = performance.now() + 170; }
  }
  function onCanvas(e) {
    var r = CV.getBoundingClientRect(), x = (e.clientX - r.left) * (Q.w / r.width), y = (e.clientY - r.top) * (Q.h / r.height), b = -1, bd = 26;
    Q.pins.forEach(function (p, i) { var d = Math.hypot(x - p.x, y - p.y); if (d < bd) { bd = d; b = i; } });
    if (b >= 0) { e.preventDefault(); walkTo(b); }
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest("[data-q2]"); if (!b) { var ch = e.target.closest && e.target.closest("[data-q2day]"); if (ch) setDay(+ch.dataset.q2day); return; }
    var a = b.dataset.q2;
    if (a === "close") close();
    else if (a === "next") { if (!Q.stops.length) { say(tx("ยังไม่มีด่านให้ลุย")); return; } var i = nextTarget(); if (i >= 0) walkTo(i); else say(tx("ครบทุกด่านของวันนี้แล้ว!")); }
    else if (a === "checkin") doCheckin();
    else if (a === "reset") { var now = Date.now(); if (now - Q.resetAt < 3500) { var keys = Q.stops.map(function (s) { return keyOfStop(s.p); }); resetDay(Q.store, dKey(), keys); saveStore(); Q.resetAt = 0; Q.sel = 0; syncUI(); say(tx("ล้างความคืบหน้าของวันนี้แล้ว")); } else { Q.resetAt = now; syncUI(); } }
    else if (a === "nextday") { for (var k = 1; k < S.days.length; k++) { var di = (Q.day + k) % S.days.length; if (dayStopCount(di) > 0) { setDay(di); return; } } setDay((Q.day + 1) % S.days.length); }
  }
  function say(t) { Q.msg = t; var l = root.querySelector("#q2-live"); l.textContent = t; clearTimeout(say.t); say.t = setTimeout(function () { l.textContent = ""; }, 2200); }
  function doCheckin() {
    var i = Q.sel, s = Q.stops[i]; if (!s) return;
    if (isDone(i)) { say(tx("ด่านนี้เช็กอินแล้ว")); return; }
    if (!near(i)) { say(tx("เดินไปที่หมุดก่อน แล้วค่อยเช็กอิน")); return; }
    var keys = Q.stops.map(function (z) { return keyOfStop(z.p); }), res = checkin(Q.store, keyOfStop(s.p), dKey(), keys, Date.now());
    saveStore(); var pin = Q.pins[i];
    celebrate(pin.x, pin.y, res.dayDone); Q.jump = .7;
    Q.floats.push({ x: pin.x, y: pin.y - 26, t: "+" + res.added + " XP", c: "#F5CD7A", sz: 20, life: 1 });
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
  }

  function syncUI() {
    if (!root) return;
    var S_ = S.days, tot = Q.stops.length, dn = doneCount(), xp = xpOf(Q.store), lv = levelOf(xp);
    root.querySelector("#q2-xp").innerHTML = "Lv." + lv.lv + " · " + esc(tx(titleOf(lv.lv))) + "<i>" + xp + " XP (" + lv.into + "/" + lv.need + ")</i>";
    root.querySelector("#q2-days").innerHTML = S_.map(function (d, i) { var n = dayStopCount(i), dd = 0; if (i === Q.day) dd = dn; else { try { (typeof sequence === "function" ? sequence(d) : d.points).forEach(function (p) { if (isStop(p) && Q.store.done[stopKey(tripId(), d, p)]) dd++; }); } catch (e) { } } return '<button type="button" class="' + (i === Q.day ? "on" : "") + '" data-q2day="' + i + '" aria-pressed="' + (i === Q.day) + '">' + esc(d.short) + '<small>' + dd + "/" + n + "</small></button>"; }).join("");
    root.querySelector("#q2-bar").style.width = tot ? Math.round(dn / tot * 100) + "%" : "0%";
    root.querySelector("#q2-ptxt").textContent = tx("เช็กอินแล้ว") + " " + dn + "/" + tot + " " + (typeof LANG !== "undefined" && LANG === "en" ? "stages" : "ด่าน");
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
    build(); loadStore(); Q.open = true; root.hidden = false; document.documentElement.style.overflow = "hidden"; root.setAttribute("aria-label", tx("ลุยเมือง 2D"));
    Q.day = typeof cur === "number" && S.days[cur] ? cur : 0; Q.held = {}; Q.until = {}; Q.parts = []; Q.floats = []; Q.prints = []; Q.dust = []; Q.jump = 0; clearTimeout(say.t); Q.msg = ""; root.querySelector("#q2-live").textContent = "";
    buildStops(); var f = 0; for (var i = 0; i < Q.stops.length; i++) if (!isDone(i)) { f = i; break; } Q.sel = f; Q.sceneKey = "";
    fit(false); syncUI(); Q.last = 0; if (!Q.raf) Q.raf = requestAnimationFrame(loop);
    var x = root.querySelector(".q2-x"); try { x.focus({ preventScroll: true }); } catch (e) { }
  }
  function close() { if (!Q.open) return; Q.open = false; root.hidden = true; document.documentElement.style.overflow = ""; Q.held = {}; Q.path = []; var b = document.querySelector(".q2d-entry"); if (b) try { b.focus({ preventScroll: true }); } catch (e) { } }

  /* ปุ่มทางเข้าในหน้าทริป (วัน) · ใส่ตามหลังหัวข้อวัน ไม่แตะข้อมูลทริป */
  function mount() {
    var v = document.getElementById("v-days"); if (!v) return;
    var head = v.querySelector(".day-head");
    if (!head || v.querySelector(".q2d-entry")) return;
    css();
    var b = document.createElement("button"); b.type = "button"; b.className = "q2d-entry"; b.setAttribute("data-q2d-open", "1");
    b.innerHTML = '<span aria-hidden="true">🎮</span><span>' + esc(tx("ลุยเมือง 2D")) + '</span><small>' + esc(tx("ทดลอง")) + '</small>';
    head.insertAdjacentElement("afterend", b);
  }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-q2d-open]"); if (b) open(); });
  var v0 = document.getElementById("v-days");
  if (v0) { new MutationObserver(function () { mount(); }).observe(v0, { childList: true }); mount(); }

  G.Q2D = { open: open, close: close, setDay: function (i) { if (Q.open) setDay(i); }, get: function () { return { open: Q.open, day: Q.day, sel: Q.sel, w: Q.w, h: Q.h, ch: { x: Q.ch.x, y: Q.ch.y, walk: Q.ch.walk, dir: Q.ch.dir }, jump: Q.jump, prints: Q.prints.length, dust: Q.dust.length, compass: Q.compass, river: !!Q.river, bridges: Q.bridgeX.length, lamps: Q.lamps.length, pins: Q.pins.map(function (p) { return { x: p.x, y: p.y }; }), spawn: Q.spawn, stops: Q.stops.length, done: doneCount(), pathLen: Q.path.length, parts: Q.parts.length, xp: xpOf(Q.store) }; } };
})();
