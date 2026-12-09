/* ===== แท็บ "บัญชี": บัญชี · สมาชิก · แจ้งเตือน · ติดตั้ง · เกี่ยวกับแอป ===== */
const aboutCardHTML = () => `<div class="section-title">เกี่ยวกับแอป</div><div class="card"><div class="panel about"><a href="privacy.html">🔒 นโยบายความเป็นส่วนตัว</a><a href="credits.html">📚 แหล่งข้อมูลและเครดิต</a><span class="about-brand"><img class="logo-l" src="brand/Wanla-logo.png" alt="Wanla"><img class="logo-d" src="brand/Wanla-logo-dark.png" alt="Wanla"><span class="mut">玩啦 · เวอร์ชัน ${APP_VERSION}</span></span></div></div>`;
const trendCardHTML = () => `<div class="section-title">ข้อมูลที่เที่ยวตามเทรนด์</div><div class="card tr-card"><div class="panel"><p class="tr-st" id="tr-status" role="status" aria-live="polite">${esc(trStatusText())}</p><button class="btn" id="tr-btn"${trBusy ? ' disabled aria-busy="true"' : ""}>${trBusy ? "กำลังเช็ก..." : "🔄 เช็กที่เที่ยวใหม่ตอนนี้"}</button></div></div>`;
function renderAcct() {
  const el = document.getElementById("v-acct"); if (!el) return;
  const y = window.scrollY;
  const G = (ico, t, body) => `<section class="acct-g"><h2 class="acct-h"><span aria-hidden="true">${ico}</span>${t}</h2>${body}</section>`;
  el.innerHTML = `<div class="page-h"><h1>บัญชี</h1><p class="mut">บัญชี · สมาชิก · การตั้งค่า</p></div>
    ${G("👤", "บัญชีของฉัน", accountCardHTML().replace('<div class="section-title">บัญชีของฉัน</div>', ""))}
    ${G("⭐", "สมาชิก", (typeof subCardHTML === "function" ? subCardHTML() : "") + (typeof interestCardHTML === "function" ? interestCardHTML() : "") + `<button class="btn howto-btn" id="ac-ai">✨ ฟีเจอร์สมาชิก (AI · นำทาง · รีวิว)</button>`)}
    ${G("⚙️", "ตั้งค่า", (typeof langCardHTML === "function" ? langCardHTML() : "") + notiCardHTML() + (isNative ? "" : installCardHTML()))}
    ${G("💡", "ช่วยเหลือ", `<div class="acct-btns"><button class="btn howto-btn" data-howto="1">📖 วิธีใช้แอป (ดูอีกครั้ง)</button><button class="btn howto-btn" id="ac-start">🏠 หน้าเริ่มต้น</button></div>`)}
    ${G("📈", "ข้อมูลและเกี่ยวกับแอป", trendCardHTML().replace('<div class="section-title">ข้อมูลที่เที่ยวตามเทรนด์</div>', '<h3 class="acct-h3">ข้อมูลที่เที่ยวตามเทรนด์</h3>') + aboutCardHTML().replace('<div class="section-title">เกี่ยวกับแอป</div>', '<h3 class="acct-h3">เกี่ยวกับแอป</h3>'))}`;
  if (!isNative) refreshInstallCard();
  bindAccountCard(); if (typeof bindSubCard === "function") bindSubCard(); if (typeof bindInterestCard === "function") bindInterestCard();
  const nt = document.getElementById("noti-on"); if (nt) nt.onchange = () => setNoti(nt.checked);
  const st = document.getElementById("ac-start"); if (st) st.onclick = () => startScreen();
  const tb = document.getElementById("tr-btn"); if (tb) tb.onclick = () => refreshTrending();
  const ai = document.getElementById("ac-ai"); if (ai) ai.onclick = () => show("ai");
  window.scrollTo(0, y);
}
/* acct.js / calendar.js โหลดหลัง app.js (ที่วาดหน้าครั้งแรกไปแล้ว) จึงวาดหน้าบัญชีและปฏิทินครั้งแรกที่นี่ */
try { renderAcct(); renderCal(); } catch (e) { console.warn("acct/cal", e); }
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-sn]"); if (b) show(b.dataset.sn); });   // แถบหมวดในแท็บทริป
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-dback]"); if (!b) return; const f = DLG_BACK; DLG_BACK = null; if (f) f(); else document.getElementById("dlg").close(); });   // ปุ่ม ← ย้อนกลับ
