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
const RVAI_TYPE = { flight: "flight", train: "rail", hotel: "hotel", transfer: "transfer", attraction: "ticket", doc: "doc", other: "note" };
const RVAI_NEED = { flight: ["no", "from", "to", "date", "time"], rail: ["title", "from", "to", "date", "time"], hotel: ["title", "date", "endDate"], transfer: ["title", "date"], ticket: ["title", "date"], doc: ["title"], note: ["title"] };
function rvaiMap(r, lang) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return null;
  const type = RVAI_TYPE[rvaiTxt(r.type, 20)] || "";
  const num = rvaiTxt(r.number, 40), place = rvaiTxt(r.place_zh, 120), addr = rvaiTxt(r.address_zh, 160), ref = rvaiTxt(r.ref, 40), seat = rvaiTxt(r.seat, 40);
  const date = rvaiDate(r.date), endDate = rvaiDate(r.end_date), time = rvaiTime(r.time), endTime = rvaiTime(r.end_time), from = rvaiPlace(r.from), to = rvaiPlace(r.to);
  const airline = rvaiTxt(r.airline, 60), bag = rvaiTxt(r.bag, 40), price = rvaiTxt(r.price, 60), freeCancel = rvaiDate(r.free_cancel), phone = rvaiTxt(r.phone, 40);
  const termD = rvaiTxt(r.term_d, 10), termA = rvaiTxt(r.term_a, 10), gate = rvaiTxt(r.gate, 12);
  if (!type && !date && !num && !place && !ref) return null;   // ไม่เห็นอะไรที่ใช้ได้เลย = ถือว่าอ่านไม่ได้
  const ty = type || "note", note0 = lang === "en" && r.note_en ? r.note_en : r.note_th;
  let f;
  if (ty === "flight") f = { airline, no: num.replace(/\s+/g, "").toUpperCase().slice(0, 10), from, to, date, time, endTime, code: ref, bag };
  else if (ty === "rail") f = { title: num, from, to, date, time, endTime, seat, code: ref };
  else if (ty === "hotel") f = { title: place, address: addr, date, time, endDate, endTime, code: ref || num, phone, price, freeCancel };
  else if (ty === "transfer") f = { title: place || num, pickup: from || addr, dropoff: to, date, time, code: ref, phone, price };
  else if (ty === "ticket") f = { title: place || num, place: addr, date, time, code: ref || num, phone };
  else if (ty === "doc") f = { title: place || num, date, endDate, code: ref, phone };
  else f = { title: place || num, date, time };
  const extra = [ty === "flight" && termD ? "อาคารออก " + termD : "", ty === "flight" && termA ? "อาคารถึง " + termA : "", ty === "flight" && gate ? "เกต " + gate : "", ty === "flight" && seat ? "ที่นั่ง " + seat : "", ty === "note" && ref ? "รหัส " + ref : "", ty === "note" && addr ? addr : "", rvaiTxt(note0, 300)].filter(Boolean).join(" · ");
  if (extra) f.note = extra.slice(0, 500);
  Object.keys(f).forEach(k => { if (!f[k]) delete f[k]; });
  return { type: ty, f, miss: (RVAI_NEED[ty] || []).filter(k => !f[k]) };
}
function rvaiMapAll(r, lang) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return [];
  if (Array.isArray(r.legs) && r.legs.length) {
    const out = r.legs.filter(x => x && typeof x === "object").slice(0, 6).map(x => rvaiMap(Object.assign({}, x, { type: "flight", ref: x.ref || r.ref, airline: x.airline || r.airline, bag: x.bag || r.bag, date: x.date || r.date, note_th: x.note_th || "", note_en: x.note_en || "" }), lang)).filter(Boolean);
    if (out.length) return out;
  }
  const first = rvaiMap(r, lang);
  if (!first) return [];
  const out = [first];
  if (first.type === "flight" && typeof parseTicket === "function") {
    const noteTxt = [r.note_th, r.note_en].filter(Boolean).join("\n");
    if (noteTxt) parseTicket(noteTxt, rvaiDate(r.date) || undefined).forEach(x => {
      const m = rvaiMap({ type: "flight", number: x.no, date: x.date || r.date, from: x.from, to: x.to, time: x.dep, end_time: x.arr, term_d: x.termD, term_a: x.termA, gate: x.gate, seat: x.seat, ref: x.pnr || r.ref }, lang);
      if (!m) return;
      const dup = out.some(e => (m.f.no && e.f.no === m.f.no && e.f.date === m.f.date) || (m.f.from && m.f.to && e.f.from === m.f.from && e.f.to === m.f.to && e.f.date === m.f.date));
      if (!dup) out.push(m);
    });
  }
  return out;
}

/* ----- หน้าต่างแจ้งสถานะ (ทุกทางออกมีปุ่ม "กรอกเอง" ไม่ค้าง) ----- */
const rvaiFileBtn = label => `<label class="btn" style="cursor:pointer">📷 ${label}<input type="file" accept="image/*" multiple hidden data-rvai></label>`;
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
    <p class="mut" style="margin:10px 0 0;font-size:15px;line-height:1.55">${esc("ปกติราว 5–30 วินาที (ประมวลผลผ่าน Google Gemini AI) · รูปถูกย่อและตัดตำแหน่ง GPS ในเครื่องก่อนส่ง และถูกลบหลังอ่านเสร็จ")}</p>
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
  const r = await sb("/rest/v1/clip_jobs?select=id,status,result,error,started_at,created_at&id=eq." + encodeURIComponent(jid), { token: tok });
  return Array.isArray(r) ? r[0] || null : null;
}
function rvaiBatchForm(drafts, jids) {
  let list = drafts.slice();
  const draw = () => {
    const hasFl = list.some(x => x.type === "flight");
    dlg(`<h3 style="margin-top:0">✨ Gemini อ่านได้ ${list.length} รายการ</h3>
      <div class="rv-ai-note" role="note">ตรวจและแก้รายละเอียดก่อนกดบันทึก · บันทึกไว้ในเครื่องนี้เท่านั้น</div>
      <div class="rv-batch">${list.map((d, i) => {
        const T = RSV_TYPES[d.type] || RSV_TYPES.note;
        const fields = d.type === "flight"
          ? [["no", "เลขไฟลต์", "text"], ["date", "วันที่", "date"], ["from", "ต้นทาง", "text"], ["to", "ปลายทาง", "text"], ["time", "ออก", "time"], ["endTime", "ถึง", "time"], ["code", "PNR", "text"]]
          : d.type === "hotel"
            ? [["title", "ชื่อที่พัก", "text"], ["date", "เช็กอิน", "date"], ["endDate", "เช็กเอาต์", "date"], ["code", "รหัสจอง", "text"]]
            : [["title", "ชื่อ/ขบวน", "text"], ["date", "วันที่", "date"], ["time", "เวลา", "time"], ["code", "รหัสจอง", "text"]];
        return `<div class="br-card rv-bitem" data-bi="${i}"><div class="wz-fl-h"><label class="chk" style="margin:0"><input type="checkbox" class="rv-buse" checked><span><b>${T.ico} ${T.th}</b></span></label>${list.length > 1 ? `<button type="button" class="btn sm ghost" data-brm="${i}" aria-label="ลบรายการนี้">✕</button>` : ""}</div>
          <div class="fl-grid">${fields.map(([k, l, ty]) => `<label><span>${l}</span><input class="fld" data-bk="${k}" type="${ty}" value="${esc((d.f && d.f[k]) || "")}"></label>`).join("")}</div></div>`;
      }).join("")}</div>
      ${hasFl ? `<div class="acts" style="margin-top:8px"><button type="button" class="btn sm" id="rv-btrans">🔄 + เพิ่มขาต่อเครื่อง</button></div>` : ""}
      <div class="acts" style="margin-top:12px"><button class="btn primary" id="rv-bsave" style="--c:var(--accent)">บันทึกทั้งหมด (${list.length} รายการ)</button><button class="btn" id="rvai-x">ยกเลิก</button></div>`);
    const d = document.getElementById("dlg");
    const sync = () => {
      document.querySelectorAll("#dlg .rv-bitem").forEach((el, idx) => {
        if (!list[idx]) return;
        list[idx].f = Object.assign({}, list[idx].f);
        el.querySelectorAll("[data-bk]").forEach(inp => { list[idx].f[inp.dataset.bk] = inp.value.trim(); });
      });
    };
    document.getElementById("rvai-x").onclick = () => d.close();
    document.querySelectorAll("#dlg [data-brm]").forEach(b => b.onclick = () => { sync(); list.splice(+b.dataset.brm, 1); draw(); });
    const bt = document.getElementById("rv-btrans");
    if (bt) bt.onclick = () => {
      sync();
      const lastFl = [...list].reverse().find(x => x.type === "flight") || { f: {} };
      const at = list.lastIndexOf(lastFl);
      const next = { type: "flight", f: { from: (lastFl.f && lastFl.f.to) || "", date: (lastFl.f && lastFl.f.date) || "", code: (lastFl.f && lastFl.f.code) || "" }, miss: [] };
      if (at >= 0) list.splice(at + 1, 0, next); else list.push(next);
      draw();
    };
    document.getElementById("rv-bsave").onclick = () => {
      sync();
      const keep = [];
      document.querySelectorAll("#dlg .rv-bitem").forEach((el, idx) => {
        const cb = el.querySelector(".rv-buse"); if (!cb || !cb.checked || !list[idx]) return;
        const o = Object.assign({ id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) + idx, type: list[idx].type, status: "ok" }, list[idx].f);
        if (rsvValid(o)) keep.push(o);
      });
      if (!keep.length) return toast("ยังไม่ได้เลือกรายการ");
      const curList = rsvLoad();
      if (!rsvSave(curList.concat(rsvClean(keep)))) return;
      (jids || []).forEach(rvaiCleanup);
      d.close(); renderRsv(); toast("บันทึก " + keep.length + " รายการแล้ว");
    };
  };
  draw();
}
async function rvaiStart(filesIn) {
  const blk = rvaiBlock();
  if (blk) return rvaiNotice(blk[0], blk[1], blk[2]);
  const arr = filesIn && typeof filesIn.length === "number" ? Array.from(filesIn) : filesIn ? [filesIn] : [];
  const files = arr.filter(f => f && (!f.type || /^image\//.test(f.type))).slice(0, 4);
  if (!files.length) return rvaiNotice("เลือกรูปไม่ได้", AIQ_ERR.bad_image, { retry: true });
  rvaiWait(files.length > 1 ? `กำลังย่อและส่ง ${files.length} รูป…` : "กำลังย่อรูปและส่ง…");
  const run = ++RVAI_RUN, jids = [];
  let lastErr = null;
  for (let idx = 0; idx < files.length; idx++) {
    const file = files[idx];
    if (!rvaiLive(run)) return;
    if (files.length > 1) rvaiSub(`กำลังย่อและส่งรูป ${idx + 1}/${files.length}…`);
    try { const jid = await aiqSubmitPhoto("ticket", file); if (typeof jid === "string" && /^[0-9a-f-]{36}$/i.test(jid)) jids.push(jid); }
    catch (e) { lastErr = e; }
  }
  if (!rvaiLive(run)) return;
  if (!jids.length) {
    const c = (lastErr && lastErr.code) || "failed";
    return rvaiNotice("ส่งไม่สำเร็จ", AIQ_ERR[c] || AIQ_ERR.failed, c === "sign_in" ? { go: ["ไปหน้าบัญชี", () => show("acct")] } : { retry: true });
  }
  rvaiSub(jids.length > 1 ? `AI กำลังอ่าน ${jids.length} รูป…` : "AI กำลังอ่านรูป…");
  const done = new Map(), errs = new Map();
  let net = 0;
  for (let i = 0; i < RVAI_POLL_MAX; i++) {
    await rvaiSleep(i === 0 ? 1500 : 1800); if (!rvaiLive(run)) return;
    const pending = jids.filter(id => !done.has(id) && !errs.has(id));
    if (!pending.length) break;
    for (const jid of pending) {
      let j; try { j = await rvaiJob(jid); net = 0; }
      catch (e) {
        if (e && e.code === "sign_in") return rvaiNotice("ต้องเข้าสู่ระบบก่อน", AIQ_ERR.sign_in, { go: ["ไปหน้าบัญชี", () => show("acct")] });
        if (++net >= 4) return rvaiNotice("เชื่อมต่อไม่ได้", AIQ_ERR.net + " ผลยังดูได้ในหน้า AI ภายหลัง", { go: ["ไปหน้า AI", rvaiGoAi] });
        continue;
      }
      if (!rvaiLive(run)) return;
      if (!j) { errs.set(jid, "not_found"); continue; }
      if (j.status === "error") { errs.set(jid, typeof j.error === "string" ? j.error : "failed"); continue; }
      if (j.status === "done") { done.set(jid, j.result); continue; }
      if (j.status === "queued" && typeof aiqRecoverStuck === "function") aiqRecoverStuck([j]);
    }
    const fin = done.size + errs.size;
    if (fin < jids.length) rvaiSub(jids.length > 1 ? `AI อ่านเสร็จ ${fin}/${jids.length} รูป…` : "AI กำลังอ่านรูป…");
  }
  if (!rvaiLive(run)) return;
  const lang = typeof LANG !== "undefined" ? LANG : "th", drafts = [];
  jids.forEach(id => { if (done.has(id)) drafts.push(...rvaiMapAll(done.get(id), lang)); });
  if (!drafts.length) {
    if (errs.size === jids.length) {
      const firstErr = [...errs.values()][0];
      if (firstErr === "not_found") return rvaiNotice("ไม่พบงานนี้", "งานนี้ถูกลบหรือหายไปจากคิว ลองส่งรูปใหม่อีกครั้ง", { retry: true });
      return rvaiNotice("AI อ่านใบจองไม่ได้", JOB_ERR(firstErr), { retry: true });
    }
    if (done.size > 0) return rvaiNotice("AI อ่านไม่ชัด", "ไม่เห็นรายละเอียดการจองในรูปนี้ ลองถ่ายให้ชัดและเต็มหน้า หรือแคปหน้าจอยืนยันการจอง แล้วเลือกรูปใหม่", { retry: true });
    return rvaiNotice("AI ยังไม่ตอบ", "รอนานกว่าปกติ ระบบยังประมวลผลต่อให้ ผลจะขึ้นในหน้า AI เมื่ออ่านเสร็จ ระหว่างนี้กรอกเองได้", { go: ["ไปหน้า AI", rvaiGoAi] });
  }
  if (drafts.length === 1) return rsvForm(null, drafts[0].type, { f: drafts[0].f, miss: drafts[0].miss, jid: jids[0] });
  return rvaiBatchForm(drafts, jids);
}
/* บันทึกรายการจองแล้ว = งานอ่านรูปนี้หมดหน้าที่ ลบออกจากเซิร์ฟเวอร์ (พลาดก็ไม่เป็นไร ผู้ใช้ลบเองในหน้า AI ได้) */
function rvaiCleanup(jid) {
  if (typeof jid !== "string" || !/^[0-9a-f-]{36}$/i.test(jid) || typeof aiqDelete !== "function") return;
  Promise.resolve().then(() => aiqDelete(jid)).catch(() => { });
}
document.addEventListener("change", e => {
  const i = e.target; if (!i || !i.matches || !i.matches("input[data-rvai]")) return;
  const fs = i.files ? Array.from(i.files) : []; i.value = ""; if (fs.length) rvaiStart(fs);
});
