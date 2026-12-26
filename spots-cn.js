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
  z: ["zoo", "สวนสัตว์", "🐼"], e: ["temple", "วัด/ศาลเจ้า", "⛩️"], y: ["theme_park", "สวนสนุก", "🎢"], v: ["viewpoint", "จุดชมวิว", "🌄"], l: ["gallery", "แกลเลอรี", "🎨"],
  /* v130 เฉิงตูเชิงลึก: ประเภทอาหารเพิ่ม · ร้านชา/ชาไข่มุก · ถนน/ตลาด/ห้าง · เมืองโบราณ */
  vg: ["vegetarian", "มังสวิรัติ", "🥗"], sf: ["seafood", "อาหารทะเล", "🦐"], ck: ["chicken", "ไก่", "🍗"], wn: ["western", "อาหารตะวันตก", "🍕"], as: ["asian_other", "อาหารเอเชียอื่นๆ", "🍱"],
  j: ["tea_house", "ร้านชา", "🍵"], u: ["bubble_tea", "ชาไข่มุก", "🧋"], q: ["old_quarter", "ถนนคนเดิน/ย่านเก่า", "🏮"], x: ["food_street", "ตลาดกลางคืน/ถนนอาหาร", "🌙"],
  o: ["mall", "ห้างสรรพสินค้า", "🏬"], f: ["market", "ตลาด/ของเก่า", "🧺"], ot: ["old_town", "เมืองโบราณ", "🏘️"], mt: ["mountain", "ภูเขา/ธรรมชาติ", "⛰️"]
};
const CN_SUBI = {}, CN_SUBL = {}; Object.values(CN_SUB).forEach(v => { CN_SUBI[v[0]] = v[2]; CN_SUBL[v[0]] = v[1]; });
const CN_TAG = { e: "eat", c: "cafe", s: "see" };
const cnIcon = s => (s && s.sub && CN_SUBI[s.sub]) || (s && TAGI[s.tag]) || "📍";
const CN_DEEP = ["chengdu"];   // เมืองที่มี spots-cn-<เมือง>-deep.js (v130)
const CN_LOAD = {};   // เมือง → true (โหลดแล้ว) | Promise
const cnPending = c => CN_SPOT_CITIES.includes(c) && CN_LOAD[c] !== true;
/* ไฟล์ข้อมูลเรียกฟังก์ชันนี้: ต่อท้าย SUGGEST[เมือง] (ข้ามชื่อจีนที่มีอยู่แล้ว) และฐานของ trending.js (กันถูกล้างตอนซ้อนข้อมูล OTA) */
/* ชื่อที่แสดง: โหมด EN ไม่โชว์ชื่อไทย (ถอดเสียง) ให้ใช้อังกฤษ/จีนแทน; ชื่อที่บันทึกลงทริปยังเป็นชื่อไทย */
function spDisp(s) { return LANG === "en" && s.th ? (s.en || s.zh) : s.name; }
/* ชื่อไทยที่แปลเอง (poi-th.js) ใช้เมื่อข้อมูลเมืองไม่มีชื่อไทย */
const cnTh = (city, zh) => typeof poiTh === "function" ? poiTh(city, zh) : "";
function cnSpots(city, rows) {
  const a = SUGGEST[city] || (SUGGEST[city] = []), have = new Set(a.map(s => s.zh));
  rows.forEach(r => {
    const sb = CN_SUB[r[1]]; if (!sb || have.has(r[2])) return; have.add(r[2]);
    const km = r[6] || 0, s = { tag: CN_TAG[r[0]] || "see", sub: sb[0], name: r[7] || cnTh(city, r[2]) || r[2], zh: r[2], en: r[3] || "", w: [r[4], r[5]], desc: km ? "ทริปวันเดียว" : sb[1] };
    if (km) s.day = km;
    if (r[7]) { s.th = 1; if (r[8]) s.tr = 1; } else if (s.name !== s.zh) s.th = s.tr = 1;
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
      const s = { tag: sc === "c" ? "cafe" : sc === "g" ? "eat" : "see", sub: sb[0], name: r[9] || cnTh(city, r[1]) || r[1], zh: r[1], en: r[2] || "", w: [r[3], r[4]], desc: km ? "ทริปวันเดียว" : sc === "v" ? "มุมถ่ายรูป" : sb[1], pw: 1, ps: 1 };
      if (r[9]) { s.th = 1; if (r[10]) s.tr = 1; } else if (s.name !== s.zh) s.th = s.tr = 1;
      if (km) s.day = km;
      if (ph) s.ph = ph; a.push(s);
    });
  });
}
/* ===== เฉิงตูเชิงลึก (v130): ร้านอาหารแยกมื้อ/ประเภท คาเฟ่ ถนนคนเดิน ตลาดกลางคืน ช้อปปิ้ง =====
   แถว = ดูหัวไฟล์ spots-cn-<เมือง>-deep.js · จุดใหม่ใส่ท้าย SUGGEST (+สำเนาใน TR_BASE กันถูกล้างตอนซ้อนข้อมูล OTA) · แถวติดป้าย (0/1=1) เติม กลุ่ม/มื้อ/รูป ให้ของเดิม
   มื้อ = บิต 1 เช้า 2 กลางวัน 4 เย็น ใส่เฉพาะร้านที่ OSM ระบุเวลาเปิด · 0 = ไม่ระบุมื้อ (ไม่เดา) */
const CN_DTAG = { e: "eat", c: "cafe", h: "shop", s: "see" };
function cnDeep(city, rows) {
  const lists = [SUGGEST[city] || (SUGGEST[city] = [])]; if (typeof TR_BASE !== "undefined" && TR_BASE[city]) lists.push(TR_BASE[city]);
  const have = new Set(lists[0].map(s => s.zh));
  rows.forEach(r => {
    const ph = r[12] ? { f: r[12], a: r[13] || "", l: r[14] || "" } : null;
    if (r[0] === 1) { lists.forEach(a => { const ex = a.find(s => s.zh === r[3]); if (!ex) return; if (r[8]) ex.wk = r[8]; if (r[7] && !ex.ml) ex.ml = r[7]; if (ph && !ex.ph) ex.ph = ph; if (r[15]) ex.pw = 1; }); return; }
    if (have.has(r[3])) return; have.add(r[3]);
    const sb = CN_SUB[r[2]] || CN_SUB.g, s = { tag: CN_DTAG[r[1]] || "see", sub: sb[0], name: r[10] || cnTh(city, r[3]) || r[3], zh: r[3], en: r[4] || "", w: [r[5], r[6]], desc: sb[1] };
    if (r[1] === "e" || r[1] === "c") s.ml = r[7] || 0;
    if (r[8]) s.wk = r[8]; if (r[9]) s.hr = r[9];
    if (r[10]) { s.th = 1; if (r[11]) s.tr = 1; } else if (s.name !== s.zh) s.th = s.tr = 1;
    if (ph) s.ph = ph; if (r[15]) s.pw = 1;
    lists.forEach((a, k) => a.push(k ? Object.assign({}, s) : s));
  });
}
/* มื้อที่ร้านเปิด (จาก OSM opening_hours) แสดงเป็นป้ายเล็ก · ไม่มีข้อมูลมื้อ = ไม่แสดงอะไร */
const mealTagsHTML = m => `<span class="sg-ml">${m & 1 ? `<span class="sg-mt">🌅 <span>มื้อเช้า</span></span>` : ""}${m & 2 ? `<span class="sg-mt">☀️ <span>มื้อกลางวัน</span></span>` : ""}${m & 4 ? `<span class="sg-mt">🌙 <span>มื้อเย็น</span></span>` : ""}</span>`;
/* ===== ทริปนอกเมืองเฉิงตู (v130): เติมข้อมูลทริปให้จุดเดิม (s.dt, ไม่ย้ายออกจากหมวดเดิม) หรือเพิ่มจุดใหม่ (s.day = กม.) · ข้อความยาวเป็นอังกฤษตามแหล่งข้อมูล ไม่แปลเดาราคา ===== */
const CN_TRIPS = ["chengdu"], CN_NEARBY = ["chengdu"];
function cnTrips(city, rows) {
  const lists = [SUGGEST[city] || (SUGGEST[city] = [])]; if (typeof TR_BASE !== "undefined" && TR_BASE[city]) lists.push(TR_BASE[city]);
  rows.forEach(r => {
    const ph = r.ph ? { f: r.ph[0], a: r.ph[1], l: r.ph[2] } : null;
    const ex0 = lists[0].find(s => s.zh === r.z);
    lists.forEach((a, k) => {
      let s = a.find(x => x.zh === r.z);
      if (s) { s.dt = { st: r.st, d: r }; if (!s.w && !s.ll) s.w = r.w; if (ph && !s.ph) s.ph = ph; return; }   // จุดเดิมที่ไม่มีพิกัด: ใช้พิกัด Wikidata/OSM ของไฟล์ทริป (ไม่เดา)
      if (ex0) return;
      const sb = CN_SUB[r.sub] || CN_SUB.a;
      s = { tag: "see", sub: sb[0], name: r.th || cnTh(city, r.z) || r.z, zh: r.z, en: r.e || "", w: r.w, desc: sb[1], day: Math.max(1, Math.round(r.km)), dt: { st: r.st, d: r } };
      if (r.th) { s.th = 1; if (r.tr) s.tr = 1; } else if (s.name !== s.zh) s.th = s.tr = 1;
      if (ph) s.ph = ph;
      a.push(s);
    });
  });
}
/* ที่เที่ยวใกล้ฐานทริป (v130): แถวของไฟล์ nearby ผูกกับฐานทริป (s.nb) ไม่เข้ารายการหลัก · ชื่อไทยมีเฉพาะที่ถอดเสียงระดับ medium · ระยะ = เส้นตรงจากฐาน */
function cnNearby(city, rows) {
  [SUGGEST[city], typeof TR_BASE !== "undefined" ? TR_BASE[city] : null].forEach(a => {
    if (!a) return; a.forEach(s => { if (s.dt) s.nb = []; });
    rows.forEach(r => { const b = a.find(x => x.zh === r.p && x.dt); if (b) b.nb.push(r); });
  });
}
const NB_CAT = { temple: ["🛕", "วัด/ศาลเจ้า"], heritage: ["🏛️", "โบราณสถาน/แหล่งมรดก"], architecture: ["🌉", "สะพาน/เจดีย์/หอ"], mountain: ["⛰️", "ยอดเขา"], lake: ["🏞️", "ทะเลสาบ"], town: ["🏘️", "เมืองท่องเที่ยว"], nature: ["🌲", "อุทยาน/เขตอนุรักษ์"], museum: ["🖼️", "พิพิธภัณฑ์"], oldtown: ["🏮", "เมืองเก่า/หมู่บ้าน"], waterfall: ["💧", "น้ำตก"] };
const TR_NA = () => `<span class="tr-na">ยังไม่มีข้อมูลยืนยัน</span>`;
const trTxt = v => v ? `<span lang="en">${esc(v)}</span>` : TR_NA();
const TR_STL = { y: ["🌤️", "ไปเช้าเย็นกลับ"], p: ["⏳", "ไปได้แต่นาน"], o: ["🛏️", "ควรค้างคืน"] };
const tripBadgeHTML = s => { const b = TR_STL[s.dt.st]; return b ? `<span class="pz-badge">${b[0]} <span>${b[1]}</span></span>` : ""; };
const tripSumHTML = s => { const d = s.dt.d; return `<span class="tr-sum">🚌 <span>ห่างเฉิงตู</span> ~${Math.round(d.km)} km · ${esc(LANG === "en" ? d.tm[1] : d.tm[0])}</span>`; };
const tripWarnHTML = () => `<p class="sg-nt tr-warn">⚠️ <span>ราคาและตารางเวลาบางส่วนมาจากแหล่งเก่า (บางรายการปี 2005-2021) และเปลี่ยนได้ ตรวจกับต้นทางก่อนเดินทางทุกครั้ง</span> <span>รายละเอียดทริปเป็นภาษาอังกฤษตามแหล่งข้อมูล ไม่แปลเดาราคา</span></p>`;
const TR_LINK = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
function nbHTML(s, i, done) {
  if (!s.nb || !s.nb.length) return "";
  const li = s.nb.slice(0, 40).map((n, k) => {
    const ct = NB_CAT[n.ct] || ["📍", "สถานที่"], nm = LANG === "en" ? (n.e || n.z) : (n.th || n.z), has = done && done(n.z);
    const sec = [nm !== n.z ? esc(n.z) : "", LANG !== "en" && n.e && n.e !== nm ? esc(n.e) : "", n.th && LANG !== "en" ? "<span>ถอดเสียง</span>" : ""].filter(Boolean).join(" · ");
    const ph = n.ph ? `<div class="pz-img nb-img"><img src="${esc(PH_URL(n.ph[0]))}" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="480" height="270" alt=""></div>` : "";
    const cr = n.ph ? `<small class="pz-cr">📷 ${esc(n.ph[1])} · ${esc(n.ph[2])} · <a href="${esc(PH_PAGE(n.ph[0]))}" target="_blank" rel="noopener">Wikimedia Commons</a></small>` : "";
    const lk = [n.wp ? TR_LINK(n.wp, "Wikipedia") : "", n.wd ? TR_LINK(n.wd, "Wikidata") : ""].filter(Boolean).join(" · ");
    return `<li class="nb-i">${ph}<div class="nb-t"><b>${esc(nm)}</b>${sec ? `<span class="sg-z">${sec}</span>` : ""}<span class="sg-d">${ct[0]} <span>${ct[1]}</span> · ~${n.kb} km <span>จากจุดหลักของทริป</span></span>${n.nt ? `<span class="sg-d" lang="en">${esc(n.nt)}</span>` : ""}<span class="sg-d"><span>ค่าเข้า ฤดู และรถต่อ:</span> ${TR_NA()}</span>${lk ? `<span class="sg-d">${lk}</span>` : ""}${cr}</div>${has ? '<span class="sg-ok">✓</span>' : `<button class="sg-add" type="button" data-sgnb="${i}:${k}" aria-label="เพิ่ม ${esc(nm)}">+</button>`}</li>`;
  }).join("");
  return `<div class="tr-r nb-box"><b>🗺️ <span>ที่เที่ยวใกล้เคียง</span> (${s.nb.length})</b><p class="sg-nt"><span>ระยะวัดเป็นเส้นตรงจากจุดหลักของทริป ไม่ใช่ระยะขับรถ พิกัดจาก Wikidata</span></p><ul class="nb-l">${li}</ul></div>`;
}
function tripDetHTML(s, i, done) {
  const d = s.dt.d, row = (ic, lb, v) => `<div class="tr-r"><b>${ic} <span>${lb}</span></b> ${v}</div>`;
  const tp = d.tp && d.tp.length ? `<ul class="tr-l">${d.tp.map(x => `<li><span lang="en">${esc(x[0])}: ${esc(x[1])} → ${esc(x[2])} · ${x[3] ? esc(x[3]) : "?"} · </span>${x[4] ? `<span lang="en">${esc(x[4])}</span>` : TR_NA()}</li>`).join("")}</ul>` : TR_NA();
  const links = [d.bu ? TR_LINK(d.bu, "<span>จอง/ซื้อตั๋ว (เว็บทางการ)</span>") : "", d.iu ? TR_LINK(d.iu, "<span>เว็บทางการ</span>") : "", d.sr ? TR_LINK(d.sr, "<span>แหล่งข้อมูล</span>") : ""].filter(Boolean).join(" · ");
  const charter = d.km >= 20 ? `<div class="tr-ch"><b>🚗 <span>จองรถเหมา/ทัวร์ไปเที่ยว</span></b>
      <p><span>รถเหมาพร้อมคนขับจากเฉิงตูราว ¥300-900 ต่อวัน (ตัวเลขจากแหล่งข้อมูล ไม่ใช่ราคาเสนอจริง) โรงแรมหลายแห่งจัดให้ได้</span></p>${d.ch ? `<p lang="en">${esc(d.ch)}</p>` : ""}
      <ul class="tr-l"><li><span>ใช้เอเจนซี่ทัวร์หรือรถของโรงแรมที่มีใบอนุญาต รถส่วนตัวที่รับจ้างโดยไม่มีใบอนุญาตท่องเที่ยวไม่ถูกกฎหมายในจีน</span></li><li><span>ถามให้ชัดว่าราคารวมน้ำมัน ค่าทางด่วน ที่จอดรถ และค่าอาหารที่พักของคนขับหรือไม่</span></li><li><span>ถนนภูเขาอาจปิดเพราะฝนหรือหิมะ เผื่อวันสำรองไว้หนึ่งวัน</span></li><li><span>พกพาสปอร์ตไปด้วย</span></li><li><span>มินิแอป HiPanda ไม่รับเบอร์โทรต่างประเทศ จ่ายเงินสดให้คนขับ</span></li></ul></div>` : "";
  return `<details class="tr-det"${typeof sgOpenDet !== "undefined" && sgOpenDet === i && i !== undefined ? " open" : ""}><summary><span>รายละเอียดทริป</span></summary>
    ${s.dt.d.old ? `<p class="tr-old">⚠️ <span>รายการนี้มีราคาหรือตารางจากแหล่งเก่า ตรวจก่อนเดินทาง</span></p>` : ""}
    ${row("⏱️", "เวลาเดินทาง", esc(LANG === "en" ? d.tm[1] : d.tm[0]))}
    ${row("🚆", "การเดินทาง (มีแหล่งอ้างอิง)", tp)}
    ${row("🎫", "ค่าตั๋ว", trTxt(d.tk))}
    ${row("🕒", "เวลาเปิด", trTxt(d.hr))}
    ${row("🌿", "ฤดูกาลที่เหมาะ", trTxt(d.se))}
    ${row("⚠️", "ข้อจำกัดตามฤดู/ถนน", trTxt(d.sn))}
    ${row("📝", "การจอง", trTxt(d.bn))}
    ${row("📸", "จุดถ่ายรูป", trTxt(d.ps))}
    ${s.ph && typeof phCardHTML === "function" ? phCardHTML(s) : ""}
    ${row("🔗", "ลิงก์", links || TR_NA())}
    ${nbHTML(s, i, done)}
    ${charter}</details>`;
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
/* คนไทยฮิต (ตามบทความ) v130: ไฟล์ spots-th-trending.js เก็บแถวทุกประเทศ · แสดงเฉพาะเมืองในแอปที่เปิดอยู่ · ติดป้ายที่จุดเดิม (ชื่อจีนตรงกัน) ไม่สร้างซ้ำ · ไม่ใช่ยอด TikTok ไม่มียอดวิว */
const TT_D = { S: {}, R: [] }, TT_NOTE = {}, TK_D = { D: "", R: [] }, RN_D = { c: "", D: "", S: {}, R: [] }; let TT_LOAD = null, RN_LOAD = null;
/* INVARIANT ของ cnTrendApply (tt/tk/rn/ttGen) — แก้โค้ดส่วนนี้ต้องรักษาครบทุกข้อ:
   1 ไม่ซ้ำ: rn ผูกแหล่งเดียวกันได้ครั้งเดียวต่อจุด (เทียบ object เดียวกัน / sr / url กับรายการที่มีอยู่ทั้งหมด ไม่ว่าใครเป็นเจ้าของ) · ซ้ำ = ไม่ append และไม่อ้างเป็นของตัวเอง
   2 ไม่ลบของคนอื่น: ล้างเฉพาะ entry ที่ตัวเองผูกกับ *จุดนั้น* (TT_OWN: WeakMap จุด → รายการที่ผูก · ไม่ใช้ identity ของแถวข้อมูลข้ามจุด) · ttGen = จุดที่ตัวเองสร้าง ลบทิ้งทั้งจุดได้
   3 ไม่ทับ: tt/tk ที่มีอยู่แล้วไม่เขียนทับ · rn ไม่ mutate array เดิม (concat เป็น array ใหม่)
   4 คืนรูปเดิม: rn ที่ไม่ใช่ลิสต์ห่อเป็นลิสต์แล้วจด was · ล้างแล้วคืนค่าเดี่ยวเดิม · ลิสต์ว่างเอาคีย์ออก
   5 idempotent: ล้าง (ttUnbind + ลบ ttGen) ก่อนสร้างใหม่ทุกครั้ง · เรียกซ้ำ/พร้อมกัน/สลับเมืองได้ผลเท่าเดิม ไม่เหลือ own record */
const TT_OWN = new WeakMap();
const ttOwn = s => TT_OWN.get(s) || (TT_OWN.set(s, { tt: null, tk: null, rn: new Set(), was: false }), TT_OWN.get(s));
const rnUrl = z => typeof z === "string" ? z : z && typeof z === "object" ? (z.url || z.href || (z.sr !== undefined && RN_D.S[z.sr] ? RN_D.S[z.sr][1] : "")) : "";
const rnSame = (z, r) => z === r || (!!z && typeof z === "object" && z.sr !== undefined && z.sr === r.sr) || (!!rnUrl(z) && rnUrl(z) === rnUrl(r));
function rnBind(x, r) {
  const q = Array.isArray(x.rn) ? x.rn : x.rn === undefined ? [] : [x.rn];
  if (q.some(z => rnSame(z, r))) return;   /* ซ้ำกับของที่มีอยู่ (ของใครก็ตาม) = ไม่ผูก ไม่เป็นเจ้าของ */
  const o = ttOwn(x); if (x.rn !== undefined && !Array.isArray(x.rn)) o.was = true;
  x.rn = q.concat([r]); o.rn.add(r);
}
function ttUnbind(a) {
  a.forEach(s => {
    const o = TT_OWN.get(s); if (!o) return; TT_OWN.delete(s);
    if (o.tt && s.tt === o.tt) delete s.tt;
    if (o.tk && s.tk === o.tk) delete s.tk;
    if (o.rn.size && Array.isArray(s.rn)) { const q = s.rn.filter(z => !o.rn.has(z)); if (!q.length) delete s.rn; else s.rn = o.was && q.length === 1 ? q[0] : q; }
  });
}
function cnTrend(d) { Object.assign(TT_D.S, d.S || {}); TT_D.R.push(...(d.R || [])); }
function cnTiktok(d) { if (d.D) TK_D.D = d.D; TK_D.R.push(...(d.R || [])); }
function cnRednote(d) { RN_D.c = d.c || RN_D.c; if (d.D) RN_D.D = d.D; Object.assign(RN_D.S, d.S || {}); RN_D.R.push(...(d.R || [])); }
const ttOk = r => r && typeof r.c === "string" && (typeof cityShown !== "function" || cityShown(r.c));
function cnTrendApply(city) {
  const lists = [SUGGEST[city], typeof TR_BASE !== "undefined" ? TR_BASE[city] : null].filter(Boolean); if (!lists.length) return;
  /* idempotent: ล้างของที่ apply รอบก่อนสร้างไว้ (ttGen) และป้ายเดิมทั้งหมด แล้วสร้างใหม่จากข้อมูล → เรียกซ้ำกี่ครั้งผลเท่าเดิม */
  delete TT_NOTE[city]; lists.forEach(a => { for (let i = a.length - 1; i >= 0; i--) if (a[i].ttGen) a.splice(i, 1); ttUnbind(a); });
  TT_D.R.filter(r => ttOk(r) && r.c === city).forEach(r => {
    if (r.k === "c") { TT_NOTE[city] = r; return; }
    let hit = false; const zs = r.m || [r.z];
    lists.forEach(a => { const s = a.find(x => zs.includes(x.zh)); if (s) { if (!s.tt) { s.tt = r; ttOwn(s).tt = r; } hit = true; } });
    if (!hit && Array.isArray(r.w)) lists.forEach(a => a.push({ tag: "see", sub: "attraction", name: r.z, zh: r.z, en: r.e || "", w: r.w, desc: "จุดท่องเที่ยว", tt: r, ttGen: 1 }));   // ไม่ตรงจุดเดิม + มีพิกัด Wikidata = จุดใหม่ (ชื่อไทยถอดเสียงไม่แสดง) · ไม่มีพิกัด = ไม่เพิ่ม (ไม่เดา)
  });
  /* TikTok สาธารณะ: ติดป้ายที่จุดเดิมถ้าชื่อจีนตรงกัน (ป้ายรวมกันในจุดเดียว) · ไม่ตรง = จุดใหม่ (มีพิกัด = ขึ้นแผนที่ · ไม่มี = อยู่ในรายการอย่างเดียว) */
  TK_D.R.filter(r => ttOk(r) && r.c === city).forEach(r => {
    let hit = false; const zs = r.m || [r.z];
    lists.forEach(a => { const s = a.find(x => zs.includes(x.zh)); if (s) { if (!s.tk) { s.tk = r; ttOwn(s).tk = r; } hit = true; } });
    if (!hit && !r.m) lists.forEach(a => { const o = { tag: "see", sub: "attraction", name: cnTh(city, r.z) || r.z, zh: r.z, en: r.e || "", desc: "จุดท่องเที่ยว", tk: r, ttGen: 1 }; if (o.name !== o.zh) o.th = o.tr = 1; if (Array.isArray(r.w)) o.w = r.w; a.push(o); });
  });
  /* ชื่อสถานที่จากบทความสาธารณะ (ชื่อ + ที่ตั้งธรรมดา ไม่มีป้าย): ตรงจุดเดิม (ชื่อจีนเท่ากัน หรือ m) = ไม่แตะ ไม่สร้างซ้ำ · ไม่ตรง = จุดใหม่ติด ttGen (ล้างและสร้างใหม่ทุกครั้งเหมือนข้างบน) · มีพิกัด = ขึ้นแผนที่ · ไม่มี = รายการอย่างเดียว */
  if (RN_D.c === city && ttOk(RN_D)) RN_D.R.forEach(r => {
    const zs = (r.m || []).concat(r.z); let hit = false;
    lists.forEach(a => { const x = a.find(y => zs.includes(y.zh)); if (!x) return; hit = true; rnBind(x, r); });   // ตรงจุดเดิม: ผูกแหล่งเป็นรายการ (ไม่แตะชื่อ/พิกัด/ป้ายเดิม · ไม่ผูกซ้ำแหล่งเดียวกัน)
    if (hit) return;
    const k = RN_K[r.k]; if (!k) return;
    lists.forEach(a => { const o = { tag: k[0], sub: k[1], name: r.th || cnTh(city, r.z) || r.z, zh: r.z, en: r.e || "", desc: k[2], rn: [r], ttGen: 1 }; if (o.name !== o.zh) { o.th = 1; o.tr = 1; } if (r.a) o.ar = r.a; if (r.k === "p") { o.pw = 1; o.ps = 1; } if (Array.isArray(r.w)) o.w = r.w; a.push(o); });
  });
}
const RN_K = { s: ["see", "attraction", "จุดท่องเที่ยว"], p: ["see", "viewpoint", "มุมถ่ายรูป"], c: ["cafe", "cafe", "คาเฟ่"], e: ["eat", "restaurant_general", "ร้านอาหาร"] };
const rnDetHTML = s => { const xs = (Array.isArray(s.rn) ? s.rn : []).map(r => RN_D.S[r.sr]).filter(x => x && /^https:\/\//.test(x[1])); return xs.length ? `<details class="tr-det rn-det"><summary><span>แหล่งข้อมูล</span></summary><div class="tr-r"><p class="tt-sr">📰 <span>แหล่งที่มา:</span><br>${xs.map(x => `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a> · ${esc(x[2])}`).join("<br>")}</p><p class="tt-sr">📅 <span>เปิดดูเมื่อ:</span> ${esc(RN_D.D)}</p><p class="tt-sr">🎫 <span>ค่าเข้า เวลาเปิด ราคา:</span> ${TR_NA()}</p></div></details>` : ""; };
function loadTrendFile() {
  if (TT_LOAD) return TT_LOAD;
  return TT_LOAD = new Promise(res => { const el = document.createElement("script"); el.src = "spots-th-trending.js"; el.onload = () => res(); el.onerror = () => { TT_LOAD = null; res(); }; document.head.appendChild(el); });
}
const ttDate = d => d;
const tkTag = u => { try { return "#" + decodeURIComponent(u.split("/tag/")[1] || ""); } catch (e) { return ""; } };
const tkLinks = r => (r.u || []).filter(u => /^https:\/\/www\.tiktok\.com\/tag\//.test(u)).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(tkTag(u))}</a>`).join(" · ");
const tkBadgeHTML = s => s.tk ? `<span class="pz-badge tk-b">🎵 <span>มีคนพูดถึงในแท็ก TikTok ไทย</span></span>` : "";
const tkDetHTML = s => s.tk ? `<details class="tr-det tk-det"><summary><span>มีคนพูดถึงในแท็ก TikTok ไทย</span></summary><div class="tr-r"><p class="tt-sr">🎵 <span>แท็กที่เห็นชื่อนี้:</span><br>${tkLinks(s.tk)}</p><p class="tt-sr">📅 <span>เปิดดูเมื่อ:</span> ${esc(TK_D.D)}</p><p class="sg-nt"><span>จดชื่อจากหน้าแท็กสาธารณะที่เปิดได้โดยไม่ล็อกอิน ไม่ใช่ยอดวิว ไม่ใช่อันดับหรือความนิยม</span></p></div></details>` : "";
const ttSrc = r => (r.sr || []).map(id => TT_D.S[id]).filter(x => x && /^https:\/\//.test(x[1])).map(x => `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a> · ${esc(ttDate(x[2]))}`).join("<br>");
const ttBody = r => `<p class="tt-rs">${esc(LANG === "en" && r.re ? r.re : r.rs)}</p><p class="tt-ev">📊 <span>ตัวเลขที่แหล่งอ้างเอง:</span> ${r.ev ? esc(LANG === "en" && r.ee ? r.ee : r.ev) : TR_NA()}</p><p class="tt-sr">📰 <span>แหล่งที่มา:</span><br>${ttSrc(r)}</p><p class="sg-nt"><span>ฮิตตามบทความและข่าวสาธารณะ ไม่ใช่ยอดวิวหรืออันดับจากโซเชียลมีเดีย</span></p>`;
const ttBadgeHTML = s => s.tt ? `<span class="pz-badge tt-b">🔥 <span>คนไทยฮิต (ตามบทความ)</span></span>` : "";
const ttDetHTML = s => s.tt ? `<details class="tr-det tt-det"><summary><span>ทำไมคนไทยฮิต (ตามบทความ)</span></summary><div class="tr-r">${ttBody(s.tt)}</div></details>` : "";
const ttNoteHTML = c => TT_NOTE[c] ? `<div class="tr-r tt-note"><b>🔥 <span>เมืองนี้คนไทยฮิต (ตามบทความ)</span></b>${ttBody(TT_NOTE[c])}</div>` : "";
function loadRnFile() {
  if (RN_LOAD) return RN_LOAD;
  return RN_LOAD = new Promise(res => { const el = document.createElement("script"); el.src = "spots-th-rednote.js"; el.onload = () => res(); el.onerror = () => { RN_LOAD = null; res(); }; document.head.appendChild(el); });
}
function loadCnSpots(city) { return cnLoadCity(city).then(() => Promise.all([loadTrendFile(), city === "chengdu" ? loadRnFile() : null])).then(() => cnTrendApply(city)); }
function cnLoadCity(city) {
  if (!CN_SPOT_CITIES.includes(city) || CN_LOAD[city] === true) return Promise.resolve();
  if (CN_LOAD[city]) return CN_LOAD[city];
  return CN_LOAD[city] = new Promise(res => {
    const el = document.createElement("script"); el.src = "spots-cn-" + city + ".js";
    el.onload = () => {   // ไฟล์มุมถ่ายรูปของเมืองโหลดต่อท้าย (ถ้าโหลดไม่ได้ก็ใช้ข้อมูลหลักได้ตามปกติ)
      const p = document.createElement("script"); p.src = "spots-cn-photo-" + city + ".js";
      p.onload = p.onerror = () => {
        if (!CN_DEEP.includes(city)) { CN_LOAD[city] = true; return res(); }   // v130: เมืองที่มีข้อมูลเชิงลึก (เฉิงตู) โหลดต่อท้าย · โหลดไม่ได้ก็ใช้ข้อมูลหลักได้ตามปกติ
        const d = document.createElement("script"); d.src = "spots-cn-" + city + "-deep.js";
        d.onload = d.onerror = () => {
          if (!CN_TRIPS.includes(city)) { CN_LOAD[city] = true; return res(); }   // ทริปนอกเมืองโหลดต่อท้ายอีกไฟล์ (ไม่ได้ก็ใช้ข้อมูลอื่นได้)
          const t = document.createElement("script"); t.src = "spots-cn-" + city + "-trips.js";
          t.onload = t.onerror = () => {
            if (!CN_NEARBY.includes(city)) { CN_LOAD[city] = true; return res(); }   // ที่เที่ยวใกล้ฐานทริปโหลดต่อท้ายอีกไฟล์ (ไม่ได้ก็ใช้ข้อมูลอื่นได้)
            const n = document.createElement("script"); n.src = "spots-cn-" + city + "-nearby.js";
            n.onload = n.onerror = () => { CN_LOAD[city] = true; res(); };
            document.head.appendChild(n);
          };
          document.head.appendChild(t);
        };
        document.head.appendChild(d);
      };
      document.head.appendChild(p);
    };
    el.onerror = () => { delete CN_LOAD[city]; res(); };   // ออฟไลน์และยังไม่เคยแคช = ใช้ชุดเดิม ลองใหม่ตอนเปิดครั้งหน้า
    document.head.appendChild(el);
  });
}
const loadAllCn = () => Promise.all(CN_SPOT_CITIES.map(loadCnSpots));
