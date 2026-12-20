/* ===== ลุยเมือง 2D (ทดลอง) =====
   โหมดเกมผจญภัยท่องเที่ยว 2D/2.5D สไตล์ RPG เก็บเลเวล (วาดบน Canvas ล้วน ไม่ใช้รูป/เน็ต/สินทรัพย์มีลิขสิทธิ์): เอาจุดเที่ยวของ "วันนั้น" ในทริปจริงมาวาดเป็นด่านในเมืองแฟนตาซี
   ตัวละครเดินไปเช็กอินทีละด่าน ได้ EXP เลื่อนเลเวล · ความคืบหน้าเก็บเฉพาะในเครื่อง (localStorage) แยกจากทริป
   ห้าม: แก้/ลบจุดในทริป, เขียน S.done, เรียกเน็ต/API · ทุกค่าที่แสดงต้อง escape HTML
   ส่วนแกน (Q2DCORE) เป็นฟังก์ชันล้วน ทดสอบด้วย scripts/check-quest2d.mjs ได้โดยไม่ต้องมีหน้าจอ */
(function () {
  "use strict";
  var G = typeof globalThis !== "undefined" ? globalThis : window;
  var KEY = "wanla-quest2d-v1", PKEY = "wanla-quest2d-photos-v1", POSTKEY = "wanla-quest2d-posts-v1", CAPMAX = 140, POST_H = 1350, PMAX = 160000, PHARD = 300000, XP_STOP = 100, XP_DAY = 50, XP_LV = 300;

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

  /* ผังเส้นทางเดียวต่อเนื่องทั้งทริป: เรียงตามลำดับเที่ยว วนงู (ซ้าย→ขวา แล้วขวา→ซ้าย) ไม่สุ่ม ไม่ซ้อนกัน · โลกสูงกว่าจอได้ (กล้องตามตัวละคร) */
  function trail(n, w, o) {
    o = o || {};
    var m = o.m || 34, top = o.top || 200, rowH = o.rowH || 124, h = o.h || 300, spawn = { x: m, y: top - 96 };
    if (!n) return { pins: [], spawn: { x: m, y: Math.max(60, h - m) }, height: h, cols: 0, rows: 0, d: 46 };
    var cols = w >= 330 ? 3 : 2, rows = Math.ceil(n / cols), pins = [], i, r, c, cc;
    for (i = 0; i < n; i++) {
      r = Math.floor(i / cols); c = i % cols; cc = r % 2 ? cols - 1 - c : c;
      pins.push({ x: m + cc * (w - 2 * m) / (cols - 1), y: top + r * rowH });
    }
    return { pins: pins, spawn: spawn, height: Math.max(h, top + (rows - 1) * rowH + 96), cols: cols, rows: rows, d: Math.min(rowH, (w - 2 * m) / (cols - 1)) };
  }

  /* ผังด่านตามพิกัดจริง: lng/lat → x/y (เหนืออยู่บน ตะวันออกอยู่ขวา · คูณ cos(ละติจูดเฉลี่ย) ให้ระยะสัมพัทธ์ถูก ไม่บิดสัดส่วน)
     แล้วดันหมุดที่ชิดกันออกเล็กน้อย (soft separation) · จุดที่ไม่มีพิกัดวางใกล้จุดก่อนหน้าในวันเดียวกัน · โลกสูงกว่าจอได้ (กล้องตามตัวละคร) */
  function geoTrail(pts, w, o) {
    o = o || {};
    var m = o.m || 34, top = o.top || 120, bottom = o.bottom || 100, h = o.h || 300, D = o.d || 54, n = pts.length;
    var valid = []; pts.forEach(function (p, i) { if (validLL(p)) valid.push(i); });
    if (!n || !valid.length) { var T = trail(n, w, { h: h, top: 220, m: m }); T.geo = false; T.est = []; return T; }
    var minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity, sumLat = 0;
    valid.forEach(function (i) { var g = pts[i].ll[0], t = pts[i].ll[1]; minLng = Math.min(minLng, g); maxLng = Math.max(maxLng, g); minLat = Math.min(minLat, t); maxLat = Math.max(maxLat, t); sumLat += t; });
    var k = Math.max(.05, Math.cos(sumLat / valid.length * Math.PI / 180)), ex = (maxLng - minLng) * k, ey = maxLat - minLat;
    var aw = Math.max(40, w - 2 * m), Hmax = Math.max(h, top + bottom + Math.max(n * 60, h * 1.6)), ah = Hmax - top - bottom;
    var s = ex > 1e-9 && ey > 1e-9 ? Math.min(aw / ex, ah / ey) : ex > 1e-9 ? aw / ex : ey > 1e-9 ? ah / ey : 1, offX = m + (aw - ex * s) / 2;
    var pins = pts.map(function (p, i) { return validLL(p) ? { x: offX + (p.ll[0] - minLng) * k * s, y: top + (maxLat - p.ll[1]) * s } : null; }), est = [], cnt = {}, i, j;
    for (i = 0; i < n; i++) {
      if (pins[i]) continue;
      var a = null; for (j = i - 1; j >= 0 && !a; j--) if (pins[j] && pts[j].di === pts[i].di) a = j;
      for (j = i - 1; j >= 0 && a === null; j--) if (pins[j]) a = j;
      for (j = i + 1; j < n && a === null; j++) if (pins[j]) a = j;
      var base = a === null ? { x: w / 2, y: top } : pins[a], c = cnt[a] = (cnt[a] || 0) + 1, an = c * 2.399963 + i;
      pins[i] = { x: base.x + Math.cos(an) * D * .9, y: base.y + Math.abs(Math.sin(an)) * D * .9 }; est.push(i);
    }
    var clamp = function (p) { p.x = Math.min(w - m, Math.max(m, p.x)); p.y = Math.max(top, p.y); };
    pins.forEach(clamp);
    for (var it = 0; it < 700; it++) {
      var moved = false;
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) {
        var dx = pins[j].x - pins[i].x, dy = pins[j].y - pins[i].y, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist >= D) continue;
        if (dist < 1e-6) { var an2 = i * 2.399963 + j; dx = Math.cos(an2); dy = Math.sin(an2); dist = 1; }
        var push = (D - dist) / 2 + .02, ux = dx / dist, uy = dy / dist;
        pins[i].x -= ux * push; pins[i].y -= uy * push; pins[j].x += ux * push; pins[j].y += uy * push; moved = true;
      }
      pins.forEach(clamp); if (!moved) break;
    }
    var good = function () { for (var a1 = 0; a1 < n; a1++) for (var b1 = a1 + 1; b1 < n; b1++) if (Math.hypot(pins[a1].x - pins[b1].x, pins[a1].y - pins[b1].y) < D - .5) return false; return true; };
    if (!good()) {   // ดันไม่ลง: เรียงตารางตามลำดับเหนือ→ใต้ ซ้าย→ขวา (ยังรักษาลำดับเหนือ-ใต้)
      var cols = Math.max(1, Math.floor(aw / D) + 1), ord = pins.map(function (p, ii) { return ii; }).sort(function (x1, x2) { return pins[x1].y - pins[x2].y || pins[x1].x - pins[x2].x || x1 - x2; }), sp0 = pins.map(function (p) { return { x: p.x, y: p.y }; });
      ord.forEach(function (idx, q) { pins[idx] = { x: m + (cols > 1 ? (q % cols) * aw / (cols - 1) : aw / 2), y: top + Math.floor(q / cols) * D }; });
    }
    var f = pins[0], cand = [[0, 1.3], [-1.3, 0], [1.3, 0], [0, -1.3], [-1, 1], [1, 1], [0, 2.2]], spawn = null, best = -1;
    cand.forEach(function (c) {
      var x = Math.min(w - m, Math.max(m, f.x + c[0] * D)), y = Math.max(60, f.y + c[1] * D), md = 1e9;
      pins.forEach(function (p, pi) { if (pi) md = Math.min(md, Math.hypot(p.x - x, p.y - y)); }); md = Math.min(md, Math.hypot(f.x - x, f.y - y));
      if (md > best + .01) { best = md; spawn = { x: x, y: y }; }
    });
    var maxY = spawn.y; pins.forEach(function (p) { maxY = Math.max(maxY, p.y); });
    var height = Math.max(h, maxY + bottom), minY = spawn.y; pins.forEach(function (p) { minY = Math.min(minY, p.y); });
    var shift = Math.floor((height - (maxY + bottom)) / 2); if (shift > 0) { pins.forEach(function (p) { p.y += shift; }); spawn.y += shift; }
    return { pins: pins, spawn: spawn, height: height, d: D, geo: true, est: est, scale: s, k: k };
  }

  /* ชนิดสถานที่ → ไอคอน/มาสคอต (จับคำไทย/อังกฤษ/จีน ออฟไลน์) */
  function iconOf(p) {
    var nm = String(p && (p.name || "") + " " + (p && p.zh || "")), tag = p && p.tag;
    if (/แพนด้า|panda|熊猫|熊貓/i.test(nm)) return "panda";
    if (/หม้อไฟ|ชาบู|หมาล่า|สุกี้|hot ?pot|shabu|火锅|火鍋|麻辣/i.test(nm)) return "hotpot";
    if (/วัด|ศาลเจ้า|เจดีย์|temple|shrine|pagoda|monastery|寺|庙|廟/i.test(nm)) return "temple";
    if (/ภูเขา|น้ำตก|ป่าไผ่|สวน|อุทยาน|ทะเลสาบ|แม่น้ำ|ป่า|เขา|mountain|waterfall|falls|bamboo|forest|garden|park|lake|river|山|湖|园|園/i.test(nm)) return "nature";
    if (/ตลาด|ถนนคนเดิน|ช้อป|ห้าง|market|walking street|bazaar|mall|pedestrian|市场|市場|步行街/i.test(nm) || tag === "shop") return "market";
    if (tag === "cafe" || /คาเฟ่|ชานม|ร้านชา|(^|\s)ชา(\s|$)|ขนม|กาแฟ|cafe|coffee|bubble tea|tea house|dessert|bakery|茶|咖啡/i.test(nm)) return "cafe";
    if (tag === "eat") return "eat";
    return "photo";
  }
  var LMHUE = { panda: ["#BFE3A8", "#6FAF5C"], hotpot: ["#FFD9A8", "#E4572E"], temple: ["#F7C7A0", "#C8402A"], nature: ["#BFE0F2", "#5E9E5A"], market: ["#FFD08A", "#C8402A"], cafe: ["#E6D5F5", "#9B6BC4"], photo: ["#CFE8F7", "#4A90C2"], eat: ["#FFE0B0", "#E4872E"] };

  /* ไอคอนสถานที่สีเต็ม วาดบน Canvas ล้วน (รัศมีราว 10 หน่วย; ใช้ทั้งหมุดและมอนสเตอร์ในฉากต่อสู้) */
  function drawLM(c, kind, o) {
    o = o || {}; var t = o.t || 0;
    var cir = function (x, y, r, f) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    var el = function (x, y, rx, ry, rot, f) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
    c.save(); c.lineJoin = "round"; c.lineCap = "round";
    if (kind === "panda") {
      cir(-6.6, -6.6, 3.5, "#23232B"); cir(6.6, -6.6, 3.5, "#23232B");
      cir(0, .6, 9.6, "#FFFFFF"); c.strokeStyle = "#C5CAD3"; c.lineWidth = .9; c.beginPath(); c.arc(0, .6, 9.6, 0, 7); c.stroke();
      el(-3.9, -.2, 2.6, 3.5, -.38, "#23232B"); el(3.9, -.2, 2.6, 3.5, .38, "#23232B");
      cir(-3.7, -1, 1.05, "#fff"); cir(3.7, -1, 1.05, "#fff");
      el(0, 3.1, 1.9, 1.3, 0, "#23232B"); c.strokeStyle = "#23232B"; c.lineWidth = .9; c.beginPath(); c.moveTo(0, 4.2); c.quadraticCurveTo(-1.8, 6.4, -3.2, 5.4); c.moveTo(0, 4.2); c.quadraticCurveTo(1.8, 6.4, 3.2, 5.4); c.stroke();
    } else if (kind === "hotpot") {
      c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 1.5;
      for (var s = -1; s <= 1; s++) { var sw = Math.sin(t * 3 + s) * 1.2; c.beginPath(); c.moveTo(s * 4.4, -5.4); c.bezierCurveTo(s * 4.4 + 2.4 + sw, -7.6, s * 4.4 - 2.4 - sw, -9.2, s * 4.4 + sw, -12); c.stroke(); }
      c.fillStyle = "#2A2A32"; c.fillRect(-12.2, -2.6, 3.4, 3); c.fillRect(8.8, -2.6, 3.4, 3);
      c.fillStyle = "#3B3B46"; c.beginPath(); c.moveTo(-9.8, -2.4); c.lineTo(9.8, -2.4); c.quadraticCurveTo(9.8, 8.2, 0, 8.8); c.quadraticCurveTo(-9.8, 8.2, -9.8, -2.4); c.closePath(); c.fill();
      c.fillStyle = "rgba(255,255,255,.14)"; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(-7.6, 5.4, -3.4, 7); c.lineTo(-4.6, 0); c.closePath(); c.fill();
      el(0, -2.4, 10.2, 3.6, 0, "#C9CED6"); el(0, -2.4, 8.8, 2.9, 0, "#D93A24"); el(-3.4, -2.6, 3.6, 1.7, 0, "#F3A04A");
      cir(-5, -2.6, 1.1, "#8E1B10"); cir(3.4, -1.7, 1, "#8E1B10"); c.fillStyle = "#FFF7E0"; c.fillRect(1, -3.6, 2.2, 1.7); c.fillStyle = "#6CC04A"; c.fillRect(-1.4, -1.2, 2.4, 1);
    } else if (kind === "temple") {
      c.fillStyle = "#BDB4A0"; c.fillRect(-9.4, 6.4, 18.8, 2.6);
      for (var k = 0; k < 3; k++) {
        var y0 = 6.4 - k * 5.6, w = 9.6 - k * 2.5;
        c.fillStyle = "#EAD9B8"; c.fillRect(-w * .62, y0 - 3.6, w * 1.24, 3.6); c.fillStyle = "#8A3A12"; c.fillRect(-1, y0 - 3, 2, 3);
        c.fillStyle = "#C8402A"; c.beginPath(); c.moveTo(-w - 2.2, y0 - 3.4); c.quadraticCurveTo(-w * .6, y0 - 4.4, -w * .5, y0 - 7); c.lineTo(w * .5, y0 - 7); c.quadraticCurveTo(w * .6, y0 - 4.4, w + 2.2, y0 - 3.4); c.closePath(); c.fill();
        c.strokeStyle = "#E3A92F"; c.lineWidth = 1; c.beginPath(); c.moveTo(-w - 2.2, y0 - 3.4); c.quadraticCurveTo(w * 0, y0 - 2.4, w + 2.2, y0 - 3.4); c.stroke();
      }
      c.strokeStyle = "#E3A92F"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, -11.4); c.lineTo(0, -15); c.stroke(); cir(0, -15.4, 1, "#E3A92F");
    } else if (kind === "nature") {
      cir(6, -6.4, 2.8, "#FFD23F");
      c.fillStyle = "#6FA7A0"; c.beginPath(); c.moveTo(-11, 8); c.lineTo(-3, -7.4); c.lineTo(6, 8); c.closePath(); c.fill();
      c.fillStyle = "#fff"; c.beginPath(); c.moveTo(-3, -7.4); c.lineTo(-5.6, -2.6); c.lineTo(-3.6, -3.6); c.lineTo(-2.2, -2); c.lineTo(-.4, -3.4); c.closePath(); c.fill();
      c.fillStyle = "#4F8A57"; c.beginPath(); c.moveTo(-3, 8); c.lineTo(4.6, -3); c.lineTo(11.6, 8); c.closePath(); c.fill();
      c.fillStyle = "#3C7046"; c.beginPath(); c.moveTo(4.6, -3); c.lineTo(11.6, 8); c.lineTo(5.4, 8); c.closePath(); c.fill();
      c.strokeStyle = "#7FB35B"; c.lineWidth = 1.7; c.beginPath(); c.moveTo(-8.4, 8); c.lineTo(-8.4, -1); c.moveTo(-6, 8); c.lineTo(-6, 1.4); c.stroke(); c.strokeStyle = "#4F8A2E"; c.lineWidth = .9; [-4, 1.6].forEach(function (yy) { c.beginPath(); c.moveTo(-9.4, yy + 5.4); c.lineTo(-7.4, yy + 5.4); c.stroke(); });
    } else if (kind === "market") {
      c.strokeStyle = "#8A5A12"; c.lineWidth = 1.1; c.beginPath(); c.moveTo(0, -12.4); c.lineTo(0, -8.6); c.stroke();
      c.fillStyle = "#E3A92F"; c.fillRect(-3.6, -8.8, 7.2, 2.2);
      var lg = c.createLinearGradient(-8, 0, 8, 0); lg.addColorStop(0, "#F0553A"); lg.addColorStop(.6, "#D9362B"); lg.addColorStop(1, "#A82418"); c.fillStyle = lg; c.beginPath(); c.ellipse(0, -.4, 8.4, 7.6, 0, 0, 7); c.fill();
      c.strokeStyle = "rgba(255,210,140,.55)"; c.lineWidth = .9; c.beginPath(); c.ellipse(0, -.4, 4.4, 7.4, 0, 0, 7); c.stroke(); c.beginPath(); c.ellipse(0, -.4, 8.2, 3, 0, 0, 7); c.stroke();
      c.fillStyle = "#E3A92F"; c.fillRect(-3.6, 6.6, 7.2, 2.2); c.strokeStyle = "#E3A92F"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 8.8); c.lineTo(0, 12.2); c.moveTo(-1.8, 12.4); c.lineTo(0, 9.6); c.lineTo(1.8, 12.4); c.stroke(); cir(0, -.4, 2, "#F5CD7A");
    } else if (kind === "cafe") {
      el(0, 8, 10.4, 2.6, 0, "#E4DCCB"); c.strokeStyle = "rgba(150,150,165,.8)"; c.lineWidth = 1.2; for (var q = -1; q <= 1; q += 2) { var sv = Math.sin(t * 3 + q) * 1; c.beginPath(); c.moveTo(q * 2.6, -4.6); c.bezierCurveTo(q * 2.6 + 2 + sv, -7, q * 2.6 - 2 - sv, -8.4, q * 2.6 + sv, -11.4); c.stroke(); }
      c.strokeStyle = "#fff"; c.lineWidth = 2.8; c.beginPath(); c.arc(7.4, 2.4, 3.2, -1.35, 1.35); c.stroke(); c.strokeStyle = "#C9BFA8"; c.lineWidth = .8; c.beginPath(); c.arc(7.4, 2.4, 4.4, -1.2, 1.2); c.stroke();
      c.fillStyle = "#FFFFFF"; c.beginPath(); c.moveTo(-7, -2.8); c.lineTo(7, -2.8); c.quadraticCurveTo(6.6, 8, 0, 8); c.quadraticCurveTo(-6.6, 8, -7, -2.8); c.closePath(); c.fill(); c.strokeStyle = "#C9BFA8"; c.lineWidth = .9; c.stroke();
      el(0, -2.8, 7, 2, 0, "#7A4A2A"); el(-1.6, -3.2, 3, .8, 0, "#A8744A"); c.fillStyle = "#E4572E"; c.beginPath(); c.arc(-1.2, 2.6, 1.4, Math.PI, 0); c.arc(1.2, 2.6, 1.4, Math.PI, 0); c.lineTo(0, 5.6); c.closePath(); c.fill();
    } else if (kind === "eat") {
      c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-3, -5); c.quadraticCurveTo(-1.4, -7.6, -3, -10); c.moveTo(1.4, -5); c.quadraticCurveTo(3, -7.6, 1.4, -10); c.stroke();
      c.strokeStyle = "#8A5A33"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(2.4, -3.4); c.lineTo(9, -12); c.moveTo(5, -3.4); c.lineTo(11, -10.4); c.stroke();
      c.fillStyle = "#E4572E"; c.beginPath(); c.moveTo(-10.4, -1.4); c.lineTo(10.4, -1.4); c.quadraticCurveTo(9.2, 9, 0, 9.4); c.quadraticCurveTo(-9.2, 9, -10.4, -1.4); c.closePath(); c.fill(); c.fillStyle = "#F5CD7A"; c.fillRect(-9.8, 2.2, 19.6, 1.6);
      el(0, -1.4, 10, 3, 0, "#F5D78A"); c.strokeStyle = "#D9A94E"; c.lineWidth = .8; c.beginPath(); c.moveTo(-7, -1.8); c.quadraticCurveTo(-4, -3.4, -1, -1.6); c.quadraticCurveTo(2, -.2, 6, -2.4); c.stroke();
      cir(-3.6, -2.4, 2.3, "#fff"); cir(-3.6, -2.4, 1.1, "#F2A641"); c.fillStyle = "#6CC04A"; c.fillRect(3, -3.6, 3.2, 1.2);
    } else {   // photo: กล้อง
      c.fillStyle = "#3A3F4A"; rrect(c, -10, -4.6, 20, 13.4, 2.8); c.fill(); rrect(c, -3.8, -8, 7.6, 4, 1.2); c.fill();
      c.fillStyle = "#E4572E"; c.fillRect(-10, -1.4, 20, 1.9); c.fillStyle = "#F5CD7A"; rrect(c, 5.6, -6.8, 3.6, 2.4, .8); c.fill();
      cir(0, 3, 5.4, "#C9CED6"); cir(0, 3, 4.2, "#242A36"); cir(0, 3, 2.6, "#4F9ED6"); cir(-1.1, 1.9, .8, "#fff");
    }
    c.restore();
  }
  var LMEYE = { panda: [3.9, -.6, 1.9], hotpot: [3.4, 3.2, 2], temple: [2.4, -2.2, 1.7], nature: [3.4, 1.6, 1.8], market: [3.2, -1, 2], cafe: [3, 2, 1.9], photo: [2.6, 3, 1.4], eat: [3.4, 3.8, 2] };
  /* หน้าโหดของมอนสเตอร์ประจำด่าน (ฉากต่อสู้): ตาโตขมวดคิ้ว · mood "ko" = ตาเป็นกากบาท */
  function bossFace(c, kind, mood) {
    var e = LMEYE[kind] || LMEYE.photo, dx = e[0], y = e[1], r = e[2];
    c.save(); c.lineCap = "round";
    [-1, 1].forEach(function (s) {
      var x = s * dx;
      if (mood === "ko") { c.strokeStyle = "#23232B"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 1.3, y - 1.3); c.lineTo(x + 1.3, y + 1.3); c.moveTo(x + 1.3, y - 1.3); c.lineTo(x - 1.3, y + 1.3); c.stroke(); return; }
      if (kind !== "panda") { c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = "rgba(0,0,0,.35)"; c.lineWidth = .6; c.stroke(); c.fillStyle = "#23232B"; c.beginPath(); c.arc(x - s * .3, y + .3, r * .5, 0, 7); c.fill(); }
      c.strokeStyle = "#23232B"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + s * r * 1.15, y - r * 1.9); c.lineTo(x - s * r * .9, y - r * 1.1); c.stroke();
    });
    c.restore();
  }

  /* ===== อินโฟกราฟิกสรุปทริป 16:9 (1920x1080 · Canvas ล้วน · ไม่มีข้อมูลส่วนตัว: ไม่มีชื่อผู้ใช้/ที่พัก/เที่ยวบิน/พิกัด) ===== */
  function tripRows(n) { return n <= 5 ? 1 : n <= 12 ? 2 : n <= 21 ? 3 : n <= 32 ? 4 : 5; }
  function paintTrip(c, I) {
    var W = 1920, H = 1080, all = I.stops || [], n = Math.min(60, all.length), extra = all.length - n, en = typeof LANG !== "undefined" && LANG === "en";
    var bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#1B2A4A"); bg.addColorStop(.55, "#2E2250"); bg.addColorStop(1, "#4A2244"); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var gl = c.createRadialGradient(W * .88, 80, 10, W * .88, 80, 700); gl.addColorStop(0, "rgba(245,205,122,.3)"); gl.addColorStop(1, "rgba(245,205,122,0)"); c.fillStyle = gl; c.fillRect(0, 0, W, 760);
    for (var s = 0; s < 60; s++) { c.fillStyle = "rgba(255,244,214," + (.2 + (s % 5) * .08) + ")"; c.fillRect((s * 331) % W, 8 + (s * 97) % 150, 3, 3); }
    // หัว: โลโก้ + ชื่อ + ชิปสถิติ
    c.fillStyle = "#F5CD7A"; c.beginPath(); c.arc(100, 80, 44, 0, 7); c.fill(); c.fillStyle = "#1B2A4A"; c.beginPath(); c.arc(100, 80, 35, 0, 7); c.fill();
    c.fillStyle = "#D9452E"; c.beginPath(); c.moveTo(100, 48); c.lineTo(89, 83); c.lineTo(111, 83); c.closePath(); c.fill(); c.fillStyle = "#F4EBDD"; c.beginPath(); c.moveTo(100, 112); c.lineTo(89, 77); c.lineTo(111, 77); c.closePath(); c.fill();
    c.textBaseline = "middle"; c.textAlign = "left"; c.fillStyle = "#fff"; c.font = "800 60px " + CFONT; c.fillText("Wanla", 164, 74);
    c.fillStyle = "#F5CD7A"; c.font = "800 64px " + CFONT; c.fillText(tx("สรุปการเดินทาง"), 470, 74);
    var chips = [(I.dn + "/" + I.tot) + " " + (en ? "stages" : "ด่าน"), I.days + " " + (en ? "days" : "วัน"), "Lv." + I.lv + " " + I.rank, I.xp + " EXP"], cx = 60;
    c.font = "700 32px " + CFONT;
    chips.forEach(function (t) { var w = c.measureText(t).width + 44; c.fillStyle = "rgba(255,255,255,.14)"; rrect(c, cx, 134, w, 52, 26); c.fill(); c.strokeStyle = "rgba(245,205,122,.7)"; c.lineWidth = 2; c.stroke(); c.fillStyle = "#fff"; c.fillText(t, cx + 22, 161); cx += w + 16; });
    if (I.complete) { c.save(); c.translate(W - 300, 100); c.rotate(-.1); var tt = en ? "TRIP COMPLETE!" : "ครบทุกด่าน!", tw; c.font = "900 50px " + CFONT; c.textAlign = "center"; tw = c.measureText(tt).width + 56; c.fillStyle = "rgba(255,255,255,.92)"; rrect(c, -tw / 2, -38, tw, 76, 16); c.fill(); c.strokeStyle = "#D9362B"; c.lineWidth = 6; c.stroke(); c.fillStyle = "#D9362B"; c.fillText(tt, 0, 3); c.restore(); }
    // ตารางการ์ดสถานที่ (วนงูตามลำดับเที่ยว)
    var rows = tripRows(n), cols = Math.max(1, Math.ceil(n / rows)), gap = 24, areaY = 214, areaH = 716;
    var cw = Math.min(460, (1800 - gap * (cols - 1)) / cols), ch = Math.min(340, (areaH - gap * (rows - 1)) / rows), gw = cols * cw + (cols - 1) * gap, gh = rows * ch + (rows - 1) * gap, x0 = (W - gw) / 2, y0 = areaY + (areaH - gh) / 2;
    var pos = []; for (var i = 0; i < n; i++) { var r = Math.floor(i / cols), cc0 = i % cols, cc = r % 2 ? cols - 1 - cc0 : cc0; pos.push({ x: x0 + cc * (cw + gap), y: y0 + r * (ch + gap) }); }
    if (n > 1) { c.strokeStyle = "rgba(245,205,122,.85)"; c.lineWidth = 8; c.setLineDash([2, 18]); c.lineCap = "round"; c.beginPath(); pos.forEach(function (p, k) { if (k) c.lineTo(p.x + cw / 2, p.y + ch / 2); else c.moveTo(p.x + cw / 2, p.y + ch / 2); }); c.stroke(); c.setLineDash([]); }
    var big = cw >= 190 && ch >= 150, nameH = big ? Math.min(78, ch * .3) : 0, fs = cw >= 300 ? 30 : 22;
    all.slice(0, n).forEach(function (st, k) {
      var p = pos[k], hue = LMHUE[st.kind] || LMHUE.photo, ph = ch - nameH;
      c.save(); rrect(c, p.x, p.y, cw, ch, 22); c.clip();
      var gg = c.createLinearGradient(0, p.y, 0, p.y + ph); gg.addColorStop(0, hue[0]); gg.addColorStop(1, hue[1]); c.fillStyle = gg; c.fillRect(p.x, p.y, cw, ph);
      var im = st.photo;
      if (im && (im.naturalWidth || im.width)) { var iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, kk = Math.max(cw / iw, ph / ih); c.drawImage(im, p.x + (cw - iw * kk) / 2, p.y + (ph - ih * kk) / 2, iw * kk, ih * kk); }
      else { c.save(); c.translate(p.x + cw / 2, p.y + ph / 2 + 4); var ls = Math.min(cw, ph) / 26; c.scale(ls, ls); drawLM(c, st.kind); c.restore(); }
      if (nameH) { c.fillStyle = "rgba(255,255,255,.96)"; c.fillRect(p.x, p.y + ph, cw, nameH); c.fillStyle = "#2A1C12"; c.font = "700 " + fs + "px " + CFONT; c.textAlign = "left"; c.textBaseline = "middle"; var ln = wrapLines(c, st.name, cw - 24, nameH > 60 ? 2 : 1); ln.forEach(function (t, q) { c.fillText(t, p.x + 14, p.y + ph + nameH / 2 + (q - (ln.length - 1) / 2) * (fs + 4)); }); }
      if (!st.done) { c.fillStyle = "rgba(20,24,40,.5)"; c.fillRect(p.x, p.y, cw, ph); }
      c.restore();
      c.strokeStyle = st.done ? "#F5CD7A" : "rgba(255,255,255,.4)"; c.lineWidth = st.done ? 5 : 3; if (!st.done) c.setLineDash([10, 8]); rrect(c, p.x, p.y, cw, ch, 22); c.stroke(); c.setLineDash([]);
      var br = Math.max(13, Math.min(24, cw * .1)); c.fillStyle = "#fff"; c.beginPath(); c.arc(p.x + br + 8, p.y + br + 8, br, 0, 7); c.fill(); c.strokeStyle = "#C43E0C"; c.lineWidth = 3; c.stroke(); c.fillStyle = "#3A2412"; c.font = "800 " + Math.round(br * 1.1) + "px " + CFONT; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(st.no), p.x + br + 8, p.y + br + 9);
      if (cw >= 120) { var dt = "D" + st.day, dw = Math.max(40, br * 2.2); c.font = "800 " + Math.round(br * .95) + "px " + CFONT; dw = c.measureText(dt).width + 18; c.fillStyle = "#C43E0C"; rrect(c, p.x + cw - dw - 8, p.y + 8, dw, br * 1.5, br * .75); c.fill(); c.fillStyle = "#fff"; c.fillText(dt, p.x + cw - dw / 2 - 8, p.y + 8 + br * .78); }
      if (st.done) { var tr = Math.max(11, br * .75), tx0 = p.x + cw - tr - 10, ty0 = p.y + ph - tr - 10; c.fillStyle = "#3FA34D"; c.beginPath(); c.arc(tx0, ty0, tr, 0, 7); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 4; c.lineCap = "round"; c.lineJoin = "round"; c.beginPath(); c.moveTo(tx0 - tr * .45, ty0); c.lineTo(tx0 - tr * .1, ty0 + tr * .38); c.lineTo(tx0 + tr * .5, ty0 - tr * .35); c.stroke(); }
    });
    if (extra > 0) { c.fillStyle = "#F5CD7A"; c.font = "700 30px " + CFONT; c.textAlign = "right"; c.textBaseline = "middle"; c.fillText("+" + extra, W - 60, areaY + areaH + 6); }
    // ท้าย: แถบความคืบหน้า + แบรนด์
    var py = 978; c.fillStyle = "rgba(255,255,255,.2)"; rrect(c, 60, py, 780, 34, 17); c.fill(); var fr = I.tot ? I.dn / I.tot : 0; if (fr > 0) { var pg = c.createLinearGradient(60, 0, 840, 0); pg.addColorStop(0, "#F07A45"); pg.addColorStop(1, "#F5CD7A"); c.fillStyle = pg; rrect(c, 60, py, Math.max(34, 780 * fr), 34, 17); c.fill(); }
    c.fillStyle = "#fff"; c.font = "600 30px " + CFONT; c.textAlign = "left"; c.textBaseline = "middle"; var ptx = tx("เช็กอินแล้ว") + " " + I.dn + "/" + I.tot; c.fillText(ptx, 870, py + 18);
    var pw1 = c.measureText(ptx).width, bt = tx("ลุยเที่ยวแบบเกมกับ Wanla"), bsz = 30, room = W - 60 - (870 + pw1 + 50);   // แบรนด์ต้องมีช่องว่าง >= 50px จากข้อความความคืบหน้า (EN ยาวกว่า TH)
    c.textAlign = "right"; c.fillStyle = "rgba(255,255,255,.75)"; c.font = "600 " + bsz + "px " + CFONT; while (bsz > 18 && c.measureText(bt).width > room) { bsz -= 2; c.font = "600 " + bsz + "px " + CFONT; }
    c.fillText(bt, W - 60, py + 18);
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

  /* รูปถ่ายประจำด่าน: เก็บแยกคีย์ เป็น JPEG data URL ที่ย่อแล้วเท่านั้น */
  function okPhoto(v) { return typeof v === "string" && v.length < PHARD && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(v); }
  function sanePhotos(o) { var r = {}; if (o && typeof o === "object" && !Array.isArray(o)) Object.keys(o).forEach(function (k) { if (okPhoto(o[k])) r[k] = o[k]; }); return r; }

  /* ===== โพสต์เช็กอินฉบับร่างสำหรับคอมมูนิตี้ (เก็บในเครื่อง · ไม่ส่งออกเครือข่าย) ===== */
  var clip = function (v, n) { return Array.from(String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim()).slice(0, n).join(""); };
  function cleanCaption(t) {
    var had = false, s = String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
    s = s.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, function () { had = true; return "…"; })
      .replace(/(?:https?:\/\/|www\.)\S+/gi, function () { had = true; return "…"; })
      .replace(/\+?\d[\d\s().-]{5,}\d/g, function (m) { if (m.replace(/\D/g, "").length >= 7) { had = true; return "…"; } return m; });
    return { text: Array.from(s).slice(0, CAPMAX).join(""), cleaned: had };
  }
  var pad2 = function (n) { return (n < 10 ? "0" : "") + n; };
  /* โครงสร้างโพสต์มาตรฐาน — ฟิลด์เหล่านี้เท่านั้นที่ส่งต่อหลังบ้านได้ (ไม่มีชื่อผู้ใช้/อีเมล/พิกัด/ชื่อทริป) */
  function toPost(a) {
    a = a || {}; var now = fin(a.now) ? a.now : Date.now(), d = new Date(now), hide = a.hideExactTime !== false;
    return {
      kind: "quest_checkin", spotName: clip(a.spotName, 80), city: clip(a.city, 40),
      lv: Math.max(1, Math.min(999, Math.floor(+a.lv || 1))), xp: Math.max(0, Math.min(1000000, Math.floor(+a.xp || 0))),
      caption: cleanCaption(a.caption).text, photoDataUrl: okPhoto(a.photoDataUrl) ? a.photoDataUrl : "", hideExactTime: hide,
      createdAt: hide ? d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + "T00:00:00.000Z" : d.toISOString()
    };
  }
  function okPost(p) {
    return !!p && typeof p === "object" && p.kind === "quest_checkin" && typeof p.spotName === "string" && p.spotName.length <= 80 && typeof p.city === "string" && p.city.length <= 40 && fin(p.lv) && fin(p.xp) &&
      typeof p.caption === "string" && p.caption.length <= CAPMAX * 2 && typeof p.photoDataUrl === "string" && (p.photoDataUrl === "" || okPhoto(p.photoDataUrl)) && typeof p.hideExactTime === "boolean" && typeof p.createdAt === "string" && /^\d{4}-\d\d-\d\dT[\d:.]{8,12}Z$/.test(p.createdAt);
  }
  function saneDrafts(raw) {
    var r = []; if (!Array.isArray(raw)) return r;
    raw.forEach(function (e) { if (r.length < 20 && e && typeof e === "object" && /^[a-z0-9]{3,24}$/.test(String(e.id)) && typeof e.k === "string" && e.k.length < 240 && okPost(e.post)) { var p = e.post; r.push({ id: e.id, k: e.k, rid: /^[0-9a-f-]{36}$/.test(String(e.rid)) ? e.rid : "", rp: /^[0-9a-f-]{36}\/[0-9a-f]{32}\.jpg$/.test(String(e.rp)) ? e.rp : "", post: { kind: p.kind, spotName: p.spotName, city: p.city, lv: p.lv, xp: p.xp, caption: p.caption, photoDataUrl: p.photoDataUrl, hideExactTime: p.hideExactTime, createdAt: p.createdAt } }); } });
    return r;
  }
  /* ===== จบส่วนโพสต์ (แกนกลาง) ===== */

  var MISSION = { see: "ถ่ายรูปมุมที่ชอบ 1 ใบ", eat: "สั่งเมนูเด็ดของร้าน 1 อย่าง", shop: "หาของฝากที่ถูกใจ 1 ชิ้น", cafe: "จิบเครื่องดื่มพักเหนื่อยสักแก้ว" };
  var TAGNAME = { see: "เที่ยว", eat: "กิน", shop: "ช้อป", cafe: "คาเฟ่" };
  var missionOf = function (p) { return MISSION[p && p.tag] || "เดินสำรวจรอบๆ จุดนี้สักรอบ"; };
  var isStop = function (p) { return !!p && (!p.kind || p.kind === "stop") && (validLL(p) || (p.ll == null && !!(p.name || p.zh))); };   // ไม่มีพิกัดเลยแต่มีชื่อ = เป็นด่านได้ (วางใกล้จุดข้างเคียง) · พิกัดเสีย (NaN) = ข้าม

  var tx = function (s) { return typeof tl === "function" ? tl(s) : s; };
  var CARD_W = 1080, CARD_H = 1920, CFONT = "Kanit, system-ui, sans-serif";
  G.Q2DCORE = { trail: trail, geoTrail: geoTrail, iconOf: iconOf, drawLM: drawLM, bossFace: bossFace, paintTrip: function (c, I) { paintTrip(c, I); }, tripRows: tripRows, paintCard: function (c, I, scn, photo) { paintCard(c, I, scn, photo); }, okPhoto: okPhoto, sanePhotos: sanePhotos, PKEY: PKEY, cleanCaption: cleanCaption, toPost: toPost, okPost: okPost, saneDrafts: saneDrafts, paintPost: function (c, P, photo) { paintPost(c, P, photo); }, POSTKEY: POSTKEY, layout: layout, route: route, rng: rng, esc: escH, emptyStore: emptyStore, sane: sane, stopKey: stopKey, dayKey: dayKey, xpOf: xpOf, levelOf: levelOf, titleOf: titleOf, checkin: checkin, resetDay: resetDay, missionOf: missionOf, isStop: isStop, XP_STOP: XP_STOP, XP_DAY: XP_DAY, XP_LV: XP_LV, KEY: KEY };

  if (typeof document === "undefined") return;   // เทสต์แบบไม่มีหน้าจอหยุดแค่นี้

  /* ---------- หน้าจอ ---------- */
  var esc = escH;
  var Q = { open: false, day: 0, sel: 0, store: emptyStore(), stops: [], pins: [], spawn: { x: 0, y: 0 }, w: 0, h: 0, wh: 0, cam: { y: 0 }, look: null, mm: null, bt: null, arrive: -1, tripUrl: "", tripBlob: null, ch: { x: 0, y: 0, face: 1, walk: 0, dir: "d", hd: -.8, ph: 0, h: 0 }, prints: [], dust: [], jump: 0, river: null, bridgeX: [], lamps: [], compass: null, stepAcc: 0, spins: [], hint: 0, drag: null, path: [], held: {}, until: {}, parts: [], floats: [], scene: null, sceneKey: "", raf: 0, last: 0, resetAt: 0, msg: "", stamp: null, lastDone: -1, cardBlob: null, cardUrl: "", cardInfo: null, photos: {}, pimg: {}, posts: [] };
  var CV, CX, DPR = 1, SPEED = 150;

  function loadStore() { try { Q.store = sane(JSON.parse(localStorage.getItem(KEY) || "null")); } catch (e) { Q.store = emptyStore(); } }
  function loadPhotos() { try { Q.photos = sanePhotos(JSON.parse(localStorage.getItem(PKEY) || "null")); } catch (e) { Q.photos = {}; } Q.pimg = {}; Object.keys(Q.photos).forEach(function (k) { decodePhoto(k); }); }
  function savePhotos() { try { localStorage.setItem(PKEY, JSON.stringify(Q.photos)); return true; } catch (e) { return false; } }
  function decodePhoto(k) { var u = Q.photos[k]; if (!u) return null; var c = Q.pimg[k]; if (c && c.src === u) return c; var im = document.createElement("img"); im.onload = function () { if (Q.open && root) syncUI(); }; im.src = u; Q.pimg[k] = im; return im; }
  function photoOf(i) { var st = Q.stops[i]; if (!st) return null; var k = keyOfStop(st.p), im = Q.photos[k] ? decodePhoto(k) : null; return im && im.complete && im.naturalWidth ? im : null; }
  function shrinkPhoto(file, cb) {
    var u; try { u = URL.createObjectURL(file); } catch (e) { cb(null); return; }
    var im = document.createElement("img");
    im.onload = function () {
      var out = null; try {
        var w = im.naturalWidth, h = im.naturalHeight, mx = [640, 480], q = [.78, .6];
        if (w && h) for (var n = 0; n < 2 && !out; n++) {
          var k = Math.min(1, mx[n] / Math.max(w, h)), cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
          var c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height);
          var d = cv.toDataURL("image/jpeg", q[n]); if (okPhoto(d) && (d.length <= PMAX || n === 1)) out = d;
        }
      } catch (e) { out = null; }
      URL.revokeObjectURL(u); cb(out);
    };
    im.onerror = function () { URL.revokeObjectURL(u); cb(null); };
    im.src = u;
  }
  function attachPhoto(file) {
    var s = Q.stops[Q.sel]; if (!s) { say(tx("ยังไม่มีด่านให้ลุย")); return; }
    if (!file || !/^image\//.test(file.type || "")) { say(tx("ไฟล์นี้ไม่ใช่รูปภาพ")); return; }
    var k = keyOfStop(s.p);
    shrinkPhoto(file, function (d) {
      if (!d) { say(tx("ใช้รูปนี้ไม่ได้ ลองรูปอื่น")); return; }
      var prev = Q.photos[k], ks = Object.keys(Q.photos); if (!prev && ks.length >= 40) { delete Q.photos[ks[0]]; delete Q.pimg[ks[0]]; }
      Q.photos[k] = d; delete Q.pimg[k];
      if (!savePhotos()) { if (prev) Q.photos[k] = prev; else delete Q.photos[k]; delete Q.pimg[k]; say(tx("พื้นที่เก็บในเครื่องเต็ม รูปนี้จึงไม่ได้บันทึก")); }
      else say(tx("แนบรูปแล้ว"));
      decodePhoto(k); syncUI();
    });
  }
  function removePhoto() { var s = Q.stops[Q.sel]; if (!s) return; var k = keyOfStop(s.p); if (!Q.photos[k]) return; delete Q.photos[k]; delete Q.pimg[k]; savePhotos(); say(tx("ลบรูปแล้ว")); syncUI(); }
  function saveStore() { try { localStorage.setItem(KEY, JSON.stringify(Q.store)); } catch (e) { } }
  var tripId = function () { try { var t = typeof activeTrip === "function" ? activeTrip() : null; return t && t.id || "t"; } catch (e) { return "t"; } };
  var curDay = function () { return typeof S !== "undefined" && S.days ? S.days[Q.day] : null; };
  var keyOfStop = function (p) { for (var i = 0; i < Q.stops.length; i++) if (Q.stops[i].p === p) return Q.stops[i].key; return stopKey(tripId(), curDay(), p); };
  var dayKeysOf = function (di) { return Q.stops.filter(function (s) { return s.di === di; }).map(function (s) { return s.key; }); };
  var isDone = function (i) { return !!Q.stops[i] && !!Q.store.done[keyOfStop(Q.stops[i].p)]; };
  var doneCount = function () { var n = 0; for (var i = 0; i < Q.stops.length; i++) if (isDone(i)) n++; return n; };
  var reduced = function () { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  function buildStops() {
    var out = [], tid = tripId(); Q.stops = out; if (typeof S === "undefined" || !S.days) return;
    S.days.forEach(function (day, di) {
      var seq = []; try { seq = typeof sequence === "function" ? sequence(day) : day.points; } catch (e) { seq = day.points || []; }
      var TL = []; try { TL = typeof dayTimeline === "function" ? dayTimeline(day, di) : []; } catch (e) { TL = []; }
      seq.forEach(function (p, i) { if (isStop(p)) out.push({ p: p, t: TL[i] || null, di: di, day: day, key: stopKey(tid, day, p), dkey: dayKey(tid, day) }); });
    });
  }
  var stopName = function (p) {
    var nm = String(p && (p.name || p.zh) || "");
    if (typeof LANG !== "undefined" && LANG === "en") { try { var en = typeof enName === "function" ? enName(p) : ""; nm = en || tx(nm); } catch (e) { nm = tx(nm); } }
    return nm;
  };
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
  /* ----- ชุดสีฉากผจญภัย (ทั้งหมดวาดบน Canvas ไม่ใช้รูป) ----- */
  var AD = {
    light: { river: "#8EC5D6", riverHi: "#D9F0F6", bank: "#D8C9A3", mount: ["#BFCDB6", "#A9BDA2"], snow: "#F6F8F3", wood: "#9B6B3F", woodD: "#6E4A2A", stone: "#CFC4AA", red: "#C8402A", gold: "#E3A92F", bamboo: "#7FB35B", bambooD: "#5E9443", pine: "#4F8A57", trail: "#D2572B", cloud: "#FFFFFF" },
    dark: { river: "#27485A", riverHi: "#5E93AA", bank: "#17120E", mount: ["#2A3640", "#34444E"], snow: "#5C7080", wood: "#7A5230", woodD: "#47301B", stone: "#5E5042", red: "#C8402A", gold: "#F5CD7A", bamboo: "#3F6B3A", bambooD: "#2C4F2A", pine: "#2F5A3A", trail: "#F0925F", cloud: "#8FA3B5" }
  };
  function lampGlow(x, px, py, r, a) {
    var g = x.createRadialGradient(px, py, 1, px, py, r); g.addColorStop(0, "rgba(255,196,102," + a + ")"); g.addColorStop(1, "rgba(255,196,102,0)");
    x.save(); x.globalCompositeOperation = "lighter"; x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.restore();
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
    CX.globalAlpha = Math.max(0, al); CX.translate(W / 2, Q.cam.y + H * .64); CX.rotate(-.2); CX.scale(sc, sc);
    CX.font = "900 30px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; var tw = CX.measureText("CHECKED IN").width + 28;
    CX.fillStyle = "rgba(255,255,255,.78)"; rrect(CX, -tw / 2, -26, tw, 52, 10); CX.fill(); CX.strokeStyle = "#D9362B"; CX.lineWidth = 4; CX.stroke(); CX.lineWidth = 1.5; rrect(CX, -tw / 2 + 5, -21, tw - 10, 42, 7); CX.stroke();
    CX.fillStyle = "#D9362B"; CX.fillText("CHECKED IN", 0, 2);
    CX.restore();
  }
  function pinColor(i) { return TAGC[Q.stops[i].p.tag] || "#7A6A5A"; }
  /* ======================= ฉาก 2D / 2.5D มองเฉียงจากด้านบน แบบเกม RPG เก็บเลเวล (วาดบน Canvas ล้วน ไม่ใช้รูป/เน็ต) =======================
     พื้นเมือง (หญ้า แม่น้ำ ถนนปูหิน ลานหิน) วาดเก็บไว้ครั้งเดียวต่อวัน/ขนาด/โหมดสี · สิ่งก่อสร้าง ต้นไม้ ตัวละคร เรียงตามแกน y (ใกล้หน้าจอวาดทีหลัง) */
  var FD = false, FT = 0, STILL = false, BS = 2;
  var hexv = function (h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; };
  function shade(h, a) { var v = hexv(h), t = a > 0 ? 255 : 0, k = Math.abs(a); return "rgb(" + v.map(function (n) { return Math.round(n + (t - n) * k); }).join(",") + ")"; }
  var PD = function (l, d) { return FD ? d : l; };
  var HUD_TOP = 62, PIN_TOP = 84;
  function hit(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function spr(w, h, fn) { var c = document.createElement("canvas"); c.width = Math.ceil(w * BS); c.height = Math.ceil(h * BS); var x = c.getContext("2d"); x.scale(BS, BS); x.translate(w / 2, h - 4); fn(x); return { cv: c, w: w, h: h }; }
  function ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); }
  function blob(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }

  /* ----- ตัวสร้างสไปรต์ (จุดศูนย์กลางล่างของภาพ = จุดยืนบนพื้น) ----- */
  function drawHouse(c, w, bh, rh, wall, roof, rnd, flat) {
    var l = -w / 2, r = w / 2, g = c.createLinearGradient(l, 0, r, 0); g.addColorStop(0, shade(wall, .16)); g.addColorStop(.6, wall); g.addColorStop(1, shade(wall, -.24));
    c.fillStyle = g; c.fillRect(l, -bh, w, bh);
    c.fillStyle = PD("#9A8F7C", "#4A4238"); c.fillRect(l, -7, w, 7); c.fillStyle = "rgba(0,0,0,.18)"; for (var k = 0; k < w; k += 8) c.fillRect(l + k, -7, 1, 7);
    c.fillStyle = PD("#6B4A2C", "#2E2018"); c.fillRect(l, -bh, 3, bh); c.fillRect(r - 3, -bh, 3, bh); c.fillRect(l, -bh * .52, w, 2.5);
    var nw = w > 44 ? 2 : 1, ww = 9, wy = -bh * .86;
    for (var i = 0; i < nw; i++) {
      var wx = nw === 1 ? -w * .22 : (i ? w * .26 : -w * .26) - ww / 2 + (nw === 1 ? 0 : 0);
      if (nw === 1) wx = -w * .3 - ww / 2 + 2;
      c.fillStyle = PD("#5B3C22", "#24180F"); c.fillRect(wx - 1.5, wy - 1.5, ww + 3, 13);
      var gl = c.createLinearGradient(wx, wy, wx + ww, wy + 10); if (FD) { gl.addColorStop(0, "#FFE29A"); gl.addColorStop(1, "#F2A641"); } else { gl.addColorStop(0, "#DDF1FA"); gl.addColorStop(1, "#8FC3DA"); }
      c.fillStyle = gl; c.fillRect(wx, wy, ww, 10); c.fillStyle = PD("#5B3C22", "#5C3D24"); c.fillRect(wx + ww / 2 - .6, wy, 1.2, 10); c.fillRect(wx, wy + 4.4, ww, 1.2);
      c.fillStyle = PD("#C85A3C", "#7A3A2A"); c.fillRect(wx - 2, wy + 11, ww + 4, 2.4);
      if (FD) { SC_WIN.push(wx + ww / 2, wy + 5); }
    }
    var dx = nw === 1 ? w * .2 : 0; c.fillStyle = PD("#5B3C22", "#2A1C12"); c.beginPath(); c.moveTo(dx - 6.5, 0); c.lineTo(dx - 6.5, -13); c.arc(dx, -13, 6.5, Math.PI, 0); c.lineTo(dx + 6.5, 0); c.closePath(); c.fill();
    c.fillStyle = PD("#8A5A33", "#4A3020"); c.beginPath(); c.moveTo(dx - 5, 0); c.lineTo(dx - 5, -13); c.arc(dx, -13, 5, Math.PI, 0); c.lineTo(dx + 5, 0); c.closePath(); c.fill(); blob(c, dx + 2.6, -6, .9, "#F3CF6B");
    var cxm = w * .24; c.fillStyle = PD("#8C8174", "#3C352E"); c.fillRect(cxm - 4, -bh - rh * .82 - 8, 8, 16); c.fillStyle = PD("#6D6459", "#2A2520"); c.fillRect(cxm - 5, -bh - rh * .82 - 10, 10, 3);
    var ap = [l - 6, -bh + 2, 0, -bh - rh, r + 6, -bh + 2];
    c.fillStyle = shade(roof, .1); c.beginPath(); c.moveTo(ap[0], ap[1]); c.lineTo(ap[2], ap[3]); c.lineTo(0, -bh + 2); c.closePath(); c.fill();
    c.fillStyle = shade(roof, -.2); c.beginPath(); c.moveTo(ap[2], ap[3]); c.lineTo(ap[4], ap[5]); c.lineTo(0, -bh + 2); c.closePath(); c.fill();
    c.save(); c.beginPath(); c.moveTo(ap[0], ap[1]); c.lineTo(ap[2], ap[3]); c.lineTo(ap[4], ap[5]); c.closePath(); c.clip();
    var rows = Math.max(3, Math.round(rh / 5)); c.strokeStyle = "rgba(0,0,0,.28)"; c.lineWidth = 1;
    for (var q = 1; q <= rows; q++) { var yy = -bh + 2 - q * rh / rows * .98; c.beginPath(); c.moveTo(l - 8, yy); c.lineTo(r + 8, yy); c.stroke(); for (var xx = l - 6 + (q % 2) * 3; xx < r + 6; xx += 6) { c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy + rh / rows); c.stroke(); } }
    c.restore();
    c.strokeStyle = shade(roof, .35); c.lineWidth = 1.4; c.beginPath(); c.moveTo(ap[0], ap[1]); c.lineTo(ap[2], ap[3]); c.stroke(); c.strokeStyle = shade(roof, -.4); c.beginPath(); c.moveTo(ap[2], ap[3]); c.lineTo(ap[4], ap[5]); c.stroke();
    c.fillStyle = "rgba(0,0,0,.28)"; c.fillRect(l - 6, -bh + 2, w + 12, 2.2);
  }
  function drawTower(c, w, bh, rh, wall, roof) {
    var l = -w / 2, r = w / 2, g = c.createLinearGradient(l, 0, r, 0); g.addColorStop(0, shade(wall, .22)); g.addColorStop(.55, wall); g.addColorStop(1, shade(wall, -.3));
    c.fillStyle = g; c.fillRect(l, -bh, w, bh); c.strokeStyle = "rgba(0,0,0,.2)"; c.lineWidth = 1; for (var y = -6; y > -bh; y -= 8) { c.beginPath(); c.moveTo(l, y); c.lineTo(r, y); c.stroke(); for (var x = l + 4 + (y % 16 ? 4 : 0); x < r; x += 8) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 8); c.stroke(); } }
    c.fillStyle = PD("#2D3E52", "#F2B452"); c.beginPath(); c.moveTo(-3, -bh * .62); c.lineTo(-3, -bh * .62 - 8); c.arc(0, -bh * .62 - 8, 3, Math.PI, 0); c.lineTo(3, -bh * .62); c.closePath(); c.fill(); if (FD) SC_WIN.push(0, -bh * .62 - 4);
    c.fillStyle = PD("#5B3C22", "#2A1C12"); c.beginPath(); c.moveTo(-5, 0); c.lineTo(-5, -10); c.arc(0, -10, 5, Math.PI, 0); c.lineTo(5, 0); c.closePath(); c.fill();
    c.fillStyle = shade(wall, -.12); c.fillRect(l - 3, -bh - 1, w + 6, 5); for (var b = l - 3; b < r + 3; b += 7) c.fillRect(b, -bh - 5, 4, 5);
    c.fillStyle = shade(roof, .08); c.beginPath(); c.moveTo(l - 5, -bh - 5); c.lineTo(0, -bh - rh); c.lineTo(0, -bh - 5); c.closePath(); c.fill();
    c.fillStyle = shade(roof, -.25); c.beginPath(); c.moveTo(r + 5, -bh - 5); c.lineTo(0, -bh - rh); c.lineTo(0, -bh - 5); c.closePath(); c.fill();
    c.strokeStyle = "#6E4A2A"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(0, -bh - rh); c.lineTo(0, -bh - rh - 15); c.stroke();
    c.fillStyle = "#D9362B"; c.beginPath(); c.moveTo(0, -bh - rh - 15); c.lineTo(11, -bh - rh - 11); c.lineTo(0, -bh - rh - 7); c.closePath(); c.fill();
  }
  function drawStall(c, col) {
    c.fillStyle = PD("#8A5A33", "#4A3020"); c.fillRect(-18, -12, 36, 12); c.fillStyle = PD("#B98050", "#6A4A30"); c.fillRect(-18, -14, 36, 4);
    blob(c, -9, -17, 3.4, "#E4572E"); blob(c, -2, -16.5, 3, "#F5CD7A"); blob(c, 5, -17, 3.4, "#7BC470"); blob(c, 11, -16, 2.6, "#E4572E");
    c.fillStyle = PD("#6E4A2A", "#3A2818"); c.fillRect(-19, -34, 2.4, 34); c.fillRect(16.6, -34, 2.4, 34);
    for (var i = 0; i < 6; i++) { c.fillStyle = i % 2 ? PD("#FFFDF6", "#C9BFA8") : col; c.beginPath(); c.moveTo(-22 + i * 7.4, -42); c.lineTo(-14.6 + i * 7.4, -42); c.lineTo(-13.6 + i * 7.4, -30); c.arc(-17.4 + i * 7.4, -30, 3.7, 0, Math.PI); c.lineTo(-22.4 + i * 7.4, -30); c.closePath(); c.fill(); }
    c.fillStyle = "rgba(0,0,0,.22)"; c.fillRect(-22, -33, 44, 2);
  }
  function drawFountain(c) {
    ell(c, 0, -4, 26, 12, PD("#8E877A", "#4B453C")); ell(c, 0, -7, 26, 12, PD("#CFC7B6", "#6E675C")); ell(c, 0, -8, 21, 9, PD("#7EC3DC", "#2A6080")); ell(c, -4, -9, 10, 3.4, "rgba(255,255,255,.35)");
    c.fillStyle = PD("#BDB5A4", "#5E574C"); c.fillRect(-3.5, -26, 7, 18); ell(c, 0, -26, 10, 4.4, PD("#D5CDBC", "#6E675C")); ell(c, 0, -27, 7.6, 3, PD("#8FD0E6", "#3A7898"));
    c.strokeStyle = PD("#E8F8FC", "#8CC6E0"); c.lineWidth = 1.6; c.lineCap = "round";
    [[-8, 7], [8, 7], [0, 12]].forEach(function (a) { c.beginPath(); c.moveTo(0, -30); c.quadraticCurveTo(a[0] * .7, -42 + a[1] * .3, a[0], -10 - a[1] * .2); c.stroke(); });
  }
  function drawLamp(c) {
    c.fillStyle = PD("#3C3A44", "#16141C"); c.fillRect(-1.2, -26, 2.4, 26); c.fillRect(-3.5, -3, 7, 3);
    c.fillStyle = PD("#3C3A44", "#16141C"); c.fillRect(-5, -34, 10, 3); c.beginPath(); c.moveTo(-5, -34); c.lineTo(0, -39); c.lineTo(5, -34); c.closePath(); c.fill();
    var g = c.createLinearGradient(0, -31, 0, -26); g.addColorStop(0, "#FFE9A8"); g.addColorStop(1, "#F2A641"); c.fillStyle = g; c.fillRect(-3.6, -31, 7.2, 8);
  }
  function drawTree(c, s, kind, rnd) {
    var tr = PD("#7A5230", "#3E2A18"); c.fillStyle = tr; c.fillRect(-2.6 * s, -14 * s, 5.2 * s, 14 * s); c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(0, -14 * s, 2.6 * s, 14 * s);
    var d = PD("#2E7A3E", "#183A22"), m = PD("#4FA24B", "#245A30"), li = PD("#8CCB5E", "#3C8044");
    if (kind === "pine") {
      var cd = PD("#2A6A44", "#14352A"), cm = PD("#3E8A55", "#1E4A38"), cl = PD("#6CB26E", "#2E6A4A");
      for (var k = 0; k < 4; k++) { var y = -10 * s - k * 9 * s, w = (15 - k * 3) * s; c.fillStyle = cd; c.beginPath(); c.moveTo(-w, y); c.lineTo(0, y - 16 * s); c.lineTo(w, y); c.closePath(); c.fill(); c.fillStyle = cm; c.beginPath(); c.moveTo(-w, y); c.lineTo(0, y - 16 * s); c.lineTo(-1 * s, y); c.closePath(); c.fill(); c.fillStyle = cl; c.beginPath(); c.moveTo(-w * .7, y - 3 * s); c.lineTo(-w * .2, y - 11 * s); c.lineTo(-w * .1, y - 3 * s); c.closePath(); c.fill(); }
      return;
    }
    var pts = [[0, -22, 13], [-9, -17, 10], [9, -17, 10.5], [-4, -30, 9.5], [6, -28, 9]];
    pts.forEach(function (p) { blob(c, p[0] * s + 1.5 * s, p[1] * s + 2 * s, p[2] * s, d); });
    pts.forEach(function (p) { blob(c, p[0] * s, p[1] * s, p[2] * s * .95, m); });
    pts.forEach(function (p) { blob(c, p[0] * s - 2.4 * s, p[1] * s - 2.6 * s, p[2] * s * .55, li); });
    c.fillStyle = "rgba(255,255,255,.28)"; for (var q = 0; q < 5; q++) blob(c, (-8 + rnd() * 14) * s, (-34 + rnd() * 16) * s, 1.2 * s, "rgba(255,255,255,.28)");
  }
  function drawBush(c, s) { var d = PD("#3C8A44", "#1E4A2A"), m = PD("#5CAE55", "#2C6636"); blob(c, -5 * s, -4 * s, 5.5 * s, d); blob(c, 5 * s, -4 * s, 5.5 * s, d); blob(c, 0, -7 * s, 6.5 * s, d); blob(c, -5 * s, -5 * s, 4.6 * s, m); blob(c, 5 * s, -5 * s, 4.6 * s, m); blob(c, 0, -8.5 * s, 5.2 * s, m); blob(c, -2.4 * s, -10 * s, 2.2 * s, PD("#9AD46A", "#4E9A4C")); }
  function drawRock(c, s) { c.fillStyle = PD("#A8A397", "#4E4A44"); c.beginPath(); c.moveTo(-9 * s, 0); c.lineTo(-7 * s, -7 * s); c.lineTo(-1 * s, -10 * s); c.lineTo(6 * s, -7 * s); c.lineTo(9 * s, 0); c.closePath(); c.fill(); c.fillStyle = PD("#CFCAC0", "#6A655D"); c.beginPath(); c.moveTo(-7 * s, -7 * s); c.lineTo(-1 * s, -10 * s); c.lineTo(0, -4 * s); c.lineTo(-6 * s, -2 * s); c.closePath(); c.fill(); c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.moveTo(6 * s, -7 * s); c.lineTo(9 * s, 0); c.lineTo(1 * s, 0); c.closePath(); c.fill(); }
  function drawCrate(c, kind) {
    if (kind) { c.fillStyle = PD("#8A5A33", "#4A3020"); c.beginPath(); c.ellipse(0, -7, 6.4, 8, 0, 0, 7); c.fill(); c.fillStyle = PD("#5B3C22", "#2A1C12"); c.fillRect(-6.4, -10, 12.8, 1.6); c.fillRect(-6.4, -4, 12.8, 1.6); c.fillStyle = "rgba(255,255,255,.2)"; c.fillRect(-4.6, -13, 2, 12); return; }
    c.fillStyle = PD("#B98050", "#6A4A30"); c.fillRect(-7, -12, 14, 12); c.strokeStyle = PD("#6E4A2A", "#2A1C12"); c.lineWidth = 1.4; c.strokeRect(-7, -12, 14, 12); c.beginPath(); c.moveTo(-7, -12); c.lineTo(7, 0); c.moveTo(7, -12); c.lineTo(-7, 0); c.stroke();
  }
  function drawArch(c) {
    var st = PD("#BDB4A0", "#5A5348"), sd = PD("#8E8672", "#3C372F");
    c.fillStyle = st; c.fillRect(-26, -40, 11, 40); c.fillRect(15, -40, 11, 40); c.fillStyle = sd; c.fillRect(-18, -40, 3, 40); c.fillRect(23, -40, 3, 40);
    c.fillStyle = st; c.beginPath(); c.moveTo(-26, -34); c.lineTo(-26, -42); c.arc(0, -42, 26, Math.PI, 0); c.lineTo(26, -34); c.lineTo(15, -34); c.arc(0, -34, 15, 0, Math.PI, true); c.closePath(); c.fill();
    c.strokeStyle = "rgba(0,0,0,.22)"; c.lineWidth = 1; for (var a = 0; a < 6; a++) { var an = Math.PI + (a + .5) * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(an) * 15, -34 + Math.sin(an) * 15 * 1); c.lineTo(Math.cos(an) * 26, -42 + Math.sin(an) * 26); c.stroke(); }
    c.fillStyle = "#D9362B"; c.beginPath(); c.moveTo(-20, -48); c.lineTo(-20, -62); c.lineTo(-9, -57); c.lineTo(-20, -52); c.closePath(); c.fill(); c.fillStyle = "#6E4A2A"; c.fillRect(-21, -64, 1.6, 20);
    c.fillStyle = "#D9362B"; c.beginPath(); c.moveTo(21, -48); c.lineTo(21, -62); c.lineTo(32, -57); c.lineTo(21, -52); c.closePath(); c.fill(); c.fillStyle = "#6E4A2A"; c.fillRect(20, -64, 1.6, 20);
    blob(c, 0, -52, 5, PD("#F5CD7A", "#E3A92F"));
  }
  function drawBamboo(c) {
    ell(c, 0, 0, 12, 3.4, "rgba(0,0,0,.2)");
    [[-8, 34, 0], [0, 42, .1], [8, 30, -.1]].forEach(function (s) {
      var x = s[0], hg = s[1], tx1 = x + s[2] * 10; c.lineCap = "round"; c.strokeStyle = PD("#5FA84A", "#2F6A3A"); c.lineWidth = 3.2; c.beginPath(); c.moveTo(x, 0); c.lineTo(tx1, -hg); c.stroke();
      c.strokeStyle = PD("#3C7A34", "#1E4A26"); c.lineWidth = 1; for (var k = 1; k < 4; k++) { var yy = -hg * k / 4, xx = x + s[2] * k * 2.5; c.beginPath(); c.moveTo(xx - 2.2, yy); c.lineTo(xx + 2.2, yy); c.stroke(); }
      c.fillStyle = PD("#7BC257", "#3C8040"); [[-1, -hg + 6], [1, -hg + 12]].forEach(function (l) { c.beginPath(); c.ellipse(tx1 + l[0] * 6, l[1], 6, 2.2, l[0] * -.5, 0, 7); c.fill(); });
    });
  }
  function drawLantern(c) {
    ell(c, 0, 0, 6, 2.2, "rgba(0,0,0,.22)");
    c.fillStyle = PD("#5A3A22", "#2E1E10"); c.fillRect(-1.3, -36, 2.6, 36); c.fillRect(-9, -38, 18, 2.2);
    var g = c.createLinearGradient(-6, 0, 6, 0); g.addColorStop(0, PD("#E8503A", "#A83424")); g.addColorStop(.5, PD("#FF7A5C", "#C84A34")); g.addColorStop(1, PD("#C8402A", "#8A2A1C"));
    c.fillStyle = g; c.beginPath(); c.ellipse(0, -27, 6.4, 8.4, 0, 0, 7); c.fill();
    c.fillStyle = PD("#F5CD7A", "#C99A3A"); c.fillRect(-3.4, -36.4, 6.8, 2); c.fillRect(-3.4, -19.6, 6.8, 2);
    c.strokeStyle = PD("#F5CD7A", "#C99A3A"); c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, -17.6); c.lineTo(0, -12); c.stroke();
    if (FD) SC_WIN.push(0, -27);
  }
  function drawPagoda(c) {
    ell(c, 0, 0, 14, 4, "rgba(0,0,0,.22)");
    c.fillStyle = PD("#BDB4A0", "#5A5348"); c.fillRect(-12, -5, 24, 5);
    for (var k = 0; k < 3; k++) {
      var w = 20 - k * 4.5, y = -5 - k * 14;
      c.fillStyle = PD("#C8402A", "#8A2A1C"); c.fillRect(-w / 2 + 1.5, y - 8, w - 3, 8);
      c.fillStyle = PD("#3A4A5A", "#1E2A36"); c.beginPath(); c.moveTo(-w / 2 - 5, y - 8); c.quadraticCurveTo(-w / 2, y - 9, -w / 4, y - 13); c.lineTo(w / 4, y - 13); c.quadraticCurveTo(w / 2, y - 9, w / 2 + 5, y - 8); c.closePath(); c.fill();
      c.fillStyle = PD("#F5CD7A", "#C99A3A"); c.fillRect(-w / 2 - 5, y - 8.8, w + 10, 1.5);
    }
    c.strokeStyle = PD("#F5CD7A", "#C99A3A"); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -47); c.lineTo(0, -53); c.stroke(); blob(c, 0, -54, 1.8, PD("#F5CD7A", "#E3A92F"));
  }
  var SC_WIN = [];

  /* ----- สร้างฉากของวัน ----- */
  var skey = function () { return Q.w + "x" + Q.wh + "|" + isDark() + "|" + Q.stops.length + "|" + Q.pins.length; };
  function buildScene() {
    FD = isDark(); STILL = reduced(); BS = Math.min(3, Math.max(2, DPR * 1.5));
    var W = Q.w, H = Q.wh || Q.h; while (W * H * BS * BS > 9e6 && BS > 1) BS = Math.max(1, BS - .25);
    var rnd = rng("q2d|" + tripId() + "|" + W + "|" + H + "|" + Q.stops.length), sp = Q.spawn, RW = 26;
    var knots = [sp].concat(Q.pins), roads = [];
    for (var i = 0; i + 1 < knots.length; i++) { var r = route(knots[i], knots[i + 1]); for (var k = 0; k + 1 < r.length; k++) roads.push([r[k].x, r[k].y, r[k + 1].x, r[k + 1].y]); }
    var keys = Q.pins.map(function (p) { return { x: p.x - 30, y: p.y - 66, w: 60, h: 82 }; }); keys.push({ x: sp.x - 36, y: sp.y - 64, w: 72, h: 80 }); keys.push({ x: 0, y: 0, w: 210, h: 58 }); keys.push({ x: W - 50, y: 0, w: 50, h: 56 });
    // แม่น้ำ: แถบแนวนอนในที่ว่างระหว่างหมุด
    var river = null, yBest = -1, sBest = -1, y0r = 150;
    for (var yy = y0r; yy < H - 60; yy += 6) { var md = 1e9; Q.pins.concat([sp]).forEach(function (p) { md = Math.min(md, Math.abs(p.y - yy)); }); roads.forEach(function (s) { if (Math.abs(s[1] - s[3]) < 1) md = Math.min(md, Math.abs(s[1] - yy)); }); if (md > sBest) { sBest = md; yBest = yy; } }
    if (sBest >= 38 && H > 260 && Q.pins.length > 0) river = { y: yBest, w: 30, ph: rnd() * 6 };
    var bridges = []; if (river) roads.forEach(function (s) { if (Math.abs(s[0] - s[2]) < 1 && Math.min(s[1], s[3]) < river.y && Math.max(s[1], s[3]) > river.y) bridges.push({ x: s[0], y: river.y }); });
    var objs = [], occ = [], cnt = {}, lampsOut = [], area = W * H;
    var ok = function (x, y, w, hv, fw, pad) {
      var rc = { x: x - w / 2, y: y - hv, w: w, h: hv }, fp = { x: x - fw / 2 - 3, y: y - 12, w: fw + 6, h: 12 };
      if (rc.x < 3 || rc.x + rc.w > W - 3 || y > H - 5 || rc.y < 4) return false;
      if (rectHitsRoads(fp, roads, RW / 2 + 3) || rectHitsRoads({ x: rc.x, y: rc.y + hv * .35, w: rc.w, h: hv * .65 }, roads, RW / 2 + (pad || 2))) return false;
      for (var a = 0; a < keys.length; a++) if (hit(rc, keys[a])) return false;
      if (river && y > river.y - river.w / 2 - 14 && y - 12 < river.y + river.w / 2 + 14) return false;
      for (var b = 0; b < occ.length; b++) if (hit(fp, occ[b])) return false;
      return true;
    };
    var place = function (type, w, hv, fw, tries, mk) {
      for (var t = 0; t < tries; t++) { var x = 8 + rnd() * (W - 16), y = hv + 6 + rnd() * (H - hv - 18); if (!ok(x, y, w, hv, fw)) continue; var o = { type: type, x: x, y: y, w: w, h: hv, fw: fw, mk: mk }; objs.push(o); occ.push({ x: x - fw / 2, y: y - 12, w: fw, h: 12 }); cnt[type] = (cnt[type] || 0) + 1; return o; }
      return null;
    };
    var wallC = FD ? ["#8F7861", "#7C6A5B", "#9A8269", "#85705C"] : ["#E8D3B0", "#D9B99B", "#EAC9A0", "#CBB594"], roofC = FD ? ["#8A3C30", "#3F5E7A", "#6A4A8A", "#7A5A30"] : ["#C8402A", "#4A7FA8", "#8C5BB0", "#B9772F"];
    var nh = Math.max(2, Math.min(14, Math.round(area / 21000)));
    for (var h = 0; h < nh; h++) { var hw = 40 + Math.round(rnd() * 16), bh = 24 + Math.round(rnd() * 8), rh = 20 + Math.round(rnd() * 8), wc = wallC[(h + Math.floor(rnd() * 3)) % 4], rc2 = roofC[(h * 3 + Math.floor(rnd() * 2)) % 4]; place("house", hw + 14, bh + rh + 12, hw, 40, { w: hw, bh: bh, rh: rh, wall: wc, roof: rc2, s: rnd() }); }
    place("tower", 36, 90, 26, 60, { w: 24, bh: 46, rh: 24, wall: PD("#CFC4AA", "#6A6050"), roof: PD("#4A7FA8", "#3A4F70") });
    if (area > 90000) place("fountain", 54, 44, 52, 60, {});
    var ns = area > 90000 ? 3 : 2; for (var s2 = 0; s2 < ns; s2++) place("stall", 46, 44, 38, 50, { col: [PD("#E4572E", "#B04228"), PD("#2A9D8F", "#1E6E66"), PD("#E9A23B", "#B07A28")][s2 % 3] });
    // โคมไฟริมถนน
    roads.forEach(function (sg) { var len = Math.hypot(sg[2] - sg[0], sg[3] - sg[1]); if (len < 70) return; var n = Math.max(1, Math.floor(len / 90)); for (var q = 0; q < n; q++) { var tt = (q + .5) / n, px = sg[0] + (sg[2] - sg[0]) * tt, py = sg[1] + (sg[3] - sg[1]) * tt, vert = Math.abs(sg[0] - sg[2]) < 1, lx = vert ? px + RW / 2 + 6 : px, ly = vert ? py : py + RW / 2 + 9; if (Math.hypot(lx - sp.x, ly - sp.y) < 26) continue; var bad = false; Q.pins.forEach(function (pp) { if (Math.hypot(lx - pp.x, ly - pp.y) < 30) bad = true; }); if (river && Math.abs(ly - river.y) < river.w) bad = true; if (bad || lx < 6 || lx > W - 6 || ly > H - 4 || ly < 70) continue; objs.push({ type: "lamp", x: lx, y: ly, w: 12, h: 40, fw: 6 }); cnt.lamp = (cnt.lamp || 0) + 1; lampsOut.push({ x: lx, y: ly - 33 }); } });
    var zones = [];
    Q.pins.forEach(function (pp, pi) {
      var kind = iconOf(Q.stops[pi].p); zones.push({ x: pp.x, y: pp.y, kind: kind });
      var types = kind === "panda" || kind === "nature" ? ["bamboo", "bamboo", "pine", "rock"] : kind === "temple" ? ["pagoda", "lantern", "pine", "lantern"] : kind === "hotpot" || kind === "eat" ? ["lantern", "lantern", "stall", "bush"] : kind === "market" ? ["lantern", "stall", "lantern", "stall"] : kind === "cafe" ? ["bush", "tree", "stall", "bush"] : ["tree", "bush", "rock", "bush"];
      var cands = [[-44, 40], [44, 40], [-54, 24], [54, 24], [0, 60], [-36, 54], [36, 54], [-58, 8], [58, 8]], placed = 0;
      for (var q = 0; q < cands.length && placed < 3; q++) {
        var ty = types[placed % types.length], px = pp.x + cands[q][0], py = pp.y + cands[q][1];
        var dim = ty === "bamboo" ? [30, 48, 24] : ty === "lantern" ? [20, 46, 8] : ty === "pagoda" ? [34, 56, 24] : ty === "stall" ? [46, 44, 38] : ty === "rock" ? [22, 14, 16] : ty === "bush" ? [26, 20, 20] : [34, 58, 12];
        if (!ok(px, py, dim[0], dim[1], dim[2])) continue;
        var mk2 = ty === "stall" ? { col: "#E4572E" } : ty === "pine" ? { s: 1, kind: "pine", seed: 7 } : ty === "tree" ? { s: 1, kind: "tree", seed: 11 } : { s: 1 };
        objs.push({ type: ty, x: px, y: py, w: dim[0], h: dim[1], fw: dim[2], mk: mk2 }); occ.push({ x: px - dim[2] / 2, y: py - 12, w: dim[2], h: 12 }); cnt[ty] = (cnt[ty] || 0) + 1; placed++;
      }
    });
    for (var c1 = 0; c1 < 3; c1++) place("crate", 16, 16, 14, 30, { kind: c1 % 2 });
    var nt = Math.max(3, Math.min(46, Math.round(area / 5200)));
    for (var t2 = 0; t2 < nt; t2++) { var pine = rnd() < .3, sc = .85 + rnd() * .4; place(pine ? "pine" : "tree", 36 * sc, 62 * sc, 14 * sc, 40, { s: sc, kind: pine ? "pine" : "tree", seed: Math.floor(rnd() * 1e6) }); }
    for (var b1 = 0; b1 < Math.min(22, Math.round(area / 9000)); b1++) place("bush", 26, 20, 20, 30, { s: .8 + rnd() * .5 });
    for (var r1 = 0; r1 < 6; r1++) place("rock", 22, 14, 16, 25, { s: .7 + rnd() * .7 });
    var flies = []; for (var f = 0; f < 16; f++) flies.push({ x: 10 + rnd() * (W - 20), y: 30 + rnd() * (H - 40), ph: rnd() * 6.28 });
    var clouds = []; for (var cl = 0; cl < 3; cl++) clouds.push({ x: rnd() * W, y: 40 + rnd() * (H - 80), r: 40 + rnd() * 30, v: 4 + rnd() * 4 });
    // ---- วาดพื้น ----
    var B = document.createElement("canvas"); B.width = Math.round(W * BS); B.height = Math.round(H * BS); var b = B.getContext("2d"); b.scale(BS, BS);
    var g = b.createLinearGradient(0, 0, 0, H); if (FD) { g.addColorStop(0, "#1E3526"); g.addColorStop(1, "#27432F"); } else { g.addColorStop(0, "#9DD07E"); g.addColorStop(1, "#B5DC8D"); } b.fillStyle = g; b.fillRect(0, 0, W, H);
    for (var q1 = 0; q1 < area / 900; q1++) { b.fillStyle = rnd() < .5 ? (FD ? "rgba(70,120,80,.16)" : "rgba(255,255,200,.16)") : (FD ? "rgba(0,0,0,.14)" : "rgba(60,120,50,.12)"); b.beginPath(); b.ellipse(rnd() * W, rnd() * H, 10 + rnd() * 24, 6 + rnd() * 12, 0, 0, 7); b.fill(); }
    b.lineWidth = 1; for (var q2 = 0; q2 < area / 160; q2++) { var tx0 = rnd() * W, ty0 = rnd() * H; b.strokeStyle = rnd() < .5 ? (FD ? "#3E6A48" : "#7FB866") : (FD ? "#1A3022" : "#6AA252"); b.beginPath(); b.moveTo(tx0, ty0); b.lineTo(tx0 - 1.2, ty0 - 3.4); b.moveTo(tx0, ty0); b.lineTo(tx0 + 1.4, ty0 - 3); b.stroke(); }
    var fcol = FD ? ["#C9B3E6", "#F5D5A0", "#B8D8F0"] : ["#FFFFFF", "#FFD86B", "#FF9DB8", "#C8A8F0"]; for (var q3 = 0; q3 < area / 3200; q3++) { var fx0 = rnd() * W, fy0 = rnd() * H, cc = fcol[Math.floor(rnd() * fcol.length)]; for (var q4 = 0; q4 < 5; q4++) { blob(b, fx0 + (rnd() - .5) * 16, fy0 + (rnd() - .5) * 8, 1.7, cc); } }
    // พื้นสีตามธีมสถานที่ใต้หมุดแต่ละจุด
    zones.forEach(function (z) {
      var hu = LMHUE[z.kind] || LMHUE.photo, v = hexv(hu[0]), rg = b.createRadialGradient(0, 0, 6, 0, 0, 78); rg.addColorStop(0, "rgba(" + v.join(",") + "," + (FD ? .3 : .6) + ")"); rg.addColorStop(1, "rgba(" + v.join(",") + ",0)");
      b.save(); b.translate(z.x, z.y); b.scale(1, .74); b.fillStyle = rg; b.beginPath(); b.arc(0, 0, 78, 0, 7); b.fill(); b.restore();
    });
    // เทือกเขาไกลๆ ด้านบน
    var mt = FD ? ["#2A3A4C", "#34465A"] : ["#A9BDA2", "#BFD0B6"]; for (var m1 = 0; m1 < 5; m1++) { var mx = (m1 + .5) * W / 5 + (rnd() - .5) * 20, mh = 26 + rnd() * 20; b.fillStyle = mt[m1 % 2]; b.beginPath(); b.moveTo(mx - 52, 0); b.lineTo(mx - 52, 4); b.lineTo(mx, 4 + mh * .5); b.lineTo(mx + 52, 4); b.lineTo(mx + 52, 0); b.closePath(); b.fill(); b.fillStyle = FD ? "#5C7080" : "#F6F8F3"; b.beginPath(); b.moveTo(mx - 10, 4 + mh * .3); b.lineTo(mx, 4 + mh * .5); b.lineTo(mx + 10, 4 + mh * .3); b.lineTo(mx, 4 + mh * .18); b.closePath(); b.fill(); }
    // แม่น้ำ + ชายหาด
    if (river) { var rb = function (extra) { b.beginPath(); b.moveTo(0, river.y - river.w / 2 - extra); for (var x = 0; x <= W + 8; x += 8) b.lineTo(x, river.y - river.w / 2 - extra + Math.sin(x * .035 + river.ph) * 4); for (var x2 = W + 8; x2 >= 0; x2 -= 8) b.lineTo(x2, river.y + river.w / 2 + extra + Math.sin(x2 * .035 + river.ph + 1) * 4); b.closePath(); };
      rb(7); b.fillStyle = FD ? "#3A3224" : "#E3D4AA"; b.fill(); rb(0); var rg = b.createLinearGradient(0, river.y - river.w / 2, 0, river.y + river.w / 2); if (FD) { rg.addColorStop(0, "#2C566E"); rg.addColorStop(1, "#173449"); } else { rg.addColorStop(0, "#8ED0E6"); rg.addColorStop(1, "#58A6C6"); } b.fillStyle = rg; b.fill(); }
    // เงาของวัตถุ
    objs.forEach(function (o) { if (o.type === "lamp") return; var sw = o.type === "house" || o.type === "tower" ? o.fw * .8 : o.type === "tree" || o.type === "pine" ? 20 * (o.mk && o.mk.s || 1) : o.fw * .62; b.fillStyle = FD ? "rgba(0,0,0,.4)" : "rgba(30,50,20,.26)"; b.beginPath(); b.ellipse(o.x + sw * .22, o.y - 1, sw, Math.max(4, sw * .28), 0, 0, 7); b.fill(); });
    // ถนนปูหิน
    var curb = FD ? "#2E261E" : "#9C8C6E", cob = FD ? "#6A5B4B" : "#DACDAE", cobH = FD ? "#7C6B58" : "#EADFC4";
    roads.forEach(function (sg) { var x0 = Math.min(sg[0], sg[2]) - RW / 2, y0 = Math.min(sg[1], sg[3]) - RW / 2, w = Math.abs(sg[2] - sg[0]) + RW, h = Math.abs(sg[3] - sg[1]) + RW; b.fillStyle = "rgba(0,0,0,.28)"; b.fillRect(x0 + 1, y0 + 3, w, h); });
    roads.forEach(function (sg) { var x0 = Math.min(sg[0], sg[2]) - RW / 2, y0 = Math.min(sg[1], sg[3]) - RW / 2, w = Math.abs(sg[2] - sg[0]) + RW, h = Math.abs(sg[3] - sg[1]) + RW; b.fillStyle = curb; b.fillRect(x0, y0, w, h); });
    roads.forEach(function (sg) {
      var x0 = Math.min(sg[0], sg[2]) - RW / 2 + 2.5, y0 = Math.min(sg[1], sg[3]) - RW / 2 + 2.5, w = Math.abs(sg[2] - sg[0]) + RW - 5, h = Math.abs(sg[3] - sg[1]) + RW - 5; b.fillStyle = cob; b.fillRect(x0, y0, w, h);
      b.save(); b.beginPath(); b.rect(x0, y0, w, h); b.clip(); var row = 0;
      for (var yy2 = y0; yy2 < y0 + h; yy2 += 5.5, row++) for (var xx2 = x0 - (row % 2) * 4; xx2 < x0 + w; xx2 += 8) { var v = rnd(); b.fillStyle = v < .33 ? cobH : v < .66 ? cob : (FD ? "#5C4E40" : "#CFC0A0"); b.fillRect(xx2 + .6, yy2 + .6, 6.8, 4.3); }
      b.strokeStyle = FD ? "rgba(0,0,0,.42)" : "rgba(120,100,70,.4)"; b.lineWidth = .8; row = 0;
      for (var y3 = y0; y3 < y0 + h; y3 += 5.5, row++) { b.beginPath(); b.moveTo(x0, y3); b.lineTo(x0 + w, y3); b.stroke(); for (var x3 = x0 - (row % 2) * 4; x3 < x0 + w; x3 += 8) { b.beginPath(); b.moveTo(x3, y3); b.lineTo(x3, y3 + 5.5); b.stroke(); } }
      b.restore();
    });
    // ลานหินกลมใต้หมุด / ประตูเมือง
    knots.forEach(function (p, i) { var r2 = i ? 23 : 26; b.fillStyle = "rgba(0,0,0,.3)"; b.beginPath(); b.ellipse(p.x + 1, p.y + 3, r2, r2 * .5, 0, 0, 7); b.fill(); b.fillStyle = curb; b.beginPath(); b.ellipse(p.x, p.y, r2, r2 * .5, 0, 0, 7); b.fill(); b.fillStyle = cobH; b.beginPath(); b.ellipse(p.x, p.y - .5, r2 - 2.5, r2 * .5 - 1.6, 0, 0, 7); b.fill(); b.strokeStyle = FD ? "rgba(0,0,0,.4)" : "rgba(120,100,70,.45)"; b.lineWidth = .8; for (var a = 0; a < 10; a++) { var an = a * .6283; b.beginPath(); b.moveTo(p.x + Math.cos(an) * 4, p.y + Math.sin(an) * 2); b.lineTo(p.x + Math.cos(an) * (r2 - 2.5), p.y + Math.sin(an) * (r2 * .5 - 1.6)); b.stroke(); } });
    // สะพานไม้
    bridges.forEach(function (br) { var bw = RW + 4, y1 = river.y - river.w / 2 - 9, hh = river.w + 18; b.fillStyle = "rgba(0,0,0,.3)"; b.fillRect(br.x - bw / 2 + 2, y1 + 3, bw, hh); b.fillStyle = FD ? "#5C3D24" : "#A8763F"; b.fillRect(br.x - bw / 2, y1, bw, hh); b.strokeStyle = FD ? "#2E1E10" : "#6E4A2A"; b.lineWidth = 1; for (var py = y1 + 3; py < y1 + hh; py += 4.5) { b.beginPath(); b.moveTo(br.x - bw / 2, py); b.lineTo(br.x + bw / 2, py); b.stroke(); } b.fillStyle = FD ? "#3E2A18" : "#6E4A2A"; b.fillRect(br.x - bw / 2 - 2, y1 - 2, 3.4, hh + 4); b.fillRect(br.x + bw / 2 - 1.4, y1 - 2, 3.4, hh + 4); b.fillStyle = FD ? "#8A6238" : "#D9A867"; b.fillRect(br.x - bw / 2 - 2, y1 - 2, 3.4, 3); b.fillRect(br.x + bw / 2 - 1.4, y1 - 2, 3.4, 3); });
    // ---- สไปรต์ ----
    SC_WIN = []; var winPos = [];
    objs.forEach(function (o) {
      var mk = o.mk || {}, rr = rng("sp" + o.x + "|" + o.y);
      var wl = SC_WIN.length = 0;
      if (o.type === "house") o.sp = spr(o.w, o.h + 6, function (c) { drawHouse(c, mk.w, mk.bh, mk.rh, mk.wall, mk.roof, rr); });
      else if (o.type === "tower") o.sp = spr(o.w + 14, o.h + 30, function (c) { drawTower(c, mk.w, mk.bh, mk.rh, mk.wall, mk.roof); });
      else if (o.type === "stall") o.sp = spr(o.w, o.h + 6, function (c) { drawStall(c, mk.col); });
      else if (o.type === "fountain") o.sp = spr(o.w, o.h + 6, drawFountain);
      else if (o.type === "lamp") o.sp = spr(14, 46, drawLamp);
      else if (o.type === "tree" || o.type === "pine") o.sp = spr(o.w + 8, o.h + 8, function (c) { drawTree(c, mk.s, mk.kind, rr); });
      else if (o.type === "bush") o.sp = spr(30, 24, function (c) { drawBush(c, mk.s); });
      else if (o.type === "bamboo") o.sp = spr(o.w, o.h + 6, drawBamboo);
      else if (o.type === "lantern") o.sp = spr(o.w, o.h + 6, drawLantern);
      else if (o.type === "pagoda") o.sp = spr(o.w, o.h + 6, drawPagoda);
      else if (o.type === "rock") o.sp = spr(26, 18, function (c) { drawRock(c, mk.s); });
      else if (o.type === "crate") o.sp = spr(20, 20, function (c) { drawCrate(c, mk.kind); });
      o.win = SC_WIN.slice();
    });
    var arch = { type: "arch", x: sp.x, y: sp.y + 12, w: 80, h: 76, fw: 50 }; arch.sp = spr(80, 82, drawArch); objs.push(arch); cnt.arch = 1;
    objs.forEach(function (o) { o.sy = o.type === "arch" ? sp.y - 8 : o.y; });
    var sc = { base: B, bs: BS, objs: objs, cnt: cnt, roads: roads, river: river, bridges: bridges, lamps: lampsOut, flies: flies, clouds: clouds, rnd: rnd };
    Q.scene = sc; Q.river = !!river; Q.bridgeX = bridges.map(function (x) { return x.x; }); Q.lamps = lampsOut; Q.sceneKey = skey();
  }

  /* ----- ตัวละครนักผจญภัย (สไตล์ RPG น่ารักหัวโต · 4 ทิศ) ----- */
  function drawChar(t) {
    var c = Q.ch, hopT = Q.jump > 0 ? (.7 - Q.jump) / .7 : 0, hop = Q.jump > 0 ? Math.abs(Math.sin(hopT * Math.PI * 2)) * 10 : 0, up2 = Q.jump > 0;
    var w = c.walk && !STILL ? 1 : 0, sw = Math.sin(c.ph) * w, bob = w ? Math.abs(Math.cos(c.ph)) * 1.7 : STILL ? 0 : Math.sin(t * 2.2) * .6, dir = c.dir, side = dir === "l" || dir === "r", back = dir === "u", fx = dir === "l" ? -1 : 1;
    var wave = STILL ? 0 : Math.sin(t * 5.2) * 2 + (w ? 2.5 : 0);
    // เงา + วงแหวนเป้าหมายใต้เท้า
    CX.save(); CX.translate(c.x, c.y);
    CX.globalAlpha = .75; CX.strokeStyle = "#F5CD7A"; CX.lineWidth = 2; CX.setLineDash([5, 4]); CX.lineDashOffset = STILL ? 0 : -t * 14; CX.beginPath(); CX.ellipse(0, 0, 16, 7, 0, 0, 7); CX.stroke(); CX.setLineDash([]); CX.globalAlpha = 1;
    ell(CX, 0, 1, 10 - hop * .25, 4 - hop * .1, "rgba(0,0,0,.32)");
    CX.translate(0, -hop - bob * .4);
    CX.scale(side ? fx : 1, 1);
    var jk = "#E07A3F", jkD = "#B85A28", pt = "#44557A", sk = "#F7D2AE", skD = "#E0B088", hat = "#8B5A2B", hatL = "#B07840", sc = "#D9362B";
    var legA = side ? sw * 4 : 0, legB = side ? -sw * 4 : 0, lyA = side ? 0 : -Math.max(0, sw) * 2.6, lyB = side ? 0 : -Math.max(0, -sw) * 2.6;
    // ผ้าคลุม (ด้านหลังตัว ยกเว้นหันหลัง)
    var cape = function () { CX.fillStyle = "#C9382A"; CX.beginPath(); if (side) { CX.moveTo(-3, -21); CX.lineTo(-6, -21); CX.quadraticCurveTo(-13 - wave * 1.3, -14, -11 - wave * 1.8, -6 + wave * .4); CX.lineTo(-3, -9); CX.closePath(); } else { CX.moveTo(-8, -21); CX.lineTo(8, -21); CX.quadraticCurveTo(11 + wave, -13, 9 + wave * 1.4, -5); CX.lineTo(-9 - wave * 1.4, -5); CX.quadraticCurveTo(-11 - wave, -13, -8, -21); } CX.fill(); CX.fillStyle = "rgba(0,0,0,.2)"; CX.beginPath(); if (side) { CX.moveTo(-4, -18); CX.quadraticCurveTo(-10 - wave, -12, -9 - wave * 1.3, -7); CX.lineTo(-4, -10); CX.closePath(); } else { CX.moveTo(0, -21); CX.lineTo(8, -21); CX.quadraticCurveTo(11 + wave, -13, 9 + wave * 1.4, -5); CX.lineTo(0, -5); CX.closePath(); } CX.fill(); };
    if (!back) cape();
    // ขา+รองเท้า
    var leg = function (x, off, dy) { CX.fillStyle = pt; CX.fillRect(x - 2.2 + off, -9 + dy, 4.4, 8); CX.fillStyle = "#5B3C22"; CX.fillRect(x - 2.8 + off, -2 + dy, 5.6, 3.4); CX.fillStyle = "rgba(255,255,255,.2)"; CX.fillRect(x - 2.8 + off, -2 + dy, 2, 3.4); };
    leg(side ? -1.5 : -3.4, legA, lyA); leg(side ? 1.5 : 3.4, legB, lyB);
    // ลำตัวเสื้อแจ็กเก็ต
    var bw = side ? 5.6 : 7.6, tg = CX.createLinearGradient(-bw, 0, bw, 0); tg.addColorStop(0, jk); tg.addColorStop(1, jkD);
    var armUp = up2 ? -1 : 0;
    var arm = function (x, a, front) { var ay = up2 ? -35 : -10 + a * 2.6, ax = up2 ? x * 1.5 : x + (side ? a * 3.5 : 0); CX.strokeStyle = jkD; CX.lineWidth = 3.4; CX.lineCap = "round"; CX.beginPath(); CX.moveTo(x, -19); CX.lineTo(ax, ay + 3); CX.stroke(); blob(CX, ax, ay + 2, 2.2, sk); };
    if (back) { // กระเป๋าเป้ใหญ่ด้านหลัง
      CX.fillStyle = tg; rrect(CX, -bw, -21, bw * 2, 13, 3); CX.fill(); CX.fillStyle = "#8A5A33"; rrect(CX, -6.4, -22, 12.8, 14, 3); CX.fill(); CX.fillStyle = "#6B4424"; CX.fillRect(-6.4, -18, 12.8, 1.6); CX.fillStyle = "#C9A06A"; CX.fillRect(-5, -26, 10, 4); blob(CX, 0, -13, 1.4, "#F3CF6B");
      arm(-8.4, sw, false); arm(8.4, -sw, false);
    } else if (side) {
      CX.fillStyle = "#8A5A33"; rrect(CX, -10, -21, 6.4, 11, 2.4); CX.fill(); CX.fillStyle = "#C9A06A"; CX.fillRect(-9.4, -24, 5.4, 3.4);   // เป้ด้านหลัง
      CX.fillStyle = tg; rrect(CX, -bw, -21, bw * 2, 13, 3); CX.fill(); CX.fillStyle = "#5B3C22"; CX.fillRect(-bw, -12.4, bw * 2, 2.2); blob(CX, 0, -11.3, 1.2, "#F3CF6B");
      arm(0, sw, true);
    } else {
      arm(-8.2, sw, false); arm(8.2, -sw, false);
      CX.fillStyle = tg; rrect(CX, -bw, -21, bw * 2, 13, 3); CX.fill(); CX.fillStyle = "#5B3C22"; CX.fillRect(-bw, -12.4, bw * 2, 2.2); blob(CX, 0, -11.3, 1.4, "#F3CF6B");
      CX.strokeStyle = "#E8D2A8"; CX.lineWidth = 1.2; CX.beginPath(); CX.moveTo(-5, -21); CX.lineTo(-3, -10); CX.moveTo(5, -21); CX.lineTo(3, -10); CX.stroke();
      CX.fillStyle = "#2A2A30"; rrect(CX, 1.4, -17.4, 6, 4.4, 1); CX.fill(); blob(CX, 4.4, -15.2, 1.4, "#8CC4DA"); // กล้อง
      blob(CX, -4.6, -8.6, 2, "#F5CD7A"); blob(CX, -4.6, -8.6, 1, "#8A3A12");   // เข็มทิศ
    }
    // ผ้าพันคอปลิว
    CX.fillStyle = sc; rrect(CX, -bw * .95, -23, bw * 1.9, 3.8, 1.8); CX.fill();
    CX.beginPath(); if (side) { CX.moveTo(-3, -21); CX.quadraticCurveTo(-9 - wave * 1.6, -22 + wave * .6, -14 - wave * 2, -18 + wave); CX.lineTo(-13 - wave * 2, -15.4 + wave); CX.quadraticCurveTo(-8, -18, -2, -19); } else { CX.moveTo(3, -21); CX.quadraticCurveTo(10 + wave, -19, 12 + wave * 1.6, -13); CX.lineTo(9 + wave * 1.4, -12); CX.quadraticCurveTo(7, -16, 2, -18); } CX.closePath(); CX.fill();
    if (back) cape();
    // ศีรษะ
    CX.translate(0, 0);
    var hx = 0, hy = -29.5; blob(CX, hx, hy, 8.6, sk); CX.fillStyle = "rgba(0,0,0,.08)"; CX.beginPath(); CX.arc(hx, hy, 8.6, -.6, 1.7); CX.lineTo(hx, hy); CX.fill();
    if (back) { blob(CX, 0, hy + 1, 8.4, "#6B4426"); }
    else if (side) { CX.fillStyle = "#6B4426"; CX.beginPath(); CX.arc(-1.6, hy - .4, 8.2, 1.3, 4.5); CX.fill(); blob(CX, 4.6, hy + .6, 1.2, "#2A1810"); blob(CX, 3.6, hy + 3.6, 1.4, "rgba(240,120,120,.45)"); CX.fillStyle = skD; CX.fillRect(8, hy + 1.4, 1.4, 1.2); }
    else { CX.fillStyle = "#6B4426"; CX.beginPath(); CX.moveTo(-8.6, hy - 1); CX.lineTo(-8.6, hy + 5); CX.lineTo(-6.4, hy + 1); CX.closePath(); CX.fill(); CX.beginPath(); CX.moveTo(8.6, hy - 1); CX.lineTo(8.6, hy + 5); CX.lineTo(6.4, hy + 1); CX.closePath(); CX.fill();
      blob(CX, -3.2, hy + .8, 1.3, "#2A1810"); blob(CX, 3.2, hy + .8, 1.3, "#2A1810"); blob(CX, -2.8, hy + .3, .45, "#fff"); blob(CX, 3.6, hy + .3, .45, "#fff"); blob(CX, -5, hy + 3.4, 1.6, "rgba(240,120,120,.4)"); blob(CX, 5, hy + 3.4, 1.6, "rgba(240,120,120,.4)");
      CX.strokeStyle = "#8A4A30"; CX.lineWidth = 1; CX.beginPath(); CX.arc(0, hy + 3.2, 1.6, .2, Math.PI - .2); CX.stroke(); }
    // หมวกนักผจญภัย + ขนนก
    var hb = hy - 5.4; ell(CX, 0, hb + 1.4, 13, 4, "rgba(0,0,0,.18)"); ell(CX, 0, hb, 13, 4, hat); ell(CX, -2.4, hb - .6, 9, 2.4, hatL);
    CX.fillStyle = hat; CX.beginPath(); CX.moveTo(-7.6, hb); CX.quadraticCurveTo(-7, hb - 12, 0, hb - 12); CX.quadraticCurveTo(7, hb - 12, 7.6, hb); CX.closePath(); CX.fill();
    CX.fillStyle = hatL; CX.beginPath(); CX.moveTo(-7.4, hb - 1); CX.quadraticCurveTo(-6.8, hb - 11, -1, hb - 11.6); CX.quadraticCurveTo(-4, hb - 8, -3.4, hb - 1); CX.closePath(); CX.fill();
    CX.fillStyle = "#D9362B"; CX.fillRect(-7.6, hb - 3.6, 15.2, 2.6);
    CX.strokeStyle = "#F7F3E6"; CX.lineWidth = 2; CX.lineCap = "round"; CX.beginPath(); CX.moveTo(5, hb - 3); CX.quadraticCurveTo(12 + wave * .6, hb - 8, 11 + wave, hb - 14); CX.stroke(); CX.strokeStyle = "#7BE0D1"; CX.lineWidth = 1; CX.beginPath(); CX.moveTo(5.4, hb - 3.4); CX.quadraticCurveTo(11.4 + wave * .6, hb - 8, 10.4 + wave, hb - 13); CX.stroke();
    CX.restore();
  }

  /* ----- หมุดด่าน: จุดวาร์ปบนพื้น + ป้ายเควสต์ลอย ----- */
  function drawPortal(i, t) {
    var p = Q.pins[i], done = isDone(i), cur = i === Q.sel && !done, col = done ? "#3FA34D" : pinColor(i), x = p.x, y = p.y, an = STILL ? 0 : t * (cur ? 1.4 : .5);
    if (cur || FD) { var gg = CX.createRadialGradient(x, y, 2, x, y, 36); gg.addColorStop(0, cur ? "rgba(255,226,122,.55)" : "rgba(255,226,122,.18)"); gg.addColorStop(1, "rgba(255,226,122,0)"); CX.fillStyle = gg; CX.beginPath(); CX.ellipse(x, y, 36, 20, 0, 0, 7); CX.fill(); }
    CX.fillStyle = col; CX.globalAlpha = done ? .22 : .3; CX.beginPath(); CX.ellipse(x, y, 17, 7.6, 0, 0, 7); CX.fill(); CX.globalAlpha = 1;
    CX.strokeStyle = col; CX.lineWidth = 2.4; CX.beginPath(); CX.ellipse(x, y, 19, 8.4, 0, 0, 7); CX.stroke(); CX.strokeStyle = "rgba(255,255,255,.85)"; CX.lineWidth = 1; CX.beginPath(); CX.ellipse(x, y, 14.5, 6.2, 0, 0, 7); CX.stroke();
    for (var k = 0; k < 8; k++) { var a = an + k * .7854; CX.fillStyle = done ? "rgba(255,255,255,.7)" : "#fff"; CX.fillRect(x + Math.cos(a) * 17 - 1, y + Math.sin(a) * 7.4 - 1, 2.2, 2.2); }
    if (cur && !STILL) { for (var s = 0; s < 6; s++) { var ph = ((t * .9 + s * .17) % 1), sx = x + Math.cos(s * 1.9) * 11, sy = y - ph * 46; CX.globalAlpha = (1 - ph) * .85; CX.fillStyle = "#FFE27A"; star4(CX, sx, sy, 2.4 + (1 - ph) * 1.6); } CX.globalAlpha = 1; }
    if (cur) { var lg = CX.createLinearGradient(0, y - 52, 0, y); lg.addColorStop(0, "rgba(255,226,122,0)"); lg.addColorStop(1, "rgba(255,226,122,.34)"); CX.fillStyle = lg; CX.fillRect(x - 11, y - 52, 22, 52); }
  }
  function drawPinUp(i, t) {
    var p = Q.pins[i], done = isDone(i), cur = i === Q.sel && !done, bob = STILL ? 0 : Math.sin(t * 3 + i) * 2, col = done ? "#3FA34D" : pinColor(i), bx = p.x, by = p.y - 40 + bob, kind = iconOf(Q.stops[i].p), dno = "D" + (Q.stops[i].di + 1);
    if (done) {   // ปักธงแล้ว
      CX.strokeStyle = "#6E4A2A"; CX.lineWidth = 2.2; CX.beginPath(); CX.moveTo(p.x, p.y + 1); CX.lineTo(p.x, p.y - 44); CX.stroke(); blob(CX, p.x, p.y - 45, 2, "#F5CD7A");
      var wv = STILL ? 0 : Math.sin(t * 4 + i) * 2.4; CX.fillStyle = "#D9362B"; CX.beginPath(); CX.moveTo(p.x + 1, p.y - 43); CX.quadraticCurveTo(p.x + 11, p.y - 46 + wv, p.x + 20, p.y - 41 + wv * 1.4); CX.quadraticCurveTo(p.x + 11, p.y - 36 + wv, p.x + 1, p.y - 34); CX.closePath(); CX.fill();
      CX.strokeStyle = "#fff"; CX.lineWidth = 1.8; CX.lineCap = "round"; CX.beginPath(); CX.moveTo(p.x + 5, p.y - 39); CX.lineTo(p.x + 8, p.y - 36.5); CX.lineTo(p.x + 14, p.y - 42); CX.stroke();
      CX.fillStyle = "#FFF6E4"; CX.strokeStyle = "#3FA34D"; CX.lineWidth = 2; CX.beginPath(); CX.arc(p.x - 15, p.y - 28, 12, 0, 7); CX.fill(); CX.stroke(); CX.save(); CX.translate(p.x - 15, p.y - 28); CX.scale(1, 1); drawLM(CX, kind, { t: t }); CX.restore();
      Q.spins[i] = { x: p.x + 8, y: p.y - 38, bx: p.x, by: p.y }; return;
    }
    CX.strokeStyle = "rgba(60,40,20,.55)"; CX.lineWidth = 1.6; CX.beginPath(); CX.moveTo(p.x, p.y - 3); CX.lineTo(bx, by + 16); CX.stroke();
    CX.fillStyle = "rgba(0,0,0,.28)"; CX.beginPath(); CX.arc(bx, by + 2, 17, 0, 7); CX.fill();
    CX.fillStyle = "#FFF6E4"; CX.beginPath(); CX.arc(bx, by, 16, 0, 7); CX.fill(); CX.strokeStyle = col; CX.lineWidth = 3.2; CX.stroke();
    CX.save(); CX.translate(bx, by); CX.scale(1.3, 1.3); drawLM(CX, kind, { t: t }); CX.restore();
    CX.fillStyle = "#fff"; CX.strokeStyle = col; CX.lineWidth = 1.8; CX.beginPath(); CX.arc(bx - 15, by - 14, 8.5, 0, 7); CX.fill(); CX.stroke();
    CX.fillStyle = "#3A2412"; CX.font = "800 11px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.fillText(String(i + 1), bx - 15, by - 13.4);
    CX.font = "800 9px Kanit, system-ui, sans-serif"; var dw = CX.measureText(dno).width + 9; CX.fillStyle = "#C43E0C"; rrect(CX, bx + 15 - dw / 2, by - 21, dw, 13, 6.5); CX.fill(); CX.fillStyle = "#fff"; CX.fillText(dno, bx + 15, by - 14.2);
    if (cur) {   // ป้ายเควสต์ "!"
      var qs = STILL ? 1 : 1 + Math.sin(t * 5) * .06, qy = by - 40 + (STILL ? 0 : Math.sin(t * 4.2) * 2.6);
      CX.save(); CX.translate(bx, qy); CX.scale(qs, qs);
      CX.fillStyle = "#FFD23F"; CX.strokeStyle = "#8A5A12"; CX.lineWidth = 2; rrect(CX, -10, -13, 20, 25, 7); CX.fill(); CX.stroke(); CX.beginPath(); CX.moveTo(-4, 12); CX.lineTo(0, 18); CX.lineTo(4, 12); CX.closePath(); CX.fillStyle = "#FFD23F"; CX.fill(); CX.stroke();
      CX.fillStyle = "#B8321F"; CX.font = "900 20px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.fillText("!", 0, 0); CX.restore();
    }
    Q.spins[i] = { x: bx, y: by, bx: p.x, by: p.y };
  }

  /* ----- HUD แบบเกม RPG: Lv. + ยศนักผจญภัย + แถบ EXP ----- */
  function drawHud() {
    var xp = xpOf(Q.store), lv = levelOf(xp), x = 8, y = 6, w = Math.min(190, Q.w - 60), h = 46;
    CX.save(); CX.shadowColor = "rgba(0,0,0,.35)"; CX.shadowBlur = 6; CX.shadowOffsetY = 2;
    var bg = CX.createLinearGradient(0, y, 0, y + h); bg.addColorStop(0, "rgba(40,48,86,.93)"); bg.addColorStop(1, "rgba(22,26,52,.93)"); CX.fillStyle = bg; rrect(CX, x, y, w, h, 12); CX.fill(); CX.restore();
    CX.strokeStyle = "#F5CD7A"; CX.lineWidth = 1.6; rrect(CX, x, y, w, h, 12); CX.stroke(); CX.strokeStyle = "rgba(255,255,255,.25)"; CX.lineWidth = 1; rrect(CX, x + 2.5, y + 2.5, w - 5, h - 5, 10); CX.stroke();
    var cg = CX.createRadialGradient(x + 22, y + 21, 2, x + 22, y + 23, 18); cg.addColorStop(0, "#FFF0B0"); cg.addColorStop(1, "#E3A92F"); CX.fillStyle = cg; CX.beginPath(); CX.arc(x + 23, y + 23, 16, 0, 7); CX.fill(); CX.strokeStyle = "#8A5A12"; CX.lineWidth = 1.6; CX.stroke();
    CX.fillStyle = "#3A2412"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.font = "700 17px system-ui, sans-serif"; CX.fillText(RANKI[Math.min(RANKI.length, lv.lv) - 1], x + 23, y + 24);
    CX.textAlign = "left"; CX.fillStyle = "#FFE27A"; CX.font = "800 13px Kanit, system-ui, sans-serif"; var lt = "Lv." + lv.lv; CX.fillText(lt, x + 45, y + 14); var lw = CX.measureText(lt + " ").width;
    CX.fillStyle = "#fff"; CX.font = "600 11.5px Kanit, system-ui, sans-serif"; var tt = tx(titleOf(lv.lv)); while (CX.measureText(tt).width > w - 50 - lw && tt.length > 3) tt = tt.slice(0, -2) + "…"; CX.fillText(tt, x + 45 + lw, y + 14.5);
    var bx = x + 45, bw = w - 55; CX.fillStyle = "rgba(0,0,0,.5)"; rrect(CX, bx, y + 25, bw, 13, 6.5); CX.fill();
    var fr = Math.max(0, Math.min(1, lv.into / lv.need)); if (fr > 0) { var eg = CX.createLinearGradient(bx, 0, bx + bw, 0); eg.addColorStop(0, "#3FC46A"); eg.addColorStop(1, "#F5CD7A"); CX.fillStyle = eg; rrect(CX, bx + 1, y + 26, Math.max(10, (bw - 2) * fr), 11, 5.5); CX.fill(); CX.fillStyle = "rgba(255,255,255,.35)"; rrect(CX, bx + 2, y + 27, Math.max(8, (bw - 4) * fr), 3.6, 2); CX.fill(); }
    CX.strokeStyle = "rgba(255,255,255,.5)"; CX.lineWidth = 1; rrect(CX, bx, y + 25, bw, 13, 6.5); CX.stroke();
    CX.fillStyle = "#fff"; CX.font = "800 9.5px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.strokeStyle = "rgba(0,0,0,.6)"; CX.lineWidth = 2.4; var et = "EXP " + lv.into + "/" + lv.need; CX.strokeText(et, bx + bw / 2, y + 32); CX.fillText(et, bx + bw / 2, y + 32);
    Q.hud = { x: x, y: y, w: w, h: h, lv: lv.lv, into: lv.into, need: lv.need };
    // เข็มทิศมุมขวาบน (ทิศเหนืออยู่บนจอเสมอ)
    var cx0 = Q.w - 26, cy0 = 28; CX.fillStyle = "rgba(22,26,52,.9)"; CX.strokeStyle = "#F5CD7A"; CX.lineWidth = 1.6; CX.beginPath(); CX.arc(cx0, cy0, 17, 0, 7); CX.fill(); CX.stroke();
    CX.fillStyle = "#D9452E"; CX.beginPath(); CX.moveTo(cx0, cy0 - 3); CX.lineTo(cx0 - 4.5, cy0 + 4); CX.lineTo(cx0 + 4.5, cy0 + 4); CX.closePath(); CX.fill(); CX.fillStyle = "#D8CBB8"; CX.beginPath(); CX.moveTo(cx0, cy0 + 13); CX.lineTo(cx0 - 4.5, cy0 + 4); CX.lineTo(cx0 + 4.5, cy0 + 4); CX.closePath(); CX.fill();
    CX.fillStyle = "#FFE27A"; CX.font = "800 11px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.fillText("N", cx0, cy0 - 9.5);
    Q.compass = { x: cx0, y: cy0, r: 17 };
    drawMini();
  }

  /* แผนที่ย่อ (ภาพรวมทั้งเส้นทาง): แตะ = เลื่อนกล้องไปตำแหน่งนั้น · เห็นเมื่อโลกสูงกว่าจอ */
  function drawMini() {
    Q.mm = null; if (!(Q.wh > Q.h * 1.25) || Q.snap || !Q.pins.length) return;
    var sc = Math.min(64 / Q.w, 150 / Q.wh, .5), mw = Q.w * sc, mh = Q.wh * sc, x = 8, y = Q.h - mh - 10;
    CX.save(); CX.globalAlpha = .9; CX.fillStyle = PD("rgba(255,253,246,.92)", "rgba(33,26,20,.9)"); CX.strokeStyle = "#F5CD7A"; CX.lineWidth = 1.4; rrect(CX, x - 3, y - 3, mw + 6, mh + 6, 8); CX.fill(); CX.stroke(); CX.globalAlpha = 1;
    CX.strokeStyle = PD("#C8A97A", "#8A7254"); CX.lineWidth = 1; CX.beginPath(); CX.moveTo(x + Q.spawn.x * sc, y + Q.spawn.y * sc); Q.pins.forEach(function (p) { CX.lineTo(x + p.x * sc, y + p.y * sc); }); CX.stroke();
    Q.pins.forEach(function (p, i) { CX.fillStyle = isDone(i) ? "#3FC46A" : i === Q.sel ? "#E3A92F" : PD("#4A7FA8", "#9CC9D8"); CX.beginPath(); CX.arc(x + p.x * sc, y + p.y * sc, i === Q.sel ? 3.2 : 2.4, 0, 7); CX.fill(); });
    CX.fillStyle = "#D9452E"; CX.beginPath(); CX.arc(x + Q.ch.x * sc, y + Q.ch.y * sc, 2.6, 0, 7); CX.fill();
    CX.strokeStyle = "#D9452E"; CX.lineWidth = 1.4; CX.strokeRect(x + .5, y + Q.cam.y * sc, mw - 1, Q.h * sc);
    CX.restore(); Q.mm = { x: x, y: y, w: mw, h: mh, s: sc };
  }

  /* ----- วาดทั้งฉาก ----- */
  function draw(t) {
    if (!CX) return;
    FD = isDark(); STILL = reduced(); FT = t; var ts = t / 1000;
    var W = Q.w, H = Q.h; if (!Q.scene || Q.sceneKey !== skey()) buildScene(); var sc = Q.scene, cy = Q.cam.y, bs = sc.bs;
    var vis = function (y0, y1) { return y1 >= cy - 24 && y0 <= cy + H + 24; };
    CX.setTransform(DPR, 0, 0, DPR, 0, 0); CX.clearRect(0, 0, W, H);
    var sy = Math.max(0, Math.min(sc.base.height - 1, Math.round(cy * bs))), sh = Math.min(sc.base.height - sy, Math.round(H * bs)); CX.drawImage(sc.base, 0, sy, sc.base.width, sh, 0, 0, W, sh / bs);
    CX.save(); CX.translate(0, -cy);
    // คลื่นน้ำ
    if (sc.river && vis(sc.river.y - 24, sc.river.y + 24)) { CX.lineWidth = 1.6; CX.lineCap = "round"; for (var wv = 0; wv < 22; wv++) { var wx = ((wv * 47 + (STILL ? 0 : ts * (10 + (wv % 3) * 5))) % (W + 30)) - 15, wy = sc.river.y + ((wv * 7) % 5 - 2) * 5.4 + Math.sin(wx * .035 + sc.river.ph) * 3; var onB = sc.bridges.some(function (br) { return Math.abs(br.x - wx) < 20; }); if (onB) continue; CX.strokeStyle = FD ? "rgba(140,200,230,.5)" : "rgba(255,255,255,.7)"; CX.beginPath(); CX.moveTo(wx - 6, wy); CX.quadraticCurveTo(wx, wy - 2.2, wx + 6, wy); CX.stroke(); } }
    // หมุดบนพื้น + รอยเท้า
    Q.pins.forEach(function (p, i) { if (vis(p.y - 60, p.y + 30)) drawPortal(i, ts); });
    Q.prints.forEach(function (f) { if (!vis(f.y, f.y)) return; CX.globalAlpha = Math.max(0, f.life) * .4; CX.fillStyle = FD ? "#0E0A06" : "#7A5A3A"; CX.beginPath(); CX.ellipse(f.x, f.y, 2.2, 1.3, 0, 0, 7); CX.fill(); }); CX.globalAlpha = 1;
    // เรียงตามแกน y แล้ววาด: วัตถุ + ตัวละคร
    var list = []; sc.objs.forEach(function (o) { if (!o.sp || !vis(o.y - o.sp.h, o.y + 6)) return; list.push([o.sy, function () { CX.drawImage(o.sp.cv, o.x - o.sp.w / 2, o.y - o.sp.h + 4, o.sp.w, o.sp.h); }]); });
    list.push([Q.ch.y, function () { drawChar(ts); }]);
    list.sort(function (a, b) { return a[0] - b[0]; }); list.forEach(function (e) { e[1](); });
    // ฝุ่นที่เท้า
    Q.dust.forEach(function (d) { CX.globalAlpha = Math.max(0, d.life) * .6; CX.fillStyle = FD ? "#8C7A66" : "#EADFC4"; CX.beginPath(); CX.arc(d.x, d.y - d.h, d.r * 1.5, 0, 7); CX.fill(); }); CX.globalAlpha = 1;
    // แสงตอนกลางคืน: โคมไฟ หน้าต่างอบอุ่น หิ่งห้อย · เงาเมฆตอนกลางวัน
    if (FD) {
      var dk = CX.createLinearGradient(0, cy, 0, cy + H); dk.addColorStop(0, "rgba(10,12,40,.28)"); dk.addColorStop(1, "rgba(10,12,40,.08)"); CX.fillStyle = dk; CX.fillRect(0, cy, W, H);
      sc.lamps.forEach(function (l, i) { if (vis(l.y - 40, l.y + 40)) lampGlow(CX, l.x, l.y, 40 * (STILL ? 1 : .94 + .06 * Math.sin(ts * 7 + i * 2)), .55); });
      sc.objs.forEach(function (o) { if (o.win && o.win.length && vis(o.y - 90, o.y)) for (var k = 0; k < o.win.length; k += 2) lampGlow(CX, o.x + o.win[k], o.y + o.win[k + 1], 15, .45); });
      sc.flies.forEach(function (f, i) { if (!vis(f.y - 30, f.y + 30)) return; var fx = f.x + (STILL ? 0 : Math.sin(ts * .8 + f.ph) * 14), fy = f.y + (STILL ? 0 : Math.cos(ts * 1.1 + f.ph) * 10); CX.globalAlpha = STILL ? .8 : .45 + .45 * Math.sin(ts * 2.6 + f.ph * 2); lampGlow(CX, fx, fy, 9, .9); CX.fillStyle = "#E8FF9A"; CX.beginPath(); CX.arc(fx, fy, 1.4, 0, 7); CX.fill(); }); CX.globalAlpha = 1;
    } else if (!STILL) { sc.clouds.forEach(function (c) { if (!vis(c.y - 40, c.y + 40)) return; var cx = ((c.x + ts * c.v) % (W + 160)) - 80; CX.fillStyle = "rgba(40,70,40,.07)"; CX.beginPath(); CX.ellipse(cx, c.y, c.r, c.r * .45, 0, 0, 7); CX.fill(); }); }
    CX.restore();
    var vg = CX.createRadialGradient(W / 2, H * .55, Math.min(W, H) * .5, W / 2, H * .55, Math.max(W, H) * .85); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, FD ? "rgba(0,0,0,.4)" : "rgba(60,40,20,.14)"); CX.fillStyle = vg; CX.fillRect(0, 0, W, H);
    // ส่วนบนของหมุด (ป้าย/ธง) อยู่เหนือสิ่งก่อสร้างเสมอ เพื่อให้แตะง่าย
    CX.save(); CX.translate(0, -cy);
    Q.pins.forEach(function (p, i) { if (vis(p.y - 100, p.y + 20)) drawPinUp(i, ts); else Q.spins[i] = { x: p.x, y: p.y - 40, bx: p.x, by: p.y }; });
    Q.spins.length = Q.pins.length;
    // เอฟเฟกต์เลเวลอัป
    var lu = Q.lvup; if (lu && !Q.snap) { var a = lu.age, al = Math.max(0, 1 - a / 2.4), cx2 = Q.ch.x, cy2 = Q.ch.y; var pg = CX.createLinearGradient(0, cy2 - 150, 0, cy2); pg.addColorStop(0, "rgba(255,240,160,0)"); pg.addColorStop(1, "rgba(255,226,122," + (.6 * al) + ")"); CX.fillStyle = pg; CX.fillRect(cx2 - 18, cy2 - 150, 36, 150); CX.strokeStyle = "rgba(255,240,170," + al + ")"; CX.lineWidth = 3; for (var rr = 0; rr < 3; rr++) { var rp = (a * .9 + rr * .33) % 1; CX.globalAlpha = al * (1 - rp); CX.beginPath(); CX.ellipse(cx2, cy2, 14 + rp * 46, 6 + rp * 20, 0, 0, 7); CX.stroke(); } CX.globalAlpha = 1; CX.fillStyle = "#fff"; for (var sp2 = 0; sp2 < 10; sp2++) { var sy2 = cy2 - ((a * 60 + sp2 * 17) % 110), sx = cx2 + Math.sin(sp2 * 2.1 + a * 2) * 20; CX.globalAlpha = al; star4(CX, sx, sy2, 3); } CX.globalAlpha = 1; }
    CX.restore();
    if (!Q.snap) drawHud();
    CX.save(); CX.translate(0, -cy); drawStamp();
    Q.parts.forEach(function (p) { CX.globalAlpha = Math.max(0, Math.min(1, p.life * 1.6)); CX.fillStyle = p.c; if (p.star) { CX.save(); CX.translate(p.x, p.y); CX.rotate(p.rot); CX.fillRect(-p.s, -p.s / 3, p.s * 2, p.s * .66); CX.fillRect(-p.s / 3, -p.s, p.s * .66, p.s * 2); CX.restore(); } else CX.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s * .6); });
    CX.globalAlpha = 1;
    Q.floats.forEach(function (f) { CX.globalAlpha = Math.max(0, Math.min(1, f.life * 1.4)); CX.fillStyle = f.c; CX.font = "800 " + f.sz + "px Kanit, system-ui, sans-serif"; CX.textAlign = "center"; CX.textBaseline = "middle"; CX.strokeStyle = "rgba(60,30,0,.7)"; CX.lineWidth = 4; CX.lineJoin = "round"; var hw = CX.measureText(f.t).width / 2 + 6, fx = Math.max(hw, Math.min(Q.w - hw, f.x)), fy = Math.max(cy + f.sz, Math.min(cy + Q.h - f.sz, f.y)); CX.strokeText(f.t, fx, fy); CX.fillText(f.t, fx, fy); });
    CX.globalAlpha = 1; CX.restore();
  }

  /* ----- เคลื่อนที่ ----- */
  var pinDist = function (i) { var p = Q.pins[i]; return p ? Math.hypot(Q.ch.x - p.x, Q.ch.y - p.y) : 1e9; };
  var near = function (i) { return pinDist(i) <= 26; };
  function walkTo(i) {
    if (!Q.pins[i]) return;
    Q.sel = i; Q.msg = ""; if (near(i) && !isDone(i) && !Q.bt) { Q.path = []; Q.arrive = -1; syncUI(); openBattle(i); return; }
    Q.path = route({ x: Q.ch.x, y: Q.ch.y }, Q.pins[i]).slice(1); Q.arrive = i; syncUI();
  }
  function walkToPoint(x, y) {
    var tx2 = Math.min(Q.w - 12, Math.max(12, x)), ty2 = Math.min(Q.wh - 10, Math.max(30, y)); Q.arrive = -1;
    Q.path = route({ x: Q.ch.x, y: Q.ch.y }, { x: tx2, y: ty2 }).slice(1);
  }
  function nextTarget() {
    var n = Q.stops.length; if (!n) return -1;
    if (!isDone(Q.sel) && !near(Q.sel)) return Q.sel;
    for (var k = 1; k <= n; k++) { var i = (Q.sel + k) % n; if (!isDone(i)) return i; }
    return -1;
  }
  function step(dt) {
    var c = Q.ch, now = performance.now(), ix = 0, iy = 0, moving = false, mx = 0, my = 0;
    if (Q.held.l || now < (Q.until.l || 0)) ix -= 1; if (Q.held.r || now < (Q.until.r || 0)) ix += 1;
    if (Q.held.u || now < (Q.until.u || 0)) iy -= 1; if (Q.held.d || now < (Q.until.d || 0)) iy += 1;
    if (ix || iy) {   // 2D คลาสสิก: ขึ้น/ลง/ซ้าย/ขวา ตรงกับหน้าจอเสมอ
      Q.path = []; Q.arrive = -1; var len = Math.hypot(ix, iy); mx = ix / len; my = iy / len; var s = SPEED * dt;
      c.x = Math.min(Q.w - 10, Math.max(10, c.x + mx * s)); c.y = Math.min(Q.wh - 8, Math.max(30, c.y + my * s)); moving = true;
      var b = -1, bd = 22; Q.pins.forEach(function (p, i) { var d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd && !isDone(i)) { bd = d; b = i; } });
      if (b >= 0 && b !== Q.sel) { Q.sel = b; syncUI(); }
    } else if (Q.path.length) {
      var tg = Q.path[0], vx = tg.x - c.x, vy = tg.y - c.y, d = Math.hypot(vx, vy), st = SPEED * dt; moving = true; mx = vx / (d || 1); my = vy / (d || 1);
      if (d <= st) { c.x = tg.x; c.y = tg.y; Q.path.shift(); if (!Q.path.length) { moving = false; syncUI(); arriveCheck(); } } else { c.x += vx / d * st; c.y += vy / d * st; }
    }
    if (moving) {
      if (Q.look != null && !(Q.drag && Q.drag.pan)) Q.look = null;   // เดินแล้วกล้องกลับมาตามตัวละคร
      c.hd = Math.atan2(my, mx); c.ph += dt * 11; if (Math.abs(mx) > .05) c.face = mx > 0 ? 1 : -1;
      c.dir = Math.abs(mx) >= Math.abs(my) ? (mx > 0 ? "r" : "l") : (my > 0 ? "d" : "u");
    }
    var was = c.walk; c.walk = moving ? 1 : 0; if (was !== c.walk) syncUI();
  }
  function arriveCheck() { var i = Q.arrive; Q.arrive = -1; if (i >= 0 && Q.open && !Q.bt && Q.stops[i] && !isDone(i) && near(i)) openBattle(i); }
  var camTarget = function () { var mx = Math.max(0, Q.wh - Q.h); return Q.look != null ? Math.max(0, Math.min(mx, Q.look)) : Math.max(0, Math.min(mx, Q.ch.y - Q.h * .55)); };
  function camStep(dt) { var tg = camTarget(); Q.cam.y = STILL || Math.abs(tg - Q.cam.y) < .3 ? tg : Q.cam.y + (tg - Q.cam.y) * Math.min(1, dt * 6); }
  function celebrate(x, y, big) {
    var n = reduced() ? 10 : big ? 90 : 46, cols = ["#F07A45", "#F5CD7A", "#2A9D8F", "#9B6BC4", "#3FA34D", "#fff"], R = Math.random;
    for (var i = 0; i < n; i++) { var a = R() * 6.283, v = 60 + R() * 170; Q.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, s: 4 + R() * 5, c: cols[i % cols.length], life: 1, star: i % 3 === 0, rot: R() * 3 }); }
  }
  function tickFx(dt) {
    var g = 260; Q.parts = Q.parts.filter(function (p) { p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 5; p.life -= dt * (reduced() ? 1.6 : .8); return p.life > 0; });
    if (Q.jump > 0) Q.jump = Math.max(0, Q.jump - dt);
    if (Q.hint > 0) Q.hint = Math.max(0, Q.hint - dt);
    if (Q.stamp) { Q.stamp.age += dt; if (Q.stamp.age > 2.4) Q.stamp = null; }
    if (Q.lvup) { Q.lvup.age += dt; if (Q.lvup.age > 2.4) Q.lvup = null; }
    Q.prints = Q.prints.filter(function (f) { f.life -= dt * .5; return f.life > 0; });
    Q.dust = Q.dust.filter(function (d) { d.x += d.vx * dt; d.y += d.vy * dt; d.h += d.vh * dt; d.r += dt * 3.5; d.life -= dt * 1.8; return d.life > 0; });
    if (Q.ch.walk) { Q.stepAcc += dt; if (Q.stepAcc > .16) { Q.stepAcc = 0; var cc = Q.ch; Q.stepSide = -(Q.stepSide || 1); if (Q.prints.length < 40) Q.prints.push({ x: cc.x + Q.stepSide * 2.6, y: cc.y + 1, side: Q.stepSide, life: 1 }); if (!reduced() && Q.dust.length < 24) Q.dust.push({ x: cc.x - Math.cos(cc.hd) * 6, y: cc.y - Math.sin(cc.hd) * 3, h: 1, vx: (Math.random() - .5) * 8 - Math.cos(cc.hd) * 8, vy: (Math.random() - .5) * 4, vh: 5 + Math.random() * 6, r: 1.2 + Math.random() * 1.2, life: .8 }); } }
    Q.floats = Q.floats.filter(function (f) { f.y -= 28 * dt; f.life -= dt * .7; return f.life > 0; });
  }
  function loop(ts) {
    if (!Q.open) { Q.raf = 0; return; }
    var dt = Math.min(.05, (ts - (Q.last || ts)) / 1000); Q.last = ts;
    STILL = reduced(); if (!Q.bt) step(dt); tickFx(dt); camStep(dt); if (Q.bt) { tickBt(dt); drawBattle(ts); } else draw(ts); Q.raf = requestAnimationFrame(loop);
  }

  /* ----- ส่วนหน้าจอ HTML ----- */
  var root;
  function css() {
    if (document.getElementById("q2d-css")) return;
    var s = document.createElement("style"); s.id = "q2d-css";
    s.textContent = ".day-head{position:relative}.q2d-entry{position:absolute;top:10px;right:10px;z-index:2;display:inline-flex;align-items:center;gap:4px;margin:0;padding:0 10px 0 8px;min-height:32px;border:2px solid var(--accent);border-radius:999px;background:var(--accent-2,#FFE8D8);color:var(--accent-ink,#8A3A12);font:700 13px/1 var(--font);cursor:pointer;white-space:nowrap;max-width:48%;box-shadow:0 1px 0 rgba(0,0,0,.08)}.q2d-entry::after{content:\"\";position:absolute;inset:-6px -4px}.q2d-entry:active{transform:scale(.96)}.q2d-entry small{display:none}.day-head.q2d-nopill{padding-top:48px}.day-head.q2d-nopill .q2d-entry{top:12px}" +
      "#q2d{position:fixed;inset:0;z-index:2500;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);font-family:var(--font);padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);overflow:hidden}#q2d[hidden]{display:none}" +
      ":where(#q2d) button{font-family:inherit;color:inherit}" +
      ".q2-top{display:flex;align-items:center;gap:8px;padding:6px 10px;min-height:48px;border-bottom:1px solid var(--line)}.q2-top b{font-size:16px}.q2-x{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--surface);font-size:18px;cursor:pointer}.q2-beta{font-size:12px;padding:1px 8px;border-radius:999px;background:var(--accent);color:#fff}.q2-xp{margin-left:auto;font-size:14px;text-align:right;line-height:1.15}.q2-xp i{display:block;font-style:normal;font-size:12px;color:var(--muted)}" +
      ".q2-sum{display:flex;align-items:center;gap:8px;padding:4px 10px;min-height:44px;font-size:14px}.q2-sum span{flex:1;color:var(--muted)}.q2-trbtn{min-height:44px;padding:0 14px;border-radius:999px;border:2px solid var(--accent);background:var(--surface);font-size:14px;font-weight:600;cursor:pointer}.q2-trbtn[aria-disabled=true]{opacity:.45}.q2-trbtn.hot{background:var(--accent);color:#fff;animation:q2pulse 1.4s ease-in-out infinite}" +
      ".q2-share.q2-battle{z-index:6;background:#0c0a14;padding:0}.q2-bt-in{display:flex;flex-direction:column;width:100%;height:100%;min-height:0;color:#fff;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}#q2-bcv{display:block;flex:1 1 0;height:0;min-height:0;width:100%}.q2-bmsg{margin:0;padding:6px 12px;min-height:38px;text-align:center;font-size:14px;font-weight:600;color:#F5CD7A;text-wrap:balance}.q2-bt-btns{display:flex;flex-direction:column;gap:6px;padding:4px 10px 10px}.q2-bt-btns button{min-height:48px;border-radius:12px;border:2px solid #fff;background:transparent;color:#fff;font-size:16px;font-weight:600;cursor:pointer}.q2-bt-btns button.go{background:var(--accent);border-color:var(--accent)}.q2-bt-btns button[disabled]{opacity:.6;cursor:default}" +
      ".q2-trip .q2-sh-in img{flex:0 0 auto;width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;background:#14102a}.q2-share.q2-trip{background:#0c0a14}.q2-trip .q2-sh-in{justify-content:center}" +
      ".q2-prog{display:flex;align-items:center;gap:8px;padding:2px 12px 6px;font-size:14px}.q2-bar{flex:1;height:10px;border-radius:99px;background:var(--surface-2);border:1px solid var(--line);overflow:hidden}.q2-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#F07A45,#F5CD7A);transition:width .4s}" +
      ".q2-stage{position:relative;flex:1;min-height:180px;margin:0 8px;border-radius:14px;overflow:hidden;border:1px solid var(--line);touch-action:none}.q2-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}" +
      ".q2-empty{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:18px;text-align:center;background:var(--surface);font-size:16px}.q2-empty[hidden]{display:none}.q2-empty b{font-size:16px}" +
      ".q2-card{margin:8px 8px 0;padding:8px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);font-size:14px;line-height:1.35;min-height:82px}.q2-card h3{margin:0 0 2px;font-size:16px;display:flex;align-items:center;gap:8px}.q2-no{display:inline-flex;width:24px;height:24px;border-radius:50%;align-items:center;justify-content:center;background:var(--accent);color:#fff;font-size:14px;flex:0 0 auto}.q2-tg{font-size:12px;padding:1px 8px;border-radius:999px;border:1px solid var(--line);font-weight:400;color:var(--muted)}.q2-card p{margin:0}.q2-card .st{color:var(--muted)}" +
      ".q2-ctl{display:flex;align-items:center;gap:10px;padding:8px 10px 10px}.q2-pad{display:grid;grid-template-columns:repeat(3,44px);grid-template-rows:repeat(3,44px);gap:3px}.q2-pad button{border-radius:10px;border:1px solid var(--line);background:var(--surface);font-size:18px;cursor:pointer;touch-action:none;padding:0}.q2-pad button:active{background:var(--accent);color:#fff}" +
      ".q2-act{flex:1;display:flex;flex-direction:column;gap:6px}.q2-act button{min-height:44px;border-radius:12px;border:2px solid var(--accent);background:var(--surface);font-size:15px;font-weight:600;cursor:pointer}.q2-act button.go{background:var(--accent);color:#fff}.q2-act button[aria-disabled=true]{opacity:.45}.q2-mini{background:none;border:0;font-size:13px;color:var(--muted);text-decoration:underline;min-height:44px;margin:-8px 0;cursor:pointer}" +
      ".q2-live{position:absolute;left:8px;right:8px;bottom:8px;width:max-content;max-width:calc(100% - 16px);margin:0 auto;text-wrap:balance;padding:5px 12px;border-radius:16px;text-align:center;line-height:1.25;pointer-events:none;font-weight:700;font-size:14px;background:var(--surface);color:var(--accent-ink);border:1px solid var(--accent);box-shadow:0 2px 8px rgba(0,0,0,.25)}.q2-live:empty{display:none}.q2-act .q2-sharebtn{min-height:44px;font-size:15px;border-style:dashed}.q2-act .q2-sharebtn.hot{border-style:solid;box-shadow:0 0 0 3px rgba(240,122,69,.4);animation:q2pulse 1.4s ease-in-out infinite}@keyframes q2pulse{50%{box-shadow:0 0 0 7px rgba(240,122,69,.12)}}.q2-share{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;background:rgba(10,8,16,.95);padding:calc(env(safe-area-inset-top) + 10px) calc(env(safe-area-inset-right) + 10px) calc(env(safe-area-inset-bottom) + 10px) calc(env(safe-area-inset-left) + 10px)}.q2-share[hidden]{display:none}.q2-sh-in{display:flex;flex-direction:column;align-items:center;gap:8px;width:100%;height:100%;min-height:0;color:#fff}.q2-sh-in b{font-size:16px}.q2-sh-in img{flex:1 1 auto;min-height:0;max-width:100%;object-fit:contain;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.5)}.q2-sh-btns{display:flex;gap:8px;width:100%}.q2-sh-btns button{flex:1;min-height:46px;border-radius:12px;border:2px solid #fff;background:transparent;color:#fff;font-size:15px;font-weight:600;cursor:pointer}.q2-sh-btns button.go{background:var(--accent);border-color:var(--accent);color:#fff}.q2-sh-in p{margin:0;min-height:20px;font-size:13px;color:#F5CD7A;text-align:center}.q2-photo{display:flex;gap:8px;align-items:center}.q2-act .q2-photo .q2-photobtn{flex:1;min-height:44px;font-size:15px}.q2-photo img{width:44px;height:44px;object-fit:cover;border-radius:10px;border:2px solid var(--accent);flex:0 0 auto}.q2-photo img[hidden],.q2-photo .q2-mini[hidden]{display:none}.q2-act .q2-photo .q2-mini{min-height:44px;min-width:44px;border:0;background:none;padding:0 6px}.q2-row2{display:flex;gap:6px}.q2-act .q2-row2 .q2-sharebtn{flex:1;min-height:44px;font-size:14px;line-height:1.2;padding:4px 6px}.q2-act .q2-row2 .q2-postbtn{border-style:solid}.q2-post{align-items:stretch;justify-content:flex-start;background:rgba(10,8,16,.99)}.q2-po-in{display:flex;flex-direction:column;gap:8px;width:100%;min-height:0;color:#fff}.q2-po-tabs{display:flex;gap:6px}.q2-po-tabs button{flex:1;min-height:44px;border-radius:12px;border:2px solid #fff;background:transparent;color:#fff;font-size:15px;font-weight:600;cursor:pointer}.q2-po-tabs button.on{background:var(--accent);border-color:var(--accent);color:#fff}.q2-po-tabs .q2-po-x{flex:0 0 48px}.q2-po-body{display:flex;flex-direction:column;gap:8px;min-height:0;flex:1}.q2-po-body[hidden]{display:none}.q2-po-body label{font-size:14px;font-weight:600}.q2-po-body .go{min-height:48px;border-radius:12px;border:2px solid var(--accent);background:var(--accent);color:#fff;font-size:16px;font-weight:600;cursor:pointer}.q2-po-body .go[aria-disabled=true]{opacity:.45}.q2-pcspot{display:flex;gap:10px;align-items:center;font-size:15px}.q2-pcspot img,.q2-pnophoto{width:64px;height:64px;border-radius:12px;object-fit:cover;flex:0 0 auto;border:2px solid #F5CD7A;display:flex;align-items:center;justify-content:center;font-size:30px;background:#2E6F5E}.q2-pcspot small{display:block;color:#F5CD7A;font-size:13px}#q2-cap{width:100%;box-sizing:border-box;min-height:84px;border-radius:12px;border:2px solid #F5CD7A;padding:10px;font-size:16px;font-family:inherit;background:#fff;color:#1d1b20;resize:none}.q2-capn{text-align:right;font-size:12px;color:#d9d4e8}.q2-hide{display:flex;gap:10px;align-items:center;min-height:44px}.q2-hide input{width:26px;height:26px;flex:0 0 auto;accent-color:var(--accent)}.q2-hide small{display:block;font-weight:400;color:#d9d4e8;font-size:12px}.q2-pnote{margin:0;font-size:13px;color:#F5CD7A}.q2-pmsg{margin:0;min-height:20px;font-size:13px;color:#F5CD7A;text-align:center}.q2-feed{display:flex;flex-direction:column;gap:10px;overflow:auto;min-height:0;flex:1}.q2-pempty{text-align:center;color:#d9d4e8;margin:30px 0}.q2-pcard{border-radius:14px;border:1px solid rgba(245,205,122,.5);background:rgba(255,255,255,.08);overflow:hidden;flex:0 0 auto}.q2-pimg{position:relative;height:170px;background:#2E6F5E;display:flex;align-items:center;justify-content:center;font-size:56px}.q2-pimg img{width:100%;height:100%;object-fit:cover}.q2-plv{position:absolute;left:8px;top:8px;background:#C43E0C;color:#fff;font-style:normal;font-weight:700;font-size:14px;padding:2px 10px;border-radius:999px}.q2-pbody{padding:10px 12px;display:flex;flex-direction:column;gap:4px}.q2-pbody small{color:#F5CD7A}.q2-pbody p{margin:0;font-size:15px}.q2-pbody em{font-size:12px;color:#d9d4e8}.q2-pbtns{display:flex;gap:8px;margin-top:4px;flex-wrap:wrap}.q2-pdone{flex:1 0 100%;font-size:13px;color:#8be0a4;font-weight:600}.q2-pbtns .q2-ppub{flex:1 0 100%;background:var(--accent);border-color:var(--accent)}.q2-pbtns button{flex:1;min-height:44px;border-radius:12px;border:2px solid #fff;background:transparent;color:#fff;font-size:14px;font-weight:600;cursor:pointer}@media (prefers-reduced-motion:reduce){.q2-bar i{transition:none}.q2-act .q2-sharebtn.hot{animation:none}}";
    document.head.appendChild(s);
  }
  /* ===== โพสต์ฉบับร่าง (หน้าจอ) ===== */
  function postHtml() {
    return '<div class="q2-share q2-post" id="q2-post" hidden role="dialog" aria-modal="true" aria-label="' + esc(tx("โพสต์ลงคอมมูนิตี้ (ฉบับร่าง)")) + '"><div class="q2-po-in">' +
      '<div class="q2-po-tabs"><button type="button" data-q2="pvCompose" id="q2-tab-c">' + esc(tx("เขียนโพสต์")) + '</button><button type="button" data-q2="pvFeed" id="q2-tab-f"></button><button type="button" data-q2="pvComm" id="q2-tab-m" hidden>' + esc(tx("คอมมูนิตี้")) + '</button><button type="button" class="q2-po-x" data-q2="postClose" aria-label="' + esc(tx("ปิดหน้าต่างโพสต์")) + '">✕</button></div>' +
      '<div class="q2-po-body" id="q2-pv-c"><div class="q2-pcspot" id="q2-pcspot"></div><label for="q2-cap">' + esc(tx("แคปชันสั้นๆ (ไม่บังคับ)")) + '</label><textarea id="q2-cap" rows="3" maxlength="' + CAPMAX + '" placeholder="' + esc(tx("เช่น ก๋วยเตี๋ยวอร่อยสุด ต้องมาลอง!")) + '"></textarea><div class="q2-capn" id="q2-capn"></div>' +
      '<label class="q2-hide" for="q2-hide"><input type="checkbox" id="q2-hide" checked><span>' + esc(tx("ซ่อนเวลาเช็กอินจริง")) + '<small>' + esc(tx("แสดงเฉพาะวันที่ ไม่แสดงเวลาจริง")) + '</small></span></label>' +
      '<p class="q2-pnote">📱 ' + esc(tx("บันทึกในเครื่อง (รอเปิดคอมมูนิตี้จริง)")) + '</p><button type="button" class="go" data-q2="postSave" id="q2-psave">' + esc(tx("บันทึกฉบับร่าง")) + '</button></div>' +
      '<div class="q2-po-body" id="q2-pv-f" hidden><p class="q2-pnote">📱 ' + esc(tx("บันทึกในเครื่อง (รอเปิดคอมมูนิตี้จริง)")) + '</p><div class="q2-feed" id="q2-feed"></div></div>' +
      '<div class="q2-po-body" id="q2-pv-m" hidden><div class="q2-feed" id="q2-comm"></div></div><p class="q2-pmsg" id="q2-pmsg" aria-live="polite"></p></div></div>';
  }
  function pMsg(t) { var m = root.querySelector("#q2-pmsg"); if (m) m.textContent = t; }
  function loadPosts() { try { Q.posts = saneDrafts(JSON.parse(localStorage.getItem(POSTKEY) || "null")); } catch (e) { Q.posts = []; } }
  function savePosts() { try { localStorage.setItem(POSTKEY, JSON.stringify(Q.posts)); return true; } catch (e) { return false; } }
  function pdate(p) { try { var d = new Date(p.createdAt), o = { day: "numeric", month: "short", year: "numeric" }; if (p.hideExactTime) o.timeZone = "UTC"; return d.toLocaleDateString(typeof LANG !== "undefined" && LANG === "en" ? "en-GB" : "th-TH", o); } catch (e) { return ""; } }
  function cityName() { try { var ck = typeof tripCity === "function" ? tripCity() : ""; if (ck && typeof CITIES !== "undefined" && CITIES[ck]) return tx(CITIES[ck].th); } catch (e) { } return ""; }
  /* ด่านที่จะโพสต์: ด่านที่เลือกถ้าเช็กอินแล้ว ไม่งั้นด่านล่าสุดที่เช็กอินแล้ว (เกมเลื่อนไปด่านถัดไปหลังเช็กอิน) */
  function postIdx() { if (isDone(Q.sel)) return Q.sel; for (var i = Q.stops.length - 1; i >= 0; i--) if (isDone(i)) return i; return Q.sel; }
  function draftOf(k) { for (var i = 0; i < Q.posts.length; i++) if (Q.posts[i].k === k) return Q.posts[i]; return null; }
  function openPost(view) {
    if (!Q.stops.length) { say(tx("ยังไม่มีด่านให้ลุย")); return; }
    loadPosts(); var bx = root.querySelector("#q2-post"); bx.hidden = false; setPostView(view || (isDone(postIdx()) ? "c" : (Q.posts.length ? "f" : "c")));
    var x = bx.querySelector(".q2-po-x"); try { x.focus({ preventScroll: true }); } catch (e) { }
  }
  function closePost() {
    if (!root) return; var bx = root.querySelector("#q2-post"); if (!bx || bx.hidden) return; bx.hidden = true;
    var b = root.querySelector("#q2-pb"); if (b) try { b.focus({ preventScroll: true }); } catch (e) { }
  }
  function setPostView(v) {
    var c = root.querySelector("#q2-pv-c"), f = root.querySelector("#q2-pv-f"), m = root.querySelector("#q2-pv-m"), tc = root.querySelector("#q2-tab-c"), tf = root.querySelector("#q2-tab-f"), tm = root.querySelector("#q2-tab-m");
    tm.hidden = !commOn(); tm.setAttribute("aria-pressed", String(v === "m")); tm.classList.toggle("on", v === "m");
    c.hidden = v !== "c"; f.hidden = v !== "f"; m.hidden = v !== "m"; tc.setAttribute("aria-pressed", String(v === "c")); tf.setAttribute("aria-pressed", String(v === "f")); tc.classList.toggle("on", v === "c"); tf.classList.toggle("on", v === "f");
    tf.textContent = tx("ฟีดของฉัน") + " (" + Q.posts.length + ")"; pMsg(""); if (v === "c") renderCompose(); else if (v === "f") renderFeed(); else renderComm();
  }
  function renderCompose() {
    var pi = postIdx(), s = Q.stops[pi]; if (!s) return; var k = keyOfStop(s.p), done = isDone(pi), ph = Q.photos[k] || "", ex = draftOf(k);
    root.querySelector("#q2-pcspot").innerHTML = (ph ? '<img src="' + ph + '" alt="' + esc(tx("รูปถ่ายสถานที่")) + '">' : '<span class="q2-pnophoto" aria-hidden="true">🗺️</span>') + '<span><b>' + esc(s.p.name || s.p.zh) + '</b><small>' + esc(done ? "✅ " + tx("เช็กอินแล้ว") : tx("เช็กอินด่านนี้ก่อนจึงจะโพสต์ได้")) + '</small></span>';
    var cap = root.querySelector("#q2-cap"); cap.value = ex ? ex.post.caption : ""; root.querySelector("#q2-hide").checked = ex ? ex.post.hideExactTime : true; capCount();
    root.querySelector("#q2-psave").setAttribute("aria-disabled", done ? "false" : "true");
  }
  function capCount() { var c = root.querySelector("#q2-cap"), n = root.querySelector("#q2-capn"); if (c && n) n.textContent = Array.from(c.value).length + "/" + CAPMAX; }
  function renderFeed() {
    var f = root.querySelector("#q2-feed"); if (!Q.posts.length) { f.innerHTML = '<p class="q2-pempty">' + esc(tx("ยังไม่มีโพสต์ฉบับร่าง")) + '</p>'; return; }
    f.innerHTML = Q.posts.map(function (d) {
      var p = d.post; return '<article class="q2-pcard"><div class="q2-pimg">' + (p.photoDataUrl ? '<img src="' + p.photoDataUrl + '" alt="' + esc(tx("รูปถ่ายสถานที่")) + '">' : '<span aria-hidden="true">🗺️</span>') + '<i class="q2-plv">Lv.' + p.lv + '</i></div><div class="q2-pbody"><b>' + esc(p.spotName) + '</b><small>📍 ' + esc([p.city, pdate(p)].filter(Boolean).join(" · ")) + '</small>' +
        (p.caption ? '<p>' + esc(p.caption) + '</p>' : '') + '<em>' + (d.rid ? esc("✅ " + tx("โพสต์ขึ้นคอมมูนิตี้แล้ว")) : esc(tx("ฉบับร่าง")) + ' · ' + esc(tx("บันทึกในเครื่อง (รอเปิดคอมมูนิตี้จริง)"))) + '</em><div class="q2-pbtns">' + (commOn() ? (d.rid ? '<span class="q2-pdone">✅ ' + esc(tx("โพสต์ขึ้นคอมมูนิตี้แล้ว")) + '</span>' : '<button type="button" class="q2-ppub" data-q2="postPub" data-id="' + esc(d.id) + '">☁️ ' + esc(tx("โพสต์ขึ้นคอมมูนิตี้")) + '</button>') : '') + '<button type="button" data-q2="postShare" data-id="' + esc(d.id) + '">' + esc(tx("แชร์การ์ดโพสต์")) + '</button><button type="button" data-q2="postDel" data-id="' + esc(d.id) + '">' + esc(tx("ลบโพสต์")) + '</button></div></div></article>';
    }).join("");
  }
  function savePostDraft() {
    var i = postIdx(), s = Q.stops[i]; if (!s) return;
    if (!isDone(i)) { pMsg(tx("เช็กอินด่านนี้ก่อนจึงจะโพสต์ได้")); return; }
    var k = keyOfStop(s.p), cc = cleanCaption(root.querySelector("#q2-cap").value), xp = xpOf(Q.store);
    var post = toPost({ spotName: s.p.name || s.p.zh, city: cityName(), lv: levelOf(xp).lv, xp: xp, caption: cc.text, photoDataUrl: Q.photos[k] || "", hideExactTime: root.querySelector("#q2-hide").checked, now: Date.now() });
    var prev = Q.posts.slice(), old = draftOf(k), id = (old && old.id) || "p" + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36);
    Q.posts = Q.posts.filter(function (d) { return d.k !== k; }); Q.posts.unshift({ id: id, k: k, post: post }); if (Q.posts.length > 20) Q.posts.length = 20;
    if (!savePosts()) { Q.posts = prev; pMsg(tx("ที่เก็บฉบับร่างเต็ม โพสต์นี้จึงไม่ได้บันทึก")); return; }
    setPostView("f"); pMsg(cc.cleaned ? tx("ซ่อนข้อมูลติดต่อในแคปชันให้แล้ว") + " · " + tx("บันทึกฉบับร่างแล้ว") : tx("บันทึกฉบับร่างแล้ว"));
  }
  function commOn() { return !!(typeof CFG !== "undefined" && CFG && CFG.communityOn && G.Q2DNet); }
  var NETMSG = { guest: "เข้าสู่ระบบก่อนจึงจะโพสต์ขึ้นคอมมูนิตี้ได้ (ฉบับร่างยังอยู่ในเครื่อง)", no_backend: "ยังไม่ได้เชื่อมเซิร์ฟเวอร์ ฉบับร่างยังอยู่ในเครื่อง", community_off: "คอมมูนิตี้ยังปิดอยู่ ฉบับร่างยังอยู่ในเครื่อง",
    not_ready: "คอมมูนิตี้ยังไม่พร้อมบนเซิร์ฟเวอร์ (รอเปิดใช้งาน) ฉบับร่างยังอยู่ในเครื่อง", offline: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่ ฉบับร่างยังอยู่ในเครื่อง", sign_in: "ไม่มีสิทธิ์โพสต์ ลองเข้าสู่ระบบใหม่",
    limit: "โพสต์บ่อยเกินไป ลองใหม่พรุ่งนี้", bad_post: "โพสต์นี้ส่งขึ้นคอมมูนิตี้ไม่ได้", error: "ส่งไม่สำเร็จ ลองใหม่อีกครั้ง ฉบับร่างยังอยู่ในเครื่อง" };
  var netMsg = function (r) { return tx(NETMSG[r] || NETMSG.error); };
  function deletePost(id) {
    var d = null; Q.posts.forEach(function (x) { if (x.id === id) d = x; }); if (!d) return;
    var fin2 = function () { Q.posts = Q.posts.filter(function (x) { return x.id !== id; }); savePosts(); setPostView("f"); pMsg(tx("ลบโพสต์แล้ว")); };
    if (!d.rid || !commOn()) { fin2(); return; }
    pMsg(tx("กำลังลบ…")); G.Q2DNet.remove(d.rid, d.rp).then(function (r) { if (r.ok || r.reason === "not_ready") fin2(); else pMsg(tx("ลบบนคอมมูนิตี้ไม่สำเร็จ ลองใหม่เมื่อเชื่อมต่อได้") + " · " + netMsg(r.reason)); });
  }
  var pubBusy = false;
  function publishDraft(id) {
    var d = null; Q.posts.forEach(function (x) { if (x.id === id) d = x; }); if (!d || d.rid || pubBusy) return;
    if (!commOn()) { pMsg(netMsg("community_off")); return; }
    pubBusy = true; pMsg(tx("กำลังโพสต์…"));
    G.Q2DNet.publish(d.post).then(function (r) {
      pubBusy = false; if (!Q.open) return;
      if (r && r.ok) { d.rid = r.id; d.rp = r.path || ""; savePosts(); if (!root.querySelector("#q2-pv-f").hidden) renderFeed(); pMsg(tx("โพสต์ขึ้นคอมมูนิตี้แล้ว")); }
      else pMsg(netMsg(r && r.reason));
    }, function () { pubBusy = false; pMsg(netMsg("error")); });
  }
  function renderComm() {
    var box = root.querySelector("#q2-comm"); if (!commOn()) { box.innerHTML = ""; return; }
    box.innerHTML = '<p class="q2-pempty">' + esc(tx("กำลังโหลดฟีด…")) + '</p>';
    G.Q2DNet.feed().then(function (r) {
      if (!Q.open || root.querySelector("#q2-pv-m").hidden) return;
      if (!r.ok) { box.innerHTML = '<p class="q2-pempty">' + esc(netMsg(r.reason)) + '</p>'; return; }
      if (!r.rows.length) { box.innerHTML = '<p class="q2-pempty">' + esc(tx("ยังไม่มีโพสต์ในคอมมูนิตี้")) + '</p>'; return; }
      box.innerHTML = r.rows.map(function (p) {
        var u = p.photo ? G.Q2DNet.photoUrl(p.photo) : "", pp = { createdAt: p.at, hideExactTime: p.hide };
        return '<article class="q2-pcard"><div class="q2-pimg">' + (u ? '<img src="' + esc(u) + '" alt="' + esc(tx("รูปถ่ายสถานที่")) + '" loading="lazy">' : '<span aria-hidden="true">🗺️</span>') + '<i class="q2-plv">Lv.' + p.lv + '</i></div><div class="q2-pbody"><b>' + esc(p.spotName) + '</b><small>📍 ' + esc([p.city, pdate(pp)].filter(Boolean).join(" · ")) + '</small>' +
          (p.caption ? '<p>' + esc(p.caption) + '</p>' : '') + (p.mine ? '<div class="q2-pbtns"><button type="button" data-q2="commDel" data-id="' + esc(p.id) + '" data-path="' + esc(p.photo) + '">' + esc(tx("ลบโพสต์")) + '</button></div>' : '') + '</div></article>';
      }).join("");
    });
  }
  function commDelete(id, path) {
    pMsg(tx("กำลังลบ…")); G.Q2DNet.remove(id, path).then(function (r) {
      if (r.ok) { Q.posts.forEach(function (d) { if (d.rid === id) { d.rid = ""; d.rp = ""; } }); savePosts(); pMsg(tx("ลบโพสต์แล้ว")); renderComm(); }
      else pMsg(netMsg(r.reason));
    });
  }
  function dlBlob(b) { var u = URL.createObjectURL(b), a = document.createElement("a"); a.href = u; a.download = "wanla-post.png"; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }
  function deliverPost(b) {
    var f; try { f = new File([b], "wanla-post.png", { type: "image/png" }); } catch (e) { dlBlob(b); pMsg(tx("บันทึกรูปแล้ว")); return; }
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: "Wanla", text: tx("ลุยเที่ยวแบบเกมกับ Wanla") }).then(function () { pMsg(tx("แชร์แล้ว")); }, function (e) { if (!e || e.name !== "AbortError") pMsg(tx("แชร์ไม่ได้ ลองบันทึกรูปแทน")); });
    else { dlBlob(b); pMsg(tx("เครื่องนี้แชร์ตรงไม่ได้ จึงบันทึกรูปให้แทน")); }
  }
  function sharePost(id) {
    var d = null; Q.posts.forEach(function (x) { if (x.id === id) d = x; }); if (!d) return; var P = d.post;
    var go = function (im) { try { var cv = document.createElement("canvas"); cv.width = CARD_W; cv.height = POST_H; paintPost(cv.getContext("2d"), P, im); cv.toBlob(function (b) { if (!b) { pMsg(tx("สร้างการ์ดไม่สำเร็จ")); return; } deliverPost(b); }, "image/png"); } catch (e) { pMsg(tx("สร้างการ์ดไม่สำเร็จ")); } };
    if (P.photoDataUrl) { var im = document.createElement("img"); im.onload = function () { go(im); }; im.onerror = function () { go(null); }; im.src = P.photoDataUrl; } else go(null);
  }
  function paintPost(c, P, photo) {
    var W = CARD_W, H = POST_H, bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1B2A4A"); bg.addColorStop(1, "#4A2244"); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.fillStyle = "#F5CD7A"; c.beginPath(); c.arc(100, 92, 42, 0, 7); c.fill(); c.fillStyle = "#1B2A4A"; c.beginPath(); c.arc(100, 92, 33, 0, 7); c.fill();
    c.fillStyle = "#D9452E"; c.beginPath(); c.moveTo(100, 62); c.lineTo(90, 94); c.lineTo(110, 94); c.closePath(); c.fill(); c.fillStyle = "#F4EBDD"; c.beginPath(); c.moveTo(100, 122); c.lineTo(90, 90); c.lineTo(110, 90); c.closePath(); c.fill();
    c.fillStyle = "#fff"; c.font = "800 62px " + CFONT; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText("Wanla", 162, 86);
    c.fillStyle = "#F5CD7A"; c.font = "600 32px " + CFONT; c.textAlign = "right"; c.fillText(tx("ลุยเมือง 2D"), W - 56, 92);
    var bx = 40, by = 170, bw = 1000, bh = 700; c.save(); rrect(c, bx, by, bw, bh, 44); c.clip();
    if (photo) { var pw = photo.naturalWidth || photo.width || bw, ph = photo.naturalHeight || photo.height || bh, k = Math.max(bw / pw, bh / ph); c.drawImage(photo, bx + (bw - pw * k) / 2, by + (bh - ph * k) / 2, pw * k, ph * k); }
    else { var g2 = c.createLinearGradient(0, by, 0, by + bh); g2.addColorStop(0, "#2E6F5E"); g2.addColorStop(1, "#C98B3A"); c.fillStyle = g2; c.fillRect(bx, by, bw, bh); c.fillStyle = "#fff"; c.font = "220px " + CFONT; c.textAlign = "center"; c.fillText("🗺️", W / 2, by + bh / 2); }
    c.restore(); c.strokeStyle = "#F5CD7A"; c.lineWidth = 8; rrect(c, bx, by, bw, bh, 44); c.stroke();
    c.fillStyle = "#C43E0C"; rrect(c, bx + 26, by + 26, 214, 84, 42); c.fill(); c.fillStyle = "#fff"; c.font = "800 52px " + CFONT; c.textAlign = "center"; c.fillText("Lv." + P.lv, bx + 133, by + 70);
    c.save(); c.translate(bx + bw - 190, by + bh - 66); c.rotate(-.08); c.fillStyle = "rgba(255,255,255,.9)"; rrect(c, -150, -42, 300, 84, 18); c.fill(); c.strokeStyle = "#D9362B"; c.lineWidth = 6; c.stroke(); c.fillStyle = "#D9362B"; c.font = "900 44px " + CFONT; c.fillText("CHECKED IN", 0, 3); c.restore();
    c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = "#fff"; c.font = "800 64px " + CFONT; var nl = wrapLines(c, P.spotName, 920, 2); nl.forEach(function (ln, n) { c.fillText(ln, 60, 960 + n * 76); });
    var y2 = 960 + nl.length * 76 + 10; c.fillStyle = "#F5CD7A"; c.font = "600 38px " + CFONT; c.fillText("📍 " + [P.city, pdate(P)].filter(Boolean).join(" · "), 60, y2);
    if (P.caption) { c.fillStyle = "#fff"; c.font = "500 42px " + CFONT; wrapLines(c, P.caption, 940, 3).forEach(function (ln, n) { c.fillText(ln, 60, y2 + 70 + n * 56); }); }
    c.fillStyle = "rgba(255,255,255,.75)"; c.font = "600 34px " + CFONT; c.textAlign = "right"; c.fillText(P.xp + " EXP", W - 56, H - 40); c.textAlign = "left"; c.fillText(tx("ลุยเที่ยวแบบเกมกับ Wanla"), 60, H - 40);
  }
  /* ===== จบส่วนโพสต์หน้าจอ ===== */

  function build() {
    if (root) return;
    css(); root = document.createElement("div"); root.id = "q2d"; root.hidden = true; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", tx("ลุยเมือง 2D"));
    root.innerHTML = '<div class="q2-top"><button class="q2-x" type="button" data-q2="close" aria-label="' + esc(tx("ปิด")) + '">✕</button><b>' + esc(tx("ลุยเมือง 2D")) + '</b><span class="q2-beta">' + esc(tx("ทดลอง")) + '</span><span class="q2-xp" id="q2-xp"></span></div>' +
      '<div class="q2-sum"><span id="q2-sumtxt"></span><button type="button" class="q2-trbtn" data-q2="trip" id="q2-trbtn">' + esc(tx("🗺️ สรุปทริป")) + '</button></div><div class="q2-prog"><div class="q2-bar"><i id="q2-bar"></i></div><span id="q2-ptxt"></span></div>' +
      '<div class="q2-stage" id="q2-stage"><canvas id="q2-cv" role="img" aria-label="' + esc(tx("แผนที่เมือง 2D")) + '"></canvas><div class="q2-empty" id="q2-empty" hidden></div><div class="q2-live" id="q2-live" role="status" aria-live="polite"></div></div>' +
      '<div class="q2-card" id="q2-card"></div>' +
      '<div class="q2-ctl"><div class="q2-pad" id="q2-pad"><span></span><button type="button" data-dir="u" aria-label="' + esc(tx("เดินขึ้น")) + '" style="grid-column:2">▲</button><span></span><button type="button" data-dir="l" aria-label="' + esc(tx("เดินซ้าย")) + '">◀</button><span></span><button type="button" data-dir="r" aria-label="' + esc(tx("เดินขวา")) + '">▶</button><span></span><button type="button" data-dir="d" aria-label="' + esc(tx("เดินลง")) + '" style="grid-column:2">▼</button></div>' +
      '<div class="q2-act"><button type="button" data-q2="next">' + esc(tx("เดินลุยด่านถัดไป")) + '</button><button type="button" class="go" data-q2="checkin" id="q2-ci">' + esc(tx("เช็กอินด่านนี้!")) + '</button><div class="q2-photo"><button type="button" class="q2-photobtn" data-q2="photo" id="q2-pbtn"></button><img id="q2-pthumb" alt="' + esc(tx("รูปถ่ายสถานที่")) + '" hidden><button type="button" class="q2-mini" data-q2="photoDel" id="q2-pdel" hidden>' + esc(tx("ลบรูป")) + '</button><input type="file" accept="image/' + '*" id="q2-file" hidden></div><div class="q2-row2"><button type="button" class="q2-sharebtn" data-q2="share" id="q2-sh">' + esc(tx("📸 การ์ดแชร์โซเชียล")) + '</button><button type="button" class="q2-sharebtn q2-postbtn" data-q2="post" id="q2-pb">' + esc(tx("📝 โพสต์ลงคอมมูนิตี้ (ฉบับร่าง)")) + '</button></div></div></div>' +
      '<div class="q2-share" id="q2-share" hidden role="dialog" aria-modal="true" aria-label="' + esc(tx("การ์ดแชร์โซเชียล")) + '"><div class="q2-sh-in"><b>' + esc(tx("การ์ดแชร์โซเชียล")) + '</b><img id="q2-shimg" alt="' + esc(tx("ตัวอย่างการ์ดเช็กอิน")) + '"><div class="q2-sh-btns"><button type="button" class="go" data-q2="shareDo">' + esc(tx("แชร์")) + '</button><button type="button" data-q2="shareSave">' + esc(tx("บันทึกรูป PNG")) + '</button><button type="button" data-q2="shareClose">' + esc(tx("ปิดการ์ด")) + '</button></div><p id="q2-shmsg" aria-live="polite"></p></div></div>' +
      '<div class="q2-share q2-battle" id="q2-battle" hidden role="dialog" aria-modal="true"><div class="q2-bt-in"><canvas id="q2-bcv" role="img"></canvas><p class="q2-bmsg" id="q2-bmsg" role="status" aria-live="polite"></p><div class="q2-bt-btns" id="q2-bbtns"></div></div></div>' +
      '<div class="q2-share q2-trip" id="q2-trip" hidden role="dialog" aria-modal="true" aria-label="' + esc(tx("สรุปการเดินทาง")) + '"><div class="q2-sh-in"><b>' + esc(tx("สรุปการเดินทาง")) + '</b><img id="q2-tpimg" alt="' + esc(tx("อินโฟกราฟิกสรุปการเดินทาง 16:9")) + '"><p id="q2-tpinfo"></p><div class="q2-sh-btns"><button type="button" class="go" data-q2="tripShare">' + esc(tx("แชร์")) + '</button><button type="button" data-q2="tripSave">' + esc(tx("บันทึกรูป PNG (1920×1080)")) + '</button><button type="button" data-q2="tripClose">' + esc(tx("ปิด")) + '</button></div><p id="q2-tpmsg" aria-live="polite"></p></div></div>' + postHtml();
    document.body.appendChild(root); CV = root.querySelector("#q2-cv"); CX = CV.getContext("2d");
    root.addEventListener("click", onClick); root.querySelector("#q2-cap").addEventListener("input", capCount);
    var fi = root.querySelector("#q2-file"); fi.addEventListener("change", function () { var f = fi.files && fi.files[0]; fi.value = ""; if (!f) return; if (Q.bt && Q.bt.phase === "idle") attackFile(f); else attachPhoto(f); });
    var pad = root.querySelector("#q2-pad");
    var dirOf = function (e) { var b = e.target.closest && e.target.closest("[data-dir]"); return b && b.dataset.dir; };
    pad.addEventListener("pointerdown", function (e) { var d = dirOf(e); if (!d) return; e.preventDefault(); Q.held[d] = true; Q.until[d] = performance.now() + 170; try { e.target.setPointerCapture(e.pointerId); } catch (x) { } });
    var rel = function (e) { var d = dirOf(e); if (d) Q.held[d] = false; else Q.held = {}; };
    pad.addEventListener("pointerup", rel); pad.addEventListener("pointercancel", function () { Q.held = {}; }); pad.addEventListener("lostpointercapture", rel);
    CV.addEventListener("pointerdown", onCanvas); CV.addEventListener("pointermove", onCanvasMove); CV.addEventListener("pointerup", onCanvasUp); CV.addEventListener("pointercancel", function () { Q.drag = null; });
    window.addEventListener("keydown", onKey); window.addEventListener("keyup", function (e) { var d = KEYS[e.key]; if (d) Q.held[d] = false; });
    window.addEventListener("resize", function () { if (Q.open) fit(true); });
    window.addEventListener("popstate", onBack);
    try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { Q.sceneKey = ""; }); } catch (e) { }
  }
  /* ปุ่มย้อนกลับ Android / ปัดย้อน iOS: ปิดหน้าโพสต์ → การ์ดแชร์ → เกม แทนการออกจากแอป (ใช้ history 1 ชั้นตอนเกมเปิด) */
  function pushBack() { try { if (window.history && history.pushState && !(history.state && history.state.q2)) history.pushState({ q2: 1 }, ""); } catch (e) { } }
  function onBack() {
    if (!Q.open) return;
    var pbx = root.querySelector("#q2-post"), shw = root.querySelector("#q2-share");
    if (pbx && !pbx.hidden) { closePost(); pushBack(); return; }
    if (shw && !shw.hidden) { closeCard(); pushBack(); return; }
    var tpw = root.querySelector("#q2-trip"); if (tpw && !tpw.hidden) { closeTrip(); pushBack(); return; }
    if (Q.bt) { closeBattle(); pushBack(); return; }
    Q.fromBack = true; close(); Q.fromBack = false;
  }
  var KEYS = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", w: "u", s: "d", a: "l", d: "r", W: "u", S: "d", A: "l", D: "r" };
  function onKey(e) {
    if (!Q.open) return;
    var shw = root.querySelector("#q2-share");
    var pbx = root.querySelector("#q2-post");
    var tpw = root.querySelector("#q2-trip");
    if (e.key === "Escape") { if (pbx && !pbx.hidden) closePost(); else if (shw && !shw.hidden) closeCard(); else if (tpw && !tpw.hidden) closeTrip(); else if (Q.bt) closeBattle(); else close(); return; }
    if ((shw && !shw.hidden) || (pbx && !pbx.hidden) || (tpw && !tpw.hidden) || Q.bt) return;
    var d = KEYS[e.key]; if (d) { e.preventDefault(); Q.held[d] = true; Q.until[d] = performance.now() + 170; }
  }
  /* แตะหมุด = เดินไปหมุดนั้น · แตะพื้น = เดินไปตรงนั้น (ไม่มีการหมุนกล้อง) */
  function onCanvasMove(e) {
    var d = Q.drag; if (!d || e.pointerType === "mouse" && !e.buttons) return; var r = CV.getBoundingClientRect(), dy = (e.clientY - d.y) * (Q.h / r.height);
    if (!d.pan && Math.abs(dy) < 12) return; if (Q.wh <= Q.h) return; d.pan = true; Q.look = d.cam - dy; Q.look = Math.max(0, Math.min(Q.wh - Q.h, Q.look)); Q.cam.y = Q.look;
  }
  function onCanvas(e) { Q.drag = { x: e.clientX, y: e.clientY, cam: Q.cam.y, pan: false }; try { CV.setPointerCapture(e.pointerId); } catch (x) { } }
  function onCanvasUp(e) {
    var d = Q.drag; Q.drag = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 12) return;
    var r = CV.getBoundingClientRect(), x = (e.clientX - r.left) * (Q.w / r.width), y = (e.clientY - r.top) * (Q.h / r.height) + Q.cam.y, b = -1, bd = 30, mm = Q.mm;
    if (mm && x >= mm.x - 6 && x <= mm.x + mm.w + 6 && y - Q.cam.y >= mm.y - 6 && y - Q.cam.y <= mm.y + mm.h + 6) { Q.look = (y - Q.cam.y - mm.y) / mm.s - Q.h / 2; Q.look = Math.max(0, Math.min(Math.max(0, Q.wh - Q.h), Q.look)); e.preventDefault(); return; }
    Q.spins.forEach(function (p, i) { var d1 = Math.min(Math.hypot(x - p.x, y - p.y), Math.hypot(x - p.bx, y - p.by)); if (d1 < bd) { bd = d1; b = i; } });
    e.preventDefault(); if (b >= 0) walkTo(b); else { walkToPoint(x, y); syncUI(); }
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest("[data-q2]"); if (!b) return;
    var a = b.dataset.q2;
    if (a === "close") close();
    else if (a === "share") openCard();
    else if (a === "shareDo") shareCard();
    else if (a === "shareSave") { downloadCard(); shMsg(tx("บันทึกรูปแล้ว")); }
    else if (a === "shareClose") closeCard();
    else if (a === "next") { if (!Q.stops.length) { say(tx("ยังไม่มีด่านให้ลุย")); return; } var i = nextTarget(); if (i >= 0) walkTo(i); else say(tx("ครบทุกด่านของวันนี้แล้ว!")); }
    else if (a === "checkin") { if (b.getAttribute("aria-disabled") === "true" && !Q.stops.length) return; doCheckin(); }
    else if (a === "bAttack") { var bf = root.querySelector("#q2-file"); if (bf) bf.click(); }
    else if (a === "bNoPhoto") startAttack("");
    else if (a === "bBack") closeBattle();
    else if (a === "bShare") { closeBattle(); openCard(); }
    else if (a === "tripOpen") { closeBattle(); openTrip(); }
    else if (a === "trip") openTrip();
    else if (a === "tripClose") closeTrip();
    else if (a === "tripSave") { saveTrip(); tpMsg(tx("บันทึกรูปแล้ว")); }
    else if (a === "tripShare") shareTrip();
    else if (a === "post") openPost();
    else if (a === "postClose") closePost();
    else if (a === "pvCompose") setPostView("c");
    else if (a === "pvFeed") setPostView("f");
    else if (a === "postSave") savePostDraft();
    else if (a === "postDel") deletePost(b.dataset.id);
    else if (a === "pvComm") setPostView("m");
    else if (a === "postPub") publishDraft(b.dataset.id);
    else if (a === "commDel") commDelete(b.dataset.id, b.dataset.path);
    else if (a === "postShare") sharePost(b.dataset.id);
    else if (a === "photo") { if (!Q.stops.length) { say(tx("ยังไม่มีด่านให้ลุย")); return; } var fb = root.querySelector("#q2-file"); if (fb) fb.click(); }
    else if (a === "photoDel") removePhoto();
    else if (a === "reset") { var now = Date.now(); if (now - Q.resetAt < 3500) { var seen = {}; Q.stops.forEach(function (s) { if (seen[s.dkey]) return; seen[s.dkey] = 1; resetDay(Q.store, s.dkey, dayKeysOf(s.di)); }); saveStore(); Q.resetAt = 0; Q.sel = 0; Q.lastDone = -1; syncUI(); say(tx("ล้างความคืบหน้าของทั้งทริปแล้ว")); } else { Q.resetAt = now; syncUI(); } }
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
    var i = Q.lastDone >= 0 && Q.stops[Q.lastDone] && isDone(Q.lastDone) ? Q.lastDone : Q.sel, st = Q.stops[i] || Q.stops[0], p = st.p, d = st.day, city = "";
    try { var ck = typeof tripCity === "function" ? tripCity() : ""; if (ck && typeof CITIES !== "undefined" && CITIES[ck]) city = tx(CITIES[ck].th); } catch (e) { }
    var xp = xpOf(Q.store), lv = levelOf(xp);
    return { no: i + 1, name: stopName(p), city: city, date: tx(String(d && d.short || "")), done: isDone(i), dn: doneCount(), tot: Q.stops.length, xp: xp, rank: rankText(), lv: lv.lv, hasPhoto: !!photoOf(i) };
  }
  function makeCard() { var I = cardInfo(), cv = document.createElement("canvas"); cv.width = CARD_W; cv.height = CARD_H; paintCard(cv.getContext("2d"), I, snapScene(), photoOf(I.no - 1)); Q.cardInfo = I; return cv; }
  function paintCard(c, I, scn, photo) {
    var W = CARD_W, H = CARD_H;
    var bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#1B2A4A"); bg.addColorStop(.55, "#2E2250"); bg.addColorStop(1, "#4A2244"); c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var gl = c.createRadialGradient(W * .85, 120, 10, W * .85, 120, 700); gl.addColorStop(0, "rgba(245,205,122,.32)"); gl.addColorStop(1, "rgba(245,205,122,0)"); c.fillStyle = gl; c.fillRect(0, 0, W, 900);
    for (var s = 0; s < 40; s++) { c.fillStyle = "rgba(255,244,214," + (.25 + (s % 5) * .1) + ")"; c.fillRect((s * 197) % W, 12 + (s * 83) % 170, 3, 3); }
    // โลโก้ Wanla (วาดเอง) + ชื่อโหมด
    c.fillStyle = "#F5CD7A"; c.beginPath(); c.arc(112, 120, 50, 0, 7); c.fill(); c.fillStyle = "#1B2A4A"; c.beginPath(); c.arc(112, 120, 40, 0, 7); c.fill();
    c.fillStyle = "#D9452E"; c.beginPath(); c.moveTo(112, 84); c.lineTo(100, 124); c.lineTo(124, 124); c.closePath(); c.fill(); c.fillStyle = "#F4EBDD"; c.beginPath(); c.moveTo(112, 156); c.lineTo(100, 116); c.lineTo(124, 116); c.closePath(); c.fill();
    c.fillStyle = "#fff"; c.font = "800 70px " + CFONT; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText("Wanla", 184, 112);
    c.fillStyle = "#F5CD7A"; c.font = "600 34px " + CFONT; c.textAlign = "right"; c.fillText(tx("ลุยเมือง 2D"), W - 60, 120);
    // ภาพฉาก 2D (ครอปกึ่งกลางให้เต็มกรอบ)
    var bx = 40, by = 230, bw = 1000, bh = 1000, k = Math.max(bw / scn.width, bh / scn.height), iw = scn.width * k, ih = scn.height * k;
    c.save(); rrect(c, bx, by, bw, bh, 48); c.clip();
    if (photo) { var pw0 = photo.naturalWidth || photo.width || bw, ph0 = photo.naturalHeight || photo.height || bh, pk = Math.max(bw / pw0, bh / ph0); c.drawImage(photo, bx + (bw - pw0 * pk) / 2, by + (bh - ph0 * pk) / 2, pw0 * pk, ph0 * pk); }   // รูปถ่ายสถานที่ที่ผู้ใช้แนบ เต็มกรอบ
    else c.drawImage(scn, bx + (bw - iw) / 2, by + (bh - ih) / 2, iw, ih);
    c.restore();
    if (photo) { var mx = bx + 28, my = by + 28, ms = 270, mk = Math.max(ms / scn.width, ms / scn.height); c.save(); rrect(c, mx, my, ms, ms, 36); c.clip(); c.drawImage(scn, mx + (ms - scn.width * mk) / 2, my + (ms - scn.height * mk) / 2, scn.width * mk, scn.height * mk); c.restore(); c.strokeStyle = "#fff"; c.lineWidth = 8; rrect(c, mx, my, ms, ms, 36); c.stroke(); }   // แผนที่ 2D ย่อมุมซ้ายบน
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
    c.textAlign = "right"; c.fillStyle = "#F5CD7A"; c.fillText(I.rank + " · " + I.xp + " EXP", 990, 1736);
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
  /* ===== ฉากต่อสู้ RPG: ถึงด่านแล้วสู้กับมอนสเตอร์ประจำสถานที่ ด้วยรูปถ่าย = เช็กอิน ===== */
  var BT_HIT = .65, BT_END = 1.8;
  var tripDone = function () { return Q.stops.length > 0 && doneCount() === Q.stops.length; };
  function btMsg(t) { var m = root && root.querySelector("#q2-bmsg"); if (m) m.textContent = t || ""; }
  function btButtons() {
    var b = Q.bt, box = root.querySelector("#q2-bbtns"); if (!b) return; var h = "";
    if (b.phase === "idle") h = '<button type="button" class="go" data-q2="bAttack" id="q2-battack">' + esc(tx("📸 อัพรูปเช็กอินโจมตี!")) + '</button><button type="button" data-q2="bNoPhoto">' + esc(tx("✅ เช็กอินเลย (ไม่ใช้รูป)")) + '</button><button type="button" data-q2="bBack">' + esc(tx("🏃 กลับแผนที่")) + '</button>';
    else if (b.phase === "won") { var fin = tripDone(); h = (fin ? '<button type="button" class="go" data-q2="tripOpen">' + esc(tx("🗺️ ดูอินโฟกราฟิกสรุปทริป")) + '</button>' : '') + '<button type="button" class="' + (fin ? "" : "go") + '" data-q2="bBack">' + esc(tx("🏃 กลับแผนที่")) + '</button><button type="button" data-q2="bShare">' + esc(tx("📸 การ์ดแชร์โซเชียล")) + '</button>'; }
    else h = '<button type="button" disabled aria-disabled="true">' + esc(tx(b.phase === "busy" ? "กำลังเตรียมรูป…" : "⚔️ กำลังโจมตี…")) + '</button>';
    box.innerHTML = h; var f = box.querySelector("button:not([disabled])"); if (f) try { f.focus({ preventScroll: true }); } catch (e) { }
  }
  function openBattle(i) {
    var s = Q.stops[i]; if (!s || Q.bt || isDone(i)) return;
    Q.held = {}; Q.path = []; Q.arrive = -1; Q.sel = i; Q.bt = { i: i, phase: "idle", age: 0, res: null, lv0: 0, lv1: 0, note: "" };
    var el = root.querySelector("#q2-battle"); el.hidden = false; el.setAttribute("aria-label", tx("ฉากต่อสู้ประจำด่าน") + ": " + stopName(s.p));
    root.querySelector("#q2-bcv").setAttribute("aria-label", tx("ฉากต่อสู้ประจำด่าน") + ": " + stopName(s.p));
    btMsg(tx("อัพรูปสถานที่เพื่อโจมตีมอนสเตอร์ประจำด่าน")); btButtons(); syncUI();
  }
  function attackFile(file) {
    var b = Q.bt; if (!b || b.phase !== "idle") return;
    if (!file || !/^image\//.test(file.type || "")) { btMsg(tx("ไฟล์นี้ไม่ใช่รูปภาพ")); return; }
    b.phase = "busy"; btButtons();
    shrinkPhoto(file, function (d) {
      if (Q.bt !== b) return;
      if (!d) { b.phase = "idle"; btMsg(tx("ใช้รูปนี้ไม่ได้ ลองรูปอื่น")); btButtons(); return; }
      var k = Q.stops[b.i].key, ks = Object.keys(Q.photos); if (!Q.photos[k] && ks.length >= 40) { delete Q.photos[ks[0]]; delete Q.pimg[ks[0]]; }
      Q.photos[k] = d; delete Q.pimg[k]; var saved = savePhotos(); decodePhoto(k);
      startAttack(saved ? "" : tx("พื้นที่เก็บในเครื่องเต็ม รูปนี้จึงไม่ได้บันทึก"));
    });
  }
  function startAttack(note) {
    var b = Q.bt; if (!b || (b.phase !== "idle" && b.phase !== "busy")) return; var i = b.i, s = Q.stops[i];
    if (isDone(i)) { closeBattle(); return; }
    var lv0 = levelOf(xpOf(Q.store)).lv, res = checkin(Q.store, s.key, s.dkey, dayKeysOf(s.di), Date.now()), lv1 = levelOf(xpOf(Q.store)).lv; saveStore();
    b.res = res; b.lv0 = lv0; b.lv1 = lv1; b.note = note || ""; b.phase = "attack"; b.age = reduced() ? BT_END : 0; Q.lastDone = i;
    for (var k = 1; k <= Q.stops.length; k++) { var j = (i + k) % Q.stops.length; if (!isDone(j)) { Q.sel = j; break; } }
    var shb = root.querySelector("#q2-sh"); if (shb) shb.classList.add("hot");
    btMsg(note || ""); btButtons(); syncUI();
  }
  function wonText(b) {
    var t = tx("เช็กอินสำเร็จ!") + " +" + b.res.added + " EXP"; if (b.lv1 > b.lv0) t += " · " + tx("เลเวลอัป!") + " Lv." + b.lv1; if (b.res.bonus) t += " · +" + b.res.bonus + " EXP";
    if (tripDone()) t += " · " + tx("ครบทุกด่านแล้ว!"); if (b.note) t += " · " + b.note; return t;
  }
  function tickBt(dt) {
    var b = Q.bt; if (!b) return; b.age += dt;
    if (b.phase === "attack" && b.age >= BT_END) { b.phase = "won"; b.age = 0; btMsg(wonText(b)); btButtons(); }
  }
  function worldFx(b) {
    var p = Q.pins[b.i]; if (!p) return; var sp = Q.spins[b.i] || { bx: p.x, by: p.y }, res = b.res, cy = Q.cam.y, H = Q.h, fin = tripDone();
    celebrate(sp.bx, sp.by, !!(res.dayDone || fin)); Q.jump = .7;
    var spc = ["#F5CD7A", "#fff", "#F07A45", "#7BE0D1"], spk = []; for (var sk = 0; sk < 14; sk++) spk.push({ a: sk / 14 * 6.283 + sk * .3, d: 26 + (sk % 4) * 14, s: .7 + (sk % 3) * .35, c: spc[sk % 4] });
    Q.stamp = { x: sp.bx, y: sp.by, age: 0, sp: spk };
    Q.floats.push({ x: sp.bx, y: sp.by - 26, t: "+" + res.added + " EXP", c: "#F5CD7A", sz: 20, life: 1 });
    if (b.lv1 > b.lv0) { Q.lvup = { age: 0, lv: b.lv1 }; Q.floats.push({ x: Q.w / 2, y: cy + H * .26, t: "LEVEL UP!", c: "#FFE27A", sz: 30, life: 1.7 }); Q.jump = 1.1; }
    if (res.bonus) Q.floats.push({ x: Q.w / 2, y: cy + H * .42, t: tx("ครบทุกด่าน!") + " +" + res.bonus + " EXP", c: "#fff", sz: 22, life: 1.4 });
    say(fin ? tx("ครบทุกด่านแล้ว! อินโฟกราฟิกสรุปทริปพร้อมแล้ว") : res.dayDone ? tx("ครบทุกด่านของวันนี้แล้ว!") : tx("เช็กอินสำเร็จ!"));
  }
  function closeBattle(silent) {
    var b = Q.bt; if (!b) return; Q.bt = null; var el = root.querySelector("#q2-battle"); el.hidden = true;
    if (!silent && (b.phase === "attack" || b.phase === "won")) worldFx(b);
    syncUI(); var ci = root.querySelector("#q2-ci"); if (ci && !silent) try { ci.focus({ preventScroll: true }); } catch (e) { }
  }
  function drawHero(c, x, y, s, ts, dir, walk) {
    var sx = CX, sc0 = Q.ch, sj = Q.jump; CX = c; Q.ch = { x: x / s, y: y / s, face: 1, walk: walk ? 1 : 0, dir: dir, hd: 0, ph: ts * 10, h: 0 }; Q.jump = 0;
    c.save(); c.scale(s, s); try { drawChar(ts); } finally { c.restore(); CX = sx; Q.ch = sc0; Q.jump = sj; }
  }
  function btScenery(c, kind, W, H, hz, hu, dk) {
    c.save();
    [[.2, .5, .34], [.62, .62, .4], [.92, .5, .3]].forEach(function (h) { c.fillStyle = dk ? shade(hu[1], -.55) : shade(hu[1], .35); c.beginPath(); c.ellipse(W * h[0], hz, W * h[2], H * h[1] * .3, 0, Math.PI, 0); c.fill(); });
    if (kind === "panda" || kind === "nature") {
      for (var k = 0; k < 9; k++) { var x = W * (k + .5) / 9 + Math.sin(k * 3.1) * 10, top = hz - H * (.2 + .1 * ((k * 5) % 3)); c.fillStyle = dk ? "#2F6A3A" : "#6FB04E"; c.fillRect(x - 4, top, 8, hz - top); c.fillStyle = dk ? "#1E4A26" : "#4E8E3A"; for (var y = top + 18; y < hz; y += 26) c.fillRect(x - 5, y, 10, 2.4); c.fillStyle = dk ? "#3C8040" : "#8CCB62"; c.beginPath(); c.ellipse(x + 10, top + 8, 11, 3.4, -.5, 0, 7); c.fill(); }
    } else if (kind === "temple") {
      for (var t = 0; t < 4; t++) { var w = 120 - t * 22, y2 = hz - 14 - t * 44, cx = W * .25; c.fillStyle = dk ? "#7A2A1C" : "#C8402A"; c.fillRect(cx - w / 2 + 8, y2 - 24, w - 16, 24); c.fillStyle = dk ? "#1E2A36" : "#3A4A5A"; c.beginPath(); c.moveTo(cx - w / 2 - 12, y2 - 24); c.quadraticCurveTo(cx - w / 2, y2 - 28, cx - w / 4, y2 - 42); c.lineTo(cx + w / 4, y2 - 42); c.quadraticCurveTo(cx + w / 2, y2 - 28, cx + w / 2 + 12, y2 - 24); c.closePath(); c.fill(); }
    } else if (kind === "hotpot" || kind === "eat" || kind === "market") {
      var ry = H * .2; c.strokeStyle = dk ? "#C99A3A" : "#8A5A12"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, ry); c.quadraticCurveTo(W / 2, ry + 18, W, ry); c.stroke();
      for (var l = 0; l < 6; l++) { var lx = W * (l + .5) / 6, ly = ry + 9 + Math.sin(l / 5 * Math.PI) * 9; var gg = c.createRadialGradient(lx, ly + 22, 2, lx, ly + 22, 34); gg.addColorStop(0, "rgba(255,200,120,.45)"); gg.addColorStop(1, "rgba(255,200,120,0)"); c.fillStyle = gg; c.fillRect(lx - 36, ly - 10, 72, 70); c.fillStyle = dk ? "#B0382A" : "#E4472E"; c.beginPath(); c.ellipse(lx, ly + 22, 12, 16, 0, 0, 7); c.fill(); c.fillStyle = "#F5CD7A"; c.fillRect(lx - 6, ly + 5, 12, 3); c.fillRect(lx - 6, ly + 36, 12, 3); }
    } else if (kind === "cafe") {
      for (var q = 0; q < 12; q++) { c.fillStyle = "rgba(255,226,160," + (dk ? .14 : .3) + ")"; c.beginPath(); c.arc(W * ((q * 37) % 100) / 100, H * (.22 + ((q * 53) % 30) / 100), 10 + (q % 4) * 7, 0, 7); c.fill(); }
    } else {
      for (var r = 0; r < 12; r++) { var an = Math.PI + (r + .5) * Math.PI / 12; c.fillStyle = dk ? "rgba(255,255,255,.05)" : "rgba(255,255,255,.28)"; c.beginPath(); c.moveTo(W * .5, hz); c.lineTo(W * .5 + Math.cos(an - .09) * W, hz + Math.sin(an - .09) * W); c.lineTo(W * .5 + Math.cos(an + .09) * W, hz + Math.sin(an + .09) * W); c.closePath(); c.fill(); }
    }
    c.restore();
  }
  function drawBattle(t) {
    var b = Q.bt; if (!b || !Q.stops[b.i]) return;
    var cv = root.querySelector("#q2-bcv"), r = cv.getBoundingClientRect(), W = Math.max(120, Math.round(r.width)), H = Math.max(120, Math.round(r.height)), d = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    var c = cv.getContext("2d"), ts = t / 1000, p = Q.stops[b.i].p, kind = iconOf(p), hu = LMHUE[kind] || LMHUE.photo, dk = isDark(), hz = H * .6, a = b.phase === "attack" ? b.age : b.phase === "won" ? BT_END + 1 : 0;
    FD = dk; STILL = reduced();
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H);
    var sk = c.createLinearGradient(0, 0, 0, hz); sk.addColorStop(0, dk ? "#12163A" : shade(hu[0], .3)); sk.addColorStop(1, dk ? shade(hu[0], -.6) : shade(hu[0], .72)); c.fillStyle = sk; c.fillRect(0, 0, W, hz);
    btScenery(c, kind, W, H, hz, hu, dk);
    var gd = c.createLinearGradient(0, hz, 0, H); gd.addColorStop(0, dk ? shade(hu[1], -.45) : shade(hu[1], .1)); gd.addColorStop(1, dk ? shade(hu[1], -.75) : shade(hu[1], -.3)); c.fillStyle = gd; c.fillRect(0, hz, W, H - hz);
    c.strokeStyle = "rgba(255,255,255,.16)"; c.lineWidth = 1.2; for (var k = 1; k < 6; k++) { var yy = hz + (H - hz) * k * k / 36; c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke(); }
    var hp = a < BT_HIT ? 1 : Math.max(0, 1 - (a - BT_HIT) / .6), ko = a >= BT_HIT + .3, fade = a < 1.25 ? 1 : Math.max(0, 1 - (a - 1.25) / .55);
    var bs = Math.min(W * .2, H * .17) / 10, bx = W * .68, by = H * .36 + (STILL ? 0 : Math.sin(ts * 2.4) * 5), shake = a > BT_HIT && a < BT_HIT + .3 ? Math.sin(a * 70) * 7 * (1 - (a - BT_HIT) / .3) : 0;
    if (fade > 0) { c.save(); c.globalAlpha = fade; ell(c, bx, hz + (H - hz) * .2, bs * 9, bs * 2.4, "rgba(0,0,0,.28)"); c.translate(bx + shake, by); c.scale(bs, bs); drawLM(c, kind, { t: ts }); bossFace(c, kind, ko ? "ko" : "angry"); c.restore(); }
    var hs = Math.min(2.6, H / 175), hxp = W * .26 + (a > .18 && a < .5 ? Math.sin((a - .18) / .32 * Math.PI) * W * .07 : 0), hyp = H * .84;
    drawHero(c, hxp, hyp, hs, ts, "r", a > .18 && a < .5);
    if (b.phase === "attack" && a < BT_HIT) {
      if (a < .18) { c.fillStyle = "rgba(255,255,255," + (.7 * (1 - a / .18)) + ")"; c.fillRect(0, 0, W, H); }
      else {
        var u = (a - .18) / .47, px = hxp + 40 + (bx - hxp - 40) * u, py = hyp - 70 + (by - hyp + 70) * u - Math.sin(u * Math.PI) * 50, im = photoOf(b.i);
        c.save(); c.translate(px, py); c.rotate(u * 9);
        if (im) { var ps = 56, ih = ps * ((im.naturalHeight / im.naturalWidth) || 1); c.fillStyle = "#fff"; c.fillRect(-ps / 2 - 4, -ih / 2 - 4, ps + 8, ih + 12); c.drawImage(im, -ps / 2, -ih / 2, ps, ih); }
        else { c.fillStyle = "#FFE27A"; star4(c, 0, 0, 22); c.fillStyle = "#fff"; star4(c, 0, 0, 10); }
        c.restore();
      }
    }
    c.textBaseline = "middle"; c.textAlign = "center";
    if (a >= BT_HIT && a < BT_HIT + .45) {
      var q = (a - BT_HIT) / .45; c.save(); c.globalAlpha = 1 - q; c.fillStyle = "#FFF3B0"; star4(c, bx, by, 30 + q * 70); c.fillStyle = "#fff"; star4(c, bx, by, 14 + q * 30);
      c.font = "900 " + Math.round(26 + q * 8) + "px " + CFONT; c.lineWidth = 5; c.lineJoin = "round"; c.strokeStyle = "#7A2410"; var hy2 = by + bs * 13 - q * 20; c.strokeText("HIT!", bx, hy2); c.fillStyle = "#FFE27A"; c.fillText("HIT!", bx, hy2); c.restore();
    }
    // กล่องชื่อมอนสเตอร์ + HP (มุมซ้ายบน)
    var nx = 10, ny = 10, nw = Math.min(W - 20, Math.max(180, W * .62)), nh = 56;
    c.fillStyle = "rgba(18,22,44,.88)"; rrect(c, nx, ny, nw, nh, 12); c.fill(); c.strokeStyle = "#F5CD7A"; c.lineWidth = 2; c.stroke();
    c.textAlign = "left"; c.fillStyle = "#FFE27A"; c.font = "800 13px " + CFONT; var lt = "Lv." + (b.i + 1); c.fillText(lt, nx + 12, ny + 15); var lw = c.measureText(lt + "  ").width;
    c.fillStyle = "#fff"; c.font = "700 14px " + CFONT; c.fillText(wrapLines(c, stopName(p), nw - 24 - lw, 1)[0] || "", nx + 12 + lw, ny + 15);
    var hx = nx + 12, hy = ny + 30, hw = nw - 24; c.fillStyle = "rgba(0,0,0,.55)"; rrect(c, hx, hy, hw, 14, 7); c.fill();
    if (hp > 0) { var hg = c.createLinearGradient(hx, 0, hx + hw, 0); hg.addColorStop(0, "#E4572E"); hg.addColorStop(1, "#F5A03A"); c.fillStyle = hg; rrect(c, hx + 1.5, hy + 1.5, Math.max(10, (hw - 3) * hp), 11, 5.5); c.fill(); }
    c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 1; rrect(c, hx, hy, hw, 14, 7); c.stroke(); c.fillStyle = "#fff"; c.font = "800 10px " + CFONT; c.textAlign = "center"; c.fillText("HP " + Math.round(hp * 100) + "%", hx + hw / 2, hy + 7.5);
    // กล่องผู้เล่น (มุมขวาล่าง)
    var lv = levelOf(xpOf(Q.store)), bw2 = Math.min(150, W * .44), bh2 = 62, bx2 = W - bw2 - 10, by2 = H - bh2 - 10;
    c.fillStyle = "rgba(18,22,44,.88)"; rrect(c, bx2, by2, bw2, bh2, 12); c.fill(); c.strokeStyle = "#F5CD7A"; c.lineWidth = 2; c.stroke();
    c.textAlign = "left"; c.fillStyle = "#FFE27A"; c.font = "800 13px " + CFONT; c.fillText("Lv." + lv.lv, bx2 + 10, by2 + 14); c.fillStyle = "#fff"; c.font = "600 11px " + CFONT; c.fillText(wrapLines(c, tx(titleOf(lv.lv)), bw2 - 70, 1)[0] || "", bx2 + 54, by2 + 14);
    c.fillStyle = "rgba(0,0,0,.55)"; rrect(c, bx2 + 10, by2 + 26, bw2 - 20, 9, 4.5); c.fill(); c.fillStyle = "#3FC46A"; rrect(c, bx2 + 11, by2 + 27, bw2 - 22, 7, 3.5); c.fill();
    c.fillStyle = "rgba(0,0,0,.55)"; rrect(c, bx2 + 10, by2 + 42, bw2 - 20, 11, 5.5); c.fill(); var fr = Math.max(0, Math.min(1, lv.into / lv.need)); if (fr > 0) { c.fillStyle = "#F5CD7A"; rrect(c, bx2 + 11, by2 + 43, Math.max(8, (bw2 - 22) * fr), 9, 4.5); c.fill(); }
    c.fillStyle = "#fff"; c.font = "800 8.5px " + CFONT; c.textAlign = "center"; c.fillText("EXP " + lv.into + "/" + lv.need, bx2 + bw2 / 2, by2 + 48);
    if (b.phase === "won") {
      var pop = 1 + Math.max(0, .3 - b.age) * 1.2; c.save(); c.globalAlpha = Math.min(1, b.age / .2); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
      var line = function (txt, y3, sz, col) { c.font = "900 " + Math.round(sz * pop) + "px " + CFONT; c.lineWidth = 6; c.strokeStyle = "#5A2A10"; c.strokeText(txt, W / 2, y3); c.fillStyle = col; c.fillText(txt, W / 2, y3); };
      line("VICTORY!", H * .28, Math.min(52, W * .13), "#FFE27A"); line("+" + b.res.added + " EXP", H * .40, Math.min(32, W * .085), "#fff");
      var y4 = H * .50; if (b.lv1 > b.lv0) { line("LEVEL UP!  Lv." + b.lv1, y4, Math.min(34, W * .09), "#9BFFB0"); y4 += H * .1; }
      if (tripDone()) line(tx("ครบทุกด่านแล้ว!"), y4, Math.min(26, W * .07), "#FFD0A0");
      c.restore();
    }
  }
  function doCheckin() {
    var i = Q.sel, s = Q.stops[i]; if (!s) return;
    if (isDone(i)) { say(tx("ด่านนี้เช็กอินแล้ว")); return; }
    if (!near(i)) { say(tx("เดินไปที่หมุดก่อน แล้วค่อยเช็กอิน")); return; }
    openBattle(i);
  }

  /* ===== อินโฟกราฟิกสรุปการเดินทาง 16:9 (1920x1080) ===== */
  function tripInfo() {
    var lvl = levelOf(xpOf(Q.store)), dsn = {}, dn = doneCount(), tot = Q.stops.length;
    var stops = Q.stops.map(function (s, i) { dsn[s.di] = 1; return { no: i + 1, name: stopName(s.p), day: s.di + 1, kind: iconOf(s.p), done: isDone(i), photo: photoOf(i) }; });
    return { stops: stops, dn: dn, tot: tot, days: Object.keys(dsn).length, xp: xpOf(Q.store), lv: lvl.lv, rank: rankText(), complete: tot > 0 && dn === tot };
  }
  function tpMsg(t) { var m = root.querySelector("#q2-tpmsg"); if (m) m.textContent = t || ""; }
  function openTrip() {
    if (!Q.stops.length) { say(tx("ยังไม่มีด่านให้ลุย")); return; }
    var I = tripInfo(), cv = document.createElement("canvas"); cv.width = 1920; cv.height = 1080;
    try { paintTrip(cv.getContext("2d"), I); } catch (e) { say(tx("สร้างภาพสรุปไม่สำเร็จ")); return; }
    cv.toBlob(function (b) {
      if (!b) { say(tx("สร้างภาพสรุปไม่สำเร็จ")); return; }
      if (Q.tripUrl) URL.revokeObjectURL(Q.tripUrl); Q.tripBlob = b; Q.tripUrl = URL.createObjectURL(b);
      root.querySelector("#q2-tpimg").src = Q.tripUrl; Q.tripInfo = I;
      root.querySelector("#q2-tpinfo").textContent = I.complete ? tx("ครบทุกด่านแล้ว!") + " " + I.dn + "/" + I.tot : tx("ยังเช็กอินไม่ครบ") + " " + I.dn + "/" + I.tot + " · " + tx("นี่คือภาพสรุประหว่างทาง");
      tpMsg(""); var bx = root.querySelector("#q2-trip"); bx.hidden = false; var f = bx.querySelector("[data-q2=tripShare]"); try { f.focus({ preventScroll: true }); } catch (e) { }
    }, "image/png");
    var tb = root.querySelector("#q2-trbtn"); if (tb) tb.classList.remove("hot");
  }
  function closeTrip() {
    if (!root) return; var bx = root.querySelector("#q2-trip"); if (!bx || bx.hidden) return; bx.hidden = true; root.querySelector("#q2-tpimg").removeAttribute("src");
    if (Q.tripUrl) { URL.revokeObjectURL(Q.tripUrl); Q.tripUrl = ""; } Q.tripBlob = null;
    var tb = root.querySelector("#q2-trbtn"); if (tb) try { tb.focus({ preventScroll: true }); } catch (e) { }
  }
  function saveTrip() { if (!Q.tripUrl) return; var a = document.createElement("a"); a.href = Q.tripUrl; a.download = "wanla-trip-summary.png"; a.style.display = "none"; document.body.appendChild(a); a.click(); a.remove(); }
  function shareTrip() {
    if (!Q.tripBlob) return; var f; try { f = new File([Q.tripBlob], "wanla-trip-summary.png", { type: "image/png" }); } catch (e) { saveTrip(); tpMsg(tx("บันทึกรูปแล้ว")); return; }
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: "Wanla", text: tx("ลุยเที่ยวแบบเกมกับ Wanla") }).then(function () { tpMsg(tx("แชร์แล้ว")); }, function (e) { if (!e || e.name !== "AbortError") tpMsg(tx("แชร์ไม่ได้ ลองบันทึกรูปแทน")); });
    else { saveTrip(); tpMsg(tx("เครื่องนี้แชร์ตรงไม่ได้ จึงบันทึกรูปให้แทน")); }
  }
  function setDay(di) {   // โฟกัสไปด่านแรกของวันนั้น (กล้องตาม) · ทุกวันอยู่ในแผนที่เดียว
    var j = -1; for (var i = 0; i < Q.stops.length; i++) if (Q.stops[i].di === di) { j = i; break; }
    if (j < 0) return; Q.day = di; Q.sel = j; Q.path = []; Q.held = {}; Q.arrive = -1; Q.ch.x = Q.pins[j].x; Q.ch.y = Q.pins[j].y + 18; Q.cam.y = camTarget(); syncUI();
  }
  function fit(keep) {
    var st = root.querySelector("#q2-stage"), w = Math.max(200, Math.round(st.clientWidth)), h = Math.max(160, Math.round(st.clientHeight)), fx = Q.w ? Q.ch.x / Q.w : 0, fy = Q.wh ? Q.ch.y / Q.wh : 0;
    DPR = Math.min(2, window.devicePixelRatio || 1); Q.w = w; Q.h = h; CV.width = Math.round(w * DPR); CV.height = Math.round(h * DPR);
    Q.look = null; var L = geoTrail(Q.stops.map(function (z) { return { ll: z.p.ll, di: z.di }; }), w, { h: h, top: 120, bottom: 100, m: 34 }); Q.pins = L.pins; Q.geo = !!L.geo; Q.spawn = L.spawn; Q.wh = L.height;
    if (keep && fx) { Q.ch.x = fx * w; Q.ch.y = Math.min(Q.wh - 8, fy * Q.wh); } else { var f0 = Q.sel > 0 && Q.pins[Q.sel - 1] ? Q.pins[Q.sel - 1] : L.spawn; Q.ch.x = f0.x; Q.ch.y = f0.y; }
    Q.path = []; Q.arrive = -1; Q.sceneKey = ""; buildScene(); Q.cam.y = camTarget();
    if (Q.pins[Q.sel]) { Q.ch.hd = Math.atan2(Q.pins[Q.sel].y - Q.ch.y, Q.pins[Q.sel].x - Q.ch.x); Q.ch.dir = Math.abs(Q.pins[Q.sel].x - Q.ch.x) > Math.abs(Q.pins[Q.sel].y - Q.ch.y) ? "r" : "d"; }
  }

  function syncUI() {
    if (!root) return;
    var tot = Q.stops.length, dn = doneCount(), xp = xpOf(Q.store), lv = levelOf(xp), en = typeof LANG !== "undefined" && LANG === "en", dsn = {};
    Q.stops.forEach(function (z) { dsn[z.di] = 1; }); var nd = Object.keys(dsn).length;
    root.querySelector("#q2-xp").innerHTML = "Lv." + lv.lv + " · " + esc(tx(titleOf(lv.lv))) + "<i>" + xp + " EXP (" + lv.into + "/" + lv.need + ")</i>";
    root.querySelector("#q2-sumtxt").textContent = tot + " " + (en ? "stages" : "ด่าน") + " · " + nd + " " + (en ? "days" : "วัน");
    var trb = root.querySelector("#q2-trbtn"); trb.setAttribute("aria-disabled", tot ? "false" : "true"); trb.classList.toggle("hot", tot > 0 && dn === tot && !Q.tripUrl);
    root.querySelector("#q2-bar").style.width = tot ? Math.round(dn / tot * 100) + "%" : "0%";
    root.querySelector("#q2-ptxt").textContent = tx("เช็กอินแล้ว") + " " + dn + "/" + tot + " " + (en ? "stages" : "ด่าน");
    var pb = root.querySelector("#q2-pbtn"), pt = root.querySelector("#q2-pthumb"), pd = root.querySelector("#q2-pdel"), pst = Q.stops[Q.sel], pk = pst ? keyOfStop(pst.p) : "", ph = !!(pk && Q.photos[pk]);
    pb.textContent = tx(ph ? "📷 เปลี่ยนรูปถ่าย" : "📷 แนบรูปถ่ายสถานที่"); pb.setAttribute("aria-disabled", tot ? "false" : "true"); pt.hidden = !ph; pd.hidden = !ph; if (ph) { if (pt.getAttribute("src") !== Q.photos[pk]) pt.src = Q.photos[pk]; } else pt.removeAttribute("src");
    var pob = root.querySelector("#q2-pb"); if (pob) pob.setAttribute("aria-disabled", tot ? "false" : "true");
    var shb2 = root.querySelector("#q2-sh"); if (shb2) shb2.setAttribute("aria-disabled", tot ? "false" : "true");
    var empty = root.querySelector("#q2-empty"), card = root.querySelector("#q2-card"), ci = root.querySelector("#q2-ci"), nx = root.querySelector('[data-q2="next"]');
    if (!tot) {
      empty.hidden = false; empty.innerHTML = '<span style="font-size:42px" aria-hidden="true">🗺️</span><b>' + esc(tx("ทริปนี้ยังไม่มีจุดเที่ยว")) + '</b><span>' + esc(tx("เพิ่มที่เที่ยวในทริปก่อน แล้วกลับมาลุยด่านได้เลย")) + '</span><button type="button" class="go" data-q2="close" style="min-height:48px;padding:0 18px;border-radius:12px;border:2px solid var(--accent);background:var(--accent);color:#fff;font-size:16px;font-weight:600;cursor:pointer">' + esc(tx("ปิด")) + '</button>';
      card.innerHTML = '<p class="st">' + esc(tx("ยังไม่มีด่านให้ลุย")) + '</p>'; ci.setAttribute("aria-disabled", "true"); nx.setAttribute("aria-disabled", "true"); nx.textContent = tx("เดินลุยด่านถัดไป"); return;
    }
    nx.setAttribute("aria-disabled", "false");
    empty.hidden = true;
    var s = Q.stops[Q.sel] || Q.stops[0], p = s.p, done = isDone(Q.sel), nr = near(Q.sel), t = s.t, time = t && (t.arr != null || t.dep != null) ? "🕘 " + hm(t.arr != null ? t.arr : t.dep) + (t.dep != null && t.arr != null ? "–" + hm(t.dep) : "") : "🕘 " + tx("ยังไม่กำหนดเวลา");
    var stt = done ? "✅ " + tx("เช็กอินแล้ว") : nr ? "📍 " + tx("ถึงแล้ว พร้อมเช็กอิน") : Q.ch.walk ? "🚶 " + tx("กำลังเดินไปด่านนี้…") : "🧭 " + tx("เดินไปที่หมุดก่อน");
    card.innerHTML = '<h3><span class="q2-no">' + (Q.sel + 1) + '</span><span>' + esc(p.name || p.zh) + '</span><span class="q2-tg">' + esc(tx(TAGNAME[p.tag] || "จุดแวะ")) + '</span><span class="q2-tg">' + esc("D" + (s.di + 1) + " · " + tx(String(s.day && s.day.short || ""))) + '</span></h3><p>' + esc(time) + '</p><p>🎯 ' + esc(tx("มินิภารกิจ")) + ': ' + esc(tx(missionOf(p))) + '</p><p class="st">' + esc(stt) + ' <button type="button" class="q2-mini" data-q2="reset">' + esc(Q.resetAt && Date.now() - Q.resetAt < 3500 ? tx("แตะอีกครั้งเพื่อล้าง") : tx("ล้างทั้งทริป")) + '</button></p>';
    ci.setAttribute("aria-disabled", done || !nr ? "true" : "false");
    nx.textContent = tx(nextTarget() === Q.sel && !near(Q.sel) && !done ? "เดินไปด่านนี้" : "เดินลุยด่านถัดไป");
  }

  function focusDay(di) {   // เปิดจากปุ่มของวันไหน → ไปด่านถัดไปที่ยังไม่เช็กอินของวันนั้น (ไม่มี → ด่านแรกของวัน)
    var j = -1, k = -1; for (var i = 0; i < Q.stops.length; i++) if (Q.stops[i].di === di) { if (k < 0) k = i; if (!isDone(i)) { j = i; break; } }
    if (j < 0) j = k; if (j < 0) return;
    Q.day = di; Q.sel = j; Q.ch.x = Q.pins[j].x; Q.ch.y = Q.pins[j].y + 18; Q.cam.y = camTarget();
  }
  function open(day) {
    if (typeof S === "undefined" || !S.days || !S.days.length) return;
    build(); loadStore(); loadPhotos(); loadPosts(); Q.open = true; pushBack(); root.hidden = false; document.documentElement.style.overflow = "hidden"; root.setAttribute("aria-label", tx("ลุยเมือง 2D")); Q.hint = 0; Q.drag = null; Q.ch.ph = 0; Q.lvup = null;
    Q.day = typeof cur === "number" && S.days[cur] ? cur : 0; Q.bt = null; Q.arrive = -1; Q.held = {}; Q.until = {}; Q.parts = []; Q.floats = []; Q.prints = []; Q.dust = []; Q.jump = 0; clearTimeout(say.t); Q.msg = ""; root.querySelector("#q2-live").textContent = "";
    buildStops(); var f = 0; for (var i = 0; i < Q.stops.length; i++) if (!isDone(i)) { f = i; break; } Q.sel = f; Q.sceneKey = ""; var bt0 = root.querySelector("#q2-battle"); if (bt0) bt0.hidden = true;
    fit(false); if (typeof day === "number") focusDay(day); syncUI(); Q.last = 0; if (!Q.raf) Q.raf = requestAnimationFrame(loop);
    var x = root.querySelector(".q2-x"); try { x.focus({ preventScroll: true }); } catch (e) { }
  }
  function close() { if (!Q.open) return; var viaBack = Q.fromBack; closePost(); closeCard(); closeTrip(); closeBattle(true); Q.open = false; if (!viaBack) try { if (window.history && history.state && history.state.q2) history.back(); } catch (e) { } root.hidden = true; document.documentElement.style.overflow = ""; Q.held = {}; Q.path = []; var b = document.querySelector(".q2d-entry"); if (b) try { b.focus({ preventScroll: true }); } catch (e) { } }

  /* ปุ่มทางเข้าในหน้าทริป (วัน) · ใส่ตามหลังหัวข้อวัน ไม่แตะข้อมูลทริป */
  function mount() {
    var v = document.getElementById("v-days"); if (!v) return;
    var head = v.querySelector(".day-head");
    if (!head || v.querySelector(".q2d-entry")) return;
    if (!head.querySelector(".no")) head.classList.add("q2d-nopill");
    css();
    var b = document.createElement("button"); b.type = "button"; b.className = "q2d-entry"; b.setAttribute("data-q2d-open", "1");
    b.innerHTML = '<span aria-hidden="true">🎮</span><span>' + esc(tx("ลุยเมือง 2D")) + '</span>';
    b.setAttribute("aria-label", tx("ลุยเมือง 2D"));
    head.appendChild(b);
  }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-q2d-open]"); if (b) open(typeof cur === "number" ? cur : undefined); });
  var v0 = document.getElementById("v-days");
  if (v0) { new MutationObserver(function () { mount(); }).observe(v0, { childList: true }); mount(); }

  /* ===== adapter ต่อหลังบ้านคอมมูนิตี้ (ยังไม่ทำงานจนกว่า CFG.communityOn เปิด + มี publisher) ===== */
  var publisher = null;
  G.Q2DCommunity = {
    version: 1, kind: "quest_checkin", toPost: toPost, okPost: okPost,
    drafts: function () { loadPosts(); return Q.posts.map(function (d) { return JSON.parse(JSON.stringify(d.post)); }); },
    setPublisher: function (fn) { publisher = typeof fn === "function" ? fn : null; },
    publish: function (post) {
      if (!(typeof CFG !== "undefined" && CFG && CFG.communityOn)) return Promise.resolve({ ok: false, reason: "community_off" });
      var pub = publisher || (G.Q2DNet && G.Q2DNet.publish); if (!pub) return Promise.resolve({ ok: false, reason: "no_backend" });
      if (!okPost(post)) return Promise.resolve({ ok: false, reason: "bad_post" });
      try { return Promise.resolve(pub(JSON.parse(JSON.stringify(post)))).then(function (r) { var good = !!(r && r.ok !== false); return good ? { ok: true, result: r } : { ok: false, reason: String((r && r.reason) || "error"), result: r }; }, function () { return { ok: false, reason: "error" }; }); } catch (e) { return Promise.resolve({ ok: false, reason: "error" }); }
    }
  };

  G.Q2D = { focus: focusDay, trip: function () { var bx = root && root.querySelector("#q2-trip"); return { open: !!(bx && !bx.hidden), w: 1920, h: 1080 }; }, open: open, close: close, card: function () { return Q.cardInfo ? { info: Q.cardInfo, w: CARD_W, h: CARD_H, open: !!(root && !root.querySelector("#q2-share").hidden) } : null; }, setDay: function (i) { if (Q.open) setDay(i); }, get: function () { var sc = Q.scene; return { geo: !!Q.geo, mm: !!Q.mm, look: Q.look, kinds: Q.stops.map(function (z) { return iconOf(z.p); }), days: Q.stops.map(function (z) { return z.di; }), wh: Q.wh, camY: Q.cam.y, bt: Q.bt ? { phase: Q.bt.phase, i: Q.bt.i } : null, open: Q.open, day: Q.day, sel: Q.sel, w: Q.w, h: Q.h, ch: { x: Q.ch.x, y: Q.ch.y, walk: Q.ch.walk, dir: Q.ch.dir, hd: Q.ch.hd }, spins: Q.spins.map(function (p) { return { x: p.x, y: p.y, bx: p.bx, by: p.by }; }), objs: sc ? sc.objs.length : 0, cnt: sc ? sc.cnt : {}, jump: Q.jump, prints: Q.prints.length, dust: Q.dust.length, compass: Q.compass, hud: Q.hud || null, river: !!Q.river, bridges: Q.bridgeX.length, lamps: Q.lamps.length, pins: Q.pins.map(function (p) { return { x: p.x, y: p.y }; }), spawn: Q.spawn, stops: Q.stops.length, done: doneCount(), pathLen: Q.path.length, stamp: !!Q.stamp, lvup: !!Q.lvup, parts: Q.parts.length, floats: Q.floats.map(function (f) { return f.t; }), xp: xpOf(Q.store), lv: levelOf(xpOf(Q.store)).lv, photos: Object.keys(Q.photos).length, posts: Q.posts.length, postOpen: !!(root && root.querySelector("#q2-post") && !root.querySelector("#q2-post").hidden), photoHere: !!(Q.stops[Q.sel] && Q.photos[keyOfStop(Q.stops[Q.sel].p)]) }; } };
})();
