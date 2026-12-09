/* v124: ปุ่ม "ซิงก์ตอนนี้" ซ่อนจากผู้ใช้จริง (แอปซิงก์เองอัตโนมัติ) · เปิดดูได้เฉพาะโหมดนักพัฒนา: localStorage cd-dev = 1 */
const acctDev = () => { try { return localStorage.getItem("cd-dev") === "1"; } catch (e) { return false; } };
/* ===== หน้าบัญชี: การ์ดในแท็บกระเป๋า + หน้าเข้าสู่ระบบ / สมัคร / ลืมรหัสผ่าน / ลบบัญชี ===== */
const PROV_TH = { email: "อีเมล", google: "Google", apple: "Apple" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function syncText() {
  if (ACCT && ACCT.demo) return "🧪 โหมดเดโม่: บัญชีจำลอง ข้อมูลอยู่ในเครื่องนี้เท่านั้น ไม่ซิงก์ข้ามเครื่อง";
  if (!cloudOn()) return "ซิงก์ข้ามเครื่องยังไม่เปิดใช้ ข้อมูลของบัญชีนี้อยู่ในเครื่องนี้";
  const m = ACCT ? syncMeta() : {};
  if (SYNC.state === "busy") return "กำลังซิงก์…";
  if (SYNC.state === "err") return "⚠️ " + SYNC.msg;
  if (SYNC.state === "ok") return "✅ ซิงก์แล้ว " + new Date(SYNC.at).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
  return m.dirty ? "มีการแก้ไขที่ยังไม่ได้ซิงก์ จะอัปโหลดเมื่อมีเน็ต" : "ซิงก์ข้ามเครื่องเมื่อมีอินเทอร์เน็ต";
}
function syncUiHook() { const el = document.getElementById("acct-sync"); if (el) el.textContent = syncText(); }

function accountCardHTML() {
  if (ACCT) {
    const ini = String(ACCT.name || ACCT.email || "?").trim().charAt(0).toUpperCase();
    return `<div class="section-title">บัญชีของฉัน</div><div class="card"><div class="panel">
      <div class="acct-row"><div class="acct-av" aria-hidden="true">${esc(ini)}</div><div style="min-width:0"><b>${esc(ACCT.name || "")}</b><div class="mut" style="font-size:13px;overflow-wrap:anywhere">${esc(ACCT.email || "")} · เข้าด้วย ${esc(PROV_TH[ACCT.provider] || ACCT.provider)}${ACCT.demo ? " · <b>เดโม่</b>" : ""}</div></div></div>
      <p class="mut" id="acct-sync" style="margin:10px 0;font-size:13px">${esc(syncText())}</p>
      <div class="acts">${acctDev() ? `<button class="btn" id="ac-sync">🔄 ซิงก์ตอนนี้ (โหมดนักพัฒนา)</button>` : ""}<button class="btn" id="ac-name">✏️ เปลี่ยนชื่อ</button><button class="btn ghost" id="ac-out">ออกจากระบบ</button></div>
      <div class="acts" style="margin-top:4px"><button class="btn ghost" id="ac-del" style="color:#B8261D">ลบบัญชีและข้อมูลของฉัน</button></div></div></div>`;
  }
  return `<div class="section-title">บัญชีของฉัน</div><div class="card"><div class="panel">
    <div class="acct-row"><div class="acct-av guest" aria-hidden="true">👤</div><div><b>ผู้เยี่ยมชม</b><div class="mut" style="font-size:13px">ข้อมูลทริปอยู่ในเครื่องนี้เท่านั้น</div></div></div>
    <p class="mut" style="margin:10px 0;font-size:13px">สมัครบัญชีเพื่อแยกข้อมูลของแต่ละคน และซิงก์ทริปข้ามมือถือ/แท็บเล็ต (ไม่บังคับ ใช้แบบผู้เยี่ยมชมต่อได้)${cloudOn() ? "" : " · ตอนนี้เป็น <b>โหมดเดโม่</b> ลองสมัคร/ล็อกอินได้ แต่เป็นบัญชีจำลองในเครื่องนี้"}</p>
    <div class="acts"><button class="btn primary" id="ac-in" style="--c:var(--accent)">เข้าสู่ระบบ</button><button class="btn" id="ac-up">สมัครสมาชิก</button></div></div></div>`;
}

function bindAccountCard() {
  const g = id => document.getElementById(id), on = (id, f) => { const b = g(id); if (b) b.onclick = f; };
  on("ac-in", () => authDialog("in")); on("ac-up", () => authDialog("up"));
  on("ac-sync", async () => {
    if (!cloudOn()) return toast("โหมดเดโม่ไม่ซิงก์ข้ามเครื่อง");
    const b = g("ac-sync"); b.disabled = true;
    const ml = syncMeta(); syncMetaSet(Object.assign({}, ml, { dirty: true }));   // กดเองให้ส่งข้อมูลในเครื่องขึ้นไป
    if (await cloudSync(() => ALL)) location.reload(); else if (g("ac-sync")) g("ac-sync").disabled = false;
  });
  on("ac-name", () => {
    dlg(`<h3 style="margin-top:0">เปลี่ยนชื่อที่แสดง</h3><input class="fld" id="nm-v" maxlength="40" value="${esc(ACCT.name || "")}" autocomplete="name"><div class="acts" style="margin-top:12px"><button class="btn primary" id="nm-ok" style="--c:var(--accent)">บันทึก</button><button class="btn" id="nm-x">ยกเลิก</button></div>`);
    g("nm-x").onclick = () => $("#dlg").close();
    g("nm-ok").onclick = async () => { const v = g("nm-v").value.trim(); if (!v) return toast("ใส่ชื่อ"); await acctRename(v); $("#dlg").close(); renderAcct(); };
  });
  on("ac-out", () => confirmDlg("ออกจากระบบ? ข้อมูลของบัญชีนี้ยังอยู่ในเครื่องและบนคลาวด์ เข้าสู่ระบบใหม่แล้วจะกลับมา", acctSignOut, "ออกจากระบบ"));
  on("ac-del", deleteDialog);
}

function authDialog(mode) {
  const up = mode === "up", reset = mode === "reset", cfg = cloudOn();
  const oauth = !cfg ? ["google", "apple"] : isNative ? [] : (CFG.oauth || []).filter(p => p === "google" || p === "apple");
  dlg(`<h3 style="margin-top:0">${reset ? "ลืมรหัสผ่าน" : up ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}</h3>
    ${cfg ? "" : `<div class="warn" style="margin-bottom:10px">🧪 <b>โหมดเดโม่</b> ลองหน้าล็อกอินได้เลย บัญชีเป็นของจำลองที่เก็บในเครื่องนี้เท่านั้น ไม่ใช่บัญชีจริง ไม่ส่งอีเมล ไม่ซิงก์ อย่าใช้รหัสผ่านที่ใช้กับที่อื่น</div>`}
    <form id="au-f" novalidate>
      ${up ? `<label class="lbl" for="au-n">ชื่อที่แสดง</label><input class="fld" id="au-n" maxlength="40" autocomplete="name" placeholder="เช่น น้ำ">` : ""}
      <label class="lbl" for="au-e">อีเมล</label><input class="fld" id="au-e" type="email" inputmode="email" autocomplete="email" autocapitalize="off" placeholder="name@example.com">
      ${reset ? "" : `<label class="lbl" for="au-p">รหัสผ่าน${up ? " (อย่างน้อย 8 ตัวอักษร)" : ""}</label><input class="fld" id="au-p" type="password" autocomplete="${up ? "new-password" : "current-password"}" minlength="8">`}
      ${up ? `<label class="chk" style="border:0"><input type="checkbox" id="au-c"><span>ฉันยอมรับ <a href="privacy.html" target="_blank" rel="noopener" style="text-decoration:underline">นโยบายความเป็นส่วนตัว</a> (ทริปที่ซิงก์จะถูกเก็บบนเซิร์ฟเวอร์ของเรา)</span></label>` : ""}
      <div class="au-err" id="au-err" role="alert" aria-live="polite"></div>
      <div class="acts" style="margin-top:10px"><button class="btn primary" id="au-ok" type="submit" style="--c:var(--accent)">${reset ? "ส่งลิงก์ตั้งรหัสใหม่" : up ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}</button><button class="btn" id="au-x" type="button">ยกเลิก</button></div>
    </form>
    ${oauth.length ? `<div class="au-or">หรือ</div><div class="acts">${oauth.map(p => `<button class="btn" data-oauth="${p}">${p === "apple" ? "เข้าด้วย Apple" : "เข้าด้วย Google"}</button>`).join("")}</div>` : ""}
    ${cfg && isNative && (CFG.oauth || []).length ? `<p class="mut" style="font-size:13px;margin:10px 0 0">การเข้าด้วย Google/Apple ในแอปมือถือจะเปิดให้ใช้ในรุ่นถัดไป ตอนนี้ใช้อีเมลได้เลย</p>` : ""}
    <div class="au-links">${reset ? `<a href="#" id="au-b">← กลับไปเข้าสู่ระบบ</a>` : up ? `<a href="#" id="au-s">มีบัญชีแล้ว? เข้าสู่ระบบ</a>` : `<a href="#" id="au-r">ลืมรหัสผ่าน</a><a href="#" id="au-s">ยังไม่มีบัญชี? สมัครสมาชิก</a>`}</div>
    <p class="mut" style="font-size:13px;margin:10px 0 0">ใช้ Google ไม่ได้ในจีนแผ่นดินใหญ่ ควรเข้าสู่ระบบก่อนเดินทาง แอปจำการเข้าสู่ระบบและทำงานออฟไลน์ได้ตามปกติ</p>`);
  const g = id => document.getElementById(id), err = t => { g("au-err").textContent = t || ""; };
  g("au-x").onclick = () => $("#dlg").close();
  const go = (m, e) => { e.preventDefault(); authDialog(m); };
  if (g("au-s")) g("au-s").onclick = e => go(up ? "in" : "up", e);
  if (g("au-r")) g("au-r").onclick = e => go("reset", e);
  if (g("au-b")) g("au-b").onclick = e => go("in", e);
  document.querySelectorAll("[data-oauth]").forEach(b => b.onclick = () => { if (cfg) location.href = acctOAuthUrl(b.dataset.oauth); else acctDemoOAuth(b.dataset.oauth); });
  g("au-f").onsubmit = async ev => {
    ev.preventDefault();
    const email = g("au-e").value.trim(), pw = g("au-p") ? g("au-p").value : "", name = g("au-n") ? g("au-n").value.trim() : "";
    if (!EMAIL_RE.test(email)) return err("รูปแบบอีเมลไม่ถูกต้อง");
    if (!reset && pw.length < 8) return err("รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร");
    if (up && !g("au-c").checked) return err("ติ๊กยอมรับนโยบายความเป็นส่วนตัวก่อนสมัคร");
    const ok = g("au-ok"), label = ok.textContent; ok.disabled = true; ok.textContent = "กำลังดำเนินการ…"; err("");
    try {
      if (reset) { await acctRecover(email); g("au-f").innerHTML = `<p>${cfg ? `ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่ <b>${esc(email)}</b> แล้ว (ถ้ามีบัญชีนี้อยู่) ตรวจกล่องจดหมายและจดหมายขยะ` : "🧪 เดโม่: ไม่ได้ส่งอีเมลจริง ถ้าลืมรหัสผ่านของบัญชีเดโม่ ให้สมัครใหม่ด้วยอีเมลอื่น"}</p><div class="acts"><button class="btn" type="button" id="au-x2">ปิด</button></div>`; g("au-x2").onclick = () => $("#dlg").close(); return; }
      if (up) {
        const r = await acctSignUp(email, pw, name || email.split("@")[0]);
        if (r.confirm) { g("au-f").innerHTML = `<p>สมัครแล้ว ส่งอีเมลยืนยันไปที่ <b>${esc(email)}</b> กดลิงก์ในอีเมลก่อน แล้วกลับมาเข้าสู่ระบบ</p><div class="acts"><button class="btn primary" type="button" id="au-go" style="--c:var(--accent)">ไปหน้าเข้าสู่ระบบ</button></div>`; g("au-go").onclick = () => authDialog("in"); return; }
        return acctEnter(r.session);
      }
      await acctEnter(await acctSignIn(email, pw));
    } catch (e) { err(authErrText(e)); ok.disabled = false; ok.textContent = label; }
  };
}

function deleteDialog() {
  dlg(`<h3 style="margin-top:0;color:#B8261D">ลบบัญชีและข้อมูลของฉัน</h3>
    <p style="margin:0 0 8px">จะลบบัญชี <b>${esc(ACCT.email || "")}</b> ถาวร พร้อมทริปทั้งหมดของบัญชีนี้ทั้งบนคลาวด์และในเครื่อง <b>ย้อนกลับไม่ได้</b></p>
    <p class="mut" style="font-size:13px;margin:0 0 8px">ต้องต่ออินเทอร์เน็ตเพื่อลบข้อมูลบนคลาวด์ ถ้ายังอยากเก็บทริปไว้ กดยกเลิก แล้วใช้ "คัดลอกข้อมูลสำรอง" ก่อน</p>
    <label class="lbl" for="dl-t">พิมพ์ DELETE เพื่อยืนยัน</label><input class="fld" id="dl-t" autocomplete="off" autocapitalize="characters">
    <div class="au-err" id="dl-err" role="alert"></div>
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="dl-ok" style="--c:#B8261D">ลบถาวร</button><button class="btn" id="dl-x">ยกเลิก</button></div>`);
  document.getElementById("dl-x").onclick = () => $("#dlg").close();
  document.getElementById("dl-ok").onclick = async () => {
    const e = document.getElementById("dl-err");
    if (document.getElementById("dl-t").value.trim().toUpperCase() !== "DELETE") { e.textContent = "พิมพ์ DELETE ให้ตรงก่อน"; return; }
    const b = document.getElementById("dl-ok"); b.disabled = true; b.textContent = "กำลังลบ…"; e.textContent = "";
    try { await acctDelete(); } catch (x) { e.textContent = authErrText(x); b.disabled = false; b.textContent = "ลบถาวร"; }
  };
}

/* ซิงก์อัตโนมัติ: หลังแก้ข้อมูล (หน่วง 4 วิ) และตอนเปิดแอป/กลับมามีเน็ต — ล้มเหลวเงียบๆ ได้ ข้อมูลในเครื่องไม่หาย */
let _syncTimer = 0;
if (typeof save === "function") {
  const _saveA = save;
  save = function () {
    _saveA.apply(this, arguments);
    if (!ACCT || !cloudOn()) return;
    syncMetaSet(Object.assign({}, syncMeta(), { dirty: true }));
    clearTimeout(_syncTimer); _syncTimer = setTimeout(() => { cloudSync(() => ALL).then(rep => { if (rep) location.reload(); }); }, 4000);
  };
}
function autoSync() { if (ACCT && cloudOn() && navigator.onLine !== false) cloudSync(() => ALL).then(rep => { if (rep) location.reload(); }); }
window.addEventListener("online", autoSync);
setTimeout(autoSync, 2500);
