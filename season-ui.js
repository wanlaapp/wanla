/* ===== บรรทัด "ช่วงที่ควรไป/สวยที่สุด" ในการ์ดสถานที่ (ข้อมูลอยู่ใน season.js) =====
   - แสดงเป็นบรรทัดสั้นใต้ชื่อ แตะเพื่อกางรายละเอียด (ช่วงที่ควรเลี่ยง ถ้าฝนตก ที่มา วันที่ตรวจ)
   - ป้าย "ช่วงสวยพอดี" / "ช่วงนี้ไม่ค่อยเหมาะ" ใช้เดือนของ "วันนั้นในทริป" (tripISO) ไม่ใช่วันนี้ · ทริปไม่มีวันที่ = ไม่ขึ้นป้าย
   - ความมั่นใจ c=m/l ต้องไม่ดูเหมือนข้อมูลทางการ: แสดงว่า "ประมาณจากฤดูกาล/ภูมิอากาศของเมือง" */
const SEASON_OPEN = new Set();   // การ์ดที่กางรายละเอียดอยู่ (เฉพาะรอบนี้ ไม่บันทึก)
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-ssopen]"); if (!b) return;
  const k = b.dataset.ssopen; if (SEASON_OPEN.has(k)) SEASON_OPEN.delete(k); else SEASON_OPEN.add(k);
  const y = scrollY; renderDays(); scrollTo(0, y);
});
/* ลิงก์ที่มา: แสดงเฉพาะหน้าเฉพาะของสถานที่/ประกาศ ไม่แสดงหน้าแรกของเว็บ (ไม่ได้ยืนยันเรื่องฤดู) */
function seasonSrcOK(u) {
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.pathname.length > 1 && !/^\/(en|zh|ja|cn|th)\/?$/.test(x.pathname); } catch (e) { return false; }
}
/* v129: เวลาถ่ายรูปสวย (เช้า/เย็น/ค่ำ) จากข้อมูลช่วงแสงของที่นั้น · ไม่มีข้อมูล = ไม่แสดงอะไร */
function photoTipHTML(p) {
  try {
    const i = typeof ptSx === "function" ? ptSx(p.zh) : null; if (!i || !i.any) return "";
    const w = [i.morning ? "ช่วงเช้า" : "", i.eve ? "ช่วงเย็น (แสงอาทิตย์ตก)" : "", i.night ? "ช่วงค่ำ (ไฟสวย)" : ""].filter(Boolean).join(" · ");
    return w ? `<div class="ss ss-pt"><span class="ss-ic" aria-hidden="true">📸</span> <b>ถ่ายรูปสวย:</b> <span>${w}</span></div>` : "";
  } catch (e) { return ""; }
}
function seasonHTML(p, di, dayId) {
  const s = seasonOf(p);
  let mon = 0, yr = 0, iso = "";
  try { iso = tripISO(di) || ""; if (iso) { yr = +iso.slice(0, 4); mon = +iso.slice(5, 7); } } catch (e) { }
  /* v129: โชว์ช่วงที่น่าไปเฉพาะเมื่อวันของทริปตรงกับข้อมูล (เดือนอยู่ในช่วงสวย หรือช่วงเลี่ยง) · ไม่ตรง/ไม่มีวันที่ = ซ่อนทั้งหมด ไม่เดา */
  if (!s || !mon || !(s.m.includes(mon) || s.am.includes(mon))) return photoTipHTML(p);
  const key = dayId + "|" + (p.zh || p.name), open = SEASON_OPEN.has(key);
  const good = !!(mon && s.k && s.c !== "l" && s.m.length <= 5 && s.m.includes(mon));   // เหตุธรรมชาติ + ไม่ใช่ค่าประมาณต่ำ + ช่วงไม่กว้างเกินไป
  const warn = !!(mon && !s.m.includes(mon) && s.am.includes(mon));
  const lead = s.c === "l" ? "ช่วงที่น่าไป (ประมาณ):" : s.k ? "สวยสุด:" : "ช่วงที่น่าไป:";
  const chips = (good ? `<span class="ss-chip good">ช่วงสวยพอดี</span>` : "") + (warn ? `<span class="ss-chip warn">ช่วงนี้ไม่ค่อยเหมาะ</span>` : "");
  let det = "";
  /* ข้อมูลเฉพาะปี/ช่วงวัน: ช่วง (from-to) เทียบวันเต็มของทริป ส่วน y เทียบปี */
  const evYears = s.ev ? (s.ev.from ? [+s.ev.from.slice(0, 4), +s.ev.to.slice(0, 4)] : [].concat(s.ev.y)) : [];
  const evOn = !!(s.ev && iso && (s.ev.from ? iso >= s.ev.from && iso <= s.ev.to : evYears.includes(yr)));
  if (open) {
    const bloom = s.k === "🌸" || s.k === "🍁";
    const links = [s.src].concat(s.src2 || []).filter((u, i, a) => seasonSrcOK(u) && a.indexOf(u) === i);
    const conf = s.c === "h" ? `ตามประกาศ/แหล่งทางการ (ข้อมูลปี ${esc(s.at.slice(0, 4))})` : s.c === "m" && links.length >= 2 ? `อ้างอิง ${links.length} แหล่ง (ข่าว/เว็บท่องเที่ยว) ยังไม่ใช่ประกาศทางการของสถานที่` : "ประมาณจากฤดูกาล/ภูมิอากาศของเมือง ไม่ใช่ข้อมูลทางการ";
    det = `<div class="ss-det"><p class="ss-why">${esc(s.why)}</p>` +
      (bloom ? `<p class="ss-note">ซากุระ/ใบไม้เปลี่ยนสีอาจคลาดเคลื่อนปีละ 1–2 สัปดาห์ ควรเช็กพยากรณ์ใกล้วันเดินทาง</p>` : "") +
      (evOn ? `<p class="ss-ev"><b>ข้อมูลเฉพาะปี ${evYears[0] !== evYears[evYears.length - 1] ? evYears[0] + "–" + evYears[evYears.length - 1] : evYears[0]}</b> ${esc(s.ev.t)}</p>` : "") +
      `<dl><dt>ช่วงที่ควรเลี่ยง</dt><dd>${esc(s.av)}</dd><dt>ถ้าฝนตก ไปในร่มได้ไหม</dt><dd>${esc(s.ind)}</dd></dl>` +
      (s.v ? `<p class="ss-v"><b>แหล่งที่สองยืนยัน:</b> ${esc(s.v)}</p>` : "") + `<p class="ss-src">${conf} · ตรวจเมื่อ <time>${esc(s.at)}</time> · <span>ยังไม่ได้ตรวจหน้างาน</span>${links.map((u, i) => ` · <a href="${esc(u)}" target="_blank" rel="noopener">${i ? "แหล่งอ้างอิง " + (i + 1) : "แหล่งอ้างอิง"}</a>`).join("")}</p></div>`;
  }
  return `<div class="ss"><button class="ss-line" type="button" data-ssopen="${esc(key)}" aria-expanded="${open}"><span class="ss-ic" aria-hidden="true">${s.k || "🗓️"}</span><span class="ss-t"><span class="ss-h"><b>${lead}</b> <span class="ss-w">${esc(s.w)}</span></span>${chips ? `<span class="ss-chips">${chips}</span>` : ""}</span><span class="tog-i" aria-hidden="true">${open ? "▴" : "▾"}</span></button>${det}</div>${photoTipHTML(p)}`;
}
