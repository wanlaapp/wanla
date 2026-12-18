/* ===== ลุยเมือง 2D · ต่อคอมมูนิตี้จริง (Supabase) · เปิดด้วย config.js communityOn + ต้องรัน supabase/quest-checkins.sql =====
   ทำงานเฉพาะเมื่อ: เปิดแฟลก + ตั้งค่าเซิร์ฟเวอร์ + ล็อกอินจริง (ไม่ใช่เดโม่) · อย่างอื่น = ตอบเหตุผลกลับ ไม่ throw แอปเก็บฉบับร่างในเครื่องต่อได้
   ส่งเฉพาะฟิลด์โพสต์มาตรฐาน (ไม่มีอีเมล/ชื่อ/พิกัด/ชื่อทริป) · รูปคือ JPEG ที่ย่อและล้าง EXIF แล้วจากหน้าเกม · ใช้ sb()/acctToken() ของ accounts.js */
(function (G) {
  "use strict";
  var BUCKET = "quest-checkins", PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f]{32}\.jpg$/, ID_RE = /^[0-9a-f-]{36}$/, MAXB = 307200;
  var cfg = function () { return typeof CFG !== "undefined" && CFG ? CFG : {}; };
  var base = function () { return String(cfg().supabaseUrl || "").replace(/\/$/, ""); };
  var acct = function () { return typeof ACCT !== "undefined" ? ACCT : null; };
  /* สถานะ: off (ปิดแฟลก) · nocloud (ยังไม่ตั้งค่าเซิร์ฟเวอร์) · guest (ยังไม่ล็อกอินจริง) · ok */
  function state() {
    if (!cfg().communityOn) return "off";
    if (!(cfg().supabaseUrl && cfg().supabaseAnonKey) || typeof sb !== "function") return "nocloud";
    var a = acct(); if (!a || a.demo || !a.id) return "guest";
    return "ok";
  }
  /* จัดกลุ่มข้อผิดพลาด: not_ready = ยังไม่ได้รัน SQL · offline · sign_in · limit · error */
  function why(e) {
    var m = String((e && (e.code || "")) + " " + (e && e.message || ""));
    if (e && e.net) return "offline";
    if (e && e.status === 404 || /PGRST20[0-9]|42P01|Could not find the (table|relation)|does not exist|Bucket not found/i.test(m)) return "not_ready";
    if (e && (e.status === 401 || e.status === 403)) return "sign_in";
    if (/rate limit/i.test(m) || (e && e.status === 429)) return "limit";
    if (/Failed to fetch|NetworkError|aborted|AbortError/i.test(m) || (e && e.name === "AbortError")) return "offline";
    return "error";
  }
  var photoUrl = function (p) { return PATH_RE.test(String(p)) ? base() + "/storage/v1/object/public/" + BUCKET + "/" + String(p).split("/").map(encodeURIComponent).join("/") : ""; };
  function toBytes(durl) {
    var m = /^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/.exec(String(durl)); if (!m) return null;
    var bin = atob(m[1]), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u.length > 0 && u.length <= MAXB ? u : null;
  }
  async function token() { return await acctToken(); }
  async function upload(bytes) {
    var a = acct(), rnd = crypto.getRandomValues(new Uint8Array(16)), path = a.id + "/" + Array.prototype.map.call(rnd, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("") + ".jpg";
    var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, 45000);
    try {
      var r = await fetch(base() + "/storage/v1/object/" + BUCKET + "/" + path, { method: "POST", signal: ctl.signal, headers: { apikey: cfg().supabaseAnonKey, Authorization: "Bearer " + await token(), "Content-Type": "image/jpeg", "x-upsert": "false" }, body: bytes });
      if (!r.ok) { var e = new Error("upload " + r.status); e.status = r.status; throw e; }
      return path;
    } catch (e) { if (e && e.status) throw e; var x = new Error("net"); x.net = true; throw x; } finally { clearTimeout(t); }
  }
  var rmFiles = async function (paths) { var ok = paths.filter(function (p) { return PATH_RE.test(String(p)) && String(p).indexOf(acct().id + "/") === 0; }); if (ok.length) await sb("/storage/v1/object/" + BUCKET, { method: "DELETE", token: await token(), body: { prefixes: ok } }); };
  /* โพสต์ขึ้นคอมมูนิตี้ · คืน {ok:true,id,path} หรือ {ok:false,reason} (ไม่ throw) */
  async function publish(post) {
    var st = state(); if (st !== "ok") return { ok: false, reason: st === "off" ? "community_off" : st === "nocloud" ? "no_backend" : "guest" };
    if (!post || post.kind !== "quest_checkin") return { ok: false, reason: "bad_post" };
    var path = null;
    try {
      if (post.photoDataUrl) { var b = toBytes(post.photoDataUrl); if (!b) return { ok: false, reason: "bad_post" }; path = await upload(b); }
      var rows = await sb("/rest/v1/quest_checkins", { method: "POST", token: await token(), headers: { Prefer: "return=representation" },
        body: { spot_name: post.spotName, city: post.city, lv: post.lv, xp: post.xp, caption: post.caption, photo_path: path, hide_exact_time: post.hideExactTime === true, checked_at: post.createdAt } });
      var row = Array.isArray(rows) ? rows[0] : rows; if (!row || !ID_RE.test(String(row.id))) throw new Error("no row");
      return { ok: true, id: row.id, path: path };
    } catch (e) { if (path) { try { await rmFiles([path]); } catch (x) { } } return { ok: false, reason: why(e) }; }
  }
  function clean(r) {
    if (!r || typeof r !== "object" || !ID_RE.test(String(r.id)) || typeof r.spot_name !== "string") return null;
    return { id: r.id, spotName: String(r.spot_name).slice(0, 80), city: String(r.city || "").slice(0, 40), lv: Math.max(1, Math.min(999, +r.lv || 1)), xp: Math.max(0, +r.xp || 0),
      caption: String(r.caption || "").slice(0, 280), photo: PATH_RE.test(String(r.photo_path)) ? String(r.photo_path) : "", hide: r.hide_exact_time !== false, at: String(r.checked_at || ""), mine: r.mine === true };
  }
  /* ฟีดคอมมูนิตี้ (อ่านได้แม้ยังไม่ล็อกอิน) · คืน {ok,rows} หรือ {ok:false,reason} */
  async function feed() {
    var st = state(); if (st === "off") return { ok: false, reason: "community_off" }; if (st === "nocloud") return { ok: false, reason: "no_backend" };
    try {
      var a = acct(), t = a && !a.demo ? await token() : undefined;
      var rows = await sb("/rest/v1/quest_feed?select=id,spot_name,city,lv,xp,caption,photo_path,hide_exact_time,checked_at,mine&order=created_at.desc&limit=20", { token: t });
      if (!Array.isArray(rows)) throw new Error("bad");
      return { ok: true, rows: rows.map(clean).filter(Boolean) };
    } catch (e) { return { ok: false, reason: why(e) }; }
  }
  /* ลบโพสต์ของฉัน: ลบไฟล์รูปก่อน แล้วลบแถว · ล้มเหลว = ยังไม่ลบ (ลองใหม่ได้) */
  async function remove(id, path) {
    if (state() !== "ok" || !ID_RE.test(String(id))) return { ok: false, reason: state() === "ok" ? "bad_post" : "guest" };
    try { if (path) await rmFiles([path]); await sb("/rest/v1/quest_checkins?id=eq." + id, { method: "DELETE", token: await token() }); return { ok: true }; }
    catch (e) { return { ok: false, reason: why(e) }; }
  }
  /* ลบบัญชี: ล้างไฟล์รูปเช็กอินของฉันใน Storage ก่อน (ล้มเหลวจริง = โยนต่อให้ไม่ลบบัญชี · ไม่เคยติดตั้ง = จบเงียบๆ) */
  async function purgeMine() {
    var a = acct(); if (!(cfg().supabaseUrl && cfg().supabaseAnonKey) || !a || a.demo || typeof sb !== "function") return;
    var none = function (e) { return why(e) === "not_ready"; }, paths = {};
    for (var off = 0; ; off += 100) {
      var fl; try { fl = await sb("/storage/v1/object/list/" + BUCKET, { method: "POST", token: await token(), body: { prefix: a.id, limit: 100, offset: off, sortBy: { column: "name", order: "asc" } } }) || []; } catch (e) { if (none(e)) return; throw e; }
      fl.forEach(function (f) { if (f && f.name && f.id) { var p = a.id + "/" + f.name; if (PATH_RE.test(p)) paths[p] = 1; } });
      if (fl.length < 100) break;
    }
    var all = Object.keys(paths); for (var i = 0; i < all.length; i += 50) await rmFiles(all.slice(i, i + 50));
  }
  G.Q2DNet = { state: state, why: why, publish: publish, feed: feed, remove: remove, purgeMine: purgeMine, photoUrl: photoUrl, BUCKET: BUCKET };
  G.q2PurgeMine = purgeMine;
})(typeof window !== "undefined" ? window : globalThis);
