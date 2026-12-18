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
  var Q = { open: false, day: 0, sel: 0, store: emptyStore(), stops: [], pins: [], spawn: { x: 0, y: 0 }, w: 0, h: 0, ch: { x: 0, y: 0, face: 1, walk: 0 }, path: [], held: {}, until: {}, parts: [], floats: [], scene: null, sceneKey: "", raf: 0, last: 0, resetAt: 0, msg: "" };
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
  function buildScene() {
    var dark = isDark(), P = PAL[dark ? "dark" : "light"], day = curDay(), key = dKey() + "|" + Q.w + "x" + Q.h + "|" + dark;
    if (Q.sceneKey === key && Q.scene) return;
    var c = document.createElement("canvas"); c.width = Math.round(Q.w * DPR); c.height = Math.round(Q.h * DPR);
    var x = c.getContext("2d"); x.scale(DPR, DPR);
    var R = rng(key), w = Q.w, h = Q.h, roads = [];
    for (var i = 1; i < Q.pins.length; i++) { var rt = route(Q.pins[i - 1], Q.pins[i]); for (var k = 1; k < rt.length; k++) roads.push([rt[k - 1].x, rt[k - 1].y, rt[k].x, rt[k].y]); }
    if (Q.pins.length) { var rs = route(Q.spawn, Q.pins[0]); for (var k2 = 1; k2 < rs.length; k2++) roads.push([rs[k2 - 1].x, rs[k2 - 1].y, rs[k2].x, rs[k2].y]); }
    x.fillStyle = P.ground; x.fillRect(0, 0, w, h);
    // ถนนตารางจางๆ (มุมเมือง)
    var gx = 54 + Math.floor(R() * 14), gy = 54 + Math.floor(R() * 14), ox = Math.floor(R() * 30), oy = Math.floor(R() * 30);
    x.fillStyle = P.block;
    for (var yy = oy - gy; yy < h; yy += gy) for (var xx = ox - gx; xx < w; xx += gx) x.fillRect(xx + 6, yy + 6, gx - 12, gy - 12);
    var occ = [];
    var free = function (rc, padR) {
      if (rc.x < 6 || rc.y < 6 || rc.x + rc.w > w - 6 || rc.y + rc.h > h - 6) return false;
      if (rectHitsRoads(rc, roads, 13)) return false;
      var pts = Q.pins.concat([Q.spawn]);
      for (var q = 0; q < pts.length; q++) if (pts[q].x > rc.x - padR && pts[q].x < rc.x + rc.w + padR && pts[q].y > rc.y - padR && pts[q].y < rc.y + rc.h + padR) return false;
      for (var o = 0; o < occ.length; o++) { var b = occ[o]; if (rc.x < b.x + b.w + 4 && rc.x + rc.w + 4 > b.x && rc.y < b.y + b.h + 4 && rc.y + rc.h + 4 > b.y) return false; }
      return true;
    };
    // แม่น้ำ/บึงเล็กๆ ไม่ชนถนน
    for (var t = 0; t < 12 && occ.length < 1; t++) { var wr = { x: 10 + R() * (w - 90), y: 10 + R() * (h - 60), w: 48 + R() * 30, h: 26 + R() * 16 }; if (free(wr, 24)) { occ.push(wr); x.fillStyle = P.water; x.beginPath(); x.ellipse(wr.x + wr.w / 2, wr.y + wr.h / 2, wr.w / 2, wr.h / 2, 0, 0, 7); x.fill(); } }
    // สวน
    var parks = 0;
    for (var t2 = 0; t2 < 40 && parks < 3; t2++) {
      var pr = { x: 8 + R() * (w - 70), y: 8 + R() * (h - 60), w: 44 + R() * 26, h: 36 + R() * 22 };
      if (!free(pr, 22)) continue;
      occ.push(pr); parks++; x.fillStyle = P.park; x.beginPath(); x.ellipse(pr.x + pr.w / 2, pr.y + pr.h / 2, pr.w / 2, pr.h / 2, 0, 0, 7); x.fill();
      x.fillStyle = P.tree; for (var tt = 0; tt < 4; tt++) { x.beginPath(); x.arc(pr.x + 10 + R() * (pr.w - 20), pr.y + 8 + R() * (pr.h - 16), 4.5, 0, 7); x.fill(); }
    }
    // ถนนของเส้นทางเควสต์
    var strokeRoads = function (wd, col, dash) { x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = col; x.lineWidth = wd; x.setLineDash(dash || []); x.beginPath(); roads.forEach(function (s) { x.moveTo(s[0], s[1]); x.lineTo(s[2], s[3]); }); x.stroke(); };
    strokeRoads(22, P.edge); strokeRoads(18, P.road); strokeRoads(2, P.dash, [7, 7]); x.setLineDash([]);
    // อาคาร
    var placed = 0;
    for (var t3 = 0; t3 < 220 && placed < 34; t3++) {
      var bw = 20 + Math.floor(R() * 26), bh = 18 + Math.floor(R() * 24), br = { x: 8 + R() * (w - bw - 16), y: 8 + R() * (h - bh - 16), w: bw, h: bh };
      if (!free(br, 20)) continue;
      occ.push(br); placed++;
      x.fillStyle = P.bld[Math.floor(R() * P.bld.length)]; x.fillRect(br.x, br.y + 5, br.w, br.h - 5);
      x.fillStyle = P.roof; x.fillRect(br.x - 1, br.y, br.w + 2, 7);
      x.fillStyle = P.win; for (var wy = br.y + 11; wy < br.y + br.h - 4; wy += 8) for (var wx = br.x + 4; wx < br.x + br.w - 4; wx += 8) if (R() > .35) x.fillRect(wx, wy, 3.5, 3.5);
    }
    // จุดเริ่มต้น (เต็นท์/ธง)
    var sp = Q.spawn; x.fillStyle = P.edge; x.beginPath(); x.ellipse(sp.x, sp.y + 12, 15, 5, 0, 0, 7); x.fill();
    x.fillStyle = "#E4572E"; x.beginPath(); x.moveTo(sp.x - 14, sp.y + 10); x.lineTo(sp.x, sp.y - 8); x.lineTo(sp.x + 14, sp.y + 10); x.closePath(); x.fill();
    x.fillStyle = P.ink; x.fillRect(sp.x - 2, sp.y + 2, 4, 8);
    Q.scene = c; Q.sceneKey = key;
  }

  function drawPin(x, pin, i, t, P) {
    var tag = Q.stops[i].p.tag, col = TAGC[tag] || "#7A6A5A", done = isDone(i), cur = i === Q.sel, r = 15;
    if (cur && !done) { var k = reduced() ? 0 : Math.sin(t / 260) * 3; x.strokeStyle = col; x.globalAlpha = .35; x.lineWidth = 3; x.beginPath(); x.arc(pin.x, pin.y, r + 7 + k, 0, 7); x.stroke(); x.globalAlpha = 1; }
    x.fillStyle = "rgba(0,0,0,.28)"; x.beginPath(); x.ellipse(pin.x, pin.y + r + 1, r * .8, 4, 0, 0, 7); x.fill();
    x.fillStyle = done ? "#3FA34D" : col; x.beginPath(); x.arc(pin.x, pin.y, r, 0, 7); x.fill();
    x.lineWidth = cur ? 3.5 : 2.5; x.strokeStyle = done ? "#F5CD7A" : P.pop; x.stroke();
    x.fillStyle = "#fff"; x.font = "700 14px Kanit, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    if (done) { x.strokeStyle = "#fff"; x.lineWidth = 3; x.lineCap = "round"; x.beginPath(); x.moveTo(pin.x - 6, pin.y + 0); x.lineTo(pin.x - 1.5, pin.y + 5); x.lineTo(pin.x + 6.5, pin.y - 5); x.stroke(); }
    else x.fillText(String(i + 1), pin.x, pin.y + 1);
  }
  function drawChar(x, t) {
    var c = Q.ch, bob = c.walk ? Math.abs(Math.sin(t / 90)) * 2.2 : 0, sw = c.walk ? Math.sin(t / 90) * 5 : 0, f = c.face;
    x.fillStyle = "rgba(0,0,0,.3)"; x.beginPath(); x.ellipse(c.x, c.y + 13, 10, 4, 0, 0, 7); x.fill();
    x.fillStyle = "#3B2A6B"; x.fillRect(c.x - 5 + sw * .6, c.y + 4 - bob, 4, 9); x.fillRect(c.x + 1 - sw * .6, c.y + 4 - bob, 4, 9);   // ขา
    x.fillStyle = "#F07A45"; x.fillRect(c.x - 7, c.y - 8 - bob, 14, 13);                                                           // ตัว
    x.fillStyle = "#8C4A2A"; x.fillRect(f > 0 ? c.x - 11 : c.x + 7, c.y - 7 - bob, 4, 9);                    // เป้
    x.fillStyle = "#F2C9A0"; x.beginPath(); x.arc(c.x, c.y - 14 - bob, 7, 0, 7); x.fill();                                          // หัว
    x.fillStyle = "#2B1B10"; x.fillRect(c.x - 7, c.y - 22 - bob, 14, 4); x.fillRect(c.x - 9, c.y - 19 - bob, 18, 2.5);              // หมวก
    x.fillStyle = "#2B1B10"; x.fillRect(c.x + 2.5 * f - 1, c.y - 15 - bob, 2, 2.5);                                                 // ตา
  }
  function draw(t) {
    if (!CX) return;
    var P = pal(); CX.setTransform(DPR, 0, 0, DPR, 0, 0); CX.clearRect(0, 0, Q.w, Q.h);
    if (Q.scene) CX.drawImage(Q.scene, 0, 0, Q.w, Q.h);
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
      c.x = Math.min(Q.w - 10, Math.max(10, c.x + dx / len * s)); c.y = Math.min(Q.h - 14, Math.max(24, c.y + dy / len * s)); if (dx) c.face = dx > 0 ? 1 : -1; moving = true;
      var b = -1, bd = 22; Q.pins.forEach(function (p, i) { var d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd && !isDone(i)) { bd = d; b = i; } });
      if (b >= 0 && b !== Q.sel) { Q.sel = b; syncUI(); }
    } else if (Q.path.length) {
      var tg = Q.path[0], vx = tg.x - c.x, vy = tg.y - c.y, d = Math.hypot(vx, vy), st = SPEED * dt; moving = true;
      if (Math.abs(vx) > .1) c.face = vx > 0 ? 1 : -1;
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
    celebrate(pin.x, pin.y, res.dayDone);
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
    Q.day = typeof cur === "number" && S.days[cur] ? cur : 0; Q.held = {}; Q.until = {}; Q.parts = []; Q.floats = []; clearTimeout(say.t); Q.msg = ""; root.querySelector("#q2-live").textContent = "";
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

  G.Q2D = { open: open, close: close, setDay: function (i) { if (Q.open) setDay(i); }, get: function () { return { open: Q.open, day: Q.day, sel: Q.sel, w: Q.w, h: Q.h, ch: { x: Q.ch.x, y: Q.ch.y, walk: Q.ch.walk }, pins: Q.pins.map(function (p) { return { x: p.x, y: p.y }; }), spawn: Q.spawn, stops: Q.stops.length, done: doneCount(), pathLen: Q.path.length, parts: Q.parts.length, xp: xpOf(Q.store) }; } };
})();
