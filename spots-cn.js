/* ===== ข้อมูลจีนเพิ่ม 11 เมือง (v129): ร้านกิน คาเฟ่ ที่เที่ยว ทริปวันเดียว · แยกไฟล์ต่อเมือง spots-cn-<เมือง>.js โหลดเมื่อเปิดเมืองนั้นเท่านั้น (ไม่หน่วงหน้าแรก) =====
   ที่มา: OpenStreetMap (ODbL) ค้นเมื่อ 12 ธ.ค. 2026 · พิกัด WGS-84 ตามต้นทาง ไม่แก้ · ไม่มีชื่อไทย (ร่างถอดเสียงอัตโนมัติอ่านไม่ได้) จึงแสดงชื่อท้องถิ่น (จีน) + ชื่ออังกฤษ
   ไม่มีรูป = การ์ดไอคอนตามประเภทย่อย · ร้านอาจปิด/ย้ายแล้ว ยังไม่ได้ยืนยันหน้างาน */
const CN_SPOT_CITIES = ["chengdu", "beijing", "shanghai", "chongqing", "guangzhou", "xian", "hangzhou", "kunming", "lijiang", "zhangjiajie", "suzhou"];
/* รหัสย่อในไฟล์ข้อมูล → [รหัสเต็ม, ป้ายไทย, ไอคอน] */
const CN_SUB = {
  h: ["hotpot", "หม้อไฟ", "🍲"], n: ["noodle", "ก๋วยเตี๋ยว/เส้น", "🍜"], d: ["dumpling_dimsum", "ติ่มซำ/เกี๊ยว", "🥟"], b: ["bbq_grill", "ปิ้งย่าง", "🍢"],
  s: ["street_food_snack", "ของว่าง/สตรีทฟู้ด", "🥡"], r: ["regional_chinese", "อาหารท้องถิ่น", "🥘"], g: ["restaurant_general", "ร้านอาหารทั่วไป", "🍽️"],
  c: ["cafe", "คาเฟ่", "☕"], t: ["dessert_tea", "ของหวาน/ชา", "🧋"], k: ["bakery", "เบเกอรี่", "🥐"], p: ["bar_pub", "บาร์/ผับ", "🍺"],
  a: ["attraction", "จุดท่องเที่ยว", "📍"], i: ["historic", "โบราณสถาน", "🏛️"], m: ["museum", "พิพิธภัณฑ์", "🖼️"], w: ["park", "สวน/สวนสาธารณะ", "🌳"],
  z: ["zoo", "สวนสัตว์", "🐼"], e: ["temple", "วัด/ศาลเจ้า", "⛩️"], y: ["theme_park", "สวนสนุก", "🎢"], v: ["viewpoint", "จุดชมวิว", "🌄"], l: ["gallery", "แกลเลอรี", "🎨"]
};
const CN_SUBI = {}, CN_SUBL = {}; Object.values(CN_SUB).forEach(v => { CN_SUBI[v[0]] = v[2]; CN_SUBL[v[0]] = v[1]; });
const CN_TAG = { e: "eat", c: "cafe", s: "see" };
const cnIcon = s => (s && s.sub && CN_SUBI[s.sub]) || (s && TAGI[s.tag]) || "📍";
const CN_LOAD = {};   // เมือง → true (โหลดแล้ว) | Promise
const cnPending = c => CN_SPOT_CITIES.includes(c) && CN_LOAD[c] !== true;
/* ไฟล์ข้อมูลเรียกฟังก์ชันนี้: ต่อท้าย SUGGEST[เมือง] (ข้ามชื่อจีนที่มีอยู่แล้ว) และฐานของ trending.js (กันถูกล้างตอนซ้อนข้อมูล OTA) */
/* ชื่อที่แสดง: โหมด EN ไม่โชว์ชื่อไทย (ถอดเสียง) ให้ใช้อังกฤษ/จีนแทน; ชื่อที่บันทึกลงทริปยังเป็นชื่อไทย */
function spDisp(s) { return LANG === "en" && s.th ? (s.en || s.zh) : s.name; }
function cnSpots(city, rows) {
  const a = SUGGEST[city] || (SUGGEST[city] = []), have = new Set(a.map(s => s.zh));
  rows.forEach(r => {
    const sb = CN_SUB[r[1]]; if (!sb || have.has(r[2])) return; have.add(r[2]);
    const km = r[6] || 0, s = { tag: CN_TAG[r[0]] || "see", sub: sb[0], name: r[7] || r[2], zh: r[2], en: r[3] || "", w: [r[4], r[5]], desc: km ? "ทริปวันเดียว" : sb[1] };
    if (km) s.day = km;
    if (r[7]) { s.th = 1; if (r[8]) s.tr = 1; }
    a.push(s);
    if (typeof TR_BASE !== "undefined" && TR_BASE[city]) TR_BASE[city].push(Object.assign({}, s));
  });
}
/* ===== มุมถ่ายรูป (v129): จุดใหม่ + ป้าย "ถ่ายรูปสวย" ให้ของเดิม (ไม่เพิ่มซ้ำ) + รูปตัวอย่างจาก Wikimedia Commons =====
   รูปเป็นลิงก์ไฟล์ Special:FilePath กว้าง 480 ไม่ฝังในแอป โหลดเมื่อเลื่อนมาถึงเท่านั้น (loading=lazy) ออฟไลน์/โหลดไม่ได้ = ไอคอน */
function cnPhoto(city, rows) {
  const lists = [SUGGEST[city]]; if (typeof TR_BASE !== "undefined" && TR_BASE[city]) lists.push(TR_BASE[city]);
  rows.forEach(r => {
    const ph = r[6] ? { f: r[6], a: r[7], l: r[8] } : null;
    lists.forEach((a, k) => {
      if (!a) return; const ex = a.find(s => s.zh === r[1]);
      if (ex) { ex.pw = 1; if (ph && !ex.ph) ex.ph = ph; return; }
      if (r[0] !== 0 || k > 0 && !lists[0]) return;
      const sc = r[12] || "v", sb = CN_SUB[sc] || CN_SUB.v, km = r[11] || 0;   // แถวชุดใหม่: [9]=ชื่อไทย [10]=ถอดเสียง [11]=ทริปวันเดียวกี่กม. [12]=รหัสประเภทย่อย (ไม่มี = จุดชมวิว)
      const s = { tag: sc === "c" ? "cafe" : sc === "g" ? "eat" : "see", sub: sb[0], name: r[9] || r[1], zh: r[1], en: r[2] || "", w: [r[3], r[4]], desc: km ? "ทริปวันเดียว" : sc === "v" ? "มุมถ่ายรูป" : sb[1], pw: 1, ps: 1 };
      if (r[9]) { s.th = 1; if (r[10]) s.tr = 1; }
      if (km) s.day = km;
      if (ph) s.ph = ph; a.push(s);
    });
  });
}
const PH_URL = f => "https://commons.wikimedia.org/wiki/Special:FilePath/" + f + "?width=480";
const PH_PAGE = f => "https://commons.wikimedia.org/wiki/File:" + f;
/* การ์ดรูปตัวอย่าง: มีผู้ถ่ายครบ = โชว์รูป+เครดิต · ไม่มีผู้ถ่าย = ไม่โชว์รูป ใส่ลิงก์หน้าไฟล์แทน */
/* ผู้ถ่ายต้องเป็นชื่อ: ว่าง/ยาวเกิน 60/ขึ้นบรรทัดใหม่/เป็น URL/อีเมล = ไม่ชัด → ไม่โชว์รูป */
const phNameOk = a => !!a && a.length <= 60 && !/[\n<>@]|https?:|www\./i.test(a);
function phCardHTML(s) {
  const p = s && s.ph; if (!p) return "";
  const lnk = `<a href="${esc(PH_PAGE(p.f))}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
  if (!phNameOk(p.a)) return `<div class="pz-card"><small class="pz-cr">📷 <span>ไม่ระบุผู้ถ่าย (ไม่แสดงรูป)</span> · ${lnk}</small></div>`;
  return `<div class="pz-card"><div class="pz-img"><img src="${esc(PH_URL(p.f))}" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="480" height="270" alt=""></div><small class="pz-note"><span>รูปอาจเป็นบรรยากาศรอบจุด ไม่ใช่มุมเป๊ะ</span></small><small class="pz-cr">📷 ${esc(p.a)} · ${esc(p.l)} · ${lnk}</small></div>`;
}
/* รูปโหลดไม่ได้/ออฟไลน์ → แทนด้วยไอคอน (error ไม่ลอยขึ้น จึงดักตอน capture) */
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("error", e => {
  const t = e.target; if (!t || t.tagName !== "IMG" || !t.closest || !t.closest(".pz-img")) return;
  const b = t.parentNode; b.classList.add("pz-fail"); b.setAttribute("aria-hidden", "true"); b.textContent = "📸";
}, true);
function loadCnSpots(city) {
  if (!CN_SPOT_CITIES.includes(city) || CN_LOAD[city] === true) return Promise.resolve();
  if (CN_LOAD[city]) return CN_LOAD[city];
  return CN_LOAD[city] = new Promise(res => {
    const el = document.createElement("script"); el.src = "spots-cn-" + city + ".js";
    el.onload = () => {   // ไฟล์มุมถ่ายรูปของเมืองโหลดต่อท้าย (ถ้าโหลดไม่ได้ก็ใช้ข้อมูลหลักได้ตามปกติ)
      const p = document.createElement("script"); p.src = "spots-cn-photo-" + city + ".js";
      p.onload = p.onerror = () => { CN_LOAD[city] = true; res(); };
      document.head.appendChild(p);
    };
    el.onerror = () => { delete CN_LOAD[city]; res(); };   // ออฟไลน์และยังไม่เคยแคช = ใช้ชุดเดิม ลองใหม่ตอนเปิดครั้งหน้า
    document.head.appendChild(el);
  });
}
const loadAllCn = () => Promise.all(CN_SPOT_CITIES.map(loadCnSpots));
