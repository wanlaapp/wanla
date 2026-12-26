/* ===== รายการจอง (v124): ส่วนคำนวณล้วน ไม่แตะหน้าจอ/เครือข่าย (ทดสอบใน scripts/check-shared-trips.mjs) =====
   ข้อมูลการจองเป็นข้อมูลส่วนตัว (รหัสจอง เลขโทรศัพท์ ที่อยู่ ชื่อคนขับ) เก็บในเครื่องนี้เท่านั้น
   คนละที่กับข้อมูลทริป (ALL) จึงไม่ถูกซิงก์ขึ้นบัญชี ไม่เข้าทริปร่วม และไม่เข้าคอมมูนิตี้ */
const RSV_STATUS = { ok: ["✅", "ยืนยันแล้ว"], wait: ["⏳", "รอยืนยัน"], cancel: ["✖️", "ยกเลิกแล้ว"] };
const RSV_DOC_KINDS = ["ประกันเดินทาง", "วีซ่า", "eSIM", "ซิมการ์ด", "แลกเงิน", "อื่นๆ"];
/* ช่อง: [key, ป้ายชื่อ, ชนิดช่อง, ตัวอย่าง] · ชนิด: text date time tel num area kind */
const RSV_TYPES = {
  flight: { ico: "✈️", th: "เที่ยวบิน", f: [["airline", "สายการบิน", "text", "เช่น Thai Airways"], ["no", "เลขไฟลต์", "text", "เช่น TG614"], ["from", "ต้นทาง", "text", "เช่น BKK"], ["to", "ปลายทาง", "text", "เช่น CTU"], ["date", "วันที่บิน", "date"], ["time", "เวลาออก", "time"], ["endTime", "เวลาถึง", "time"], ["code", "รหัสจอง (PNR)", "text"], ["bag", "สัมภาระ", "text", "เช่น 20 กก."], ["who", "ของใคร (ชื่อเล่น)", "text", "เช่น นัท, มิ้นท์"]] },
  hotel: { ico: "🏨", th: "ที่พัก", f: [["title", "ชื่อที่พัก", "text"], ["nameEn", "ชื่ออังกฤษ", "text"], ["nameTh", "ชื่อไทย", "text"], ["nameZh", "ชื่อจีน/ญี่ปุ่น (โชว์คนขับ)", "text"], ["address", "ที่อยู่", "text"], ["date", "เช็กอิน (วันที่)", "date"], ["time", "เช็กอิน (เวลา)", "time"], ["endDate", "เช็กเอาต์ (วันที่)", "date"], ["endTime", "เช็กเอาต์ (เวลา)", "time"], ["code", "รหัสจอง", "text"], ["phone", "โทรศัพท์", "tel"], ["price", "ราคา", "text", "เช่น 3,200 บาท"], ["freeCancel", "ยกเลิกฟรีถึงวันที่", "date"], ["who", "ของใคร (ชื่อเล่น)", "text", "เช่น นัท, มิ้นท์"]] },
  transfer: { ico: "🚕", th: "รถรับส่ง/แท็กซี่/เช่ารถ", f: [["title", "ผู้ให้บริการ", "text"], ["car", "รุ่นรถ/ทะเบียน", "text"], ["pickup", "จุดรับ", "text"], ["dropoff", "จุดส่ง", "text"], ["date", "วันที่รับ", "date"], ["time", "เวลารับ", "time"], ["endDate", "วันคืนรถ/สิ้นสุด", "date"], ["endTime", "เวลาคืน/สิ้นสุด", "time"], ["driver", "ชื่อคนขับ", "text"], ["phone", "โทรศัพท์", "tel"], ["code", "รหัสจอง", "text"], ["price", "ราคา", "text"], ["who", "ของใคร (ชื่อเล่น)", "text", "เช่น นัท, มิ้นท์"]] },
  rail: { ico: "🚆", th: "รถไฟ/รถบัส/เรือ", f: [["title", "ขบวน/บริษัท", "text", "เช่น G8501"], ["from", "จาก", "text"], ["to", "ไป", "text"], ["date", "วันที่", "date"], ["time", "เวลาออก", "time"], ["endTime", "เวลาถึง", "time"], ["seat", "ที่นั่ง", "text", "เช่น ตู้ 5 ที่นั่ง 12A"], ["code", "เลขตั๋ว/รหัส", "text"], ["who", "ของใคร (ชื่อเล่น)", "text", "เช่น นัท, มิ้นท์"]] },
  ticket: { ico: "🎟️", th: "ตั๋ว/ทัวร์/ร้านอาหาร", f: [["title", "ชื่อกิจกรรม", "text"], ["place", "สถานที่", "text"], ["date", "วันที่", "date"], ["time", "เวลา", "time"], ["session", "รอบ", "text", "เช่น รอบเช้า"], ["code", "รหัส/QR", "text"], ["phone", "โทรศัพท์", "tel"], ["who", "ของใคร (ชื่อเล่น)", "text", "เช่น นัท, มิ้นท์"]] },
  doc: { ico: "📑", th: "ประกัน/วีซ่า/eSIM/แลกเงิน", f: [["kind", "ประเภท", "kind"], ["title", "ชื่อ/ผู้ให้บริการ", "text"], ["date", "วันที่เริ่ม/นัด", "date"], ["endDate", "วันสิ้นสุด", "date"], ["code", "เลขกรมธรรม์/รหัส", "text"], ["phone", "โทรศัพท์", "tel"], ["who", "ของใคร (ชื่อเล่น)", "text", "เช่น นัท, มิ้นท์"]] },
  note: { ico: "📝", th: "บันทึกอื่นๆ", f: [["title", "หัวข้อ", "text"], ["date", "วันที่", "date"], ["time", "เวลา", "time"]] }
};
const RSV_TYPE_ORDER = ["flight", "hotel", "transfer", "rail", "ticket", "doc", "note"];

const rsvStr = v => (v == null ? "" : String(v)).trim();
function rsvTitle(it) {
  if (it.type === "flight") { const r = [rsvStr(it.from), rsvStr(it.to)].filter(Boolean).join(" → "); return [rsvStr(it.no), r].filter(Boolean).join(" · ") || rsvStr(it.airline) || "เที่ยวบิน"; }
  if (it.type === "rail" && !rsvStr(it.title)) return [rsvStr(it.from), rsvStr(it.to)].filter(Boolean).join(" → ") || "รถไฟ/รถบัส";
  if (it.type === "transfer" && !rsvStr(it.title)) return [rsvStr(it.pickup), rsvStr(it.dropoff)].filter(Boolean).join(" → ") || RSV_TYPES.transfer.th;
  if (it.type === "doc") return [rsvStr(it.kind), rsvStr(it.title)].filter(Boolean).join(" · ") || "เอกสาร";
  return rsvStr(it.title) || (RSV_TYPES[it.type] ? RSV_TYPES[it.type].th : "การจอง");
}
/* ใส่ครบพอจะบันทึกไหม */
const rsvValid = it => !!it && !!RSV_TYPES[it.type] && (it.type === "flight" ? !!(rsvStr(it.no) || rsvStr(it.from) || rsvStr(it.to)) : !!(rsvStr(it.title) || (it.type === "rail" && (rsvStr(it.from) || rsvStr(it.to))) || (it.type === "transfer" && (rsvStr(it.pickup) || rsvStr(it.dropoff))) || (it.type === "doc" && rsvStr(it.kind))));
/* วันสิ้นสุดก่อนวันเริ่ม = กรอกสลับ · คืนข้อความเตือน หรือ "" */
const rsvDateErr = it => !it.date || !it.endDate ? "" : it.type === "hotel" && it.endDate <= it.date ? "วันเช็กเอาต์ต้องหลังวันเช็กอิน" : it.endDate < it.date ? "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม" : "";
/* รวมโน้ตสองชุดโดยไม่ซ้ำท่อนเดิม (ตั๋วครอบครัว: ที่นั่ง 11A · ที่นั่ง 12A) */
const rsvNoteJoin = (a, b) => { const l = s => rsvStr(s).split(" · ").map(x => x.trim()).filter(Boolean), x = l(a); l(b).forEach(p => { if (!x.includes(p)) x.push(p); }); return x.join(" · "); };
/* v151: ตั๋วของใคร · ที่นั่งของเที่ยวบินอยู่ในโน้ตเป็นท่อน "ที่นั่ง 11A" (รูปแบบเดิม) เฉพาะท่อนที่เป็นเลขที่นั่งล้วนๆ
   v154: ที่นั่งแบบข้อความ ("ริมหน้าต่าง") อยู่ในช่อง seat ของการจอง · โน้ตที่ผู้ใช้เขียนเองขึ้นต้นด้วย "ที่นั่ง ..." เป็นโน้ตเสมอ ห้ามเดาเป็นที่นั่ง (ที่นั่งถูกส่งให้เพื่อนในทริปร่วม) */
const RSV_SEAT_TK = "(?:\\d{1,3}[A-Z]?|[A-Z]\\d{1,3}|\\d{1,3}[A-Z]-\\d{1,3}[A-Z])", RSV_SEAT_ONE = new RegExp("^" + RSV_SEAT_TK + "$", "i"), RSV_SEAT_RE = new RegExp("^ที่นั่ง\\s+(" + RSV_SEAT_TK + "(?:[\\s,/]+" + RSV_SEAT_TK + ")*)$", "i");
const rsvSeatStd = s => { const p = rsvStr(s).split(/[\s,/]+/).filter(Boolean); return p.length > 0 && p.every(x => RSV_SEAT_ONE.test(x)); };
const rsvSeats = s => rsvSeatStd(s) ? rsvStr(s).split(/[\s,/]+/).filter(Boolean).map(x => x.toUpperCase()) : rsvStr(s).split(/\s*[,/]\s*/).filter(Boolean).map(x => RSV_SEAT_ONE.test(x) ? x.toUpperCase() : x.slice(0, 24));   // "11A 11B" = สองที่
const rsvNoteSeats = note => [...new Set(rsvStr(note).split(" · ").flatMap(p => { const m = RSV_SEAT_RE.exec(p.trim()); return m ? rsvSeats(m[1]) : []; }))];
const rsvSeatOf = it => it.type === "flight" ? [...rsvNoteSeats(it.note), ...rsvSeats(it.seat)].filter((x, i, a) => a.indexOf(x) === i).join(",") : rsvStr(it.seat);
const rsvNoteNoSeat = note => rsvStr(note).split(" · ").filter(p => !RSV_SEAT_RE.test(p.trim())).join(" · ");
function rsvSetSeat(it, seat) {   // เลขที่นั่ง = ท่อนในโน้ต · ข้อความ = ช่อง seat · โน้ตอื่นไม่แตะ
  const n = rsvNoteNoSeat(it.note), l = rsvSeats(seat), std = l.filter(x => RSV_SEAT_ONE.test(x)); it.seat = l.filter(x => !RSV_SEAT_ONE.test(x)).join(", ");
  it.note = std.length ? (n ? n + " · " : "") + "ที่นั่ง " + std.join(",") : n; return it;
}
/* คนเดียวกันไหม: ที่นั่งเดียวกัน (คู่ที่ใส่ตั๋วไว้ทั้งสองเครื่อง) · ไม่มีเลขที่นั่งให้เทียบ = เทียบชื่อ */
const rsvSamePerson = (a, b) => { const n = s => rsvStr(s).toLowerCase(), sa = rsvSeats(a.s).filter(x => RSV_SEAT_ONE.test(x)), sb = rsvSeats(b.s).filter(x => RSV_SEAT_ONE.test(x)); return sa.length && sb.length ? sa.some(x => sb.includes(x)) : !!n(a.n) && n(a.n) === n(b.n); };
const rsvNames = s => rsvStr(s).split(/\s*[,，、/&+]\s*|\s+และ\s+/).map(x => x.trim().slice(0, 40)).filter(Boolean);
/* รายการจองของเที่ยวเดียวกัน → รายคน · ใบเดียวหลายคน: จำนวนชื่อเท่าที่นั่ง = จับคู่ตามลำดับ ไม่เท่า = รวมเป็นแถวเดียว ไม่เดา */
function rsvPeople(list) {
  return list.flatMap(r => { const n = rsvNames(r.who), s = rsvSeats(rsvSeatOf(r)), row = (a, b) => ({ id: r.id, n: a, s: b, code: rsvStr(r.code) });
    return n.length > 1 && (n.length === s.length || !s.length) ? n.map((x, i) => row(x, s[i] || "")) : [row(n.join(", "), s.join(","))]; });
}
const rsvKey = it => (it.date || "9999-99-99") + " " + (it.time || "99:99");
const rsvSort = list => list.slice().sort((a, b) => rsvKey(a).localeCompare(rsvKey(b)) || rsvTitle(a).localeCompare(rsvTitle(b)));
const rsvISO = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
function rsvDaysTo(iso, todayISO) { if (!iso || !todayISO) return null; const a = Date.UTC(...iso.split("-").map((x, i) => i === 1 ? +x - 1 : +x)), b = Date.UTC(...todayISO.split("-").map((x, i) => i === 1 ? +x - 1 : +x)); return Math.round((a - b) / 864e5); }
/* เตือนล่วงหน้า: รายการที่ไม่ยกเลิก และถึงภายใน `win` วัน · ที่พักยกเลิกฟรีใกล้หมดเขต (ภายใน 2 วัน) */
function rsvSoon(list, todayISO, win) {
  const w = win == null ? 3 : win, out = [];
  list.forEach(it => {
    if (it.status === "cancel") return;
    const n = rsvDaysTo(it.date, todayISO);
    if (n != null && n >= 0 && n <= w) out.push({ it, kind: it.type === "hotel" ? "checkin" : "day", left: n });
    const c = it.type === "hotel" ? rsvDaysTo(it.freeCancel, todayISO) : null;
    if (c != null && c >= 0 && c <= 2) out.push({ it, kind: "cancel", left: c });
  });
  return out.sort((a, b) => a.left - b.left);
}
/* ข้อความสำหรับคัดลอก (ไม่มีข้อมูลส่งออกไปไหน ผู้ใช้เป็นคนวางเอง) */
function rsvText(it) {
  const T = RSV_TYPES[it.type]; if (!T) return "";
  const w = s => typeof tl === "function" ? tl(s) : s, lines = [T.ico + " " + w(rsvTitle(it)) + " [" + w((RSV_STATUS[it.status] || RSV_STATUS.ok)[1]) + "]"];
  T.f.forEach(([k, l]) => { const v = rsvStr(it[k]); if (v && k !== "title" && !(it.type === "flight" && (k === "no" || k === "from" || k === "to"))) lines.push(w(l) + ": " + (k === "kind" ? w(v) : v)); });
  if (it.type === "flight" && rsvStr(it.seat)) lines.push(w("ที่นั่ง") + ": " + rsvStr(it.seat));
  if (rsvStr(it.note)) lines.push(w("โน้ต") + ": " + rsvStr(it.note));
  return lines.join("\n");
}
const rsvTextAll = list => rsvSort(list).map(rsvText).join("\n\n");
/* ข้อมูลที่อ่านกลับจากเครื่อง: ตัดทุกอย่างที่ไม่ใช่ข้อความ/ชนิดที่รู้จัก */
function rsvClean(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.filter(x => x && typeof x === "object" && RSV_TYPES[x.type]).map(x => {
    const o = { id: rsvStr(x.id) || "r" + Math.random().toString(36).slice(2, 9), type: x.type, status: RSV_STATUS[x.status] ? x.status : "ok", note: rsvStr(x.note).slice(0, 2000) };
    RSV_TYPES[x.type].f.forEach(([k]) => { o[k] = rsvStr(x[k]).slice(0, 500); });
    if (x.type === "flight" && rsvStr(x.seat)) o.seat = rsvStr(x.seat).slice(0, 60);
    return o;
  });
}
