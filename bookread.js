/* ===== อ่านใบจอง (ตั๋วเครื่องบิน / รถไฟ / โรงแรม) จากอีเมลหรือรูป =====
   ข้อความ: อ่านในเครื่องนี้ ไม่ส่งออกไปไหน · รูป: ส่งให้ AI อ่าน (ต้องล็อกอินและมีเน็ต) ผลขึ้นในหน้า AI แล้วกด "เพิ่มเข้าทริป"
   ช่องที่อ่านไม่ได้จะเว้นว่างและติดป้าย "ไม่แน่ใจ" ให้เติมเอง ไม่เดา */
const BR_HOTEL_RE = /check[\s-]?in|check[\s-]?out|hotel|resort|hostel|guest\s?house|apartment|accommodation|\bstay\b|酒店|宾馆|旅馆|民宿|入住|退房|离店|โรงแรม|ที่พัก|เช็คอิน|เช็คเอาท์|รีสอร์ท/i;
const BR_TRAIN_RE = /\b[GDCZTKYS]\d{1,4}\b[\s\S]{0,80}(?:车|站|train)|(?:12306|高铁|动车|火车|铁路|รถไฟ|train\b|railway)/i;
const brClean = s => String(s || "").replace(/[：]/g, ":").replace(/[ 　]/g, " ").replace(/[－—–]/g, "-");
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
  if (n) return n;
  const l = lines.map(x => x.replace(/^(?:your\s+)?(?:reservation|stay|booking)\s+(?:at|for)\s+/i, "")).find(x => /hotel|resort|hostel|inn\b|suites?\b|酒店|宾馆|民宿|โรงแรม|รีสอร์ท/i.test(x) && x.length <= 70 && !junk.test(x));
  if (l) return l.replace(/^[\W_]+(?=[A-Za-z0-9])|[\s:,\-]+$/g, "");
  return pick(new RegExp("(?:" + full + "|Stay[ \\t]*at)[ \\t]*([^\\n]{2,80})", "gi"));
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
  const rows = it.type === "hotel"
    ? brField("name", "ชื่อที่พัก", it.name) + `<div class="row2"><div class="br-f${it.cin ? "" : " br-miss"}"><label class="flab">เช็คอิน${it.cin ? "" : ` <span class="br-q">ไม่แน่ใจ</span>`}</label>${dateInputHTML("br-in" + i, it.cin, "เช็คอิน")}</div><div class="br-f${it.cout ? "" : " br-miss"}"><label class="flab">เช็คเอาท์${it.cout ? "" : ` <span class="br-q">ไม่แน่ใจ</span>`}</label>${dateInputHTML("br-out" + i, it.cout, "เช็คเอาท์")}</div></div>`
      + brField("addr", "ที่อยู่", it.addr) + `<div class="row2">${brField("ref", "รหัสจอง", it.ref)}${brField("room", "ห้อง", it.room)}</div>`
    : `<div class="row2">${brField("no", "เลขขบวน", it.no)}${brField("date", "วันที่ (ปปปป-ดด-วว)", it.date, "2026-01-03")}</div><div class="row2">${brField("from", "จาก", it.from)}${brField("to", "ถึง", it.to)}</div><div class="row2">${brField("dep", "ออก", it.dep)}${brField("arr", "ถึงเวลา", it.arr)}</div><div class="row2">${brField("seat", "ที่นั่ง", it.seat)}${brField("ref", "รหัสจอง", it.ref)}</div>`;
  return `<div class="br-card" data-i="${i}"><label class="chk" style="margin:0 0 8px"><input type="checkbox" class="br-use" checked><span><b>${it.type === "hotel" ? "🏨 ที่พัก" : "🚄 รถไฟ"}</b></span></label>${rows}</div>`;
}
function brRead(card, it) {
  const o = Object.assign({}, it); card.querySelectorAll("[data-k]").forEach(e => o[e.dataset.k] = e.value.trim());
  if (it.type === "hotel") { const i = card.dataset.i; o.cin = isoFromDmy(document.getElementById("br-in" + i).value); o.cout = isoFromDmy(document.getElementById("br-out" + i).value); }
  return o;
}
const isoFromDmy = s => { const m = String(s || "").match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? m[3] + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0") : ""; };
/* บันทึกที่พัก: รายการในแท็บกระเป๋า + (ถ้าเลือก) ตั้งเป็นที่พักของคืนที่เข้าพัก เฉพาะวันที่ยังไม่มีที่พักจริง */
function brSaveHotel(h, setDays) {
  const d = [h.cin ? dmyOf(h.cin) : "", h.cout ? "→ " + dmyOf(h.cout) : ""].filter(Boolean).join(" ");
  const t = ["🏨 " + (h.name || "ที่พัก"), h.room, h.ref ? "รหัส " + h.ref : "", h.addr].filter(Boolean).join(" · ");
  const old = S.bookings.find(b => b.hk && b.hk === (h.ref || h.name) + "|" + h.cin);
  if (old) { old.d = d; old.t = t; } else S.bookings.push({ d, t, hk: (h.ref || h.name) + "|" + h.cin });
  let n = 0;
  if (setDays && h.cin && h.name) {
    const pt = { kind: "hotel", name: h.name, zh: h.name, desc: [h.tin ? "เช็คอิน " + h.tin : "", h.ref ? "รหัสจอง " + h.ref : "", h.addr].filter(Boolean).join(" · ") };
    S.days.forEach((day, i) => {
      const iso = tripISO(i); if (!iso || iso < h.cin || (h.cout && iso > h.cout)) return;
      const real = p => p && p.kind === "hotel" && !/ตัวอย่าง/.test(p.name || "");
      if (iso < (h.cout || "9999") && !real(day.end)) { day.end = Object.assign({}, pt); n++; }   // คืนที่นอน = เช็คอิน ถึงก่อนเช็คเอาท์
      if (iso > h.cin && !real(day.start)) { day.start = Object.assign({}, pt); n++; }   // เช้าวันถัดไปออกจากที่พักนี้
    });
  }
  return n;
}
function bookReadDialog() {
  dlg(`<h3 style="margin-top:0">📥 อ่านใบจอง</h3>
    <p class="mut" style="margin:0 0 10px;font-size:15px;line-height:1.55">ตั๋วเครื่องบิน รถไฟ โรงแรม: วางข้อความจากอีเมลยืนยัน หรือเลือกรูป/แคปหน้าจอ แอปจะอ่านให้ แล้วให้ตรวจก่อนบันทึก ช่องไหนอ่านไม่ได้จะขึ้น "ไม่แน่ใจ" ให้เติมเอง</p>
    <textarea class="note-box" id="br-txt" placeholder="วางข้อความจากอีเมลจอง เช่น Booking.com, Agoda, Trip.com, 12306, ตั๋วสายการบิน"></textarea>
    <div class="acts" style="margin-top:10px"><button class="btn primary" id="br-go" style="--c:var(--accent)">อ่านข้อความ (ในเครื่อง)</button>
    <label class="btn">📷 อ่านจากรูป<input type="file" accept="image/*" id="br-img" hidden></label><button class="btn" id="br-x">ปิด</button></div>
    <p class="mut" style="margin:8px 0 0;font-size:15px;line-height:1.5">รูปจะส่งให้ AI อ่าน (ต้องมีเน็ตและล็อกอิน) ผลขึ้นในหน้า AI แล้วกด "เพิ่มเข้าทริป" ส่วนข้อความอ่านในเครื่อง ไม่ส่งออกไปไหน</p>
    <div id="br-res"></div>`);
  const $$ = id => document.getElementById(id);
  $$("br-x").onclick = () => $$("dlg").close();
  $$("br-img").onclick = e => {   // ยังไม่เป็นสมาชิก: ปิดหน้าต่างนี้ก่อน ไม่งั้นหน้าสมัครสมาชิกถูกบังอยู่ข้างหลังเหมือนกดแล้วไม่เกิดอะไร
    if (typeof gated !== "function" || !gated("ai")) return;
    e.preventDefault(); $$("dlg").close(); show("ai"); toast("อ่านจากรูปเป็นฟีเจอร์สำหรับสมาชิก");
  };
  $$("br-img").onchange = e => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (f) aiqSend("ticket", f); };
  $$("br-go").onclick = () => {
    const raw = $$("br-txt").value, box = $$("br-res"), start = activeTrip().start;
    if (raw.trim().length < 8) return toast("วางข้อความก่อน");
    const items = [];
    const fl = parseTicket(raw, start).map(f => Object.assign({ type: "flight" }, f));
    const tr = parseTrainText(raw, start), h = parseHotelText(raw, start);
    if (h && (tr.some(x => x.ref && x.ref === h.ref) || fl.some(x => x.pnr && x.pnr === h.ref))) h.ref = "";   // เลขเดียวกับตั๋วเครื่องบิน/รถไฟ = ไม่ใช่รหัสโรงแรม ให้เติมเอง
    if (h && !fl.length && !tr.length) items.push(h); else { items.push(...fl, ...tr); if (h && (h.name || h.cin)) items.push(h); }
    if (!items.length) { box.innerHTML = `<div class="warn" style="margin-top:12px">อ่านไม่เจอเที่ยวบิน รถไฟ หรือที่พักในข้อความนี้ ลองคัดลอกให้ครบทั้งอีเมล หรือใช้ปุ่ม "อ่านจากรูป"</div>`; return; }
    box.innerHTML = `<p style="margin:14px 0 6px;font-weight:500">พบ ${items.length} รายการ ตรวจและแก้ให้ถูกก่อนบันทึก</p>`
      + items.map((it, i) => it.type === "flight"
        ? `<div class="br-card" data-i="${i}"><label class="chk" style="margin:0 0 8px"><input type="checkbox" class="br-use" checked><span><b>✈️ ${esc(it.no || "เที่ยวบิน")}</b> ${esc(it.from)} → ${esc(it.to)}${it.date ? " · " + dmyOf(it.date) : ` <span class="br-q">ไม่แน่ใจวันที่</span>`}${it.dep ? " · " + esc(it.dep) : ""}</span></label><div class="mut" style="font-size:15px">รายละเอียดอื่น (เกต ที่นั่ง รหัสจอง) แก้ได้ที่แท็บกระเป๋าหลังบันทึก</div></div>`
        : brCardHTML(it, i)).join("")
      + `<label class="chk" style="margin-top:8px"><input type="checkbox" id="br-days" checked><span>ใส่ลงแผนรายวัน (สนามบิน / ที่พักของคืนที่พัก)</span></label>
      <div class="acts" style="margin-top:12px"><button class="btn primary" id="br-save" style="--c:var(--accent)">บันทึกที่เลือก</button></div>`;
    $$("br-save").onclick = () => {
      const setDays = $$("br-days").checked; let cnt = 0, plan = 0;
      box.querySelectorAll(".br-card").forEach(card => {
        if (!card.querySelector(".br-use").checked) return;
        const it = items[+card.dataset.i];
        if (it.type === "flight") {
          const old = it.no && S.flights.find(f => f.no === it.no && f.date === it.date), n = Object.assign({}, it); delete n.type;
          if (old) { const m = Object.assign({}, old); Object.keys(n).forEach(k => { if (n[k]) m[k] = n[k]; }); flApply(old, m); } else S.flights.push(n);
          if (setDays) plan += addFlightsToDays([old || n]); cnt++;
        } else if (it.type === "train") {
          const r = brRead(card, it); if (!r.no && !r.from) return;
          S.bookings.push({ d: [r.date ? dmyOf(r.date) : "", r.dep].filter(Boolean).join(" "), t: ["🚄 " + r.no, r.from || r.to ? (r.from || "?") + " → " + (r.to || "?") : "", r.arr ? "ถึง " + r.arr : "", r.seat ? "ที่นั่ง " + r.seat : "", r.ref ? "รหัส " + r.ref : ""].filter(Boolean).join(" · ") }); cnt++;
        } else {
          const r = brRead(card, it); if (!r.name && !r.ref) return;
          plan += brSaveHotel(r, setDays); cnt++;
        }
      });
      if (!cnt) return toast("ยังไม่ได้เลือกรายการ");
      save(); $$("dlg").close(); renderAll(); toast("บันทึก " + cnt + " รายการ" + (plan ? " และใส่ลงแผน " + plan + " จุด" : ""));
    };
  };
}
