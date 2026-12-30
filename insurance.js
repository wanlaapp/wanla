/* ===== ประกันการเดินทาง (v171): เก็บไว้เปิดดูออฟไลน์ และซิงก์กับบัญชี/ทริปร่วมผ่านสะพานนอกไฟล์นี้ (insOnChange/toSync/fromSync) =====
   ไม่ส่งไปคอมมูนิตี้ หมุดสาธารณะ หรือการ์ดแชร์ภายนอก · ไฟล์นี้ยังไม่มี fetch/XHR/sendBeacon, console.*, หรือเขียนลง S/ALL โดยตรง */
(function () {
  "use strict";
  var G = typeof globalThis !== "undefined" ? globalThis : window;
  var KEY = "cd-ins-v1", PKEY = "cd-ins-photo-v1", PHOTO_MAX = 380000, LIM = { company: 80, plan: 80, policy: 60, phone: 30, note: 1000 };

  /* ---------- แกน (ล้วน) ---------- */
  function escH(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function txt(s, n, multi) {
    var t = String(s == null ? "" : s).replace(multi ? /[\u0000-\u0008\u000b\u000c\u000d\u000e-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, "");
    return t.trim().slice(0, n);
  }
  function isoOk(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || "")); if (!m) return false;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }
  function phoneChars(p) { return String(p == null ? "" : p).replace(/[^0-9+()\-. ]/g, "").trim().slice(0, LIM.phone); }
  function phoneOk(p) { var s = String(p || "").trim(); return /^\+?[0-9()\-. ]{3,30}$/.test(s) && s.replace(/\D/g, "").length >= 3 && s.replace(/\D/g, "").length <= 20 && s.lastIndexOf("+") <= 0; }
  /* ลิงก์โทร: เฉพาะตัวเลข กับ + นำหน้า เท่านั้น (ไม่รับ , ; # * ที่ใช้ต่อสายอัตโนมัติ) */
  function telHref(p) { var s = String(p || "").trim(); if (!phoneOk(s)) return ""; return "tel:" + (s.charAt(0) === "+" ? "+" : "") + s.replace(/\D/g, ""); }
  function clean(r) {
    r = r && typeof r === "object" && !Array.isArray(r) ? r : {};
    return {
      company: txt(r.company, LIM.company), plan: txt(r.plan, LIM.plan), policy: txt(r.policy, LIM.policy),
      phone: phoneChars(r.phone), start: isoOk(r.start) ? r.start : "", end: isoOk(r.end) ? r.end : "", note: txt(r.note, LIM.note, true)
    };
  }
  var isEmpty = function (r) { return !(r.company || r.plan || r.policy || r.phone || r.start || r.end || r.note); };
  /* ผลตรวจฟอร์ม: [] = บันทึกได้ · รหัสข้อผิดพลาดแปลเป็นข้อความที่หน้าจอ */
  function validate(raw) {
    var e = [], r = clean(raw), src = raw || {};
    if (!r.company && !r.policy) e.push("need");
    if (String(src.phone || "").trim() && !phoneOk(src.phone)) e.push("phone");
    if (String(src.start || "").trim() && !isoOk(src.start)) e.push("start");
    if (String(src.end || "").trim() && !isoOk(src.end)) e.push("end");
    if (r.start && r.end && r.end < r.start) e.push("order");
    return e;
  }
  function addDays(iso, n) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return ""; var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n)); return d.toISOString().slice(0, 10); }
  /* ความคุ้มครองเทียบวันทริป: nodates (ไม่ได้กรอกวัน) · notrip (ทริปไม่มีวันเริ่ม) · full · partial · none */
  function coverage(rec, tripStart, nDays) {
    var r = clean(rec); if (!r.start && !r.end) return "nodates";
    if (!isoOk(tripStart) || !(nDays >= 1)) return "notrip";
    var ts = tripStart, te = addDays(tripStart, Math.max(0, Math.floor(nDays) - 1)), cs = r.start || "0000-01-01", ce = r.end || "9999-12-31";
    if (cs <= ts && ce >= te) return "full";
    if (ce < ts || cs > te) return "none";
    return "partial";
  }
  function okPhoto(d) { return typeof d === "string" && d.length <= PHOTO_MAX && /^data:image\/jpeg;base64,[A-Za-z0-9+\/]+=*$/.test(d); }
  function readMap(raw) { var o; try { o = JSON.parse(raw); } catch (e) { return {}; } return o && typeof o === "object" && !Array.isArray(o) ? o : {}; }
  var acct = function (k) { try { return typeof acctKey === "function" ? acctKey(k) : k; } catch (e) { return k; } };
  var tripId = function () { try { return (activeTrip() || {}).id || "_"; } catch (e) { return "_"; } };
  var loadMap = function (k) { try { return readMap(localStorage.getItem(acct(k))); } catch (e) { return {}; } };
  function saveMap(k, o) { try { localStorage.setItem(acct(k), JSON.stringify(o)); return true; } catch (e) { return false; } }
  function getRec(id) { return clean(loadMap(KEY)[id || tripId()]); }
  function getPhoto(id) { var d = loadMap(PKEY)[id || tripId()]; return okPhoto(d) ? d : ""; }
  function setRec(id, rec) { var o = loadMap(KEY); if (isEmpty(clean(rec))) delete o[id]; else o[id] = clean(rec); if (saveMap(KEY, o)) return true; return false; }
  function setPhoto(id, d) {
    var o = loadMap(PKEY); if (d) { if (!okPhoto(d)) return false; o[id] = d; } else delete o[id];
    return saveMap(PKEY, o);
  }
  /* ลบของทริปที่ถูกลบ (เรียกจาก dropTrip) · คืน true เมื่อไม่เหลือแน่ๆ */
  function dropTrip(id) {
    var ok = true;
    [KEY, PKEY].forEach(function (k) {
      try {
        var raw = localStorage.getItem(acct(k)); if (raw == null) return;
        var o = readMap(raw); if (o[id] === undefined) return; delete o[id];
        localStorage.setItem(acct(k), JSON.stringify(o));
        if (readMap(localStorage.getItem(acct(k)))[id] !== undefined) ok = false;
      } catch (e) { ok = false; }
    });
    return ok;
  }
  function tripSpan() { try { var t = activeTrip() || {}; return { start: t.start || "", n: (typeof S !== "undefined" && S && S.days ? S.days.length : 0) }; } catch (e) { return { start: "", n: 0 }; } }
  var MON_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."], MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dateLabel(iso, en) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return ""; return (+m[3]) + " " + (en ? MON_EN : MON_TH)[+m[2] - 1] + " " + m[1]; }

  function toSync(id) {
    var rec = getRec(id), ph = getPhoto(id);
    if (isEmpty(rec) && !ph) return null;
    var o = { company: rec.company, plan: rec.plan, policy: rec.policy, phone: rec.phone, start: rec.start, end: rec.end, note: rec.note };
    if (ph) o.photo = ph;
    return o;
  }
  function fromSync(id, obj) {
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) { var a = setRec(id, {}), b = setPhoto(id, ""); return a && b; }
    var r = clean(obj), ok = setRec(id, r);
    if (obj.photoTrim && !obj.photo) return ok;
    var p = okPhoto(obj.photo) ? obj.photo : "";
    if (!setPhoto(id, p)) ok = false;
    return ok;
  }

  G.INSCORE = { KEY: KEY, PKEY: PKEY, clean: clean, validate: validate, isEmpty: isEmpty, isoOk: isoOk, phoneOk: phoneOk, telHref: telHref, coverage: coverage, okPhoto: okPhoto, addDays: addDays, dateLabel: dateLabel, esc: escH, getRec: getRec, setRec: setRec, getPhoto: getPhoto, setPhoto: setPhoto, toSync: toSync, fromSync: fromSync, LIM: LIM, PHOTO_MAX: PHOTO_MAX };
  /* ใช้โดย trips.js (dropTrip) · บัญชีลบแล้วลบคีย์ใน accounts.js */
  G.insDropTrip = dropTrip;

  if (typeof document === "undefined") return;

  /* ---------- หน้าจอ ---------- */
  var tx = function (s) { return typeof tl === "function" ? tl(s) : s; };
  var isEn = function () { return typeof LANG !== "undefined" && LANG === "en"; };
  var U = { open: false, mode: "view", draft: null, photo: "", confirm: false, pvOpen: false, opener: null, swallow: false, root: null };

  var COV = {
    full: ["ok", "✅ คุ้มครองครอบคลุมทุกวันของทริป"], partial: ["warn", "⚠️ คุ้มครองไม่ครบทุกวันของทริป"], none: ["bad", "❌ ช่วงคุ้มครองไม่ตรงกับวันทริป"],
    nodates: ["", "ใส่วันเริ่ม–สิ้นสุดเพื่อเช็กว่าครอบคลุมทริป"], notrip: ["", "ทริปนี้ยังไม่มีวันเดินทางให้เทียบ"]
  };
  function css() {
    if (document.getElementById("ins-css")) return;
    var s = document.createElement("style"); s.id = "ins-css";
    s.textContent =
      ".ins-entry-w{min-width:0;max-width:100%;display:flex;gap:8px;align-items:stretch;margin:10px 0}.ins-entry{flex:1;min-width:0;max-width:100%;display:flex;align-items:center;gap:10px;min-height:var(--h56,56px);padding:10px 14px;border:2px solid var(--accent);border-radius:12px;background:var(--accent-2);color:var(--accent-ink);font:inherit;text-align:left;cursor:pointer}.ins-entry>span:first-child{font-size:var(--f24,24px)}.ins-et{flex:1;min-width:0;display:flex;flex-direction:column}.ins-et b{font-size:var(--f16,16px)}.ins-et small{font-size:13px;font-weight:400;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ins-ecall{flex:0 0 56px;display:flex;align-items:center;justify-content:center;border-radius:12px;border:2px solid var(--accent);background:var(--accent);color:var(--accent-on);font-size:var(--f24,24px);text-decoration:none}" +
      "#ins{position:fixed;inset:0;z-index:2500;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);font-family:var(--font);padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}#ins[hidden]{display:none}#ins button,#ins input,#ins textarea{font-family:inherit}" +
      ".ins-top{display:flex;align-items:center;gap:8px;padding:6px 10px;min-height:var(--h52,52px);border-bottom:1px solid var(--line)}.ins-top b{font-size:var(--f17,17px)}.ins-x{width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);font-size:var(--f20,20px);cursor:pointer}" +
      ".ins-body{flex:1;min-height:0;overflow-y:auto;padding:14px 14px 28px;display:flex;flex-direction:column;gap:12px}.ins-priv{margin:0;font-size:13px;color:var(--muted)}" +
      ".ins-em{border:3px solid var(--accent);border-radius:16px;background:var(--surface);padding:14px;display:flex;flex-direction:column;gap:10px;box-shadow:var(--shadow)}.ins-em small{color:var(--muted);font-size:13px}.ins-co{font-size:var(--f18,18px);font-weight:600;overflow-wrap:anywhere}.ins-plan{font-size:var(--f15,15px);color:var(--muted);overflow-wrap:anywhere}" +
      ".ins-pol{display:flex;gap:8px;align-items:center}.ins-pn{flex:1;min-width:0;font-size:var(--f20,20px);font-weight:600;letter-spacing:.5px;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all;padding:8px 10px;border-radius:10px;background:var(--surface-2)}" +
      ".ins-btn{min-height:var(--h48,48px);padding:0 14px;border-radius:12px;border:2px solid var(--line);background:var(--surface);color:var(--fg);font-size:var(--f16,16px);font-weight:500;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none}.ins-btn.pri{background:var(--accent);border-color:var(--accent);color:var(--accent-on)}.ins-btn.dng{color:var(--danger);border-color:var(--danger)}.ins-btn[disabled]{opacity:.5}" +
      ".ins-call{min-height:var(--h56,56px);font-size:var(--f18,18px);font-weight:700;border-radius:14px;border:3px solid var(--danger-bg,#B8261D);background:var(--danger-bg,#B8261D);color:var(--danger-on,#fff);display:flex;flex-direction:column;align-items:center;justify-content:center;text-decoration:none;padding:6px 10px;text-align:center}.ins-call span{font-size:var(--f15,15px);font-weight:500;overflow-wrap:anywhere}" +
      ".ins-cov{padding:10px 12px;border-radius:12px;font-size:var(--f15,15px);background:var(--surface-2);border:1px solid var(--line)}.ins-cov.ok{background:var(--ok-bg);color:var(--ok-fg);border-color:var(--ok-line)}.ins-cov.warn{background:var(--warn-bg);color:var(--warn-ink);border-color:var(--warn-line)}.ins-cov.bad{background:var(--bad-bg);color:var(--bad-fg);border-color:var(--bad-line)}" +
      ".ins-row{display:flex;flex-direction:column;gap:2px;font-size:var(--f15,15px)}.ins-row span{color:var(--muted);font-size:13px}.ins-row b{font-weight:500;overflow-wrap:anywhere;white-space:pre-wrap}.ins-acts{display:flex;gap:8px;flex-wrap:wrap}.ins-acts>.ins-btn{flex:1 1 140px}" +
      ".ins-empty{text-align:center;padding:26px 10px;display:flex;flex-direction:column;gap:10px;align-items:center}.ins-empty .big{font-size:var(--f56,56px);line-height:1}.ins-empty p{margin:0;color:var(--muted);max-width:300px}" +
      ".ins-f{display:flex;flex-direction:column;gap:12px}.ins-f label{display:flex;flex-direction:column;gap:4px;font-size:var(--f14,14px);color:var(--muted)}.ins-f input,.ins-f textarea{font-size:16px;min-height:var(--h46,46px);padding:8px 10px;border-radius:10px;border:2px solid var(--line);background:var(--surface);color:var(--fg);width:100%;box-sizing:border-box}.ins-f textarea{min-height:96px;resize:vertical}.ins-f input:focus,.ins-f textarea:focus{outline:3px solid var(--accent);outline-offset:1px}.ins-2{display:flex;gap:8px}.ins-2>label{flex:1;min-width:0}" +
      ".ins-err{margin:0;color:var(--danger);font-size:var(--f14,14px);min-height:18px}.ins-ph{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.ins-ph img{width:64px;height:64px;object-fit:cover;border-radius:10px;border:2px solid var(--accent)}" +
      ".ins-pv{position:absolute;inset:0;z-index:3;display:flex;flex-direction:column;gap:10px;background:var(--pv-bg);padding:calc(env(safe-area-inset-top) + 10px) 10px calc(env(safe-area-inset-bottom) + 10px);color:var(--pv-fg)}.ins-pv[hidden]{display:none}.ins-pv img{flex:1;min-height:0;max-width:100%;object-fit:contain;border-radius:12px}.ins-pv .ins-acts .ins-btn{background:transparent;color:var(--pv-fg);border-color:var(--pv-fg)}.ins-pv .ins-acts .ins-btn.dng{color:var(--bad-fg);border-color:var(--bad-line)}" +
      ".ins-live{position:absolute;left:10px;right:10px;top:calc(env(safe-area-inset-top) + 60px);margin:0 auto;width:max-content;max-width:calc(100% - 20px);padding:8px 14px;border-radius:16px;text-align:center;font-weight:600;font-size:var(--f15,15px);background:var(--fg);color:var(--bg);z-index:5}.ins-live:empty{display:none}";
    document.head.appendChild(s);
  }
  function ensure() {
    if (U.root) return U.root; css();
    var r = document.createElement("div"); r.id = "ins"; r.hidden = true; r.setAttribute("role", "dialog"); r.setAttribute("aria-modal", "true"); r.setAttribute("aria-labelledby", "ins-t");
    r.innerHTML = '<div class="ins-top"><button type="button" class="ins-x" data-ins="back" aria-label="' + escH(tx("ปิด")) + '">←</button><b id="ins-t"></b></div><div class="ins-body" id="ins-b"></div><div class="ins-pv" id="ins-pv" hidden></div><p class="ins-live" id="ins-live" role="status" aria-live="polite"></p><input type="file" id="ins-file" accept="image/*" hidden>';
    document.body.appendChild(r); U.root = r;
    r.addEventListener("click", onClick);
    r.querySelector("#ins-file").addEventListener("change", function (e) { var f = e.target.files && e.target.files[0]; e.target.value = ""; if (f && !isRO()) attach(f); });
    return r;
  }
  var $i = function (id) { return U.root && U.root.querySelector(id); };
  var say = function (m) { var l = $i("#ins-live"); if (!l) return; l.textContent = m; clearTimeout(say.t); say.t = setTimeout(function () { l.textContent = ""; }, 2400); };
  var row = function (label, val) { return val ? '<div class="ins-row"><span>' + escH(tx(label)) + '</span><b>' + escH(val) + '</b></div>' : ""; };
  function covHTML(rec) {
    var sp = tripSpan(), k = coverage(rec, sp.start, sp.n), c = COV[k]; return '<div class="ins-cov ' + c[0] + '" role="status">' + escH(tx(c[1])) + '</div>';
  }
  var isRO = function () { return typeof G.stReadOnly === "function" && G.stReadOnly(); };
  function viewHTML() {
    var id = tripId(), rec = getRec(id), ph = getPhoto(id), ro = isRO();
    if (isEmpty(rec) && !ph) {
      return '<div class="ins-empty"><div class="big" aria-hidden="true">🛡️</div><b>' + escH(tx("ยังไม่ได้บันทึกประกัน")) + '</b><p>' + escH(tx("เก็บเลขกรมธรรม์ เบอร์ฉุกเฉิน 24 ชม. และรูปบัตรประกันไว้ เปิดดูได้แม้ไม่มีเน็ต")) + '</p>' + (ro ? '<p class="ins-priv">👀 ' + escH(tx("ทริปนี้ดูอย่างเดียว")) + '</p>' : '<button type="button" class="ins-btn pri" data-ins="edit">➕ ' + escH(tx("เพิ่มข้อมูลประกัน")) + '</button>') + '</div><p class="ins-priv">👥 ' + escH(tx("เก็บไว้เปิดดูออฟไลน์ในเครื่อง และซิงก์กับบัญชี/ทริปร่วมตามหมวดที่เปิดแชร์ (ไม่ส่งไปคอมมูนิตี้หรือหมุดสาธารณะ)")) + '</p>';
    }
    var tel = telHref(rec.phone), h = '<section class="ins-em" aria-label="' + escH(tx("การ์ดฉุกเฉิน")) + '"><small>' + escH(tx("การ์ดฉุกเฉิน")) + '</small>';
    h += '<div class="ins-co">' + escH(rec.company || tx("ไม่ระบุบริษัท")) + '</div>' + (rec.plan ? '<div class="ins-plan">' + escH(rec.plan) + '</div>' : "");
    if (rec.policy) h += '<div><small>' + escH(tx("เลขกรมธรรม์")) + '</small><div class="ins-pol"><div class="ins-pn" id="ins-pn">' + escH(rec.policy) + '</div><button type="button" class="ins-btn" data-ins="copy" aria-label="' + escH(tx("คัดลอกเลขกรมธรรม์")) + '">📋 ' + escH(tx("คัดลอก")) + '</button></div></div>';
    if (tel) h += '<a class="ins-call" href="' + escH(tel) + '" data-ins="call">📞 ' + escH(tx("โทรฉุกเฉิน 24 ชม.")) + '<span>' + escH(rec.phone) + '</span></a>';
    else h += '<div class="ins-cov">' + escH(tx("ยังไม่ได้ใส่เบอร์ฉุกเฉิน 24 ชม.")) + '</div>';
    h += '</section>' + covHTML(rec);
    var per = rec.start || rec.end ? (rec.start ? dateLabel(rec.start, isEn()) : "…") + " – " + (rec.end ? dateLabel(rec.end, isEn()) : "…") : "";
    h += row("ช่วงคุ้มครอง", per) + row("รายละเอียดความคุ้มครอง / โน้ตสำคัญ", rec.note);
    if (ph) h += '<button type="button" class="ins-btn" data-ins="pv">🖼️ ' + escH(tx("ดูรูปกรมธรรม์ / บัตรประกัน")) + '</button>';
    if (ro) {
      h += '<p class="ins-priv">👀 ' + escH(tx("ทริปนี้ดูอย่างเดียว")) + '</p>';
    } else {
      h += '<div class="ins-acts"><button type="button" class="ins-btn" data-ins="edit">✏️ ' + escH(tx("แก้ไข")) + '</button>';
      h += U.confirm ? '<button type="button" class="ins-btn dng" data-ins="delyes">' + escH(tx("ยืนยันลบข้อมูลประกัน")) + '</button><button type="button" class="ins-btn" data-ins="delno">' + escH(tx("ยกเลิก")) + '</button>' : '<button type="button" class="ins-btn dng" data-ins="del">🗑️ ' + escH(tx("ลบข้อมูลประกัน")) + '</button>';
      h += '</div>';
    }
    return h + '<p class="ins-priv">👥 ' + escH(tx("เก็บไว้เปิดดูออฟไลน์ในเครื่อง และซิงก์กับบัญชี/ทริปร่วมตามหมวดที่เปิดแชร์ (ไม่ส่งไปคอมมูนิตี้หรือหมุดสาธารณะ)")) + '</p>';
  }
  function fld(k, label, val, extra) { return '<label><span>' + escH(tx(label)) + '</span><input data-f="' + k + '" value="' + escH(val) + '" maxlength="' + (LIM[k] || 10) + '" autocomplete="off" ' + (extra || "") + '></label>'; }
  function formHTML() {
    var d = U.draft;
    var h = '<div class="ins-f">' + fld("company", "ชื่อบริษัทประกัน", d.company) + fld("plan", "ชื่อแผน", d.plan) + fld("policy", "เลขกรมธรรม์", d.policy, 'autocapitalize="characters" spellcheck="false"') + fld("phone", "เบอร์โทรฉุกเฉิน 24 ชม.", d.phone, 'type="tel" inputmode="tel"');
    h += '<div class="ins-2"><label><span>' + escH(tx("วันเริ่มคุ้มครอง")) + '</span><input data-f="start" type="date" value="' + escH(d.start) + '"></label><label><span>' + escH(tx("วันสิ้นสุดคุ้มครอง")) + '</span><input data-f="end" type="date" value="' + escH(d.end) + '"></label></div>';
    h += '<label><span>' + escH(tx("รายละเอียดความคุ้มครอง / โน้ตสำคัญ")) + '</span><textarea data-f="note" maxlength="' + LIM.note + '">' + escH(d.note) + '</textarea></label>';
    h += '<div class="ins-ph">' + (U.photo ? '<img src="' + U.photo + '" alt="' + escH(tx("รูปกรมธรรม์")) + '"><button type="button" class="ins-btn" data-ins="pv">' + escH(tx("ดูเต็ม")) + '</button><button type="button" class="ins-btn dng" data-ins="rmph">' + escH(tx("ลบรูป")) + '</button>' : '') + '<button type="button" class="ins-btn" data-ins="pick">📷 ' + escH(tx(U.photo ? "เปลี่ยนรูป" : "แนบรูปกรมธรรม์ / บัตรประกัน")) + '</button></div>';
    h += '<p class="ins-err" id="ins-err" role="alert"></p><div class="ins-acts"><button type="button" class="ins-btn pri" data-ins="save">💾 ' + escH(tx("บันทึก")) + '</button><button type="button" class="ins-btn" data-ins="cancel">' + escH(tx("ยกเลิก")) + '</button></div></div>';
    return h + '<p class="ins-priv">👥 ' + escH(tx("รูปถูกย่อและล้างข้อมูลตำแหน่ง/EXIF ก่อนเก็บ (ซิงก์ในบัญชีและทริปร่วมเมื่อเปิดแชร์ ไม่ส่งไปที่สาธารณะ)")) + '</p>';
  }
  function render() {
    var b = $i("#ins-b"); if (!b) return;
    $i("#ins-t").textContent = "🛡️ " + tx("ประกันการเดินทาง");
    b.innerHTML = U.mode === "edit" ? formHTML() : viewHTML();
    if (U.mode === "view") b.scrollTop = 0;
  }
  function renderPv() {
    var pv = $i("#ins-pv"); if (!pv) return;
    if (!U.pvOpen || !U.photo) { pv.hidden = true; pv.innerHTML = ""; return; }
    pv.hidden = false;
    var delBtn = isRO() ? "" : (U.pvDel ? '<button type="button" class="ins-btn dng" data-ins="pvdelyes">' + escH(tx("แตะอีกครั้งเพื่อลบรูป")) + '</button>' : '<button type="button" class="ins-btn dng" data-ins="pvdel">🗑️ ' + escH(tx("ลบรูป")) + '</button>');
    pv.innerHTML = '<img src="' + U.photo + '" alt="' + escH(tx("รูปกรมธรรม์")) + '"><div class="ins-acts"><button type="button" class="ins-btn" data-ins="pvx">' + escH(tx("ปิด")) + '</button>' + delBtn + '</div>';
    var x = pv.querySelector("[data-ins=pvx]"); try { x.focus({ preventScroll: true }); } catch (e) { }
  }
  function readDraft() {
    var d = {}; U.root.querySelectorAll("[data-f]").forEach(function (el) { d[el.dataset.f] = el.value; }); return d;
  }
  function open(opener) {
    ensure(); U.opener = opener || document.activeElement; U.mode = "view"; U.confirm = false; U.pvOpen = false; U.pvDel = false;
    U.photo = getPhoto(); U.draft = null; U.open = true; U.root.hidden = false; renderPv(); render();
    document.documentElement.style.overflow = "hidden";
    try { if (window.history && history.pushState && !(history.state && history.state.ins)) history.pushState({ ins: 1 }, ""); } catch (e) { }
    var x = U.root.querySelector(".ins-x"); try { x.focus({ preventScroll: true }); } catch (e) { }
  }
  function close(viaBack) {
    if (!U.open) return; U.open = false; U.root.hidden = true; U.pvOpen = false; U.draft = null; document.documentElement.style.overflow = "";
    if (!viaBack) { try { if (history.state && history.state.ins) { U.swallow = true; setTimeout(function () { U.swallow = false; }, 700); history.back(); } } catch (e) { } }
    refreshEntries();
    var o = U.opener; U.opener = null; try { if (o && o.focus && document.contains(o)) o.focus({ preventScroll: true }); } catch (e) { }
  }
  function goBack() {   /* ย้อนทีละชั้น: ดูรูป → ฟอร์ม → ปิด */
    if (U.pvOpen) { U.pvOpen = false; U.pvDel = false; renderPv(); return true; }
    if (U.mode === "edit") { U.mode = "view"; U.draft = null; U.photo = getPhoto(); render(); return true; }
    return false;
  }
  function onBackKey() { if (!goBack()) close(); }
  function edit() { if (isRO()) { say(tx("ทริปนี้ดูอย่างเดียว")); return; } var id = tripId(); U.draft = clean(getRec(id)); U.photo = getPhoto(id); U.mode = "edit"; U.confirm = false; render(); var f = U.root.querySelector("[data-f=company]"); try { f.focus({ preventScroll: true }); } catch (e) { } }
  var ERR = { need: "กรอกชื่อบริษัทหรือเลขกรมธรรม์อย่างน้อย 1 อย่าง", phone: "เบอร์โทรใช้ได้เฉพาะตัวเลข + - ( ) และเว้นวรรค", start: "วันเริ่มคุ้มครองไม่ถูกต้อง", end: "วันสิ้นสุดคุ้มครองไม่ถูกต้อง", order: "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม" };
  function notify(id) { if (typeof G.insOnChange === "function") try { G.insOnChange(id); } catch (e) { } }
  function saveForm() {
    if (isRO()) { say(tx("ทริปนี้ดูอย่างเดียว")); return; }
    var raw = readDraft(), errs = validate(raw), el = $i("#ins-err");
    if (errs.length) { el.textContent = errs.map(function (k) { return tx(ERR[k]); }).join(" · "); var bad = U.root.querySelector("[data-f=" + (errs[0] === "need" ? "company" : errs[0] === "order" ? "end" : errs[0]) + "]"); try { bad.focus(); } catch (e) { } return; }
    var id = tripId(), rec = clean(raw), prevPhoto = getPhoto(id);
    if (!setRec(id, rec)) { el.textContent = tx("พื้นที่เก็บในเครื่องเต็ม บันทึกไม่ได้ ลองลบรูปหรือข้อมูลอื่นก่อน"); return; }
    var photoFail = false;
    if (U.photo !== prevPhoto && !setPhoto(id, U.photo || "")) { photoFail = true; setPhoto(id, prevPhoto || ""); }
    notify(id);
    U.mode = "view"; U.draft = null; U.photo = getPhoto(id); render(); refreshEntries();
    say(tx(photoFail ? "บันทึกข้อมูลแล้ว แต่พื้นที่เต็ม รูปจึงไม่ได้บันทึก" : "บันทึกข้อมูลประกันแล้ว"));
  }
  function copyText(t) {
    return new Promise(function (res) {
      function fb() { try { var ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0"; U.root.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length); var ok = document.execCommand("copy"); ta.remove(); res(!!ok); } catch (e) { res(false); } }
      try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(function () { res(true); }, fb); return; } } catch (e) { }
      fb();
    });
  }
  function shrink(file, cb) {
    var u; try { u = URL.createObjectURL(file); } catch (e) { cb(null); return; }
    var im = document.createElement("img");
    im.onload = function () {
      var out = null; try {
        var w = im.naturalWidth, h = im.naturalHeight, mx = [1280, 960, 720], q = [.8, .68, .6];
        if (w && h) for (var n = 0; n < 3 && !out; n++) {
          var k = Math.min(1, mx[n] / Math.max(w, h)), cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
          var c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(im, 0, 0, cv.width, cv.height);
          var d = cv.toDataURL("image/jpeg", q[n]); if (okPhoto(d)) out = d;
        }
      } catch (e) { out = null; }
      URL.revokeObjectURL(u); cb(out);
    };
    im.onerror = function () { URL.revokeObjectURL(u); cb(null); };
    im.src = u;
  }
  function attach(file) {
    if (!file || !/^image\//.test(file.type || "")) { say(tx("ไฟล์นี้ไม่ใช่รูปภาพ")); return; }
    say(tx("กำลังเตรียมรูป…"));
    shrink(file, function (d) {
      if (!d) { say(tx("ใช้รูปนี้ไม่ได้ ลองรูปอื่น")); return; }
      U.photo = d; if (U.mode === "edit") { var dr = readDraft(); render(); U.root.querySelectorAll("[data-f]").forEach(function (el) { if (dr[el.dataset.f] != null) el.value = dr[el.dataset.f]; }); }
      say(tx("แนบรูปแล้ว กดบันทึกเพื่อเก็บ"));
    });
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest("[data-ins]"); if (!b) return; var a = b.dataset.ins;
    if (a === "call") return;
    if (a === "back") { if (U.mode === "edit" || U.pvOpen) { goBack(); } else close(); return; }
    if (a === "cancel") { goBack(); return; }
    if (a === "copy") { var p = getRec().policy; if (!p) return; copyText(p).then(function (ok) { say(tx(ok ? "คัดลอกเลขกรมธรรม์แล้ว" : "คัดลอกไม่ได้ แตะค้างที่เลขเพื่อคัดลอกเอง")); }); return; }
    if (a === "pv") { U.pvOpen = true; U.pvDel = false; renderPv(); return; }
    if (a === "pvx") { U.pvOpen = false; U.pvDel = false; renderPv(); return; }
    if (isRO()) { say(tx("ทริปนี้ดูอย่างเดียว")); return; }
    if (a === "edit") return edit();
    if (a === "save") return saveForm();
    if (a === "pick") { $i("#ins-file").click(); return; }
    if (a === "rmph") { U.photo = ""; var dr = readDraft(); render(); U.root.querySelectorAll("[data-f]").forEach(function (el) { if (dr[el.dataset.f] != null) el.value = dr[el.dataset.f]; }); say(tx("ลบรูปแล้ว กดบันทึกเพื่อยืนยัน")); return; }
    if (a === "pvdel") { U.pvDel = true; renderPv(); return; }
    if (a === "pvdelyes") {
      U.pvDel = false;
      if (U.mode === "edit") { U.photo = ""; U.pvOpen = false; var d2 = readDraft(); render(); renderPv(); U.root.querySelectorAll("[data-f]").forEach(function (el) { if (d2[el.dataset.f] != null) el.value = d2[el.dataset.f]; }); say(tx("ลบรูปแล้ว กดบันทึกเพื่อยืนยัน")); return; }
      var pid = tripId();
      if (!setPhoto(pid, "")) { say(tx("ลบรูปไม่สำเร็จ ลองใหม่")); renderPv(); return; }
      notify(pid);
      U.photo = ""; U.pvOpen = false; render(); renderPv(); refreshEntries(); say(tx("ลบรูปแล้ว")); return;
    }
    if (a === "del") { U.confirm = true; render(); return; }
    if (a === "delno") { U.confirm = false; render(); return; }
    if (a === "delyes") {
      var id = tripId(); if (!dropTrip(id)) { U.confirm = false; render(); say(tx("ลบไม่สำเร็จ ลองใหม่")); return; }
      notify(id);
      U.confirm = false; U.photo = ""; render(); refreshEntries(); say(tx("ลบข้อมูลประกันแล้ว")); return;
    }
  }
  /* ปุ่มย้อนกลับ Android / ปัดย้อน iOS / Esc: ปิดทีละชั้น ไม่ให้ตัวจัดการย้อนของแอปพาไปหน้าอื่น (platform.js ข้ามเองเมื่อ insBusy()) */
  window.addEventListener("popstate", function (e) {
    if (U.swallow) { U.swallow = false; e.stopImmediatePropagation(); return; }
    if (!U.open) return;
    e.stopImmediatePropagation();
    if (goBack()) { try { history.pushState({ ins: 1 }, ""); } catch (x) { } return; }
    close(true);
  }, true);
  window.addEventListener("keydown", function (e) { if (U.open && e.key === "Escape") { e.preventDefault(); onBackKey(); } });

  /* ---------- ทางเข้า: หน้า "กระเป๋า" (ข้างเบอร์ฉุกเฉิน) และหน้า "การจอง" ---------- */
  function entryHTML() {
    var id = tripId(), rec = getRec(id), has = !isEmpty(rec) || !!getPhoto(id), tel = telHref(rec.phone);
    var sub = has ? [rec.company, rec.policy].filter(Boolean).join(" · ") || tx("บันทึกแล้ว") : tx("ยังไม่ได้บันทึก · เก็บเลขกรมธรรม์และเบอร์ฉุกเฉินไว้ใช้ออฟไลน์");
    return '<div class="ins-entry-w"><button type="button" class="ins-entry" data-ins-open="1"><span aria-hidden="true">🛡️</span><span class="ins-et"><b>' + escH(tx("ประกันการเดินทาง")) + '</b><small>' + escH(sub) + '</small></span><span aria-hidden="true">›</span></button>' +
      (tel ? '<a class="ins-ecall" href="' + escH(tel) + '" aria-label="' + escH(tx("โทรฉุกเฉิน 24 ชม.")) + '">📞</a>' : "") + '</div>';
  }
  function mountIn(view, pick) {
    if (!view || view.querySelector(".ins-entry-w")) return;
    css(); var at = pick(view), h = entryHTML();
    if (at) at.insertAdjacentHTML("beforebegin", h); else if (view.firstElementChild) view.firstElementChild.insertAdjacentHTML("beforebegin", h);
  }
  function mount() {
    mountIn(document.getElementById("v-notes"), function (v) {
      var t = v.querySelectorAll(".section-title"); for (var i = 0; i < t.length; i++) if (/เบอร์ฉุกเฉิน|Emergency/i.test(t[i].textContent)) return t[i]; return v.querySelector(".card");
    });
    mountIn(document.getElementById("v-rsv"), function (v) { var p = v.querySelector(".rv-priv"); if (p) return p.nextElementSibling; var h = v.querySelector(".page-h"); return h ? h.nextElementSibling : null; });
  }
  function refreshEntries() { document.querySelectorAll(".ins-entry-w").forEach(function (n) { n.remove(); }); mount(); }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-ins-open]"); if (b) open(b); });
  ["v-notes", "v-rsv"].forEach(function (id) { var v = document.getElementById(id); if (v) new MutationObserver(function () { mount(); }).observe(v, { childList: true }); });
  mount();
  G.insBusy = function () { return !!(U.open || U.swallow); };
  G.Ins = { open: open, close: function () { close(); }, refresh: function () { refreshEntries(); if (U.open && U.mode === "view") { U.photo = getPhoto(); renderPv(); render(); } }, state: function () { return { open: U.open, mode: U.mode, pv: U.pvOpen }; } };
})();
