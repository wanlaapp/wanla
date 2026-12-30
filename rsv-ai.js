/* ===== หน้า "การจอง": ส่งรูปใบจองให้ AI อ่านแล้วกรอกฟอร์มให้ (ผู้ใช้ตรวจ/แก้ก่อนบันทึก) =====
   ใช้ระบบ AI เดิมของแอป ไม่มี endpoint ใหม่: ย่อรูป+ตัด EXIF (aiqShrink) → อัปขึ้น bucket → photo_submit kind "ticket" → งานในคิว clip_jobs
   (members.js) แล้วหน้านี้ถามผลของงานเดียวกันจนเสร็จ ผลที่ได้ (type/number/date/time/from/to/place_zh/ref ...) แปลงเป็นช่องของ RSV_TYPES
   แล้วเปิดฟอร์มเพิ่มการจองพร้อมค่าที่เติมให้ · ช่องที่ AI อ่านไม่ได้เว้นว่างและติดป้าย "ไม่แน่ใจ" ไม่เดา
   สิทธิ์: ใช้ gated("ai") เดิม (ไม่แก้) · ออฟไลน์/ไม่ล็อกอิน/AI อ่านไม่ได้/หมดเวลา = แจ้งชัดและเปิดทางกรอกเองเสมอ
   ไฟล์นี้เป็นที่เดียวของหน้าการจองที่แตะเครือข่าย (rsv.js / rsv-core.js ไม่มี) · ไม่เขียนลง S/ALL ไม่ซิงก์ · เขียนได้เฉพาะ rsvSave ผ่านฟอร์มเดิม
   ผลอ่านเสร็จแล้วบันทึกลงรายการจอง (ในเครื่อง) จะลบงานนั้นบนเซิร์ฟเวอร์ให้ด้วย (เท่าที่ทำได้) */
let RVAI_RUN = 0;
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
const RVAI_TYPE = { flight: "flight", train: "rail", hotel: "hotel", transfer: "transfer", attraction: "ticket", restaurant: "ticket", car: "transfer", bus: "rail", ferry: "rail", insurance: "doc", visa: "doc", esim: "doc", doc: "doc", other: "note" };
const RVAI_NEED = { flight: ["no", "from", "to", "date", "time"], rail: ["title", "from", "to", "date", "time"], hotel: ["title", "date", "endDate"], transfer: ["title", "date"], ticket: ["title", "date"], doc: ["title"], note: ["title"] };
function rvaiMap(r, lang, expect) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return null;
  const kind = aiqDocKind(r), type = aiqIsHotel(r, expect) ? "hotel" : kind ? "doc" : RVAI_TYPE[rvaiTxt(r.type, 20)] || "";
  const pl0 = aiqPlace(rvaiTxt(r.place_zh, 120)), num = rvaiTxt(r.number, 40) || pl0.code, place = pl0.name, addr = rvaiTxt(r.address_zh, 160), ref = rvaiTxt(r.ref, 40), seat = rvaiTxt(r.seat, 40);
  const date = rvaiDate(r.date), endDate = rvaiDate(r.end_date), time = rvaiTime(r.time), endTime = rvaiTime(r.end_time), from = aiqWithZh(rvaiPlace(r.from), rvaiTxt(r.from_zh, 80)), to = aiqWithZh(rvaiPlace(r.to), rvaiTxt(r.to_zh, 80));
  const airline = rvaiTxt(r.airline, 60), bag = rvaiTxt(r.bag, 40), price = rvaiTxt(r.price, 60), freeCancel = rvaiDate(r.free_cancel), phone = rvaiTxt(r.hotline || r.phone, 40);
  const termD = rvaiTxt(r.term_d, 10), termA = rvaiTxt(r.term_a, 10), gate = rvaiTxt(r.gate, 12);
  if (!type && !date && !num && !place && !ref) return null;   // ไม่เห็นอะไรที่ใช้ได้เลย = ถือว่าอ่านไม่ได้
  const ty = type || "note", note0 = lang === "en" && r.note_en ? r.note_en : r.note_th;
  let f;
  if (ty === "flight") f = { airline, no: num.replace(/\s+/g, "").toUpperCase().slice(0, 10), from, to, date, time, endTime, code: ref, bag };
  else if (ty === "rail") f = { title: num, from, to, date, time, endTime, seat, code: ref };
  else if (ty === "hotel") f = { title: aiqHotelName(r), nameEn: rvaiTxt(r.name_en, 120), nameTh: rvaiTxt(r.name_th, 120), nameZh: rvaiTxt(r.name_zh, 120) || (/[一-龥぀-ヿ]/.test(place) ? place : ""), address: addr, date, time, endDate, endTime, code: ref || (aiqIsName(num) ? "" : num), phone, price, freeCancel };
  else if (ty === "transfer") f = { title: place || (aiqIsName(num) ? num : ""), car: rvaiTxt(r.car, 80), pickup: from || addr, dropoff: to, date, time, endDate, endTime, code: ref || (aiqIsName(num) ? "" : num), phone, price };
  else if (ty === "ticket") f = { title: place || (aiqIsName(num) ? num : ""), place: addr, date, time, code: ref || (aiqIsName(num) ? "" : num), phone };
  else if (ty === "doc") f = { kind, title: place || (aiqIsName(num) ? num : ""), date, endDate, code: ref || (aiqIsName(num) ? "" : num), phone };
  else f = { title: place || num, date, time };
  const extra = [ty === "flight" && termD ? "อาคารออก " + termD : "", ty === "flight" && termA ? "อาคารถึง " + termA : "", ty === "flight" && gate ? "เกต " + gate : "", ty === "flight" && seat ? "ที่นั่ง " + seat : "", ty === "note" && ref ? "รหัส " + ref : "", ty === "note" && addr ? addr : "", rvaiTxt(note0, 300)].filter(Boolean).join(" · ");
  if (extra) f.note = extra.slice(0, 500);
  Object.keys(f).forEach(k => { if (!f[k]) delete f[k]; });
  return { type: ty, f, miss: (RVAI_NEED[ty] || []).filter(k => !f[k]) };
}
function rvaiMapAll(r, lang, expect) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return [];
  const fl = aiqFlightRows(r);   // v142: แยกขาบินด้วยตัวเดียวกับหน้าเที่ยวบิน (members.js)
  if (fl.length) return fl.map((x, i) => rvaiMap({ type: "flight", number: x.no, date: x.date, from: x.from || x.fromTxt, to: x.to || x.toTxt, time: x.dep, end_time: x.arr, term_d: x.termD, term_a: x.termA, gate: x.gate, seat: x.seat, ref: x.pnr, airline: x.airline, bag: x.bag, note_th: i ? "" : r.note_th, note_en: i ? "" : r.note_en }, lang)).filter(Boolean);
  const one = rvaiMap(r, lang, expect); return one ? [one] : [];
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
    <p class="mut" style="margin:10px 0 0;font-size:15px;line-height:1.55">ปกติราว 5–30 วินาที (Google Gemini AI Free Tier — อาจใช้ปรับปรุงโมเดล/ผู้ตรวจสอบอ่านได้) · รูปถูกย่อและตัดตำแหน่ง GPS ในเครื่องก่อนส่ง และระบบพยายามลบหลังอ่านเสร็จ · <a href="privacy.html">นโยบายความเป็นส่วนตัว</a></p>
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
function rvaiBatchForm(drafts, jids, warn) {
  let list = drafts.slice();
  const draw = () => {
    const hasFl = list.some(x => x.type === "flight");
    dlg(`<h3 style="margin-top:0">✨ Gemini อ่านได้ ${list.length} รายการ</h3>
      <div class="rv-ai-note" role="note">ตรวจและแก้รายละเอียดก่อนกดบันทึก · รายการจองซิงก์บัญชี/ทริปร่วมตามหมวดที่เปิดแชร์ ส่วนวันเวลาจะลงแผนรายวันให้</div>
      ${warn ? `<div class="warn rvai-sum" role="alert" style="margin:0 0 10px">${esc(warn)}</div>` : ""}
      <div class="rv-batch">${list.map((d, i) => {
        const T = RSV_TYPES[d.type] || RSV_TYPES.note;
        const fields = d.type === "flight"
          ? [["no", "เลขไฟลต์", "text"], ["date", "วันที่", "date"], ["from", "ต้นทาง", "text"], ["to", "ปลายทาง", "text"], ["time", "ออก", "time"], ["endTime", "ถึง", "time"], ["code", "PNR", "text"], ["who", "ของใคร (ชื่อเล่น)", "text"]]
          : d.type === "hotel"
            ? [["title", "ชื่อที่พัก", "text"], ["nameEn", "ชื่ออังกฤษ", "text"], ["nameTh", "ชื่อไทย", "text"], ["date", "เช็กอิน", "date"], ["endDate", "เช็กเอาต์", "date"], ["code", "รหัสจอง", "text"]]
            : d.type === "doc"
            ? [["title", "บริษัท/ผู้ให้บริการ", "text"], ["code", "เลขกรมธรรม์/รหัส", "text"], ["date", "เริ่ม", "date"], ["endDate", "สิ้นสุด", "date"], ["phone", "เบอร์ฉุกเฉิน/ติดต่อ", "tel"]]
            : d.type === "transfer"
            ? [["title", "ผู้ให้บริการ", "text"], ["car", "รุ่นรถ/ทะเบียน", "text"], ["pickup", "จุดรับ", "text"], ["dropoff", "จุดส่ง", "text"], ["date", "วันที่รับ", "date"], ["time", "เวลารับ", "time"], ["endDate", "วันคืนรถ", "date"], ["endTime", "เวลาคืน", "time"], ["code", "รหัสจอง", "text"]]
            : [["title", "ชื่อ/ขบวน", "text"], ["date", "วันที่", "date"], ["time", "เวลา", "time"], ["code", "รหัสจอง", "text"]].concat(T.f.some(x => x[0] === "who") ? [["who", "ของใคร (ชื่อเล่น)", "text"]] : []);
        const pv = list[i - 1], leg = x => ({ no: x.f.no || "", date: x.f.date || "", from: x.f.from || "", to: x.f.to || "", dep: x.f.time || "", arr: x.f.endTime || "" });
        return `${pv && pv.type === "flight" && d.type === "flight" ? flLayoverHTML(leg(pv), leg(d)) : ""}<div class="br-card rv-bitem" data-bi="${i}"><div class="wz-fl-h"><label class="chk" style="margin:0"><input type="checkbox" class="rv-buse" checked><span><b>${T.ico} ${(d.f && d.f.kind) || T.th}</b></span></label>${list.length > 1 ? `<button type="button" class="btn sm ghost" data-brm="${i}" aria-label="ลบรายการนี้">✕</button>` : ""}</div>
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
      const keep = []; let bad = "";
      document.querySelectorAll("#dlg .rv-bitem").forEach((el, idx) => {
        const cb = el.querySelector(".rv-buse"); if (!cb || !cb.checked || !list[idx]) return;
        const o = Object.assign({ type: list[idx].type }, list[idx].f);
        const w = !rsvValid(o) ? "ใส่ชื่อหรือหัวข้อก่อนบันทึก" : rsvDateErr(o) || (o.type === "flight" ? apFix(o) : ""); if (!w) return void keep.push(o);
        if (!bad) { bad = w; el.scrollIntoView({ block: "center" }); }   // ติ๊กไว้แต่ข้อมูลไม่พอ = บอก ไม่ทิ้งเงียบ
      });
      if (bad) return toast(bad);
      if (!keep.length) return toast("ยังไม่ได้เลือกรายการ");
      if (!rsvUpsert(keep).length) return;
      (jids || []).forEach(rvaiCleanup);
      d.close(); renderRsv(); toast("บันทึก " + keep.length + " รายการแล้ว" + rsvPlanMsg());
    };
  };
  draw();
}
async function rvaiStart(filesIn) {
  const blk = rvaiBlock();
  if (blk) return rvaiNotice(blk[0], blk[1], blk[2]);
  const arr = filesIn && typeof filesIn.length === "number" ? Array.from(filesIn) : filesIn ? [filesIn] : [];
  const all = arr.filter(f => f && (!f.type || /^image\//.test(f.type))), files = all.slice(0, AIQ_PHOTO_MAX);
  if (!files.length) return rvaiNotice("เลือกรูปไม่ได้", AIQ_ERR.bad_image, { retry: true });
  rvaiWait(files.length > 1 ? `กำลังย่อและส่ง ${files.length} รูป…` : "กำลังย่อรูปและส่ง…");
  const run = ++RVAI_RUN, out = await aiqRunPhotos(files, { onStatus: rvaiSub, shouldStop: () => !rvaiLive(run) });
  if (out.stopped || !rvaiLive(run)) return;
  const lang = typeof LANG !== "undefined" ? LANG : "th", drafts = [], errors = [], used = [];
  out.rows.forEach((x, i) => {
    const got = x.result ? rvaiMapAll(x.result, lang) : [];
    if (got.length) { drafts.push(...got); used.push(x.jid); } else errors.push({ code: x.result ? "no_data" : x.code, n: i + 1 });
  });
  const fls = drafts.filter(d => d.type === "flight");   // v143: รวมขาบินจากหลายรูป เติมช่องที่อีกรูปมี
  if (fls.length > 1) {
    const K = [["time", "dep"], ["endTime", "arr"], ["code", "pnr"]], conv = (f, a, b) => { const o = Object.assign({}, f); K.forEach(k => { if (o[k[a]]) o[k[b]] = o[k[a]]; delete o[k[a]]; }); return o; };
    const m = flMergeLegs(fls.map(d => conv(d.f, 0, 1))).map(f => { const g = conv(f, 1, 0); return { type: "flight", f: g, miss: RVAI_NEED.flight.filter(k => !g[k]) }; });
    drafts.splice(0, drafts.length, ...m, ...drafts.filter(d => d.type !== "flight"));
  }
  const sum = aiqPhotoSummary({ errors, total: files.length, skipped: all.length - files.length });
  if (!drafts.length) {
    const c = errors[0].code, same = errors.every(e => e.code === c), sent = out.rows.some(x => x.jid);
    if (same && c === "sign_in") return rvaiNotice("ต้องเข้าสู่ระบบก่อน", AIQ_ERR.sign_in, { go: ["ไปหน้าบัญชี", () => show("acct")] });
    if (same && c === "no_data") return rvaiNotice("AI อ่านไม่ชัด", "ไม่เห็นรายละเอียดการจองในรูปนี้ ลองถ่ายให้ชัดและเต็มหน้า หรือแคปหน้าจอยืนยันการจอง แล้วเลือกรูปใหม่", { retry: true });
    if (sent && errors.some(e => e.code === "timeout" || e.code === "worker_down")) return rvaiNotice("AI ยังไม่ตอบ", sum, { go: ["ไปหน้า AI", rvaiGoAi], retry: true });
    return rvaiNotice(sent ? "AI อ่านใบจองไม่ได้" : "ส่งไม่สำเร็จ", sum, { retry: true });
  }
  if (drafts.length === 1 && !sum) return rsvForm(null, drafts[0].type, { f: drafts[0].f, miss: drafts[0].miss, jid: used[0] });
  return rvaiBatchForm(drafts, used, sum);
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
