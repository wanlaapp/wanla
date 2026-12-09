/* ===== ความสนใจของสมาชิก (v125) · หน้าจอ + ที่เก็บ =====
   ฟังก์ชันจัดหมวด/จัดอันดับอยู่ใน interests-core.js (ตรวจด้วย scripts/check-interests.mjs)
   ที่เก็บ: ในเครื่องต่อบัญชี (acctKey "cd-int-v1") และสำหรับบัญชีคลาวด์จริงบันทึกซ้ำใน user_metadata.interests
   ผ่าน PUT /auth/v1/user (ไม่ต้องแก้ฐานข้อมูล/SQL) · บัญชีเดโม่/ผู้ใช้ไม่ล็อกอิน = เก็บในเครื่องเท่านั้น
   เฉพาะสมาชิก (subActive) ที่ความสนใจมีผลกับรายการใกล้เคียง · ผู้ไม่ใช่สมาชิกดูได้แต่แก้ไม่ได้ */
const intKey = () => acctKey("cd-int-v1");
function intLoad() {
  try {
    const raw = localStorage.getItem(intKey());
    if (raw !== null) return intClean(JSON.parse(raw));
    if (typeof ACCT !== "undefined" && ACCT && Array.isArray(ACCT.interests)) return intClean(ACCT.interests);   // มาจาก user_metadata ของบัญชีคลาวด์ (เครื่องใหม่)
  } catch (e) { }
  return [];
}
const intIsCloud = () => typeof ACCT !== "undefined" && !!ACCT && !ACCT.demo && typeof demoOn === "function" && !demoOn();
async function intSave(ids) {
  const v = intClean(ids);
  try { localStorage.setItem(intKey(), JSON.stringify(v)); } catch (e) { toast("บันทึกไม่ได้ พื้นที่เครื่องเต็ม"); return { local: false, cloud: false }; }
  if (typeof ACCT !== "undefined" && ACCT) { ACCT.interests = v; if (typeof acctPersist === "function") acctPersist(); }
  if (!intIsCloud()) return { local: true, cloud: false };
  try { await sb("/auth/v1/user", { method: "PUT", token: await acctToken(), body: { data: { interests: v } } }); return { local: true, cloud: true }; }
  catch (e) { return { local: true, cloud: false, err: true }; }
}
/* สมาชิกที่เปิดสิทธิ์อยู่ (ถ้าปิดเพย์วอลล์ทั้งแอปก็ใช้ได้เหมือนฟีเจอร์สมาชิกอื่น) */
const intActive = () => typeof subActive === "function" && (!paywallOn() || subActive());
/* ความสนใจที่มีผลตอนนี้ (ว่าง = ไม่ใช่สมาชิก หรือยังไม่ได้เลือก) */
const intNow = () => intActive() ? intLoad() : [];

function intChipsHTML(sel, on) {
  return `<div class="int-chips" role="group" aria-label="หมวดที่ชอบ">${INT_CATS.map(c => `<button type="button" class="int-chip${sel.includes(c.id) ? " on" : ""}" data-int="${c.id}" aria-pressed="${sel.includes(c.id)}" ${on ? "" : "disabled"}><i aria-hidden="true">${c.ico}</i><span>${c.th}</span></button>`).join("")}</div>`;
}
function interestCardHTML() {
  if (typeof paywallOn === "function" && !paywallOn()) return "";
  const on = intActive(), sel = intLoad();
  return `<div class="section-title">💖 ที่เที่ยวที่ฉันสนใจ</div><div class="card" id="int-card"><div class="panel">
    <p class="mut" style="margin:0 0 8px;font-size:15px">${on ? "เลือกหมวดที่ชอบ แล้วตอนกด “ที่เที่ยวใกล้ๆ” แอปจะเรียงหมวดเหล่านี้ขึ้นก่อน (ไม่ซ่อนอย่างอื่น)" : "สมาชิกเลือกหมวดที่ชอบได้ เช่น คาเฟ่ หมาล่า ร้านอร่อย ช้อปปิ้ง แล้วรายการที่เที่ยวใกล้ๆ จะเรียงตามที่ชอบ · เปิดสิทธิ์สมาชิกเพื่อใช้งาน"}</p>
    ${intChipsHTML(sel, on)}
    <p class="mut" id="int-st" role="status" aria-live="polite" style="margin:8px 0 0;font-size:15px">${on ? (sel.length ? "เลือกแล้ว " + sel.length + " หมวด" : "ยังไม่ได้เลือก") : ""}</p>
    ${intIsCloud() ? "" : `<p class="mut" style="font-size:15px;margin:4px 0 0">เก็บในเครื่องนี้เท่านั้น${typeof ACCT !== "undefined" && ACCT ? "" : " · เข้าสู่ระบบเพื่อผูกกับบัญชี"}</p>`}
  </div></div>`;
}
function bindInterestCard() {
  const c = document.getElementById("int-card"); if (!c || !intActive()) return;
  c.onclick = async e => {
    const b = e.target.closest("[data-int]"); if (!b) return;
    const sel = intLoad(), id = b.dataset.int, i = sel.indexOf(id); if (i >= 0) sel.splice(i, 1); else sel.push(id);
    b.classList.toggle("on", i < 0); b.setAttribute("aria-pressed", String(i < 0));
    const st = document.getElementById("int-st"); if (st) st.textContent = "กำลังบันทึก…";
    const r = await intSave(sel);
    const st2 = document.getElementById("int-st"); if (st2) st2.textContent = (sel.length ? "เลือกแล้ว " + sel.length + " หมวด" : "ยังไม่ได้เลือก") + (r.err ? " · เก็บในเครื่องแล้ว แต่ผูกกับบัญชีไม่สำเร็จ (ลองใหม่ตอนมีเน็ต)" : r.cloud ? " · ผูกกับบัญชีแล้ว" : "");
  };
}
/* ถามตอนสมัครสมาชิกรายเดือน: เปิดสิทธิ์แล้วถ้ายังไม่เคยเลือก ให้เลือกทันที (ข้ามได้) */
function intAskDialog() {
  let sel = intLoad();
  const draw = () => { $("#int-ask").innerHTML = intChipsHTML(sel, true); };
  dlg(`<h3 style="margin-top:0">💖 คุณชอบที่เที่ยวแบบไหน?</h3>
    <p class="mut" style="margin:0 0 8px;font-size:15px">เลือกได้หลายหมวด แล้วที่เที่ยวใกล้ๆ จะเรียงตามที่คุณชอบ แก้ได้ทุกเมื่อที่หน้า บัญชี</p>
    <div id="int-ask"></div>
    <div class="acts" style="margin-top:12px"><button class="btn primary" id="int-ok">บันทึก</button><button class="btn" id="int-skip">ข้ามก่อน</button></div>`);
  draw();
  $("#int-ask").onclick = e => { const b = e.target.closest("[data-int]"); if (!b) return; const i = sel.indexOf(b.dataset.int); if (i >= 0) sel.splice(i, 1); else sel.push(b.dataset.int); draw(); };
  $("#int-skip").onclick = () => { try { localStorage.setItem(intKey() + ":asked", "1"); } catch (e) { } $("#dlg").close(); };
  $("#int-ok").onclick = async () => { await intSave(sel); try { localStorage.setItem(intKey() + ":asked", "1"); } catch (e) { } $("#dlg").close(); if (typeof renderAcct === "function") renderAcct(); toast(sel.length ? "บันทึกความสนใจแล้ว" : "ยังไม่ได้เลือก"); };
}
const intNeedAsk = () => { try { return !localStorage.getItem(intKey() + ":asked") && !intLoad().length; } catch (e) { return false; } };
/* ฮุก: ตอนเปิดสิทธิ์สมาชิกรายเดือน (ตอนนี้คือเดโม่ 7 วัน; เมื่อมีระบบชำระเงินจริงให้เรียก intAskDialog ตอนสมัครสำเร็จที่เดียวกัน) */
{ const _s = subDemoStart; subDemoStart = function () { const r = _s.apply(this, arguments); setTimeout(() => { try { if (intNeedAsk()) intAskDialog(); } catch (e) { } }, 350); return r; }; }
