/* ===== สมาชิกรายเดือน: รถไฟฟ้า + พูดจีน เป็นฟีเจอร์สมาชิก =====
   ตอนนี้ยังไม่มีระบบชำระเงินจริง (ต้องมีบัญชี App Store / Google Play ก่อน แล้วเชื่อมซื้อในแอปและตรวจสิทธิ์ที่เซิร์ฟเวอร์)
   จึงมีปุ่มทดลองเปิดใช้ 7 วัน (เดโม่) เก็บในเครื่องนี้เท่านั้น ใส่ paywall:false ใน config.js เพื่อปิดการล็อกทั้งหมด */
const SUB_FEATURES = {
  metro: { t: "รถไฟฟ้า", ic: "🚇", b: ["แตะ A และ B บนแผนที่ แล้วบอกว่าขึ้นสายไหน ลงที่ไหน เดินกี่นาที", "แผนที่รถไฟฟ้า 9 เมือง ใช้ออฟไลน์ได้", "แยกตามวันของทริป ดูสถานีใกล้ที่พักและที่เที่ยว"] },
  ai: { t: "AI & สมาชิก", ic: "✨", b: ["AI จัดเวลาและเส้นทาง เลือกช่วงแสงสวยและเลี่ยงคนเยอะ (กำลังเตรียม)", "อ่านรีวิว TikTok / 小红书 แล้วเพิ่มที่เที่ยวเข้าแผน", "นำทางในแอปและค้นจาก Amap (รอเชื่อมต่อ)", "เวลาพระอาทิตย์ขึ้น-ตกและแสงสวยของทุกวัน"] },
  lang: { t: "พูดจีน", ic: "🗣️", b: ["ประโยคที่ใช้บ่อยตอนเที่ยวจีน แตะเพื่อโชว์ตัวใหญ่ให้คนจีนอ่าน", "ฟังเสียงภาษาจีนจากเครื่อง ใช้ออฟไลน์ได้", "หมวดอาหาร เดินทาง ที่พัก ฉุกเฉิน"] }
};
const paywallOn = () => (window.WANLA_CFG || {}).paywall !== false;
const subKey = () => acctKey("cd-sub-v1");
const subInfo = () => { try { return JSON.parse(localStorage.getItem(subKey())); } catch (e) { return null; } };
const subActive = () => { const s = subInfo(); return !!(s && s.until > Date.now()); };
/* ญี่ปุ่น: แท็บรถไฟไม่มีผังของเราเอง เหลือแค่ปุ่ม Google Maps เส้นทางรถไฟ จึงเปิดใช้ฟรี (ไม่ผ่าน paywall) · จีนเหมือนเดิม · ประโยคญี่ปุ่น (lang) และ AI ยังตามค่า paywall */
const metroFree = () => typeof tripCountry === "function" && tripCountry() !== "cn";
const gated = v => (v === "metro" || v === "lang" || v === "ai") && paywallOn() && !subActive() && !(v === "metro" && metroFree());
function subDemoStart() { try { localStorage.setItem(subKey(), JSON.stringify({ plan: "monthly", demo: true, until: Date.now() + 7 * 864e5 })); } catch (e) { } }
function subCancel() { try { localStorage.removeItem(subKey()); } catch (e) { } }
const subLeft = () => { const s = subInfo(); return s ? Math.max(0, Math.ceil((s.until - Date.now()) / 864e5)) : 0; };

function paywallHTML(v) {
  let f = SUB_FEATURES[v]; if (v === "lang" && typeof tripCountry === "function" && tripCountry() === "jp") f = { ...f, t: "พูดญี่ปุ่น", b: ["ประโยคที่ใช้บ่อยตอนเที่ยวญี่ปุ่น แตะเพื่อโชว์ตัวใหญ่ให้คนญี่ปุ่นอ่าน", "หมวดถามทาง เดินทาง อาหาร ช้อปปิ้ง ฉุกเฉิน", "ยังไม่มีเสียงอ่าน"] };
  return `<div class="pw-in"><div class="pw-ic" aria-hidden="true">${f.ic}</div><div class="pw-lock">🔒 ฟีเจอร์สำหรับสมาชิก</div>
    <h2>${esc(f.t)}</h2>
    <ul>${f.b.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
    <div class="pw-plan"><b>สมาชิกรายเดือน</b><span>ยกเลิกได้ทุกเมื่อ ราคาและการชำระเงินจะแสดงในร้านแอป (App Store / Google Play) ก่อนสมัคร</span></div>
    <div class="acts" style="flex-direction:column;align-items:stretch">
      <button class="btn primary" id="pw-sub" style="--c:var(--accent);justify-content:center">สมัครสมาชิกรายเดือน</button>
      <button class="btn" id="pw-demo" style="justify-content:center">🧪 ทดลองใช้ฟรี 7 วัน (เดโม่ ไม่เสียเงิน)</button>
      ${ACCT ? "" : `<button class="btn ghost" id="pw-login" style="justify-content:center">เข้าสู่ระบบ / สมัครบัญชีก่อน</button>`}
      <button class="btn ghost" id="pw-back" style="justify-content:center">← กลับไปหน้าทริป</button></div>
    <p class="mut" style="font-size:13px;margin:12px 0 0">ทริป แผนที่ถนน ที่เที่ยว ปฏิทินวันหยุด และกระเป๋า ใช้ฟรีทั้งหมด · เดโม่ = ทดลองเปิดสิทธิ์ในเครื่องนี้เท่านั้น ยังไม่ได้เก็บเงินจริง</p></div>`;
}
function syncPaywall(v) {
  let el = document.getElementById("paywall");
  if (!gated(v)) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement("div"); el.id = "paywall"; el.className = "paywall"; el.setAttribute("role", "region"); document.body.appendChild(el); }
  el.innerHTML = paywallHTML(v); el.scrollTop = 0;
  const g = id => document.getElementById(id);
  g("pw-sub").onclick = () => dlg(`<h3 style="margin-top:0">สมัครสมาชิกรายเดือน</h3><p>ระบบชำระเงินผ่าน App Store / Google Play กำลังเตรียมอยู่ จะเปิดให้สมัครได้ในรุ่นที่ขึ้นสโตร์ ตอนนี้ลองใช้ฟีเจอร์ได้ด้วยปุ่ม "ทดลองใช้ 7 วัน (เดโม่)"</p><div class="acts"><button class="btn" id="pw-ok">ตกลง</button></div>`) || (g("pw-ok").onclick = () => $("#dlg").close());
  g("pw-demo").onclick = () => { subDemoStart(); syncPaywall(v); show(v); if (v === "metro") renderMetro(); if (typeof renderNotes === "function") renderAcct(); toast("เปิดสิทธิ์ทดลอง 7 วันแล้ว (เดโม่)"); };
  if (g("pw-login")) g("pw-login").onclick = () => authDialog("in");
  g("pw-back").onclick = () => show("days");
}
{ const _show = show; show = function (v) { _show.apply(this, arguments); syncPaywall(v); }; }

function subCardHTML() {
  if (!paywallOn()) return "";
  const s = subInfo(), on = subActive();
  return `<div class="section-title">สมาชิก Wanla</div><div class="card"><div class="panel">
    ${on ? `<p style="margin:0 0 6px"><b>✅ เปิดสิทธิ์สมาชิกอยู่</b> · เหลือ ${subLeft()} วัน${s && s.demo ? " (เดโม่)" : ""}</p><p class="mut" style="font-size:13px;margin:0 0 8px">${tripCountry() === "jp" ? "ใช้ พูดญี่ปุ่น และ AI ช่วยวางแผน ได้" : "ใช้ รถไฟฟ้า (ปุ่มสายรถไฟฟ้าในแอป ในการ์ดสถานที่) และ พูดจีน ได้"}</p><div class="acts"><button class="btn ghost" id="sub-off">ยกเลิกสิทธิ์${s && s.demo ? "เดโม่" : ""}</button></div>`
      : `<p style="margin:0 0 6px">${tripCountry() === "jp" ? "ฟีเจอร์ พูดญี่ปุ่น และ AI ช่วยวางแผน สำหรับสมาชิกรายเดือน" : "ฟีเจอร์ รถไฟฟ้า (ปุ่มสายรถไฟฟ้าในแอป ในการ์ดสถานที่) และ พูดจีน สำหรับสมาชิกรายเดือน"}</p><p class="mut" style="font-size:13px;margin:0 0 8px">ทริป แผนที่ ปฏิทินวันหยุด และกระเป๋าใช้ฟรี</p><div class="acts"><button class="btn primary" id="sub-demo" style="--c:var(--accent)">🧪 ทดลองใช้ฟรี 7 วัน (เดโม่ ไม่เสียเงิน)</button></div>`}
    </div></div>`;
}
function bindSubCard() {
  const a = document.getElementById("sub-demo"), b = document.getElementById("sub-off");
  if (a) a.onclick = () => { subDemoStart(); renderAcct(); toast("เปิดสิทธิ์ทดลอง 7 วันแล้ว (เดโม่)"); };
  if (b) b.onclick = () => confirmDlg("ยกเลิกสิทธิ์สมาชิก? รถไฟฟ้าและพูดจีนจะถูกล็อกอีกครั้ง", () => { subCancel(); renderAcct(); }, "ยกเลิกสิทธิ์");
}

/* subs.js โหลดหลัง app.js (ซึ่งวาดหน้าครั้งแรกไปแล้ว) จึงวาดการ์ดสมาชิกและเพย์วอลล์ซ้ำอีกครั้ง */
try { renderAcct(); syncPaywall(view); } catch (e) { }
