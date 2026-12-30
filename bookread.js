/* ===== อ่านใบจอง (ตั๋วเครื่องบิน / รถไฟ / โรงแรม) จากอีเมลหรือรูป =====
   ข้อความ: อ่านในเครื่องนี้ ไม่ส่งออกไปไหน · รูป: ส่งให้ AI อ่าน (ต้องล็อกอินและมีเน็ต) ผลขึ้นในหน้า AI แล้วกด "เพิ่มเข้าทริป"
   ช่องที่อ่านไม่ได้จะเว้นว่างและติดป้าย "ไม่แน่ใจ" ให้เติมเอง ไม่เดา */
const BR_HOTEL_RE = /check[\s-]?in|check[\s-]?out|hotel|resort|hostel|guest\s?house|apartment|accommodation|\bstay\b|酒店|宾馆|旅馆|民宿|入住|退房|离店|โรงแรม|ที่พัก|เช็คอิน|เช็คเอาท์|รีสอร์ท/i;
const BR_TRAIN_RE = /\b[GDCZTKYS]\d{1,4}\b[\s\S]{0,80}(?:车|站|train)|(?:12306|高铁|动车|火车|铁路|รถไฟ|train\b|railway)/i;
const brClean = s => clock24(s).replace(/[：]/g, ":").replace(/[ 　]/g, " ").replace(/[－—–]/g, "-");
const brLabel = (t, labels, len) => {   // ค่าหลังป้าย เช่น "Hotel: XXX" (จบที่ท้ายบรรทัด)
  const m = t.match(new RegExp("(?:" + labels + ")\\s*[:\\-]?\\s*([^\\n]{2," + (len || 80) + "})", "i")); return m ? m[1].trim() : "";
};
/* รหัสจอง: ต้องหน้าตาเป็นรหัสจริง (มีตัวเลข หรือเป็นตัวพิมพ์ใหญ่ล้วน) ไม่ใช่คำถัดไปในหัวอีเมล เช่น "Confirmation / Hotel: ..." · หาไม่เจอ = เว้นว่าง */
function brRef(t) {
  const strong = "(?:Confirmation|Booking|Reservation)[ \\t]*(?:Code|Ref(?:erence)?|ID|No\\b\\.?|Number)(?:[ \\t]*(?:Code|ID|No\\b\\.?|Number))?|订单号|订单编号|预订号|确认号|รหัส(?:การ)?จอง|หมายเลข(?:การ)?จอง";
  for (const [lab, gap, sure] of [[strong, "\\s*[:#\\-]*\\s*", true], ["\\b(?:Confirmation|Reservation|Booking)", "[ \\t]*[:#][ \\t#]*", true], ["\\b(?:Confirmation|Reservation)", "[ \\t]+", false]]) {
    for (const m of t.matchAll(new RegExp("(?:" + lab + ")" + gap + "([A-Za-z0-9][A-Za-z0-9.\\-]{3,29})", "gi"))) {
      const v = m[1].replace(/[.\-]+$/, "");
      if (/^\d{4}[.\-]\d{1,2}[.\-]\d{1,2}$|^\d{1,2}[.\-]\d{1,2}[.\-]\d{2,4}$/.test(v) || (!sure && /^(?:19|20|25)\d\d$/.test(v))) continue;   // วันที่/ปี ไม่ใช่รหัส
      if (/\d/.test(v) || (sure && /^[A-Z]{5,10}$/.test(v) && !/HOTEL|CONFIRM|BOOK|CHECK|STAY|GUEST|PAID|STATUS|ROOM|DETAIL|RESERV|PENDING/.test(v))) return v.replace(/[^\w-]/g, "");
    }
  }
  return "";
}
/* ชื่อที่พัก: ป้ายที่มี ":" ก่อน แล้วค่อยบรรทัดที่เป็นชื่อโรงแรม · ข้ามข้อความหัวอีเมล (booking confirmation ฯลฯ) */
function brHotelName(t, lines) {
  const junk = /check|confirm|booking|reserv|address|phone|total|price|\d{1,2}:\d{2}|预订|订单|确认|地址|电话|入住|退房|จอง|ที่อยู่|เช็ค/i;
  const full = "Hotel(?:[ \\t]*name)?|Property(?:[ \\t]*name)?|Accommodation|酒店名称|酒店|ชื่อ(?:โรงแรม|ที่พัก)|โรงแรม|ที่พัก";
  const pick = re => { for (const m of t.matchAll(re)) { const v = m[1].trim(); if (v.length > 1 && !junk.test(v)) return v; } return ""; };
  let n = pick(new RegExp("(?:" + full + ")[ \\t]*[:\\-][ \\t]*([^\\n]{2,80})", "gi"))
    || pick(new RegExp("^[ \\t]*(?:(?:Your[ \\t]*)?stay[ \\t]*at|(?:Hotel|Property)[ \\t]*name|酒店名称|酒店|ชื่อ(?:โรงแรม|ที่พัก)|โรงแรม|ที่พัก)[ \\t]+([^\\n]{2,80})", "gim"));
  if (n && !aiqPlace(n).code) return n;
  const l = lines.map(x => x.replace(/^(?:your\s+)?(?:reservation|stay|booking)\s+(?:at|for)\s+/i, "")).find(x => /hotel|resort|hostel|inn\b|suites?\b|酒店|宾馆|民宿|โรงแรม|รีสอร์ท/i.test(x) && x.length <= 70 && !junk.test(x));
  if (l) return l.replace(/^[\W_]+(?=[A-Za-z0-9])|[\s:,\-]+$/g, "");
  n = pick(new RegExp("(?:" + full + "|Stay[ \\t]*at)[ \\t]*([^\\n]{2,80})", "gi")); return aiqPlace(n.replace(/^[\s:：\-]+/, "")).code ? "" : n;
}
function parseHotelText(raw, startISO) {
  const t = brClean(raw); if (!BR_HOTEL_RE.test(t)) return null;
  const lines = t.split(/\n/).map(x => x.trim()).filter(Boolean);
  const name = brHotelName(t, lines);
  const ds = findDates(t, startISO);
  const near = (re) => { const m = re.exec(t); if (!m) return ""; const p = m.index + m[0].length; const d = ds.filter(x => x.pos >= p - 2).sort((a, b) => a.pos - b.pos)[0]; return d && d.pos - p < 60 ? d.iso : ""; };   // p = ท้ายป้าย (ไม่กลืนชื่อเดือน เช่น "Check-in: Jan 2, 2027")
  let cin = near(/(?:check[\s-]?in|arrival|入住(?:日期|时间)?|เช็คอิน|เข้าพัก)/i), cout = near(/(?:check[\s-]?out|departure|退房|离店|(?:退房|离店)(?:日期|时间)|เช็คเอาท์|ออก)/i);
  if (!cin && ds.length >= 2) { cin = ds[0].iso; cout = cout || ds[1].iso; }
  if (cin && !cout && ds.length >= 2) cout = ds.find(x => x.iso > cin) ? ds.find(x => x.iso > cin).iso : "";
  const tm = (re) => { const m = re.exec(t); if (!m) return ""; const x = t.slice(m.index, m.index + 60).match(/([01]?\d|2[0-3]):([0-5]\d)/); return x ? x[1].padStart(2, "0") + ":" + x[2] : ""; };
  const ref = brRef(t);
  const addr = brLabel(t, "Address|地址|ที่อยู่", 120);
  const guests = (t.match(/(\d{1,2})\s*(?:guests?|adults?|persons?|人|ท่าน|ผู้เข้าพัก|ผู้ใหญ่)/i) || [])[1] || "";
  const room = brLabel(t, "Room(?:\\s*type)?|房型|ห้อง(?:พัก)?|ประเภทห้อง", 60);
  if (!name && !cin && !ref) return null;
  return { type: "hotel", name, cin, cout, tin: tm(/check[\s-]?in|入住|เช็คอิน/i), tout: tm(/check[\s-]?out|退房|离店|เช็คเอาท์/i), addr, ref, guests, room };
}
function parseTrainText(raw, startISO) {
  const t = brClean(raw); if (!BR_TRAIN_RE.test(t)) return [];
  const out = [], seen = new Set(), ds = findDates(t, startISO);
  const re = /\b([GDCZTKYS]\d{1,4})\b/g; let m;
  while ((m = re.exec(t))) {
    if (seen.has(m[1])) continue;
    const ls = t.lastIndexOf("\n", m.index) + 1, bl = t.indexOf("\n\n", m.index), seg = t.slice(ls, Math.min(m.index + 240, bl < 0 ? 1e9 : bl));   // เฉพาะบล็อกของขบวนนี้ ไม่ปนเวลาของที่พัก
    const st = seg.match(/([一-龥]{2,6})站?\s*(?:->|→|至|到|-|—)\s*([一-龥]{2,6})站?/);
    const tms = [...seg.matchAll(/(?:^|[^\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/g)].map(x => x[1].padStart(2, "0") + ":" + x[2]);
    if (!st && tms.length < 2) continue;   // เลขที่ไม่มีสถานี/เวลาไม่ใช่ตั๋วรถไฟ
    seen.add(m[1]);
    const d = ds.filter(x => Math.abs(x.pos - m.index) < 160).sort((a, b) => Math.abs(a.pos - m.index) - Math.abs(b.pos - m.index))[0];
    const seat = (seg.match(/(\d{1,2}\s*车\s*\d{1,3}[A-F]?\s*号?|(?:Coach|Car)\s*\d+\s*(?:Seat)?\s*\d+[A-F]?)/i) || [])[1] || "";
    const ref = (t.match(/(?:取票号|订单号|E\d{9,}|Order\s*No\.?\s*:?\s*)\s*:?\s*([A-Z]?\d{8,12}|E\w{8,10})/i) || [])[1] || "";
    out.push({ type: "train", no: m[1], from: st ? st[1] : "", to: st ? st[2] : "", dep: tms[0] || "", arr: tms[1] || "", date: d ? d.iso : "", seat: seat.replace(/\s+/g, ""), ref });
  }
  return out;
}
const brField = (k, label, v, ph) => `<div class="br-f${v ? "" : " br-miss"}"><label class="flab">${label}${v ? "" : ` <span class="br-q">ไม่แน่ใจ · เติมเอง</span>`}</label><input class="fld" data-k="${k}" value="${esc(v || "")}" placeholder="${esc(ph || "")}"></div>`;
function brCardHTML(it, i) {
  let rows = "";
  if (it.type === "hotel") {
    rows = brField("name", "ชื่อที่พัก", it.name) + `<div class="row2">${brField("nameEn", "ชื่ออังกฤษ", it.nameEn)}${brField("nameTh", "ชื่อไทย", it.nameTh)}</div>` + `<div class="row2"><div class="br-f${it.cin ? "" : " br-miss"}"><label class="flab">เช็คอิน${it.cin ? "" : ` <span class="br-q">ไม่แน่ใจ</span>`}</label>${dateInputHTML("br-in" + i, it.cin, "เช็คอิน")}</div><div class="br-f${it.cout ? "" : " br-miss"}"><label class="flab">เช็คเอาท์${it.cout ? "" : ` <span class="br-q">ไม่แน่ใจ</span>`}</label>${dateInputHTML("br-out" + i, it.cout, "เช็คเอาท์")}</div></div>`
      + brField("addr", "ที่อยู่", it.addr) + `<div class="row2">${brField("ref", "รหัสจอง", it.ref)}${brField("room", "ห้อง", it.room)}</div>`;
  } else if (it.type === "train") {
    rows = `<div class="row2">${brField("no", "เลขขบวน", it.no)}${brField("date", "วันที่ (ปปปป-ดด-วว)", it.date, "2026-01-03")}</div><div class="row2">${brField("from", "จาก", it.from)}${brField("to", "ถึง", it.to)}</div><div class="row2">${brField("dep", "ออก", it.dep)}${brField("arr", "ถึงเวลา", it.arr)}</div><div class="row2">${brField("seat", "ที่นั่ง", it.seat)}${brField("ref", "รหัสจอง", it.ref)}</div>`;
  } else if (it.type === "flight") {
    rows = flFieldsHTML(it, "brf" + i);
  } else if (it.type === "transfer") {
    rows = brField("title", "ผู้ให้บริการ", it.title) + `<div class="row2">${brField("pickup", "จุดรับ", it.pickup)}${brField("dropoff", "จุดส่ง", it.dropoff)}</div><div class="row2">${brField("date", "วันที่", it.date, "2026-01-03")}${brField("time", "เวลา", it.time)}</div><div class="row2">${brField("code", "รหัสจอง", it.code)}${brField("phone", "โทรศัพท์", it.phone)}</div>`;
  } else {
    rows = brField("title", "ชื่อ/หัวข้อ", it.title) + `<div class="row2">${brField("date", "วันที่", it.date, "2026-01-03")}${brField("time", "เวลา", it.time)}</div>` + (it.type === "ticket" ? brField("place", "สถานที่", it.place) : "") + brField("code", "รหัสจอง", it.code);
  }
  const ico = { flight: "✈️ เที่ยวบิน", hotel: "🏨 ที่พัก", train: "🚄 รถไฟ", transfer: "🚕 รถรับส่ง", ticket: "🎟️ ตั๋ว/กิจกรรม", doc: "📑 เอกสาร", other: "🧾 การจอง" }[it.type] || "🧾 การจอง";
  return `<div class="br-card" data-i="${i}" data-ty="${esc(it.type)}"><div class="wz-fl-h"><label class="chk" style="margin:0"><input type="checkbox" class="br-use" checked><span><b>${ico}</b>${it.type === "flight" ? " " + esc((it.from || "?") + " → " + (it.to || "?")) : ""}</span></label><button type="button" class="btn sm ghost" data-brrm="${i}" aria-label="ลบรายการนี้">✕</button></div>${rows}</div>`;
}
function brRead(card, it) {
  const o = Object.assign({}, it); card.querySelectorAll("[data-k]").forEach(e => o[e.dataset.k] = e.value.trim());
  if (it.type === "hotel") { const i = card.dataset.i; o.cin = isoFromDmy(document.getElementById("br-in" + i).value); o.cout = isoFromDmy(document.getElementById("br-out" + i).value); }
  if (it.type === "flight") ["no", "from", "to", "termD", "gate", "seat", "pnr"].forEach(k => { o[k] = (o[k] || "").toUpperCase().replace(/\s+/g, ""); });
  return o;
}
const isoFromDmy = s => { const m = String(s || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0") : ""; };
/* บันทึกที่พัก: รายการในแท็บกระเป๋า + (ถ้าเลือก) ตั้งเป็นที่พักของคืนที่เข้าพัก เฉพาะวันที่ยังไม่มีที่พักจริง */
function brSaveHotel(h, setDays) {
  const d = [h.cin ? dmyOf(h.cin) : "", h.cout ? "→ " + dmyOf(h.cout) : ""].filter(Boolean).join(" ");
  const t = ["🏨 " + (h.name || "ที่พัก"), h.room, h.addr].filter(Boolean).join(" · ");
  const old = S.bookings.find(b => b.hk && b.hk === h.name + "|" + h.cin);
  if (old) { old.d = d; old.t = t; } else S.bookings.push({ d, t, hk: h.name + "|" + h.cin });
  let n = 0;
  if (setDays && h.cin && h.name) {
    const pt = { kind: "hotel", name: h.name, zh: h.zh || h.name, desc: [h.tin ? "เช็คอิน " + h.tin : "", h.addr].filter(Boolean).join(" · ") };
    S.days.forEach((day, i) => {
      const iso = tripISO(i); if (!iso || iso < h.cin || (h.cout && iso > h.cout)) return;
      const real = p => p && p.kind === "hotel" && !/ตัวอย่าง/.test(p.name || "");
      if (iso < (h.cout || "9999") && !real(day.end)) { day.end = Object.assign({}, pt); n++; }   // คืนที่นอน = เช็คอิน ถึงก่อนเช็คเอาท์
      if (iso > h.cin && !real(day.start)) { day.start = Object.assign({}, pt); n++; }   // เช้าวันถัดไปออกจากที่พักนี้
    });
  }
  return n;
}
/* รายการที่อ่านได้ → รูปแบบของหน้าการจอง */
function brToRsv(it) {
  let obj = null;
  if (it.type === "hotel") obj = { type: "hotel", title: it.name, nameEn: it.nameEn, nameTh: it.nameTh, nameZh: it.zh, address: it.addr, date: it.cin, time: it.tin, endDate: it.cout, endTime: it.tout, code: it.ref, phone: it.phone, price: it.price, freeCancel: it.freeCancel, note: it.note };
  else if (it.type === "train") obj = { type: "rail", title: it.no, from: it.from, to: it.to, date: it.date, time: it.dep, endTime: it.arr, seat: it.seat, code: it.ref, note: it.note };
  else if (it.type === "transfer") obj = { type: "transfer", title: it.title, car: it.car, endDate: it.endDate, endTime: it.endTime, pickup: it.pickup, dropoff: it.dropoff, date: it.date, time: it.time, code: it.code, phone: it.phone, price: it.price, note: it.note };
  else if (it.type === "ticket") obj = { type: "ticket", title: it.title, place: it.place, date: it.date, time: it.time, code: it.code, phone: it.phone, note: it.note };
  else if (it.type === "doc") obj = { type: "doc", kind: it.kind, title: it.title, date: it.date, endDate: it.endDate, code: it.code, phone: it.phone, note: it.note };
  else obj = { type: "note", title: it.title || "การจอง", date: it.date, time: it.time, note: [it.addr, it.code ? "รหัส " + it.code : "", it.note].filter(Boolean).join(" · ") };
  Object.keys(obj).forEach(k => { if (obj[k] === undefined) delete obj[k]; });
  return obj;
}
/* แถวในแท็บกระเป๋า (ซิงก์กับบัญชี): ไม่มีรหัสจอง */
function brWalletRow(r) {
  const go = (a, b) => a || b ? (a || "?") + " → " + (b || "?") : "", d = t => [r.date ? dmyOf(r.date) : "", t].filter(Boolean).join(" ");
  if (r.type === "train") return { d: d(r.dep), t: ["🚄 " + r.no, go(r.from, r.to), r.arr ? "ถึง " + r.arr : "", r.seat ? "ที่นั่ง " + r.seat : ""].filter(Boolean).join(" · ") };
  return { d: d(r.time), t: [({ transfer: "🚕", ticket: "🎟️", doc: "📑" }[r.type] || "🧾") + " " + (r.title || ""), go(r.pickup, r.dropoff), r.place].filter(Boolean).join(" · ") };
}
function bookReadDialog(preload) {
  let items = preload && Array.isArray(preload.items) ? preload.items.slice() : [];
  let usedJids = preload && Array.isArray(preload.jids) ? preload.jids.slice() : [];
  let stopped = false;
  dlg(`<h3 style="margin-top:0">📥 อ่านใบจอง</h3>
    <p class="mut" style="margin:0 0 10px;font-size:15px;line-height:1.55">ตั๋วเครื่องบิน (รวมต่อเครื่อง) รถไฟ โรงแรม รถรับส่ง หรือตั๋วอื่น: เลือกรูป/แคปหน้าจอได้หลายใบ หรือวางข้อความอีเมล ให้ตรวจแก้ก่อนบันทึก</p>
    <div class="acts" style="margin:0 0 10px;flex-wrap:wrap"><label class="btn primary" style="--c:var(--accent);cursor:pointer">📷 อ่านจากรูป (เลือกได้หลายรูป)<input type="file" accept="image/*" multiple id="br-img" hidden></label><button class="btn" id="br-x">ปิด</button></div>
    <textarea class="note-box" id="br-txt" placeholder="วางข้อความจากอีเมลจอง เช่น Booking.com, Agoda, Trip.com, 12306, ตั๋วสายการบิน"></textarea>
    <div class="acts" style="margin-top:10px"><button class="btn" id="br-go">อ่านข้อความ (ในเครื่อง)</button></div>
    <p class="mut" style="margin:8px 0 0;font-size:15px;line-height:1.5">รูปส่งให้ Google Gemini AI Free Tier อ่าน (สมาชิก ต้องมีเน็ต · ราว 5–30 วินาที · ระบบพยายามลบรูปหลังอ่านเสร็จ · Google อาจนำไปปรับปรุงโมเดลและให้ผู้ตรวจสอบอ่านได้ ควรปิดบังข้อมูลสำคัญก่อนส่ง · <a href="privacy.html">นโยบายความเป็นส่วนตัว</a>) ส่วนข้อความอ่านในเครื่อง ไม่ส่งออกไปไหน</p>
    <div id="br-res"></div>`);
  const $$ = id => document.getElementById(id);
  const readCurrentItems = () => {
    const box = $$("br-res"); if (!box) return items;
    return [...box.querySelectorAll(".br-card")].map(card => brRead(card, items[+card.dataset.i] || { type: card.dataset.ty }));
  };
  const renderItems = (note) => {
    const box = $$("br-res"); if (!box) return;
    if (!items.length) { box.innerHTML = note ? `<div class="warn" style="margin-top:12px">${esc(note)}</div>` : ""; return; }
    const hasFl = items.some(x => x.type === "flight");
    let prevFl = null;
    box.innerHTML = `${note ? `<div class="rv-ai-note" style="margin-top:10px" role="status">${esc(note)}</div>` : ""}<p style="margin:14px 0 6px;font-weight:500">พบ ${items.length} รายการ ตรวจและแก้ให้ถูกก่อนบันทึก</p>`
      + items.map((it, i) => {
        const lay = it.type === "flight" && prevFl && typeof flLayoverHTML === "function" ? flLayoverHTML(prevFl, it) : "";
        if (it.type === "flight") prevFl = it;
        return lay + brCardHTML(it, i);
      }).join("")
      + `${hasFl ? `<div class="acts" style="margin-top:8px"><button type="button" class="btn sm" id="br-addtrans">🔄 + เพิ่มขาต่อเครื่อง</button></div>` : ""}`
      + `<label class="chk" style="margin-top:8px"><input type="checkbox" id="br-days" checked><span>ใส่ลงแผนรายวัน (สนามบิน / ที่พัก / รถ / ตั๋ว ตามวันเวลา)</span></label>
      <label class="chk" style="margin-top:4px"><input type="checkbox" id="br-rsv" checked><span>เก็บในแท็บ "การจอง" ด้วย (ซิงก์บัญชี/ทริปร่วมตามหมวดที่เปิดแชร์ · ไม่ติ๊ก = ไม่เก็บรหัสจอง)</span></label>
      <div class="acts" style="margin-top:12px"><button class="btn primary" id="br-save" style="--c:var(--accent)">บันทึกที่เลือก</button></div>`;
    box.querySelectorAll("[data-brrm]").forEach(b => b.onclick = () => {
      const cur = readCurrentItems(); cur.splice(+b.dataset.brrm, 1); items = cur; renderItems();
    });
    const addT = $$("br-addtrans");
    if (addT) addT.onclick = () => {
      const cur = readCurrentItems(), lastFl = [...cur].reverse().find(x => x.type === "flight") || {};
      const at = cur.lastIndexOf(lastFl);
      const nextLeg = { type: "flight", no: "", date: lastFl.date || "", from: lastFl.to || "", to: "", dep: "", arr: "", termD: "", gate: "", seat: "", pnr: lastFl.pnr || "" };
      if (at >= 0) cur.splice(at + 1, 0, nextLeg); else cur.push(nextLeg);
      items = cur; renderItems();
    };
    $$("br-save").onclick = () => {
      const setDays = $$("br-days").checked, syncRsv = !!($$("br-rsv") && $$("br-rsv").checked);
      let cnt = 0, plan = 0, bad = ""; const flPicked = [], other = [];
      box.querySelectorAll(".br-card").forEach(card => {
        if (!card.querySelector(".br-use").checked) return;
        const r = brRead(card, items[+card.dataset.i] || { type: card.dataset.ty });
        if (r.type === "flight" || r.type === "train") { if (!r.no && !r.from) return; if (r.type === "flight") bad = apFix(r) || bad; }
        else if (r.type === "hotel") { if (!r.name && !r.ref) return; if (r.cin && r.cout && r.cout <= r.cin) bad = "วันเช็กเอาต์ต้องหลังวันเช็กอิน"; else if (syncRsv && !r.name) bad = "ใส่ชื่อที่พักด้วย"; }
        else if (!r.title && !r.code) return; else if (syncRsv && !r.title) bad = "ใส่ชื่อหรือหัวข้อก่อนบันทึก";
        (r.type === "flight" ? flPicked : other).push(r); cnt++;
      });
      if (bad) return toast(bad);
      /* v145: เก็บในการจอง = อยู่ที่นั่นที่เดียว (มีรหัสจอง) · ไม่เก็บ = จดในแท็บกระเป๋าแบบไม่มีรหัส เพราะแท็บนั้นซิงก์กับบัญชี · การจองเขียนไม่ได้ = หยุด ไม่บอกว่าสำเร็จ */
      if (syncRsv && other.length) { if (!rsvUpsert(other.map(brToRsv), { noPlan: !setDays }).length) return; if (setDays) plan += RP_LAST; }
      if (!syncRsv) other.forEach(r => { if (r.type === "hotel") plan += brSaveHotel(r, setDays); else S.bookings.push(brWalletRow(r)); });
      if (flPicked.length) { const n = flSaveBoth(flPicked, setDays, syncRsv); if (n < 0) return; plan += n; }
      if (!cnt) return toast("ยังไม่ได้เลือกรายการ");
      if (usedJids.length && typeof rvaiCleanup === "function") usedJids.forEach(rvaiCleanup);
      save(); $$("dlg").close(); renderAll(); toast("บันทึก " + cnt + " รายการ" + (plan ? " และใส่ลงแผน " + plan + " จุด" : ""));
    };
  };
  $$("br-x").onclick = () => { stopped = true; $$("dlg").close(); };
  $$("br-img").onclick = e => {   // ยังไม่เป็นสมาชิก: ปิดหน้าต่างนี้ก่อน ไม่งั้นหน้าสมัครสมาชิกถูกบังอยู่ข้างหลังเหมือนกดแล้วไม่เกิดอะไร
    if (typeof gated !== "function" || !gated("ai")) return;
    e.preventDefault(); $$("dlg").close(); show("ai"); toast("อ่านจากรูปเป็นฟีเจอร์สำหรับสมาชิก");
  };
  $$("br-img").onchange = async e => {
    const files = e.target.files ? Array.from(e.target.files) : []; e.target.value = ""; if (!files.length) return;
    const box = $$("br-res");
    if (typeof aiqReadTicketPhotos !== "function") { toast("ระบบ AI ยังไม่พร้อม"); return; }
    stopped = false;
    box.innerHTML = `<div class="br-wait" style="margin-top:12px" role="status"><span class="ai-spin" aria-hidden="true"></span><span id="br-sub">กำลังย่อรูปและส่งให้ Gemini…</span></div><p class="mut" style="font-size:15px;margin:6px 0 0;line-height:1.5">Google Gemini AI Free Tier (อาจใช้ปรับปรุงโมเดล/ผู้ตรวจสอบอ่านได้) · ระบบพยายามลบรูปหลังอ่านเสร็จ · <a href="privacy.html">นโยบายความเป็นส่วนตัว</a></p>`;
    try {
      const res = await aiqReadTicketPhotos(files, { onStatus: t => { const s = $$("br-sub"); if (s) s.textContent = t; }, shouldStop: () => stopped || !$$("br-sub") });
      if (res.stopped) return;
      usedJids = usedJids.concat(res.jids || []);
      if (!res.items.length) {
        box.innerHTML = `<div class="warn" style="margin-top:12px">${esc(aiqPhotoSummary(res) || "ไม่พบรายละเอียดใบจองในรูป ลองถ่ายให้ชัดเต็มหน้า หรือวางข้อความแทน")}</div>`;
        return;
      }
      items = items.concat(res.items);
      renderItems(`✨ Gemini อ่านได้ ${res.items.length} รายการ ตรวจแก้ก่อนกดบันทึก${aiqPhotoSummary(res) ? " · " + aiqPhotoSummary(res) : ""}`);
    } catch (err) {
      if (stopped) return;
      const code = (err && err.code) || "failed";
      if (code === "gated") { $$("dlg").close(); show("ai"); toast("อ่านจากรูปเป็นฟีเจอร์สำหรับสมาชิก"); return; }
      box.innerHTML = `<div class="warn" style="margin-top:12px">${esc(typeof flPhotoErrMsg === "function" ? flPhotoErrMsg(code) : "อ่านรูปไม่สำเร็จ ลองวางข้อความแทน")}</div>`;
    }
  };
  $$("br-go").onclick = () => {
    const raw = $$("br-txt").value, box = $$("br-res"), start = activeTrip().start;
    if (raw.trim().length < 8) return toast("วางข้อความก่อน");
    const next = [];
    const fl = parseTicket(raw, start).map(f => Object.assign({ type: "flight" }, f));
    const tr = parseTrainText(raw, start), h = parseHotelText(raw, start);
    if (h && (tr.some(x => x.ref && x.ref === h.ref) || fl.some(x => x.pnr && x.pnr === h.ref))) h.ref = "";   // เลขเดียวกับตั๋วเครื่องบิน/รถไฟ = ไม่ใช่รหัสโรงแรม ให้เติมเอง
    if (h && !fl.length && !tr.length) next.push(h); else { next.push(...fl, ...tr); if (h && (h.name || h.cin)) next.push(h); }
    if (!next.length) { box.innerHTML = `<div class="warn" style="margin-top:12px">อ่านไม่เจอเที่ยวบิน รถไฟ หรือที่พักในข้อความนี้ ลองคัดลอกให้ครบทั้งอีเมล หรือใช้ปุ่ม "อ่านจากรูป"</div>`; return; }
    items = next; renderItems("");
  };
  if (items.length) renderItems("✨ Gemini อ่านข้อมูลจากรูปให้แล้ว ตรวจแก้ก่อนกดบันทึก");
}
