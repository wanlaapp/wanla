/* ===== แท็บ "ชุมชน" · ที่เที่ยวปักหมุด (ทดลอง v116) · ปิดเป็นค่าเริ่มต้น (config.js: communityOn:false) =====
   ฟีดแนว IG: รูปใหญ่ ชื่อสถานที่ หมุดบนแผนที่ ประเภท คำบรรยาย · เพิ่มลงทริป · บันทึกไว้อ่านออฟไลน์ · ถูกใจ · รายงาน/ซ่อน
   อ่านได้โดยไม่ต้องโหลดคลิป (รูปเล็ก ≤1080px ตัด EXIF แล้ว) · อ่านโพสต์ที่โหลดไว้แล้วได้ตอนออฟไลน์
   ส่วนคำนวณ (กรองคำหยาบ ตัด EXIF ย่อรูป) อยู่ community-core.js · SQL อยู่ supabase/community.sql (ยังไม่ได้รันกับ Supabase จริง) */
const cmFlag = () => !!(CFG.communityOn && cloudOn());
const cmUser = () => !!ACCT && !ACCT.demo;
const CM_CACHE = "cd-cm-cache-v1", CM_SAVED = "cd-cm-saved-v1", CM_HID = "cd-cm-hidden-v1", CM_PAGE = 20;
const cmLoad = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const cmStore = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
const CM = { posts: [], city: "", cat: "", saved: false, state: "idle", err: "", more: false, offline: false, busy: false };
const cmReq = async (path, o) => sb(path, Object.assign({}, o, { token: await acctToken() }));
const cmErr = e => e && e.net ? "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่" : e && e.status === 401 ? "หมดเวลาเข้าสู่ระบบ ลองเข้าสู่ระบบอีกครั้ง" : "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง";
const cmPhotoUrl = p => CFG.supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/public/community-photos/" + String(p).split("/").map(encodeURIComponent).join("/");
const cmCityName = k => k === "other" || !CITIES[k] ? "อื่นๆ" : CITIES[k].th;
const cmCityOfWgs = ll => { for (const k in CITIES) if (inBBox(GEO.fromWgs(ll, countryOfLL(ll)), CITIES[k].bbox)) return k; return "other"; };
const cmInApp = p => GEO.fromWgs([p.lng, p.lat], countryOfLL([p.lng, p.lat]));   // พิกัดในฐานข้อมูลเป็น WGS-84 → พิกัดในแอป (จีน=GCJ-02)
function cmAgo(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000; if (!(s >= 0)) return "";
  if (s < 90) return "เมื่อสักครู่"; if (s < 3600) return Math.round(s / 60) + " นาทีที่แล้ว"; if (s < 86400) return Math.round(s / 3600) + " ชั่วโมงที่แล้ว";
  if (s < 86400 * 14) return Math.round(s / 86400) + " วันที่แล้ว"; return new Date(iso).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
}
const cmHidden = () => new Set(cmLoad(CM_HID, []));
const cmSavedList = () => cmLoad(CM_SAVED, []);
const cmIsSaved = id => cmSavedList().some(p => p.id === id);
const cmFind = id => CM.posts.find(p => p.id === id) || cmSavedList().find(p => p.id === id) || cmLoad(CM_CACHE, []).find(p => p.id === id);

/* ---------- วางแท็บและหน้าจอ (เฉพาะเมื่อเปิดแฟล็ก: ปิดอยู่ = DOM เดิมทุกอย่าง) ---------- */
function cmMount() {
  if (!cmFlag() || document.getElementById("v-community")) return;
  const main = document.querySelector("main"), bar = document.getElementById("tabbar"); if (!main || !bar) return;
  const sec = document.createElement("section"); sec.className = "view"; sec.id = "v-community"; main.appendChild(sec);
  const b = document.createElement("button"); b.className = "tab"; b.dataset.v = "community"; b.id = "tab-community";
  b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>ชุมชน`;
  bar.insertBefore(b, bar.querySelector('[data-v="acct"]'));
}

/* ---------- ฟีด ---------- */
function cmVisible() {
  const hid = cmHidden(); let a = CM.saved ? cmSavedList() : CM.posts;
  a = a.filter(p => !hid.has(p.id));
  if (CM.saved) { if (CM.city) a = a.filter(p => p.city === CM.city); if (CM.cat) a = a.filter(p => p.category === CM.cat); }
  return a;
}
async function cmFetch(more) {
  if (CM.saved) return cmPaint();
  const cache = cmLoad(CM_CACHE, []);
  const fromCache = () => { let a = cache; if (CM.city) a = a.filter(p => p.city === CM.city); if (CM.cat) a = a.filter(p => p.category === CM.cat); return a; };
  if (!cmUser()) { CM.posts = fromCache(); CM.state = "ok"; CM.offline = false; CM.more = false; return cmPaint(); }
  if (!more) { CM.state = "loading"; if (!CM.posts.length) CM.posts = []; cmPaint(); }
  try {
    let q = "/rest/v1/community_feed?select=*&hidden=eq.false&order=created_at.desc&limit=" + CM_PAGE;
    if (CM.city) q += "&city=eq." + encodeURIComponent(CM.city); if (CM.cat) q += "&category=eq." + CM.cat;
    if (more && CM.posts.length) q += "&created_at=lt." + encodeURIComponent(CM.posts[CM.posts.length - 1].created_at);
    const rows = await cmReq(q); if (!Array.isArray(rows)) throw new Error("bad");
    CM.posts = more ? CM.posts.concat(rows) : rows; CM.more = rows.length >= CM_PAGE; CM.state = "ok"; CM.offline = false; CM.err = "";
    cmStore(CM_CACHE, cmMergeCache(cache, rows, 60));
  } catch (e) {
    CM.offline = !!e.net; CM.err = cmErr(e);
    if (more) CM.state = "ok"; else { CM.posts = fromCache(); CM.state = CM.posts.length ? "ok" : "error"; }
    CM.more = false; if (more) toast(CM.err);
  }
  cmPaint();
}
function cmCardHTML(p) {
  /* v125: ดีไซน์ใหม่ ฟีดแนวตั้งแบบโซเชียล: แถบผู้โพสต์ → รูปใหญ่ (ป้ายประเภทซ้อนบนรูป) → ชื่อ/คำบรรยาย → ปุ่ม (data-cm และพฤติกรรมเดิมทุกอย่าง) */
  const c = cmCat(p.category), photo = (p.photos || [])[0], liked = !!p.liked_by_me, saved = cmIsSaved(p.id), who = String(p.author_name || "สมาชิก");
  const pill = `<span class="cm-pill">${c.ico} ${c.th}</span>`;
  return `<article class="cm-card" data-id="${esc(p.id)}">
    <header class="cm-who"><span class="cm-av" aria-hidden="true">${esc(Array.from(who)[0] || "?")}</span><div class="cm-wm"><b>${esc(who)}</b><span>${esc(cmCityName(p.city))} · ${esc(cmAgo(p.created_at))}</span></div><button class="cm-dots" data-cm="more" data-id="${esc(p.id)}" aria-label="ตัวเลือกเพิ่มเติม">⋯</button></header>
    ${photo ? `<button class="cm-img" data-cm="open" data-id="${esc(p.id)}" aria-label="เปิดโพสต์ ${esc(p.place_name)}"><img src="${esc(cmPhotoUrl(photo))}" alt="${esc(p.place_name)}" loading="lazy" decoding="async" onerror="this.parentNode.classList.add('bad')">${pill}</button>` : ""}
    <div class="cm-body">
      ${photo ? "" : pill}
      <button class="cm-name" data-cm="open" data-id="${esc(p.id)}">${esc(p.place_name)}</button>
      ${p.caption ? `<p class="cm-cap">${esc(p.caption)}</p>` : ""}
      <div class="cm-acts">
        <button class="cm-b${liked ? " on" : ""}" data-cm="like" data-id="${esc(p.id)}" aria-pressed="${liked}" aria-label="ถูกใจ">${liked ? "♥" : "♡"} ${p.like_count || 0}</button>
        <button class="cm-b${saved ? " on" : ""}" data-cm="save" data-id="${esc(p.id)}" aria-pressed="${saved}">${saved ? "🔖 บันทึกแล้ว" : "🔖 บันทึก"}</button>
        <a class="cm-b" href="${esc(amapOpen({ ll: cmInApp(p), zh: p.place_name }))}" target="_blank" rel="noopener">📍 ดูหมุดบนแผนที่</a>
      </div>
      <button class="cm-add" data-cm="add" data-id="${esc(p.id)}">+ เพิ่มลงทริป</button>
    </div></article>`;
}
function renderCommunity() {
  const el = document.getElementById("v-community"); if (!el) return;
  if (el.dataset.ready !== "1") { el.dataset.ready = "1"; cmShell(el); cmFetch(); } else cmPaint();
}
function cmShell(el) {
  const cities = [""].concat(Object.keys(CITIES).filter(cityShown)).concat("other");
  el.innerHTML = `<div class="cm-hd"><div class="cm-hd-top"><h1>ชุมชน</h1><div class="cm-hd-acts"><button class="cm-fab" data-cm="post" aria-label="โพสต์ที่เที่ยว"><span aria-hidden="true">+</span> โพสต์ที่เที่ยว</button><button class="cm-rf" data-cm="refresh" aria-label="โหลดใหม่">↻</button></div></div><p>ที่เที่ยวปักหมุด · จุดถ่ายรูป · ร้านอาหาร · เคล็ดลับจากนักเดินทาง</p></div>
    <div class="cm-cats" id="cm-cats" role="group" aria-label="ประเภท"></div>
    <div class="cm-filter"><label class="flab" for="cm-city">เมือง</label><select class="fld" id="cm-city">${cities.map(k => `<option value="${k}">${k === "" ? "ทุกเมือง" : cmCityName(k)}</option>`).join("")}</select></div>
    <div id="cm-st"></div><div id="cm-list"></div><div id="cm-more"></div>`;
  $("#cm-city").onchange = e => { CM.city = e.target.value; cmFetch(); };
}
function cmPaint() {
  const el = document.getElementById("v-community"); if (!el || !$("#cm-list")) return;
  $("#cm-cats").innerHTML = [`<button class="${!CM.cat && !CM.saved ? "on" : ""}" data-cm="cat" data-k="">ทั้งหมด</button>`].concat(CM_CATS.map(c => `<button class="${CM.cat === c.k && !CM.saved ? "on" : ""}" data-cm="cat" data-k="${c.k}">${c.ico} ${c.th}</button>`)).concat(`<button class="${CM.saved ? "on" : ""}" data-cm="saved">🔖 บันทึกไว้ (${cmSavedList().length})</button>`).join("");
  $("#cm-city").value = CM.city;
  const list = cmVisible(), st = $("#cm-st");
  let note = "";
  if (!cmUser() && !CM.saved) note = `<div class="warn cm-note">เข้าสู่ระบบเพื่อดูโพสต์ใหม่และโพสต์เอง ตอนนี้แสดงเฉพาะโพสต์ที่โหลดไว้ในเครื่อง <button class="btn sm" data-cm="login">เข้าสู่ระบบ</button></div>`;
  else if (CM.offline && !CM.saved) note = `<div class="warn cm-note">ออฟไลน์ แสดงโพสต์ที่โหลดไว้ก่อนหน้า</div>`;
  st.innerHTML = note;
  if (CM.state === "loading" && !CM.saved && !list.length) $("#cm-list").innerHTML = [1, 2].map(() => `<div class="card cm-card cm-skel" aria-hidden="true"><div class="cm-sk-img"></div><div class="panel"><div class="cm-sk-l"></div><div class="cm-sk-l s"></div></div></div>`).join("") + `<p class="mut cm-center" role="status">กำลังโหลดโพสต์…</p>`;
  else if (CM.state === "error" && !list.length) $("#cm-list").innerHTML = `<div class="card"><div class="panel cm-center"><p><b>โหลดโพสต์ไม่ได้</b></p><p class="mut">${esc(CM.err)}</p><button class="btn primary" data-cm="refresh" style="--c:var(--accent)">ลองอีกครั้ง</button></div></div>`;
  else if (!list.length) $("#cm-list").innerHTML = `<div class="card"><div class="panel cm-center"><div class="cm-empty-ico" aria-hidden="true">📍</div><p><b>${CM.saved ? "ยังไม่ได้บันทึกโพสต์ไหนไว้" : CM.city || CM.cat ? "ยังไม่มีโพสต์ในหมวดนี้" : "ยังไม่มีโพสต์ที่ปักหมุดไว้"}</b></p><p class="mut">${CM.saved ? "กด \"บันทึก\" ที่โพสต์ที่ชอบ จะอ่านได้แม้ไม่มีเน็ต" : "มีที่ลับ ร้านเด็ด หรือมุมถ่ายรูปสวยๆ ไหม ปักหมุดไว้ให้เพื่อนนักเดินทาง"}</p>${CM.saved ? "" : `<button class="btn primary" data-cm="post" style="--c:var(--accent)">+ โพสต์ที่เที่ยวแรก</button>`}</div></div>`;
  else $("#cm-list").innerHTML = list.map(cmCardHTML).join("");
  $("#cm-more").innerHTML = CM.more && !CM.saved ? `<button class="btn" data-cm="more-feed" style="width:100%">โหลดเพิ่ม</button>` : "";
}

/* ---------- ถูกใจ / บันทึก / ซ่อน / รายงาน ---------- */
function cmLoginNeeded(msg) {
  dlg(`<h3 style="margin-top:0">ต้องเข้าสู่ระบบก่อน</h3><p class="mut" style="margin:0 0 12px">${esc(msg)}</p><div class="acts"><button class="btn primary" id="cm-li" style="--c:var(--accent)">เข้าสู่ระบบ</button><button class="btn" id="cm-su">สมัครสมาชิก</button></div><div class="acts"><button class="btn ghost" id="cm-lx">ไว้ทีหลัง</button></div>`);
  $("#cm-li").onclick = () => authDialog("in"); $("#cm-su").onclick = () => authDialog("up"); $("#cm-lx").onclick = () => $("#dlg").close();
}
async function cmLike(id) {
  const p = cmFind(id); if (!p) return;
  if (!cmUser()) return cmLoginNeeded("เข้าสู่ระบบก่อนถึงจะกดถูกใจได้");
  const was = !!p.liked_by_me; p.liked_by_me = !was; p.like_count = Math.max(0, (p.like_count || 0) + (was ? -1 : 1)); cmPaint(); if ($("#cm-dt")) cmDetail(id, true);
  try {
    await cmReq("/rest/v1/rpc/cm_set_like", { method: "POST", body: { p_post: id, p_liked: !was } });   // v119: ตารางถูกใจอ่าน/เขียนตรงไม่ได้แล้ว (ไม่เปิดเผย user_id) ผ่าน RPC เท่านั้น
  } catch (e) { p.liked_by_me = was; p.like_count = Math.max(0, (p.like_count || 0) + (was ? 1 : -1)); cmPaint(); toast(cmErr(e)); }
}
function cmSave(id) {
  const p = cmFind(id); if (!p) return; const l = cmSavedList();
  if (l.some(x => x.id === id)) { cmStore(CM_SAVED, l.filter(x => x.id !== id)); toast("เลิกบันทึกแล้ว"); }
  else { cmStore(CM_SAVED, [Object.assign({}, p, { saved_at: Date.now() })].concat(l).slice(0, 100)); toast("บันทึกแล้ว อ่านได้แม้ไม่มีเน็ต"); }
  cmPaint(); if ($("#cm-dt")) cmDetail(id, true);
}
function cmMore(id) {
  const p = cmFind(id); if (!p) return; const mine = cmUser() && p.author_id === ACCT.id;
  dlg(`<h3 style="margin-top:0">${esc(p.place_name)}</h3><div class="cm-sheet">${mine
    ? `<button class="btn" data-cm="del" data-id="${esc(id)}" style="color:var(--danger)">🗑 ลบโพสต์ของฉัน</button>`
    : `<button class="btn" data-cm="hide" data-id="${esc(id)}">🙈 ซ่อนโพสต์นี้ (เฉพาะในเครื่องฉัน)</button><button class="btn" data-cm="report" data-id="${esc(id)}" style="color:var(--danger)">🚩 รายงานโพสต์นี้</button>`}
    <button class="btn ghost" id="cm-mx">ปิด</button></div><p class="mut" style="font-size:15px;margin:8px 0 0">โพสต์ที่มีผู้รายงานครบ 3 คนจะถูกซ่อนอัตโนมัติ และทีมงานตรวจต่อ</p>`);
  $("#cm-mx").onclick = () => $("#dlg").close();
}
async function cmReport(id) {
  if (!cmUser()) return cmLoginNeeded("เข้าสู่ระบบก่อนถึงจะรายงานโพสต์ได้");
  if (!(await askYes("รายงานโพสต์นี้ว่าไม่เหมาะสม? โพสต์จะถูกซ่อนจากหน้าจอของคุณทันที", "รายงาน", "ยกเลิก", true))) return;
  try { await cmReq("/rest/v1/community_reports", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: { post_id: id, reporter_id: ACCT.id } }); }
  catch (e) { return toast(cmErr(e)); }
  cmHide(id, true); toast("ส่งรายงานแล้ว ขอบคุณที่ช่วยดูแลชุมชน");
}
function cmHide(id, quiet) { const h = cmLoad(CM_HID, []); if (!h.includes(id)) h.push(id); cmStore(CM_HID, h.slice(-300)); $("#dlg").open && $("#dlg").close(); cmPaint(); if (!quiet) toast("ซ่อนโพสต์แล้ว"); }
async function cmDelete(id) {
  const p = cmFind(id); if (!p || !cmUser() || p.author_id !== ACCT.id) return;
  if (!(await askYes("ลบโพสต์นี้ถาวร? รูปในโพสต์จะถูกลบด้วย", "ลบโพสต์", "ยกเลิก", true))) return;
  try {
    await cmRemoveFiles((p.photos || []).filter(x => cmPathOK(ACCT.id, x)));   // v119: ลบรูปให้สำเร็จก่อน (ล้มเหลว = ยังไม่ลบโพสต์ ผู้ใช้ลองใหม่ได้ ไม่ปล่อยรูปค้างใน bucket สาธารณะ)
    await cmReq("/rest/v1/community_posts?id=eq." + id, { method: "DELETE" });
    CM.posts = CM.posts.filter(x => x.id !== id); cmStore(CM_CACHE, cmLoad(CM_CACHE, []).filter(x => x.id !== id)); cmStore(CM_SAVED, cmSavedList().filter(x => x.id !== id));
    $("#dlg").open && $("#dlg").close(); cmPaint(); toast("ลบโพสต์แล้ว");
  } catch (e) { toast(cmErr(e)); }
}
const cmRemoveFiles = async paths => { if (paths.length) await cmReq("/storage/v1/object/community-photos", { method: "DELETE", body: { prefixes: paths } }); };
/* ลบบัญชี: ลบไฟล์รูปของฉันออกจาก Storage ก่อน (การลบแถวโพสต์ตามบัญชีทำโดยฐานข้อมูล แต่ไฟล์ต้องลบผ่าน API) · ล้มเหลว = ไม่ลบบัญชี ให้ลองใหม่ */
async function cmPurgeMine() {
  if (!cloudOn() || !cmUser()) return;   // v122: ไม่ขึ้นกับแฟล็กชุมชน (ปิดฟีเจอร์ภายหลังรูปก็ยังต้องถูกล้าง)
  const none = e => e && (e.status === 404 || /PGRST20[0-9]|42P01|relation .* does not exist|Could not find the table|Bucket not found/i.test(String(e.code || "") + " " + String(e.message || "")));   // ไม่เคยติดตั้ง/ใช้ชุมชน = ไม่มีของให้ล้าง จบเร็ว ไม่ error
  const paths = new Set();
  for (let off = 0; ; off += 500) {   // v119: แบ่งหน้าอ่านโพสต์ทั้งหมด (เดิมอ่านแค่ 1,000 แรก)
    let rows; try { rows = await cmReq("/rest/v1/community_posts?author_id=eq." + ACCT.id + "&select=photos&order=created_at&limit=500&offset=" + off) || []; } catch (e) { if (none(e)) break; throw e; }
    rows.forEach(r => (r.photos || []).forEach(x => { if (cmPathOK(ACCT.id, x)) paths.add(x); }));
    if (rows.length < 500) break;
  }
  for (let off = 0; ; off += 100) {   // และไฟล์ที่ค้างในโฟลเดอร์ของฉันจริง ๆ (เช่น โพสต์ที่ลบไปแล้วแต่รูปค้าง)
    let fl; try { fl = await cmReq("/storage/v1/object/list/community-photos", { method: "POST", body: { prefix: ACCT.id, limit: 100, offset: off, sortBy: { column: "name", order: "asc" } } }) || []; } catch (e) { if (none(e)) break; throw e; }
    fl.forEach(f => { if (f && f.name && f.id) { const p = ACCT.id + "/" + f.name; if (cmPathOK(ACCT.id, p)) paths.add(p); } });
    if (fl.length < 100) break;
  }
  const all = [...paths];
  for (let i = 0; i < all.length; i += 50) await cmRemoveFiles(all.slice(i, i + 50));
}

/* ---------- รายละเอียดโพสต์ ---------- */
function cmDetail(id, keep) {
  const p = cmFind(id); if (!p) return; const c = cmCat(p.category), liked = !!p.liked_by_me, saved = cmIsSaved(id), y = keep && $("#dlg") ? $("#dlg").scrollTop : 0;
  dlg(`<div id="cm-dt"><div class="cm-top"><span class="tag cm-cat">${c.ico} ${c.th}</span><span class="mut cm-meta">${esc(cmCityName(p.city))} · ${esc(cmAgo(p.created_at))}</span></div>
    <h3 style="margin:8px 0 6px">${esc(p.place_name)}</h3>
    ${(p.photos || []).map(x => `<img class="cm-big" src="${esc(cmPhotoUrl(x))}" alt="${esc(p.place_name)}" loading="lazy" onerror="this.classList.add('bad')">`).join("")}
    ${p.caption ? `<p class="cm-full">${esc(p.caption)}</p>` : ""}
    <div class="mut cm-by">โดย ${esc(p.author_name || "สมาชิก")} · ${(+p.lat).toFixed(5)}, ${(+p.lng).toFixed(5)}</div>
    <div class="cm-acts" style="margin-top:10px">
      <button class="cm-b${liked ? " on" : ""}" data-cm="like" data-id="${esc(id)}" aria-pressed="${liked}">${liked ? "♥" : "♡"} ${p.like_count || 0}</button>
      <button class="cm-b${saved ? " on" : ""}" data-cm="save" data-id="${esc(id)}" aria-pressed="${saved}">${saved ? "🔖 บันทึกแล้ว" : "🔖 บันทึก"}</button>
      <a class="cm-b" href="${esc(amapOpen({ ll: cmInApp(p), zh: p.place_name }))}" target="_blank" rel="noopener">📍 ดูหมุดบนแผนที่</a>
      <button class="cm-b" data-cm="more" data-id="${esc(id)}" aria-label="ตัวเลือกเพิ่มเติม">⋯</button></div>
    <div class="acts" style="margin-top:10px"><button class="btn primary" data-cm="add" data-id="${esc(id)}" style="--c:var(--accent)">+ เพิ่มลงทริป</button><button class="btn" id="cm-dx">ปิด</button></div></div>`);
  $("#cm-dx").onclick = () => $("#dlg").close(); if (y) $("#dlg").scrollTop = y;
}
/* เพิ่มลงทริป: ใช้ฟอร์มเพิ่มสถานที่เดิม (มีเตือนเมืองไกล >100 กม. askFarOk ตอนกดเพิ่มเหมือนเดิม) */
function cmAddToTrip(id) {
  const p = cmFind(id); if (!p) return;
  if (!hasTrips()) { $("#dlg").open && $("#dlg").close(); return toast("ยังไม่มีทริป สร้างทริปก่อนแล้วค่อยเพิ่มสถานที่"); }
  $("#dlg").open && $("#dlg").close();
  placeForm(null, { name: p.place_name, zh: p.place_name, en: "", tag: cmCat(p.category).tag, desc: String(p.caption || "").slice(0, 120), ll: cmInApp(p) });
}

/* ---------- โพสต์ใหม่ ---------- */
let CMF = null;
const cmFormNew = () => ({ name: "", ll: null, cat: "", caption: "", photos: [], own: false, src: "", raw: "", err: "", busy: false });
function cmPostOpen() {
  if (!cmUser()) return cmLoginNeeded("ต้องเข้าสู่ระบบก่อนถึงจะโพสต์ได้ เพื่อให้รู้ว่าใครเป็นเจ้าของโพสต์และลบได้เองภายหลัง");
  if (!CMF) CMF = cmFormNew(); cmFormPaint();
}
function cmFormRead() {
  if (!CMF || !$("#cm-f-name")) return;
  CMF.name = $("#cm-f-name").value; CMF.caption = $("#cm-f-cap").value; CMF.own = $("#cm-f-own") ? $("#cm-f-own").checked : CMF.own;
  if ($("#cm-f-raw")) CMF.raw = $("#cm-f-raw").value;
}
function cmMyPlaces() {
  const seen = new Set(), out = [];
  ALL.trips.forEach(t => (t.data.days || []).forEach(d => (d.points || []).forEach(p => { if (p && p.ll && !pinSoft(p) && (p.zh || p.name) && !seen.has(p.zh || p.name)) { seen.add(p.zh || p.name); out.push(p); } })));
  return out.slice(0, 40);
}
function cmFormPaint() {
  const f = CMF, ll = f.ll, y = $("#dlg") && $("#cm-f") ? $("#dlg").scrollTop : 0;
  const sub = f.src === "trip" ? `<div class="cm-sub" role="listbox" aria-label="สถานที่ในทริปของฉัน">${cmMyPlaces().map((p, i) => `<button class="btn sm" data-cm="pickplace" data-i="${i}">${esc(p.name || p.zh)}</button>`).join("") || `<p class="mut" style="margin:0">ยังไม่มีสถานที่ที่มีพิกัดในทริปของคุณ</p>`}</div>`
    : f.src === "paste" ? `<div class="cm-sub"><input class="fld" id="cm-f-raw" value="${esc(f.raw)}" placeholder="วางลิงก์แผนที่ หรือพิกัด ลองจิจูด,ละติจูด" aria-label="ลิงก์หรือพิกัด"><button class="btn sm" data-cm="useraw" style="margin-top:6px">ใช้ตำแหน่งนี้</button></div>` : "";
  dlg(`<div id="cm-f"><div class="cm-fh"><button class="btn sm cm-fx" data-cm="fcancel" type="button" aria-label="ปิดฟอร์ม">← ปิด</button><h3>โพสต์ที่เที่ยว</h3></div>
    <label class="flab">ตำแหน่งสถานที่</label>
    <div class="cm-place ${ll ? "ok" : ""}" role="status">${ll ? "📍 ปักหมุดแล้ว · " + esc(fmtLL(GEO.toWgs(ll, countryOfLL(ll))).replace(",", ", ")) : "ยังไม่ได้เลือกตำแหน่ง เลือกวิธีด้านล่าง"}</div>
    <div class="cm-srcs"><button class="btn sm${f.src === "trip" ? " on" : ""}" data-cm="src" data-k="trip">จากทริปของฉัน</button><button class="btn sm${f.src === "paste" ? " on" : ""}" data-cm="src" data-k="paste">วางลิงก์/พิกัด</button><button class="btn sm" data-cm="here">📍 ตำแหน่งตอนนี้</button><button class="btn sm" data-cm="pinmap">ปักหมุดบนแผนที่</button></div>${sub}
    <label class="flab" for="cm-f-name">ชื่อสถานที่</label><input class="fld" id="cm-f-name" maxlength="${CM_NAME_MAX}" value="${esc(f.name)}" placeholder="เช่น ซอยกว้างแคบ">
    <label class="flab">ประเภท</label><div class="seg cm-fcats" role="group" aria-label="ประเภทโพสต์">${CM_CATS.map(c => `<button type="button" class="${f.cat === c.k ? "on" : ""}" data-cm="fcat" data-k="${c.k}">${c.ico} ${c.th}</button>`).join("")}</div>
    <label class="flab" for="cm-f-cap">คำบรรยาย <span class="mut" id="cm-cnt">${f.caption.length}/${CM_CAP_MAX}</span></label><textarea class="fld" id="cm-f-cap" rows="4" maxlength="${CM_CAP_MAX}" placeholder="ไปช่วงไหนดี ถ่ายตรงไหนสวย กินอะไรอร่อย">${esc(f.caption)}</textarea>
    <label class="flab">รูปภาพ (ไม่เกิน ${CM_PHOTO_MAX} รูป)</label>
    <div class="cm-thumbs">${f.photos.map((x, i) => `<div class="cm-th"><img src="${esc(x.url)}" alt="รูปที่ ${i + 1}"><button class="btn sm cm-rm" data-cm="rmphoto" data-i="${i}" aria-label="เอารูปที่ ${i + 1} ออก">✕</button></div>`).join("")}${f.photos.length < CM_PHOTO_MAX ? `<label class="btn cm-addph" for="cm-f-file">+ เพิ่มรูป</label><input type="file" id="cm-f-file" accept="image/jpeg,image/png,image/webp" multiple hidden>` : ""}</div>
    ${f.photos.length ? `<p class="mut" style="font-size:15px;margin:4px 0">ย่อรูปในเครื่องและลบตำแหน่ง GPS/ข้อมูลกล้องออกก่อนอัปโหลด</p><label class="chk"><input type="checkbox" id="cm-f-own" ${f.own ? "checked" : ""}><span>เป็นรูปที่ฉันถ่ายเอง</span></label>` : ""}
    <p class="mut" style="font-size:15px;margin:8px 0 0">การโพสต์ถือว่ายอมรับ<a href="terms.html" target="_blank" rel="noopener">เงื่อนไขการใช้ชุมชน</a> · ห้ามโพสต์เนื้อหาที่ไม่ใช่ของตัวเอง</p>
    <div class="au-err" id="cm-f-err" role="alert" aria-live="polite">${esc(f.err)}</div>
    <div class="acts" style="margin-top:8px"><button class="btn primary" data-cm="submit" style="--c:var(--accent)"${f.busy ? " disabled" : ""}>${f.busy ? "กำลังโพสต์…" : "โพสต์"}</button><button class="btn" data-cm="fcancel">ยกเลิก</button></div></div>`, true);
  $("#cm-f-cap").oninput = e => { $("#cm-cnt").textContent = e.target.value.length + "/" + CM_CAP_MAX; };
  const fi = $("#cm-f-file"); if (fi) fi.onchange = async () => { cmFormRead(); await cmAddPhotos([...fi.files]); };
  if (y) $("#dlg").scrollTop = y;
}
function cmSetPlace(name, ll) { cmFormRead(); if (name && !CMF.name) CMF.name = name; CMF.ll = ll; CMF.err = ""; CMF.src = ""; cmFormPaint(); }
async function cmProcessPhoto(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("ใช้ไฟล์ JPG, PNG หรือ WebP");
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { bmp = await createImageBitmap(file); }
  const d = cmFit(bmp.width, bmp.height, CM_LONG_SIDE), c = document.createElement("canvas"); c.width = d.w; c.height = d.h;
  c.getContext("2d").drawImage(bmp, 0, 0, d.w, d.h); if (bmp.close) bmp.close();
  let q = .84, blob = null;
  for (let i = 0; i < 6; i++) { blob = await new Promise(r => c.toBlob(r, "image/jpeg", q)); if (!blob) throw new Error("อ่านรูปไม่ได้"); if (blob.size <= CM_BYTES_MAX) break; q -= .12; }
  if (blob.size > CM_BYTES_MAX) throw new Error("รูปใหญ่เกินไป ลองรูปอื่น");
  const bytes = cmStripJpeg(new Uint8Array(await blob.arrayBuffer()));   // วาดใหม่บน canvas ไม่มี EXIF อยู่แล้ว · ลบซ้ำระดับไบต์และตรวจอีกรอบ
  if (cmHasMeta(bytes)) throw new Error("ลบข้อมูลแฝงในรูปไม่สำเร็จ ลองรูปอื่น");
  return { bytes, w: d.w, h: d.h, url: URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" })) };
}
async function cmAddPhotos(files) {
  const room = CM_PHOTO_MAX - CMF.photos.length; CMF.err = "";
  for (const f of files.slice(0, room)) { try { CMF.photos.push(await cmProcessPhoto(f)); } catch (e) { CMF.err = e.message || "อ่านรูปไม่ได้"; } }
  if (files.length > room) CMF.err = CMF.err || "แนบรูปได้ไม่เกิน " + CM_PHOTO_MAX + " รูป";
  cmFormPaint();
}
async function cmUpload(bytes) {
  const rnd = crypto.getRandomValues(new Uint8Array(16)), path = cmPhotoPath(ACCT.id, rnd), ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 45000);
  try {
    const r = await fetch(CFG.supabaseUrl.replace(/\/$/, "") + "/storage/v1/object/community-photos/" + path, { method: "POST", signal: ctl.signal, headers: { apikey: CFG.supabaseAnonKey, Authorization: "Bearer " + await acctToken(), "Content-Type": "image/jpeg", "x-upsert": "false" }, body: bytes });
    if (!r.ok) { const e = new Error("upload " + r.status); e.status = r.status; throw e; }
    return path;
  } catch (e) { if (e.status) throw e; const x = new Error("net"); x.net = true; throw x; } finally { clearTimeout(t); }
}
async function cmSubmit() {
  cmFormRead(); const f = CMF; if (f.busy) return;
  const err = cmValidate({ place_name: f.name, category: f.cat, ll: f.ll, caption: f.caption, photos: f.photos.length, own: f.own });
  if (err) { f.err = err; return cmFormPaint(); }
  f.busy = true; f.err = ""; cmFormPaint();
  const done = [];
  try {
    const wgs = GEO.toWgs(f.ll, countryOfLL(f.ll));
    for (const ph of f.photos) done.push(await cmUpload(ph.bytes));
    const rows = await cmReq("/rest/v1/community_posts", { method: "POST", headers: { Prefer: "return=representation" }, body: { author_id: ACCT.id, author_name: String(ACCT.name || "").slice(0, 40), city: cmCityOfWgs(wgs), category: f.cat, place_name: f.name.trim().slice(0, CM_NAME_MAX), lat: +wgs[1].toFixed(6), lng: +wgs[0].toFixed(6), caption: f.caption.trim(), photos: done } });
    const row = Array.isArray(rows) ? rows[0] : rows; if (!row) throw new Error("no row");
    row.like_count = 0; row.liked_by_me = false; CM.posts.unshift(row); cmStore(CM_CACHE, cmMergeCache(cmLoad(CM_CACHE, []), [row], 60));
    f.photos.forEach(x => URL.revokeObjectURL(x.url)); CMF = null; $("#dlg").close(); CM.saved = false; cmPaint(); toast("โพสต์แล้ว");
  } catch (e) {
    if (done.length) cmRemoveFiles(done).catch(() => { });
    f.busy = false; f.err = e.status === 413 ? "รูปใหญ่เกินไป" : e.status === 403 || e.status === 401 ? "ไม่มีสิทธิ์โพสต์ ลองเข้าสู่ระบบใหม่" : cmErr(e); cmFormPaint();
  }
}
function cmPinFromMap() {
  cmFormRead(); $("#dlg").close(); show("days");
  const bar = $("#pickbar"); bar.classList.remove("hide");
  const back = () => { CM_PICKING = false; show("community"); cmFormPaint(); };
  let CM_PICKING = true;
  const x = $("#pick-x"); if (x) x.addEventListener("click", () => { if (CM_PICKING) setTimeout(back, 0); }, { once: true });
  pickCb = ll => { pickCb = null; bar.classList.add("hide"); CM_PICKING = false; CMF.ll = ll; CMF.src = ""; show("community"); cmFormPaint(); };
}

/* ---------- เหตุการณ์ ---------- */
document.addEventListener("click", async e => {
  const b = e.target.closest && e.target.closest("[data-cm]"); if (!b || !cmFlag()) return;
  const k = b.dataset.cm, id = b.dataset.id;
  if (k === "open") return cmDetail(id);
  if (k === "like") return cmLike(id);
  if (k === "save") return cmSave(id);
  if (k === "more") return cmMore(id);
  if (k === "hide") return cmHide(id);
  if (k === "report") return cmReport(id);
  if (k === "del") return cmDelete(id);
  if (k === "add") return cmAddToTrip(id);
  if (k === "post") return cmPostOpen();
  if (k === "login") return cmLoginNeeded("เข้าสู่ระบบเพื่อดูโพสต์ใหม่และโพสต์เอง");
  if (k === "refresh") return cmFetch();
  if (k === "more-feed") return cmFetch(true);
  if (k === "cat") { CM.cat = b.dataset.k; CM.saved = false; return cmFetch(); }
  if (k === "saved") { CM.saved = !CM.saved; return cmPaint(); }
  if (!CMF) return;
  if (k === "src") { cmFormRead(); CMF.src = CMF.src === b.dataset.k ? "" : b.dataset.k; return cmFormPaint(); }
  if (k === "pickplace") { const p = cmMyPlaces()[+b.dataset.i]; if (p) cmSetPlace(p.name || p.zh, p.ll); return; }
  if (k === "useraw") { cmFormRead(); const ll = parsePos(CMF.raw); if (!ll) { CMF.err = "อ่านตำแหน่งไม่ออก วางพิกัดแบบ ลองจิจูด,ละติจูด หรือลิงก์เต็ม"; return cmFormPaint(); } return cmSetPlace("", ll); }
  if (k === "here") {
    cmFormRead(); b.disabled = true;
    try { const p = await getMyPos(); const w = [p[0], p[1]]; return cmSetPlace("", GEO.fromWgs(w, countryOfLL(w))); }
    catch (er) { CMF.err = typeof geoErrText === "function" ? geoErrText(er) : "ขอตำแหน่งไม่ได้"; return cmFormPaint(); }
  }
  if (k === "pinmap") return cmPinFromMap();
  if (k === "fcat") { cmFormRead(); CMF.cat = b.dataset.k; return cmFormPaint(); }
  if (k === "rmphoto") { cmFormRead(); const x = CMF.photos.splice(+b.dataset.i, 1)[0]; if (x) URL.revokeObjectURL(x.url); if (!CMF.photos.length) CMF.own = false; return cmFormPaint(); }
  if (k === "submit") return cmSubmit();
  if (k === "fcancel") { CMF.photos.forEach(x => URL.revokeObjectURL(x.url)); CMF = null; $("#dlg").close(); }
});
document.addEventListener("DOMContentLoaded", () => {
  if (!cmFlag()) return;
  cmMount();
  window.addEventListener("online", () => { if (view === "community") cmFetch(); });
});
