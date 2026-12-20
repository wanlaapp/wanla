/* ===== รองรับทั้ง iPhone และ Android =====
   - ตรวจระบบ + ติดตั้งแล้วหรือยัง
   - ปุ่ม/วิธีติดตั้งลงหน้าจอโฮมตามระบบ (Android ใช้ปุ่มติดตั้งของ Chrome ได้)
   - ปุ่มย้อนกลับของ Android: ปิดหน้าต่าง/กลับไปแท็บทริปก่อน แทนการออกจากแอป */
const UA = navigator.userAgent || "";
const OS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) ? "ios" : /Android/.test(UA) ? "android" : "other";
const isStandalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;

let installEvt = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; refreshInstallCard(); });
window.addEventListener("appinstalled", () => { installEvt = null; refreshInstallCard(); toast("ติดตั้งแล้ว เปิดจากไอคอนบนหน้าจอโฮมได้เลย"); });

function installCardHTML() {
  if (isStandalone()) return "";
  const how = OS === "ios"
    ? (typeof LANG !== "undefined" && LANG === "en" ? `<ol class="fl-how"><li>Open this page in <b>Safari</b></li><li>Tap the Share button <b>⬆︎</b> (bottom or top of the screen)</li><li>Choose <b>"Add to Home Screen"</b>, then tap "Add"</li></ol>` : `<ol class="fl-how"><li>เปิดหน้านี้ใน <b>Safari</b></li><li>แตะปุ่มแชร์ <b>⬆︎</b> (ด้านล่างหรือด้านบนของจอ)</li><li>เลือก <b>"เพิ่มไปยังหน้าจอโฮม"</b> แล้วกด "เพิ่ม"</li></ol>`)
    : OS === "android"
      ? (installEvt ? `<button class="btn primary" id="do-install" style="--c:var(--accent)">📲 ติดตั้งแอปลงเครื่อง</button>` :
        (typeof LANG !== "undefined" && LANG === "en" ? `<ol class="fl-how"><li>Open this page in <b>Chrome</b></li><li>Tap the <b>⋮</b> menu at the top right</li><li>Choose <b>"Install app"</b> or <b>"Add to Home screen"</b></li></ol>` : `<ol class="fl-how"><li>เปิดหน้านี้ใน <b>Chrome</b></li><li>แตะเมนู <b>⋮</b> มุมขวาบน</li><li>เลือก <b>"ติดตั้งแอป"</b> หรือ <b>"เพิ่มลงในหน้าจอหลัก"</b></li></ol>`))
      : `<p class="mut" style="margin:0">เปิดลิงก์นี้บนมือถือ แล้วติดตั้งลงหน้าจอโฮม</p>`;
  return `<div class="card install-card" id="install-card"><div class="panel"><h3 style="margin-top:0">📲 ติดตั้งแอปลงหน้าจอโฮม</h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">ติดตั้งแล้วเปิดเต็มจอเหมือนแอป และใช้แบบออฟไลน์ได้ (แนะนำให้ติดตั้งก่อนเดินทาง)</p>${how}</div></div>`;
}
function refreshInstallCard() {
  const old = document.getElementById("install-card"), html = installCardHTML();
  if (old) { if (!html) old.remove(); else old.outerHTML = html; }
  const b = document.getElementById("do-install");
  if (b) b.onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { } installEvt = null; refreshInstallCard(); };
}

/* ปุ่มย้อนกลับ (Android / ปัดย้อน): ปิดหน้าต่างก่อน แล้วค่อยกลับแท็บทริป */
(function backButton() {
  const D = document.getElementById("dlg"); if (!D || !window.history || !history.pushState) return;
  new MutationObserver(() => { if (D.open && !(history.state && history.state.dlg)) history.pushState({ dlg: 1 }, ""); }).observe(D, { attributes: true, attributeFilter: ["open"] });
  window.addEventListener("popstate", () => {
    if (typeof insBusy === "function" && insBusy()) return;   // หน้าประกันเปิดอยู่: ให้หน้าประกันจัดการปุ่มย้อนเอง
    const ob = document.getElementById("ob"); if (ob) { const s = ob.querySelector('[data-ob="skip"]'); if (s) s.click(); return; }
    if (D.open) { D.close(); return; }
    if (typeof view !== "undefined" && view !== "days") show("days");
  });
})();
function pushViewState(v) { if (v !== "days" && window.history && history.pushState && !(history.state && (history.state.view || history.state.dlg))) history.pushState({ view: 1 }, ""); }

/* เสียงภาษาจีน: เช็กว่าเครื่องมีเสียงจีนไหม ถ้าไม่มีบอกวิธีเพิ่มตามระบบ */
function hasChineseVoice() {
  try { const v = speechSynthesis.getVoices(); return !v.length || v.some(x => /^zh/i.test(x.lang)); } catch (e) { return false; }   // ยังโหลดรายการเสียงไม่เสร็จ = ลองเล่นไปก่อน
}
const VOICE_HELP = OS === "android"
  ? "เครื่องนี้ยังไม่มีเสียงภาษาจีน: ตั้งค่า > ระบบ > ภาษา > เอาต์พุตการอ่านออกเสียง (Text-to-speech) > ตั้งค่าของ Google > ติดตั้งข้อมูลเสียง > เลือกภาษาจีน (ชื่อเมนูอาจต่างกันตามรุ่น)"
  : OS === "ios" ? "เครื่องนี้ยังไม่มีเสียงภาษาจีน: การตั้งค่า > การช่วยการเข้าถึง > เนื้อหาที่ถูกอ่าน > เสียง > จีน (ชื่อเมนูอาจต่างกันตามรุ่น)"
    : "เครื่องนี้ยังไม่มีเสียงภาษาจีนสำหรับอ่านออกเสียง";
/* วิธีคัดลอกข้อความจากรูปตั๋วตามระบบ */
const TICKET_HOW = OS === "android"
  ? `<li>เปิดรูปหรือแคปหน้าจอตั๋วใน Google Photos (หรือแอปรูปภาพ)</li><li>แตะปุ่ม <b>Lens</b> แล้วเลือก <b>"ข้อความ"</b> หรือกดค้างที่ตัวหนังสือ แล้วเลือกทั้งหมด</li><li>กด "คัดลอก" แล้วกลับมาวางในช่องนี้</li>`
  : `<li>เปิดรูปหรือแคปหน้าจอตั๋วในแอปรูปภาพ</li><li>แตะไอคอนข้อความ (Live Text) มุมขวาล่าง หรือกดค้างที่ตัวหนังสือ แล้วลากเลือกทั้งหมด</li><li>กด "คัดลอก" แล้วกลับมาวางในช่องนี้</li>`;
