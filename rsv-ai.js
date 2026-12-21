/* ===== หน้า "การจอง": ส่งรูปใบจองให้ AI อ่านแล้วกรอกฟอร์มให้ (ผู้ใช้ตรวจ/แก้ก่อนบันทึก) =====
   ใช้ระบบ AI เดิมของแอป ไม่มี endpoint ใหม่: ย่อรูป+ตัด EXIF (aiqShrink) → อัปขึ้น bucket → photo_submit kind "ticket" → งานในคิว clip_jobs
   (members.js) แล้วหน้านี้ถามผลของงานเดียวกันจนเสร็จ ผลที่ได้ (type/number/date/time/from/to/place_zh/ref ...) แปลงเป็นช่องของ RSV_TYPES
   แล้วเปิดฟอร์มเพิ่มการจองพร้อมค่าที่เติมให้ · ช่องที่ AI อ่านไม่ได้เว้นว่างและติดป้าย "ไม่แน่ใจ" ไม่เดา
   สิทธิ์: ใช้ gated("ai") เดิม (ไม่แก้) · ออฟไลน์/ไม่ล็อกอิน/AI อ่านไม่ได้/หมดเวลา = แจ้งชัดและเปิดทางกรอกเองเสมอ
   ไฟล์นี้เป็นที่เดียวของหน้าการจองที่แตะเครือข่าย (rsv.js / rsv-core.js ไม่มี) · ไม่เขียนลง S/ALL ไม่ซิงก์ · เขียนได้เฉพาะ rsvSave ผ่านฟอร์มเดิม
   ผลอ่านเสร็จแล้วบันทึกลงรายการจอง (ในเครื่อง) จะลบงานนั้นบนเซิร์ฟเวอร์ให้ด้วย (เท่าที่ทำได้) */
let RVAI_RUN = 0;
const RVAI_POLL_MS = 3000, RVAI_POLL_MAX = 45;   // รอผลสูงสุดราว 2 นาที 15 วินาที
const rvaiSleep = ms => new Promise(r => setTimeout(r, ms));
const rvaiOpen = () => { const d = document.getElementById("dlg"); return !!(d && d.open && document.getElementById("rvai-wait")); };
const rvaiLive = run => run === RVAI_RUN && rvaiOpen();   // ผู้ใช้ปิดหน้ารอ = เลิกถาม (ผลยังดูได้ในหน้า AI)

/* ----- แปลงผลของ AI เป็นช่องของหน้าการจอง (ตรวจทุกช่อง ไม่เชื่อค่าดิบ) ----- */
const rvaiTxt = (v, n) => (typeof v === "string" || typeof v === "number") ? String(v).replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n || 120) : "";
function rvaiDate(v) {
  const s = rvaiTxt(v, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8), t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && y <= 2100 && t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? s : "";
}
function rvaiTime(v) {
  const m = rvaiTxt(v, 8).match(/^([01]?\d|2[0-3]):([0-5]\d)/); return m ? m[1].padStart(2, "0") + ":" + m[2] : "";
}
const rvaiPlace = v => { const s = rvaiTxt(v, 60); return /^[A-Za-z]{3}$/.test(s) ? s.toUpperCase() : s; };
const RVAI_TYPE = { flight: "flight", train: "rail", hotel: "hotel", attraction: "ticket", other: "note" };
const RVAI_NEED = { flight: ["no", "from", "to", "date", "time"], rail: ["title", "from", "to", "date", "time"], hotel: ["title", "date", "endDate"], ticket: ["title", "date"], note: ["title"] };
function rvaiMap(r, lang) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return null;
  const type = RVAI_TYPE[rvaiTxt(r.type, 20)] || "";
  const num = rvaiTxt(r.number, 40), place = rvaiTxt(r.place_zh, 120), addr = rvaiTxt(r.address_zh, 160), ref = rvaiTxt(r.ref, 40), seat = rvaiTxt(r.seat, 40);
  const date = rvaiDate(r.date), endDate = rvaiDate(r.end_date), time = rvaiTime(r.time), endTime = rvaiTime(r.end_time), from = rvaiPlace(r.from), to = rvaiPlace(r.to);
  if (!type && !date && !num && !place && !ref) return null;   // ไม่เห็นอะไรที่ใช้ได้เลย = ถือว่าอ่านไม่ได้
  const ty = type || "note", note0 = lang === "en" && r.note_en ? r.note_en : r.note_th;
  let f;
  if (ty === "flight") f = { no: num.replace(/\s+/g, "").toUpperCase().slice(0, 10), from, to, date, time, endTime, code: ref };
  else if (ty === "rail") f = { title: num, from, to, date, time, endTime, seat, code: ref };
  else if (ty === "hotel") f = { title: place, address: addr, date, time, endDate, endTime, code: ref || num };
  else if (ty === "ticket") f = { title: place || num, place: addr, date, time, code: ref || num };
  else f = { title: place || num, date, time };
  const extra = [ty === "flight" && seat ? "ที่นั่ง " + seat : "", ty === "note" && ref ? "รหัส " + ref : "", ty === "note" && addr ? addr : "", rvaiTxt(note0, 300)].filter(Boolean).join(" · ");
  if (extra) f.note = extra.slice(0, 500);
  Object.keys(f).forEach(k => { if (!f[k]) delete f[k]; });
  return { type: ty, f, miss: (RVAI_NEED[ty] || []).filter(k => !f[k]) };
}

/* ----- หน้าต่างแจ้งสถานะ (ทุกทางออกมีปุ่ม "กรอกเอง" ไม่ค้าง) ----- */
const rvaiFileBtn = label => `<label class="btn" style="cursor:pointer">📷 ${label}<input type="file" accept="image/*" hidden data-rvai></label>`;
function rvaiNotice(title, msg, o) {
  o = o || {};
  RVAI_RUN++;   // เลิกถามผลของงานก่อนหน้า (ถ้ามี)
  dlg(`<h3 style="margin-top:0">${esc(title)}</h3><div class="warn rvai-msg" role="alert" style="margin:0 0 12px">${esc(msg)}</div>
    <div class="acts rvai-acts">${o.go ? `<button class="btn primary" id="rvai-go" style="--c:var(--accent)">${esc(o.go[0])}</button>` : ""}${o.retry ? rvaiFileBtn("เลือกรูปอื่น") : ""}<button class="btn${o.go ? "" : " primary"}" id="rvai-man"${o.go ? "" : ` style="--c:var(--accent)"`}>✍️ กรอกเอง</button><button class="btn ghost" id="rvai-x">ปิด</button></div>`);
  const d = document.getElementById("dlg");
  document.getElementById("rvai-x").onclick = () => d.close();
  document.getElementById("rvai-man").onclick = () => rsvPickType();
  const g = document.getElementById("rvai-go"); if (g) g.onclick = () => { d.close(); o.go[1](); };
}
function rvaiWait(sub) {
  dlg(`<h3 style="margin-top:0">📷 AI กำลังอ่านใบจอง</h3><div class="ai-wait" id="rvai-wait" role="status"><span class="ai-spin" aria-hidden="true"></span><span id="rvai-sub">${esc(sub)}</span></div>
    <p class="mut" style="margin:10px 0 0;font-size:15px;line-height:1.55">${esc("ปกติราว 1 นาที ถ้าเครื่องผู้พัฒนาปิดอยู่จะนานกว่านั้น · รูปถูกย่อและตัดตำแหน่ง GPS ในเครื่องก่อนส่ง และถูกลบหลังอ่านเสร็จ")}</p>
    <div class="acts rvai-acts"><button class="btn" id="rvai-man">✍️ กรอกเอง</button><button class="btn ghost" id="rvai-x">ปิด · ดูผลทีหลังในหน้า AI</button></div>`);
  const d = document.getElementById("dlg");
  document.getElementById("rvai-x").onclick = () => d.close();
  document.getElementById("rvai-man").onclick = () => rsvPickType();
}
const rvaiSub = t => { const e = document.getElementById("rvai-sub"); if (e) e.textContent = t; };
const rvaiGoAi = () => { const d = document.getElementById("dlg"); if (d && d.open) d.close(); show("ai"); };

/* ----- ตรวจสิทธิ์/การเชื่อมต่อก่อนส่ง: คืนข้อความถ้าส่งไม่ได้ ----- */
function rvaiBlock() {
  if (typeof gated === "function" && gated("ai")) return ["🔒 ฟีเจอร์สำหรับสมาชิก", "การให้ AI อ่านใบจองเป็นฟีเจอร์สมาชิก ดูสิทธิ์สมาชิกได้ที่หน้า AI หรือกรอกเองได้ตามปกติ", { go: ["ดูสิทธิ์สมาชิก", rvaiGoAi] }];
  if (typeof navigator !== "undefined" && navigator.onLine === false) return ["ออฟไลน์อยู่", "ตอนนี้ไม่มีอินเทอร์เน็ต AI อ่านรูปไม่ได้ (ในจีนอาจต้องใช้ eSIM/VPN) กรอกเองได้เลย หรือส่งรูปทีหลังตอนมีเน็ต", { retry: true }];
  if (!cloudOn() || !ACCT || ACCT.demo) return ["ต้องเข้าสู่ระบบก่อน", AIQ_ERR.sign_in + " แล้วส่งรูปได้เลย หรือกรอกเองไปก่อน", { go: ["ไปหน้าบัญชี", () => show("acct")], retry: true }];
  return null;
}
async function rvaiJob(jid) {
  const tok = await aiqToken();
  const r = await sb("/rest/v1/clip_jobs?select=id,status,result,error&id=eq." + encodeURIComponent(jid), { token: tok });
  return Array.isArray(r) ? r[0] || null : null;
}
async function rvaiStart(file) {
  const blk = rvaiBlock();
  if (blk) return rvaiNotice(blk[0], blk[1], blk[2]);
  if (!file || !/^image\//.test(file.type || "")) return rvaiNotice("เลือกรูปไม่ได้", AIQ_ERR.bad_image, { retry: true });
  rvaiWait("กำลังย่อรูปและส่ง…");
  const run = ++RVAI_RUN; let jid;
  try { jid = await aiqSubmitPhoto("ticket", file); }
  catch (e) {
    if (!rvaiOpen()) return;   // ผู้ใช้ปิดหน้ารอไปแล้ว
    const c = (e && e.code) || "failed";
    return rvaiNotice("ส่งไม่สำเร็จ", AIQ_ERR[c] || AIQ_ERR.failed, c === "sign_in" ? { go: ["ไปหน้าบัญชี", () => show("acct")] } : { retry: true });
  }
  if (!rvaiLive(run)) return;
  if (typeof jid !== "string" || !/^[0-9a-f-]{36}$/i.test(jid)) return rvaiNotice("ส่งรูปแล้ว", "ผลจะขึ้นในหน้า AI เมื่อ AI อ่านเสร็จ ถ้าอยากได้เร็วกรอกเองได้เลย", { go: ["ไปหน้า AI", rvaiGoAi] });
  rvaiSub("AI กำลังอ่านรูป…");
  let net = 0;
  for (let i = 0; i < RVAI_POLL_MAX; i++) {
    await rvaiSleep(i === 0 ? 2000 : RVAI_POLL_MS); if (!rvaiLive(run)) return;
    let j; try { j = await rvaiJob(jid); net = 0; }
    catch (e) {
      if (e && e.code === "sign_in") return rvaiNotice("ต้องเข้าสู่ระบบก่อน", AIQ_ERR.sign_in, { go: ["ไปหน้าบัญชี", () => show("acct")] });
      if (++net >= 4) return rvaiNotice("เชื่อมต่อไม่ได้", AIQ_ERR.net + " ผลยังดูได้ในหน้า AI ภายหลัง", { go: ["ไปหน้า AI", rvaiGoAi] });
      continue;
    }
    if (!j) return rvaiNotice("ไม่พบงานนี้", "งานนี้ถูกลบหรือหายไปจากคิว ลองส่งรูปใหม่อีกครั้ง", { retry: true });
    if (j.status === "error") return rvaiNotice("AI อ่านใบจองไม่ได้", JOB_ERR(typeof j.error === "string" ? j.error : ""), { retry: true });
    if (j.status === "done") {
      const d = rvaiMap(j.result, typeof LANG !== "undefined" ? LANG : "th");
      if (!d) return rvaiNotice("AI อ่านไม่ชัด", "ไม่เห็นรายละเอียดการจองในรูปนี้ ลองถ่ายให้ชัดและเต็มหน้า หรือแคปหน้าจอยืนยันการจอง แล้วเลือกรูปใหม่", { retry: true });
      return rsvForm(null, d.type, { f: d.f, miss: d.miss, jid });
    }
    rvaiSub(j.status === "processing" ? "AI กำลังอ่านรูป…" : "รอคิว AI…");
  }
  rvaiNotice("AI ยังไม่ตอบ", "รอนานกว่าปกติ (ถ้าเครื่องผู้พัฒนาปิดอยู่ จะได้ผลเมื่อเปิด) ผลจะขึ้นในหน้า AI เมื่ออ่านเสร็จ ระหว่างนี้กรอกเองได้", { go: ["ไปหน้า AI", rvaiGoAi] });
}
/* บันทึกรายการจองแล้ว = งานอ่านรูปนี้หมดหน้าที่ ลบออกจากเซิร์ฟเวอร์ (พลาดก็ไม่เป็นไร ผู้ใช้ลบเองในหน้า AI ได้) */
function rvaiCleanup(jid) {
  if (typeof jid !== "string" || !/^[0-9a-f-]{36}$/i.test(jid) || typeof aiqDelete !== "function") return;
  Promise.resolve().then(() => aiqDelete(jid)).catch(() => { });
}
document.addEventListener("change", e => {
  const i = e.target; if (!i || !i.matches || !i.matches("input[data-rvai]")) return;
  const f = i.files && i.files[0]; i.value = ""; if (f) rvaiStart(f);
});
