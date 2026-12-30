/* ===== หลายทริป (แบบ Wanderlog): สถานะ, หน้าเลือกทริป, ฟอร์มทริป/วัน =====
   S = ข้อมูลของทริปที่เปิดอยู่ (อ้างอิงเดียวกับ ALL.trips[i].data) โค้ดส่วนอื่นใช้ S เหมือนเดิม */
const KEY2 = typeof acctKey === "function" ? acctKey("cd-trips-v1") : "cd-trips-v1", OLDKEY = "cd-trip-v1";   // ผู้ล็อกอินมีที่เก็บข้อมูลแยกต่อบัญชี (accounts.js)
const clone = o => JSON.parse(JSON.stringify(o));
const PALETTE = ["#3F5FA8", "#D63A2F", "#C98A1B", "#0F7A70", "#7A4FB5", "#E0638A", "#2E8B57", "#B5651D"];
const TH_DOW = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์"];
const TH_MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

const CHECKLIST = [
  "ติดตั้ง Alipay และผูกบัตรต่างประเทศ (ตรวจวิธีล่าสุดก่อนไป)",
  "เตรียม eSIM/ซิมต่างประเทศหรือ VPN (เผื่อใช้ Google Maps, LINE)",
  "ดาวน์โหลดแผนที่ออฟไลน์ของเมืองที่จะไปใน Amap",
  "ติดตั้งแอปนี้ลงหน้าจอโฮม และทดสอบในโหมดเครื่องบิน",
  "พาสปอร์ต และตรวจเงื่อนไขวีซ่า/เข้าเมืองล่าสุดจากแหล่งทางการ",
  "เงินสดหยวนสำรองจำนวนหนึ่ง",
  "พาวเวอร์แบงก์ในกระเป๋าถือ (ห้ามเช็กอินใต้ท้องเครื่อง)",
  "เก็บหลักฐานจองตั๋วเครื่องบินและที่พักไว้ในเครื่อง",
  "เตรียมเสื้อผ้าให้เหมาะกับอากาศปลายทาง"
];
/* ทริปญี่ปุ่น: เช็กลิสต์แยกจากของจีน (ไม่มี Alipay/VPN) */
const CHECKLIST_JP = [
  "เตรียมบัตรเครดิต/เดบิตต่างประเทศ และเงินสดเยนสำรองจำนวนหนึ่ง (บางร้านรับเฉพาะเงินสด)",
  "เตรียม eSIM/ซิมต่างประเทศหรือไวไฟพกพา (ใช้ Google Maps และค้นข้อมูล)",
  "กดดาวน์โหลดแผนที่ออฟไลน์ของเมืองที่จะไปในแอปนี้ ตอนยังมีไวไฟ",
  "ติดตั้งแอปนี้ลงหน้าจอโฮม และทดสอบในโหมดเครื่องบิน",
  "พาสปอร์ต และตรวจเงื่อนไขวีซ่า/เข้าเมืองล่าสุดจากแหล่งทางการ",
  "เตรียมบัตรหรือแอปจ่ายค่ารถไฟ (ตรวจวิธีล่าสุดก่อนไป)",
  "พาวเวอร์แบงก์ในกระเป๋าถือ (ห้ามเช็กอินใต้ท้องเครื่อง)",
  "เก็บหลักฐานจองตั๋วเครื่องบินและที่พักไว้ในเครื่อง",
  "เตรียมเสื้อผ้าให้เหมาะกับอากาศปลายทาง"
];

function parseISO(s) { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); }
function isoOf(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
function dayLabels(startISO, i) { const d = parseISO(startISO); d.setDate(d.getDate() + i); return { short: d.getDate() + " " + TH_MON[d.getMonth()], date: TH_DOW[d.getDay()] + " " + d.getDate() + " " + TH_MON[d.getMonth()] }; }
function rangeText(startISO, n) { const a = parseISO(startISO), b = parseISO(startISO); b.setDate(b.getDate() + n - 1); return a.getDate() + " " + TH_MON[a.getMonth()] + (a.getFullYear() !== b.getFullYear() ? " " + a.getFullYear() : "") + " – " + b.getDate() + " " + TH_MON[b.getMonth()] + " " + b.getFullYear(); }
let _uid = 0; const uid = p => p + Date.now().toString(36) + (_uid++).toString(36);
function newDay(startISO, i) { return Object.assign({ id: uid("d"), c: PALETTE[i % PALETTE.length], label: "DAY", no: String(i + 1), title: "วันที่ " + (i + 1), sum: "", points: [], extra: [] }, dayLabels(startISO, i)); }
const blankData = (startISO, n) => ({ days: Array.from({ length: n }, (_, i) => newDay(startISO, i)), notes: {}, expenses: [], checks: {}, emg: "", bookings: [], shows: [] });
/* ทริปตัวอย่าง (SAMPLE_DAYS ใน data.js): วันที่ขยับตามวันเริ่ม ไม่มีเที่ยวบิน/การจอง */
function sampleData(startISO) { const days = clone(SAMPLE_DAYS); days.forEach((d, i) => { d.id = uid("d"); d.no = String(i + 1); Object.assign(d, dayLabels(startISO, i)); }); return { days, notes: {}, expenses: [], checks: {}, emg: "", bookings: [], shows: [], flights: [] }; }
function normalize(d) { d.notes = d.notes || {}; d.expenses = d.expenses || []; d.checks = d.checks || {}; d.checksJp = d.checksJp || {}; d.bookings = d.bookings || []; d.shows = d.shows || []; d.flights = d.flights || []; return d; }

/* เครื่องใหม่เริ่มแบบไม่มีทริป (ไม่ใส่ทริปของใครให้) · ทริปที่เคยสร้างไว้ในเครื่องอยู่ครบ */
let ALL = null;
try { ALL = JSON.parse(localStorage.getItem(KEY2)); } catch (e) { ALL = null; }
if (!ALL || !Array.isArray(ALL.trips)) {
  let old = null; try { old = JSON.parse(localStorage.getItem(OLDKEY)); } catch (e) { old = null; }
  ALL = { active: "", trips: [] };
  if (old && Array.isArray(old.days) && old.days.length) { ALL.trips.push({ id: "t1", name: "เฉิงตู ทริปปีใหม่", start: "2026-12-31", city: "chengdu", data: old }); ALL.active = "t1"; }   // ข้อมูลรุ่นแรกสุด (ทริปเดียว)
}
ALL.trips.forEach(t => { if (t.seed) { delete t.seed; if (!t.city || t.city === "other") t.city = "chengdu"; } });   // ทริปเฉิงตูที่แอปรุ่นก่อนใส่ไว้: กลายเป็นทริปธรรมดาของเจ้าของเครื่อง ข้อมูลอยู่ครบ
const EMPTY_TRIP = { id: "", name: "", start: isoOf(new Date()), city: "chengdu", data: blankData(isoOf(new Date()), 1) };   // ใช้แทนตอนยังไม่มีทริป (ไม่อยู่ในรายการ ไม่บันทึก)
const activeTrip = () => ALL.trips.find(t => t.id === ALL.active) || ALL.trips[0] || EMPTY_TRIP;
const hasTrips = () => ALL.trips.length > 0;
/* ทริปที่ตั้งเป็น "เมืองอื่น" แต่สถานที่ส่วนใหญ่อยู่ในเมืองที่รองรับ ให้ถือเป็นเมืองนั้น (ได้แผนที่ถนน/รถไฟฟ้า/ที่เที่ยวแนะนำ) */
function guessCity(data) {
  const cnt = {};
  ((data && data.days) || []).forEach(d => (d.points || []).forEach(p => { if (p && p.ll) for (const k in CITIES) if (inBBox(p.ll, CITIES[k].bbox)) cnt[k] = (cnt[k] || 0) + 1; }));
  let best = null; for (const k in cnt) if (!best || cnt[k] > cnt[best]) best = k;
  return best;
}
const cityOf = t => t.city && t.city !== "other" ? t.city : guessCity(t.data) || "other";
const dayCity = di => { const d = S.days[di]; return d && d.city && CITIES[d.city] ? d.city : cityOf(activeTrip()); };   // v164: ย้ายมาจาก members.js (การ์ดใช้ตั้งแต่วาดหน้าแรกตอนเปิดแอป)
/* ทริปหลายเมือง: แต่ละวันมี city ของตัวเอง (วันที่เปิดอยู่เป็นตัวกำหนดแผนที่/ค้นหา/รถไฟฟ้า) ไม่มี = ใช้เมืองหลักของทริป */
const tripCity = () => { try { const dd = S && S.days && S.days[cur]; if (dd && dd.city && CITIES[dd.city]) return dd.city; } catch (e) { } return cityOf(activeTrip()); };
const CITY_LABEL = Object.assign(Object.fromEntries(Object.entries(CITIES).map(([k, c]) => [k, c.th + (c.hasMetro ? " (มีแผนที่ถนนและรถไฟฟ้า)" : mapReady(c) ? " (มีแผนที่ถนนออฟไลน์)" : " (แผนที่ออนไลน์)")])), { other: "เมืองอื่น (ใส่สถานที่ด้วยลิงก์/พิกัด)" });
let S = normalize(activeTrip().data);
let storageOK = true;
function save() { if (typeof SYNC !== "undefined" && SYNC.hold > Date.now()) return; try { localStorage.setItem(KEY2, JSON.stringify(ALL)); } catch (e) { storageOK = false; toast("บันทึกในเครื่องไม่ได้"); } if (typeof stOnSave === "function") stOnSave(); }   // ทริปร่วม (shared.js) ถ้าเปิดแฟล็กไว้
function setActiveData(d) { activeTrip().data = d; S = normalize(d); }

/* ที่พักของทริป (ดึงจาก start/end/after ของแต่ละวัน) */
function tripHotels() {
  const seen = new Set(), out = [];
  S.days.forEach(d => [d.start, d.end].concat(d.after || []).forEach(p => { if (p && p.kind === "hotel" && !seen.has(p.zh)) { seen.add(p.zh); out.push(p); } }));
  return out;
}
const base = () => tripHotels().find(h => h.ll) || null;

function tripDayIndex() {
  const t = activeTrip(), t0 = parseISO(t.start), n = new Date(), t1 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  return Math.round((t1 - t0) / 86400000);
}

/* ===== หน้าเลือกทริป ===== */
function renderTrips() {
  const cards = ALL.trips.map(t => {
    const stops = t.data.days.reduce((a, d) => a + d.points.length, 0), on = t.id === ALL.active;
    const di = Math.round((new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) - parseISO(t.start)) / 86400000);
    const st = di < 0 ? `อีก ${-di} วันออกเดินทาง` : di < t.data.days.length ? `กำลังเดินทาง · DAY ${di + 1}` : "จบแล้ว";
    return `<div class="card tripcard ${on ? "on" : ""}"><div class="panel"><div class="top-row"><span class="name" style="font-size:18px">${esc(t.name)}</span>${t.sample ? `<span class="tag sample">ตัวอย่าง</span>` : ""}${typeof stTagHTML === "function" ? stTagHTML(t) : ""}${on ? `<span class="tag see">เปิดอยู่</span>` : ""}</div>
      <div class="mut" style="margin-top:2px">${esc(rangeText(t.start, t.data.days.length))} · ${t.data.days.length} วัน · ${stops} จุด</div><div class="mut">${esc(st)} · ${esc(tripCities(t).map(c => cityName(c.city)).filter((x, i, a) => a.indexOf(x) === i).join(" → "))}</div>
      <div class="acts" style="margin-top:10px"><button class="btn${on ? "" : " primary"}" data-t="open" data-id="${esc(t.id)}"${on ? "" : ' style="--c:var(--accent)"'}>เปิดทริปนี้</button><button class="btn" data-t="edit" data-id="${esc(t.id)}">✏️ แก้ไข</button>${t.sample ? `<button class="btn ghost" data-t="delsample" data-id="${esc(t.id)}" style="color:var(--danger)">ลบตัวอย่าง</button>` : `<button class="btn ghost" data-t="dup" data-id="${esc(t.id)}">ทำสำเนา</button><button class="btn ghost" data-t="del" data-id="${esc(t.id)}" style="color:var(--danger);grid-column:1/-1">🗑 ลบทริป</button>`}</div>${typeof stCardHTML === "function" ? stCardHTML(t) : ""}</div></div>`;
  }).join("");
  const empty = `<div class="card empty-hero"><div class="panel"><img class="eh-img l" src="empty-trip-light.png" alt="ภาพกระเป๋าเดินทาง แผนที่ และเครื่องบินกระดาษ" width="240" height="160"><img class="eh-img d" src="empty-trip-dark.png" alt="ภาพกระเป๋าเดินทาง แผนที่ และเครื่องบินกระดาษ" width="240" height="160"><h3 style="margin:0 0 6px">ยังไม่มีทริป</h3><p class="mut" style="margin:0 0 12px;font-size:15px">สร้างทริปแรกของคุณ แล้วให้แอปช่วยวางแผนทุกอย่างในที่เดียว</p><button class="btn primary" id="trip-new" style="--c:var(--accent);width:100%;justify-content:center">+ สร้างทริปใหม่</button></div></div>`;
  $("#v-trips").innerHTML = `<div class="section-title" style="margin-top:4px">ทริปของฉัน (${ALL.trips.length})</div>${ALL.trips.length ? cards : empty}
    ${ALL.trips.length ? `<button class="btn primary" id="trip-new" style="--c:var(--accent);width:100%;justify-content:center;margin-top:6px">+ สร้างทริปใหม่</button>` : ""}
    <button class="btn ghost" id="trip-start" style="width:100%;justify-content:center;margin-top:6px">🏠 หน้าเริ่มต้น</button>
    <details class="trip-note"><summary>ข้อมูลที่แอปเก็บ และเมืองที่รองรับ</summary><p class="mut" style="margin:6px 4px 0;font-size:15px">แต่ละทริปมีวัน สถานที่ โน้ต ค่าใช้จ่าย และเช็กลิสต์เป็นของตัวเอง ข้อมูลเก็บในเครื่อง รถไฟฟ้าในแอปมีของ ${esc(metroCityNames())} แผนที่ถนนออฟไลน์มีของ ${esc(offlineCityNames())} ทริปที่ไปเมืองอื่นยังใส่สถานที่ได้ แต่จะแสดงเป็นผังเส้นตรงแบบย่อ</p></details>`;
}
function openTrip(id) {
  ALL.active = id; save(); setActiveData(activeTrip().data);
  cur = 0; { const di = tripDayIndex(); if (di >= 0 && di < S.days.length) cur = di; }
  editing = false; langPlace = "";
  show("days");   // เปลี่ยนหน้าก่อน เผื่อส่วนใดส่วนหนึ่ง render ผิดพลาด ผู้ใช้จะยังเห็นทริปที่เปิด
  try { renderAll(); } catch (err) { console.warn("render", err); toast("แสดงผลบางส่วนไม่ได้ ลองเปิดทริปใหม่อีกครั้ง"); }
  window.scrollTo(0, 0);
}
function tripForm(id) {
  if (!id) return tripWizard();   // สร้างทริปใหม่ใช้ตัวช่วยสร้าง (เลือกวันไป-กลับ + หลายเมือง) ใน start.js
  const t = ALL.trips.find(x => x.id === id);
  const today = isoOf(new Date());
  dlg(`<h3 style="margin-top:0">${t ? "แก้ไขทริป" : "สร้างทริปใหม่"}</h3>
    <label class="flab">ชื่อทริป</label><input class="fld" id="t-n" value="${esc(t ? t.name : "")}" placeholder="เช่น ปักกิ่ง 5 วัน">
    <label class="flab">วันเริ่มเดินทาง</label>${dateInputHTML("t-s", t ? t.start : today, "วันเริ่มเดินทาง")}
    ${t ? "" : `<label class="flab">จำนวนวัน</label><input class="fld" id="t-d" type="number" inputmode="numeric" min="1" max="30" value="5">`}
    ${t.cities && t.cities.length > 1 ? `<label class="flab">เมือง (หลายเมือง)</label><p class="mut" style="margin:0 0 10px;font-size:15px">${esc(t.cities.map(c => cityName(c.city) + " " + c.days + " วัน").join(" → "))}<br>เมืองของแต่ละวันตั้งตอนสร้างทริป หากต้องการเปลี่ยน ให้สร้างทริปใหม่</p>` : `<label class="flab">เมือง</label><select class="fld" id="t-c">${Object.keys(CITY_LABEL).map(k => `<option value="${k}" ${cityOf(t) === k ? "selected" : ""}>${CITY_LABEL[k]}</option>`).join("")}</select>`}
    <div class="acts"><button class="btn primary" id="t-ok" style="--c:var(--accent)">${t ? "บันทึก" : "สร้างทริป"}</button><button class="btn" id="t-x">ยกเลิก</button>${t ? `<button class="btn ghost" id="t-del" style="color:var(--danger)">ลบทริปนี้</button>` : ""}</div>`);
  $("#t-x").onclick = () => $("#dlg").close();
  if (t) $("#t-del").onclick = () => tripDelete(t.id);
  $("#t-ok").onclick = () => {
    const name = $("#t-n").value.trim(), start = dmyToISO($("#t-s").value), city = $("#t-c") ? $("#t-c").value : t.city;
    if (!name) return toast("ใส่ชื่อทริป");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return toast("ใส่วันเริ่มเดินทางเป็น วว/ดด/ปปปป");
    if (t) {
      delete t.sample;   // แก้ไขทริปตัวอย่างเองแล้ว = ทริปของผู้ใช้
      const oldStart = t.start;
      t.name = name; t.start = start; t.city = city; if (!(t.cities && t.cities.length > 1)) { t.cities = [{ city, days: t.data.days.length }]; t.data.days.forEach(d => { delete d.city; }); }
      t.data.days.forEach((d, i) => Object.assign(d, dayLabels(start, i)));
      save(); renderAll(); renderTrips(); shiftFlights(t, oldStart).then(() => { if (t.start !== oldStart && typeof rsvPlanDates === "function") { rsvPlanDates(t, true, oldStart); if (view === "trips") renderTrips(); } }); return;
    }
    const n = Math.max(1, Math.min(30, parseInt($("#t-d").value, 10) || 1));
    const nt = { id: uid("t"), name, start, city, data: blankData(start, n) };
    ALL.trips.push(nt); save(); $("#dlg").close(); openTrip(nt.id); if (typeof wizStart === "function") wizStart(nt.id); else toast("สร้างทริปแล้ว กด \"+ เพิ่มสถานที่\" เพื่อเริ่มใส่ข้อมูล");
  };
}
/* เปลี่ยนวันเริ่มทริป: สนามบินยังอยู่ DAY เดิม แต่วันบินยังเป็นวันเก่า · ถามก่อน เพราะตั๋วจริงอาจไม่ได้เลื่อนตาม
   เลื่อนตาม = เปลี่ยนวันบิน · ใช้วันตั๋วเดิม = ย้ายสนามบินไป DAY ที่ตรงกับวันบิน (อยู่นอกทริปก็เอาออกจากแผน เที่ยวบินยังอยู่ในแท็บเที่ยวบิน) */
async function shiftFlights(t, oldStart) {
  const fl = (t.data.flights || []).filter(f => f.date), n = Math.round((parseISO(t.start) - parseISO(oldStart)) / 86400000);
  if (!fl.length || !n) return $("#dlg").close();   // ถามในหน้าต่างเดิมที่ยังเปิดอยู่: ถ้าปิดก่อน event close ที่ค้างจะยกเลิกคำถามเอง
  const move = await askYes(n > 0 ? `ทริปเลื่อนออกไป ${n} วัน เลื่อนวันเที่ยวบินตามด้วยไหม (ถ้าตั๋วจริงยังเป็นวันเดิม เลือกใช้วันตามตั๋ว)` : `ทริปเลื่อนเร็วขึ้น ${-n} วัน เลื่อนวันเที่ยวบินตามด้วยไหม (ถ้าตั๋วจริงยังเป็นวันเดิม เลือกใช้วันตามตั๋ว)`, "เลื่อนตาม", "ใช้วันตามตั๋ว");
  if (move) {
    const was = ALL.active, back = typeof rpRsvOf === "function"; if (back) { ALL.active = t.id; setActiveData(t.data); }
    const ids = back ? fl.map(f => rpRsvOf(f)) : [];
    fl.forEach(f => { const d = parseISO(f.date); d.setDate(d.getDate() + n); f.date = isoOf(d); });
    if (back) { rpFlightBack(fl.map((f, i) => [ids[i], f])); ALL.active = was; setActiveData(activeTrip().data); }
  }
  else {
    const was = ALL.active; ALL.active = t.id; setActiveData(t.data);
    addFlightsToDays(fl.filter(f => flUnplace(f, flLegText(f))));
    S.days.forEach(d => { if (/^✈ /.test(d.title || "") && !d.points.some(p => p.kind === "air")) d.title = "วันที่ " + d.no; });
    ALL.active = was; setActiveData(activeTrip().data);
  }
  save(); renderAll(); renderTrips();
}
/* ถามก่อนลบทริป (ปุ่มลบบนการ์ดทริป และในหน้าแก้ไข) */
async function tripDelete(id) {
  const t = ALL.trips.find(x => x.id === id); if (!t) return;
  if (t.shared && typeof stDeleteTrip === "function") return stDeleteTrip(t);   // v119: ทริปร่วม = ออก/เจ้าของลบจริงบนเซิร์ฟเวอร์
  if (!(await askYes("ลบทริป \"" + t.name + "\" และข้อมูลทั้งหมดของทริปนี้? ย้อนกลับไม่ได้", "ลบทริป", "ยกเลิก", true))) return;
  if (typeof rsvAskDrop === "function" && !(await rsvAskDrop(t.id))) return;   // v127: มีรายการจอง = เตือนก่อนลบ
  dropTrip(t.id);
}
/* ลบทริป (ลบได้จนไม่เหลือทริป แล้วกลับไปหน้ารายการทริปที่ว่าง) */
function dropTrip(id) {
  if (typeof rsvDropTrip === "function" && !rsvDropTrip(id)) { toast("ลบรายการจองของทริปนี้ไม่สำเร็จ (พื้นที่เครื่องอาจเต็ม) จึงยังไม่ลบทริป ลองใหม่หรือเคลียร์พื้นที่ก่อน"); return false; }   // v128: ลบจองก่อนและตรวจผล ลบไม่ได้ = ไม่ลบทริป (ไม่ทิ้งรหัสจองค้าง)
  if (typeof insDropTrip === "function") insDropTrip(id);   // ประกันการเดินทางของทริปนี้ (เก็บแยกในเครื่อง) ลบไปพร้อมทริป
  const wasActive = id === ALL.active;   // v115: ลบทริปอื่นที่ไม่ได้เปิดอยู่ ต้องไม่เด้งวัน/โหมดแก้ไขของทริปที่เปิดอยู่
  ALL.trips = ALL.trips.filter(x => x.id !== id);
  // v127→v128: ลบรายการจองทำไปแล้วด้านบน (ก่อนลบทริป)
  // v127: ลบรายการจองและข้อมูลย้อนกลับของทริปที่ลบด้วย (เก็บแยกจากข้อมูลทริป)
  if (typeof ptUndoDrop === "function") ptUndoDrop(id);
  if (!ALL.trips.some(x => x.id === ALL.active)) ALL.active = ALL.trips[0] ? ALL.trips[0].id : "";
  S = normalize(activeTrip().data); if (wasActive) { cur = 0; editing = false; }
  save(); renderAll(); if (hasTrips()) renderTrips(); else show("trips");
  toast("ลบทริปแล้ว"); return true;
}
/* ทริปตัวอย่าง: สร้างเมื่อกด "ดูทริปตัวอย่าง" เริ่มอีก 14 วันนับจากวันนี้ · มีอยู่แล้วก็เปิดอันเดิม (เลยวันแล้วขยับวันให้) */
function addSampleTrip() {
  const d = new Date(); d.setDate(d.getDate() + 14); const start = isoOf(d);
  let t = ALL.trips.find(x => x.sample);
  if (!t) { t = { id: uid("t"), name: "ทริปตัวอย่าง · เฉิงตู 3 วัน", start, city: "chengdu", sample: true, data: sampleData(start) }; ALL.trips.push(t); }
  else if (parseISO(t.start) < new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())) { t.start = start; t.data.days.forEach((x, i) => Object.assign(x, dayLabels(start, i))); }
  save(); openTrip(t.id);
}
function dupTrip(id) {
  const t = ALL.trips.find(x => x.id === id); if (!t) return;
  const d = clone(t.data); delete d.rsv; delete d.ins;
  ALL.trips.push({ id: uid("t"), name: t.name + " (สำเนา)", start: t.start, city: cityOf(t), data: d });
  save(); renderTrips(); toast("ทำสำเนาแล้ว");
}

/* ===== เพิ่ม/แก้ไข/ลบวัน ===== */
function addDay() {
  const t = activeTrip(), was = typeof rpWas === "function" ? rpWas(S.days, t.start) : null; { const nd = newDay(t.start, S.days.length), lastD = S.days[S.days.length - 1]; if (lastD && lastD.city) nd.city = lastD.city; S.days.push(nd); } save();
  if (typeof rsvPlanDates === "function") rsvPlanDates(t, true, null, was, JSON.parse(JSON.stringify(S.days)));   // การจองและเที่ยวบินของวันที่เพิ่งเพิ่ม ลงแผนให้
  cur = S.days.length - 1; editing = false; renderChips(); renderDays(); renderHero(); window.scrollTo(0, 0);
}
function dayForm() {
  const d = S.days[cur];
  dlg(`<h3 style="margin-top:0">แก้ไขวัน · DAY ${esc(d.no)}</h3>
    <label class="flab">ชื่อวัน</label><input class="fld" id="y-t" value="${esc(d.title)}">
    <label class="flab">สรุปสั้นๆ</label><input class="fld" id="y-s" value="${esc(d.sum || "")}" placeholder="เช่น เดินตลาด ช้อปปิ้ง">
    <div class="acts"><button class="btn primary" id="y-ok" style="--c:var(--accent)">บันทึก</button><button class="btn" id="y-x">ยกเลิก</button>${S.days.length > 1 ? `<button class="btn ghost" id="y-del" style="color:var(--danger)">ลบวันนี้</button>` : ""}</div>`);
  $("#y-x").onclick = () => $("#dlg").close();
  $("#y-ok").onclick = () => { d.title = $("#y-t").value.trim() || d.title; d.sum = $("#y-s").value.trim(); save(); $("#dlg").close(); renderChips(); renderDays(); };
  const del = $("#y-del");
  if (del) del.onclick = async () => {
    const n = S.days.length, endOld = tripISO(n - 1), endNew = tripISO(n - 2), endTxt = dayLabels(activeTrip().start, n - 2).short;
    const cr = activeTrip().shared && typeof stCrewClean === "function" ? stCrewClean(activeTrip().shared.crew) : {}, mate = Object.keys(cr).filter(k => k !== activeTrip().shared.uid).flatMap(k => cr[k].f).filter(f => !(S.flights || []).some(g => g.no === f.no && g.date === f.date));
    const out = (S.flights || []).concat(mate).filter(f => f.date && f.date > endNew && f.date <= endOld);   // ตั๋วที่จะหลุดออกนอกทริป
    let msg = "ลบ DAY " + d.no + " พร้อมสถานที่ทั้งหมดในวันนี้? ย้อนกลับไม่ได้ · ทริปจะสั้นลง 1 วัน จบ " + endTxt;
    if (out.length) msg += " · ⚠ เที่ยวบิน " + out.map(f => (f.no ? f.no + " " : "") + f.from + "→" + f.to).join(", ") + " จะอยู่นอกแผน (วันบนตั๋วไม่ถูกแก้)";
    if (!(await askYes(msg, "ลบวันนี้", "ยกเลิก", true))) return;
    const placed = (S.flights || []).filter(f => f.date && S.days.some(x => x.points.some(p => flMine(p, f))));
    const wasDays = typeof rpWas === "function" ? rpWas(S.days, activeTrip().start) : null, goneDay = S.days.splice(cur, 1)[0];
    S.days.forEach((x, i) => { x.no = String(i + 1); Object.assign(x, dayLabels(activeTrip().start, i)); if (/^วันที่ \d+$/.test(x.title || "")) x.title = "วันที่ " + x.no; });
    if (typeof rpDayGone === "function") rpDayGone(goneDay);
    if (placed.length) {   // วางจุดสนามบินใหม่ให้ตรงวันบนตั๋ว (ไม่เลื่อนตามวันที่ลบ)
      placed.forEach(f => flUnplace(f, flLegText(f))); addFlightsToDays(placed);
      S.days.forEach(x => { if (/^✈ /.test(x.title || "") && !x.points.some(p => p.kind === "air")) x.title = "วันที่ " + x.no; });
    }
    if (cur >= S.days.length) cur = S.days.length - 1;
    save(); if (typeof rsvPlanDates === "function") rsvPlanDates(activeTrip(), false, null, wasDays); $("#dlg").close(); renderAll();
  };
}

document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.id === "hero-trips" || b.id === "mb-trips") { renderTrips(); return show("trips"); }
  if (b.id === "trip-new") return tripWizard();
  if (b.id === "trip-start") return startScreen();
  if (b.dataset.t === "delsample") return (async () => { if (await askYes("ลบทริปตัวอย่าง?", "ลบตัวอย่าง", "ยกเลิก", true) && (typeof rsvAskDrop !== "function" || await rsvAskDrop(b.dataset.id))) dropTrip(b.dataset.id); })();
  if (b.dataset.t === "del") return tripDelete(b.dataset.id);
  if (b.dataset.t === "open") return openTrip(b.dataset.id);
  if (b.dataset.t === "edit") return tripForm(b.dataset.id);
  if (b.dataset.t === "dup") return dupTrip(b.dataset.id);
  if (b.dataset.addday !== undefined) { if (typeof stReadOnly === "function" && stReadOnly()) return toast("ทริปนี้ดูอย่างเดียว แก้ไขไม่ได้"); return addDay(); }
  if (b.id === "b-editday") { if (typeof stReadOnly === "function" && stReadOnly()) return toast("ทริปนี้ดูอย่างเดียว แก้ไขไม่ได้"); return dayForm(); }
});
