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
  try { const x = new URL(u); return x.protocol === "https:" && x.pathname.length > 1 && !/^\/(en|zh|ja|cn|th)\/?$/.test(x.pathname); } catch (e) { return false; }
}
function seasonHTML(p, di, dayId) {
  const s = seasonOf(p); if (!s) return "";
  let mon = 0, yr = 0;
  try { const iso = tripISO(di); if (iso) { yr = +iso.slice(0, 4); mon = +iso.slice(5, 7); } } catch (e) { }
  const key = dayId + "|" + (p.zh || p.name), open = SEASON_OPEN.has(key);
  const good = !!(mon && s.k && s.c !== "l" && s.m.length <= 5 && s.m.includes(mon));   // เหตุธรรมชาติ + ไม่ใช่ค่าประมาณต่ำ + ช่วงไม่กว้างเกินไป
  const warn = !!(mon && !s.m.includes(mon) && s.am.includes(mon));
  const lead = s.c === "l" ? "ช่วงที่น่าไป (ประมาณ):" : s.k ? "สวยสุด:" : "ช่วงที่น่าไป:";
  const chips = (good ? `<span class="ss-chip good">ช่วงสวยพอดี</span>` : "") + (warn ? `<span class="ss-chip warn">ช่วงนี้ไม่ค่อยเหมาะ</span>` : "");
  let det = "";
  if (open) {
    const bloom = s.k === "🌸" || s.k === "🍁";
    det = `<div class="ss-det"><p class="ss-why">${esc(s.why)}</p>` +
      (bloom ? `<p class="ss-note">ซากุระ/ใบไม้เปลี่ยนสีอาจคลาดเคลื่อนปีละ 1–2 สัปดาห์ ควรเช็กพยากรณ์ใกล้วันเดินทาง</p>` : "") +
      (s.ev && s.ev.y === yr ? `<p class="ss-ev"><b>ข้อมูลเฉพาะปี ${s.ev.y}</b> ${esc(s.ev.t)}</p>` : "") +
      `<dl><dt>ช่วงที่ควรเลี่ยง</dt><dd>${esc(s.av)}</dd><dt>ถ้าฝนตก ไปในร่มได้ไหม</dt><dd>${esc(s.ind)}</dd></dl>` +
      `<p class="ss-src">${s.c === "h" ? `ตามประกาศของสถานที่ (ข้อมูลปี ${esc(s.at.slice(0, 4))})` : "ประมาณจากฤดูกาล/ภูมิอากาศของเมือง ไม่ใช่ข้อมูลทางการ"} · ตรวจเมื่อ <time>${esc(s.at)}</time> · <span>ยังไม่ได้ตรวจหน้างาน</span>${seasonSrcOK(s.src) ? ` · <a href="${esc(s.src)}" target="_blank" rel="noopener">แหล่งอ้างอิง</a>` : ""}</p></div>`;
  }
  return `<div class="ss"><button class="ss-line" type="button" data-ssopen="${esc(key)}" aria-expanded="${open}"><span class="ss-ic" aria-hidden="true">${s.k || "🗓️"}</span><span class="ss-t"><span class="ss-h"><b>${lead}</b> <span class="ss-w">${esc(s.w)}</span></span>${chips ? `<span class="ss-chips">${chips}</span>` : ""}</span><span class="tog-i" aria-hidden="true">${open ? "▴" : "▾"}</span></button>${det}</div>`;
}
