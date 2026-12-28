/* ===== ที่เที่ยวใกล้ๆ จุดที่ปักไว้ (ทำงานออฟไลน์) =====
   แหล่งข้อมูล: SUGGEST (ที่เที่ยวแนะนำที่คัดไว้ ⭐) + POI จาก OpenStreetMap (poi.js) */
const POI_KIND = {
  museum: ["🏛️", "พิพิธภัณฑ์", "see"], gallery: ["🖼️", "แกลเลอรี", "see"], viewpoint: ["🌄", "จุดชมวิว", "see"],
  zoo: ["🐼", "สวนสัตว์", "see"], theme_park: ["🎢", "สวนสนุก", "see"], aquarium: ["🐠", "อควาเรียม", "see"],
  temple: ["🛕", "วัด", "see"], taoist: ["⛩️", "ศาลเจ้าเต๋า", "see"], church: ["⛪", "โบสถ์", "see"], mosque: ["🕌", "มัสยิด", "see"],
  confucian: ["🏯", "ศาลขงจื๊อ", "see"], worship: ["🛕", "ศาสนสถาน", "see"], mall: ["🛍️", "ห้าง", "shop"], market: ["🧺", "ตลาด", "shop"],
  park: ["🌳", "สวน", "see"], street: ["🚶", "ถนนคนเดิน", "shop"], historic: ["🏯", "โบราณสถาน", "see"], attraction: ["📍", "ที่เที่ยว", "see"],
  place: ["📌", "ย่าน/ถนน/สถานี", "see"]   // poi-more.js: ใช้หาจากชื่ออย่างเดียว ไม่ขึ้นในรายการใกล้เคียง
};
/* ลิงก์ดูรีวิว (ค้นด้วยชื่อจีน เปิดเว็บ/แอปของเขาเอง ไม่ได้ดึงข้อมูลมาเก็บ) */
const tripcomUrl = zh => "https://www.trip.com/global-search/searchlist/search?keyword=" + encodeURIComponent(zh);
const xhsUrl = zh => "https://www.xiaohongshu.com/search_result?keyword=" + encodeURIComponent(zh);
/* ปุ่มรีวิวในรายการ ใกล้ๆ/ค้นหา: Trip.com เฉพาะที่พัก (ไอคอน 🏨) ที่เที่ยว/ร้านอาหาร/คาเฟ่/ช้อปใช้ 小红书 */
const isStayItem = x => !!x && x.icon === "🏨";
const reviewLinkHTML = (x, stayLabel) => isStayItem(x)
  ? `<a class="rw-lk" href="${esc(tripcomUrl(x.zh))}" target="_blank" rel="noopener">${stayLabel}</a>`
  : `<a class="rw-lk" href="${esc(xhsUrl(x.zh))}" target="_blank" rel="noopener">📕 รีวิว 小红书</a>`;

/* ชื่ออังกฤษของสถานที่ในแผน: ที่บันทึกไว้ หรือหาจากชื่อจีนในที่เที่ยวแนะนำ/OSM (ชื่ออังกฤษ หรือพินอิน) */
let EN_BY_ZH = null;
function enOf(p) {
  if (!p) return "";
  if (p.en) return p.en;
  if (!EN_BY_ZH) {
    EN_BY_ZH = {};
    if (typeof POI !== "undefined") Object.values(POI).forEach(l => l.forEach(r => { const e = r[3] || r[7]; if (e && !EN_BY_ZH[r[2]]) EN_BY_ZH[r[2]] = e; }));
    Object.values(SUGGEST).forEach(l => l.forEach(s => { if (s.en) EN_BY_ZH[s.zh] = s.en; }));
  }
  return EN_BY_ZH[p.zh] || "";
}
/* ชื่ออังกฤษสำหรับคัดลอก: enOf หรือชื่อที่แสดงถ้าเป็นภาษาอังกฤษอยู่แล้ว */
function enName(p) { const n = String(p.name || "").split(" · ")[0]; return enOf(p) || (/^[\x20-\x7E]+$/.test(n) ? n : ""); }
/* รูปจริงของสถานที่ (Wikimedia Commons) แทนไอคอน: แตะรูป = เปิดหน้าไฟล์ (ผู้ถ่าย/สัญญาอนุญาต)
   ถ้าโหลดรูปไม่ได้ (ออฟไลน์/ถูกบล็อกในจีน) กลับเป็นไอคอนเดิม */
function placeThumb(zh, icon) {
  const sx = typeof sxImg === "function" && sxImg(zh);   // v117: รูปที่ย่อเก็บในแอป (ใช้ได้ในจีน)
  if (sx) return `<a class="sg-ph" data-icon="${esc(icon)}" href="${esc(sx.page)}" target="_blank" rel="noopener" aria-label="ดูรูปเต็มและผู้ถ่าย"><img class="ph-img" loading="lazy" alt="" src="img/spots/${esc(sx.file)}"></a>`;
  const f = typeof PLACE_IMG !== "undefined" && PLACE_IMG[zh];
  if (!f) return `<span class="sg-i">${icon}</span>`;
  const enc = encodeURIComponent(f.replace(/ /g, "_"));
  return `<a class="sg-ph" data-icon="${esc(icon)}" href="https://commons.wikimedia.org/wiki/File:${enc}" target="_blank" rel="noopener" aria-label="ดูรูปเต็มและผู้ถ่าย"><img class="ph-img" loading="lazy" alt="" src="https://commons.wikimedia.org/wiki/Special:FilePath/${enc}?width=160"></a>`;
}
document.addEventListener("error", e => { const t = e.target; if (t && t.classList && t.classList.contains("ph-img")) t.closest(".sg-ph").classList.add("ph-fail"); }, true);
/* ไอคอนร้านตามประเภทอาหาร */
function foodIcon(zh, cu, type) {
  const s = (zh || "") + " " + (cu || "");
  const R = [[/奶茶|茶饮|喜茶|奈雪|蜜雪|茶百道|霸王茶姬|bubble_tea/, "🧋"], [/咖啡|星巴克|瑞幸|coffee/, "☕"], [/茶馆|茶楼|茶社|\btea\b/, "🍵"], [/甜品|蛋糕|面包|烘焙|糖水|dessert|cake|bakery|ice_cream/, "🍰"],
    [/火锅|冒菜|hot_?pot/, "🍲"], [/串串|麻辣烫|钵钵鸡/, "🍢"], [/烧烤|烤肉|烤串|barbecue|bbq/, "🍖"], [/烤鸭|duck/, "🦆"], [/饺子|抄手|馄饨|包子|点心|小笼|生煎|dumpling|dim_sum/, "🥟"],
    [/面|粉|noodle|ramen/, "🍜"], [/寿司|日料|日本|sushi|japanese/, "🍣"], [/披萨|必胜客|pizza/, "🍕"], [/麦当劳|肯德基|汉堡|德克士|burger|chicken/, "🍔"], [/粥|congee/, "🥣"]];
  const m = R.find(([re]) => re.test(s));
  return m ? m[1] : type === "c" ? "☕" : type === "f" ? "🍔" : "🍽️";
}
const walkMin = d => Math.max(1, Math.round(d * 1.3 / 4.5 * 60));
const fmtDist = d => d < 1 ? Math.round(d * 100) * 10 + " ม." : d.toFixed(1) + " กม.";
function cityAt(ll) { const w = GEO.toWgs(ll, countryOfLL(ll)); return Object.keys(CITIES).find(k => inBBox(w, CITIES[k].bbox)) || null; }

/* v125: ints = ความสนใจของสมาชิก (ว่าง = ไม่ใช่สมาชิก/ไม่ได้เลือก → เรียงเหมือนเดิมทุกประการ) · food = แถวจาก food/<เมือง>.json ที่โหลดแล้ว (หรือ null) */
const nbAngle = zh => { const e = typeof sxFind === "function" ? sxFind(zh) : null; return !!(e && e.angle); };
function nearbyList(ll, R, ints, food) {
  ints = intClean(ints || []);
  const city = cityAt(ll); if (!city) return { city: null, list: [] };
  const out = [], seen = new Set();
  (typeof SUGGEST !== "undefined" && SUGGEST[city] || []).forEach(s => {
    const p = suggestLL(s); seen.add(s.zh); if (!p) return;
    const d = km(ll, p);
    if (d <= R && d > .03) out.push({ star: true, name: s.name, disp: spDisp(s), zh: s.zh, en: s.en, sub: s.desc, tag: s.tag, icon: typeof cnIcon === "function" ? cnIcon(s) : TAGI[s.tag], day: s.day, ll: p, d, sc: 8, desc: s.desc, angle: nbAngle(s.zh) });
  });
  (typeof POI !== "undefined" && POI[city] || []).forEach(r => {
    if (seen.has(r[2]) || r[5] === "place") return;
    const p = GEO.fromWgs([r[0], r[1]], countryOfCity(city)), d = km(ll, p); if (d > R || d < .03) return;
    const kd = POI_KIND[r[5]] || POI_KIND.attraction, en = r[3] || r[7] || "", main = r[4] || en || r[2];
    out.push({ name: main, disp: LANG === "en" ? en || r[2] : main, zh: r[2], en, sub: kd[1], tag: kd[2], icon: kd[0], ll: p, d, sc: r[6], desc: kd[1], kind: r[5], angle: nbAngle(r[2]) });
  });
  if (ints.length && intWantsFood(ints) && food) {   // ร้านคาเฟ่/อาหาร/หมาล่าจากข้อมูลจริง เฉพาะที่ตรงหมวดที่เลือก (ใกล้สุด 12 ร้าน)
    const co = countryOfCity(city), w = GEO.toWgs(ll, co);
    const fo = [], dl = R / 111, dn = R / (111 * Math.cos(w[1] * Math.PI / 180));
    food.forEach(r => {
      const x = r[0] / 1e5, y = r[1] / 1e5; if (Math.abs(y - w[1]) > dl || Math.abs(x - w[0]) > dn || !r[2] || seen.has(r[2])) return;
      const it = { ft: r[4], cu: r[5] || "", zh: r[2] }; if (!intHits(it, ints).length) return;
      const p = GEO.fromWgs([x, y], co), d = km(ll, p); if (d > R || d < .03) return;
      const ic = foodIcon(r[2], r[5], r[4]), lab = (typeof FOOD_TYPE !== "undefined" ? FOOD_TYPE[r[4]] : "ร้าน") + (typeof cuisineTh === "function" && cuisineTh(r[5]) ? " · " + cuisineTh(r[5]) : "");
      fo.push({ name: r[3] || r[6] || r[2], zh: r[2], en: r[3] || r[6] || "", sub: lab, tag: r[4] === "c" ? "cafe" : "eat", icon: ic, ll: p, d, sc: 2, desc: lab, ft: r[4], cu: r[5] || "", food: true });
    });
    fo.sort((a, b) => a.d - b.d).slice(0, 12).forEach(x => out.push(x));
  }
  out.forEach(x => { x.hits = ints.length ? intHits(x, ints) : []; });
  const sk = x => x.d - x.sc * .22 - (x.star ? .8 : 0) - (x.hits && x.hits.length ? INT_BOOST : 0);
  out.sort((a, b) => sk(a) - sk(b));   // ใกล้ + เด่น ขึ้นก่อน
  return { city, list: out.slice(0, 40) };
}

/* หน้าต่างที่เที่ยวใกล้ๆ: ll = จุดอ้างอิง (GCJ), label = ชื่อจุด, insertAt = ตำแหน่งที่จะแทรกในแผนวันนี้ */
function nearbyDialog(ll, label, insertAt) {
  let R = 2, tag = "all", at = insertAt, food = null;
  const day = S.days[cur];
  const mem = typeof intActive === "function" && intActive(), ints = typeof intNow === "function" ? intNow() : [];   // v125: เฉพาะสมาชิก
  const draw = () => {
    const { city, list } = nearbyList(ll, R, ints, food);
    if (city && typeof cnPending === "function" && cnPending(city)) loadCnSpots(city).then(() => { if ($("#nb")) draw(); });
    if (ints.length && intWantsFood(ints) && !food && city && typeof loadFood === "function") { food = []; loadFood(city).then(r => { food = r; if ($("#nb")) draw(); }); }
    const hasMine = list.some(x => x.hits && x.hits.length), hasEat = list.some(x => x.tag === "eat" || x.tag === "cafe");
    if (tag === "mine" && !hasMine || tag === "eat" && !hasEat) tag = "all";
    const rows = list.filter(x => tag === "all" || (tag === "mine" ? x.hits && x.hits.length : tag === "eat" ? x.tag === "eat" || x.tag === "cafe" : x.tag === tag));
    const inDay = zh => day.points.some(p => p.zh === zh), inTrip = zh => { const d = S.days.find(x => x.points.some(p => p.zh === zh)); return d ? "DAY " + d.no : ""; };
    $("#nb").innerHTML = !city ? `<div class="warn">จุดนี้อยู่นอกเมืองที่มีข้อมูล (${cityNames()}) ยังแนะนำที่ใกล้ๆ ไม่ได้</div>` : `
      <div class="sg-f">${[["all", "ทั้งหมด"], ...(hasMine ? [["mine", "💖 ที่ฉันสนใจ"]] : []), ["see", "⛩️ เที่ยว"], ["shop", "🛍️ ช้อป"], ...(hasEat ? [["eat", "🍜 กิน · คาเฟ่"]] : [])].map(([k, l]) => `<button class="sg-tag ${k === tag ? "on" : ""}" data-nbtag="${k}">${l}</button>`).join("")}
        <span style="flex:0 0 8px"></span>${[1, 2, 5].map(r => `<button class="sg-tag ${r === R ? "on" : ""}" data-nbr="${r}">${r} กม.</button>`).join("")}</div>
      <div class="sg-list">${rows.length ? rows.map((x, i) => {
        const w = inDay(x.zh) ? "today" : inTrip(x.zh);
        return `<div class="sg-row${typeof sxHas === "function" && sxHas(x.zh) ? " sx-has" : ""}">${placeThumb(x.zh, x.icon)}<div class="sg-b"><b>${x.star ? "⭐ " : ""}${esc(x.disp || x.name)}</b>${x.en && x.en !== (x.disp || x.name) ? `<span class="sg-en">${esc(x.en)}</span>` : ""}<span class="sg-z">${esc(x.zh)}${w && w !== "today" ? " · มีใน " + w : ""}</span><span class="sg-d">${esc(x.sub)}</span>${nbInfoHTML(x)}<span class="nb-m">${fmtDist(x.d)} · เดิน ~${walkMin(x.d)} นาที</span>${reviewLinkHTML(x, "⭐ รีวิว")}</div>${w === "today" ? `<span class="sg-ok">✓</span>` : `<button class="sg-add" data-nb="${list.indexOf(x)}" aria-label="เพิ่ม ${esc(LANG === "en" ? x.disp || x.en || x.name : x.name)}">+</button>`}${typeof sxHas === "function" && sxHas(x.zh) ? `<details class="sx-det"><summary>🧳 ข้อมูลน่ารู้</summary>${sxHTML(x.zh, true, true)}<button type="button" class="sx-close" data-sxclose="1">ปิด ▲</button></details>` : ""}</div>`;
      }).join("") : `<p class="mut" style="margin:8px 2px">ไม่พบในระยะ ${R} กม. ลองขยายระยะ</p>`}</div>`;
    $("#nb").onclick = e => {
      const b = e.target.closest("button"); if (!b) return; e.stopPropagation();
      if (b.dataset.nbtag) { tag = b.dataset.nbtag; return draw(); }
      if (b.dataset.nbr) { R = +b.dataset.nbr; return draw(); }
      if (b.dataset.nb !== undefined) {
        const x = list[+b.dataset.nb]; if (!x) return;
        day.points.splice(Math.min(at, day.points.length), 0, { tag: x.tag, name: x.name, zh: x.zh, en: x.en || "", desc: x.desc || "", ll: x.ll });
        at++; save(); renderDays(); renderHero(); draw(); toast("เพิ่ม " + x.name + " แล้ว");
      }
    };
  };
  dlg(`<h3 style="margin-top:0">🧭 ใกล้ ${esc(label)}</h3>
    <div id="nb"></div>
    ${mem ? (ints.length ? `<p class="mut nb-int">💖 เรียงตามที่คุณสนใจ: ${ints.map(i => (INT_CATS.find(c => c.id === i) || {}).ico).join(" ")} (แก้ที่หน้า บัญชี)</p>` : `<p class="mut nb-int">💖 ยังไม่ได้เลือกความสนใจ · เลือกที่หน้า บัญชี เพื่อให้ที่ชอบขึ้นก่อน</p>`) : (typeof paywallOn === "function" && paywallOn() ? `<p class="mut nb-int">💖 สมาชิกเลือกหมวดที่ชอบ (คาเฟ่ หมาล่า ช้อปปิ้ง…) แล้วรายการนี้จะเรียงตามที่ชอบ</p>` : "")}
    <p class="mut" style="margin:10px 2px 0;font-size:15px">⭐ = ที่เที่ยวแนะนำที่คัดไว้ ที่เหลือมาจาก OpenStreetMap (ชื่อส่วนใหญ่เป็นอังกฤษ/จีน) แตะ "รีวิว" เพื่อดูรีวิวใน 小红书 (ที่พักดูใน Trip.com) ก่อนตัดสินใจ ระยะทางเป็นเส้นตรง</p>
    <div class="acts" style="margin-top:10px"><button class="btn" id="nb-x">ปิด</button></div>`);
  $("#nb-x").onclick = () => $("#dlg").close();
  draw();
}
/* จุดอ้างอิงของวันนี้สำหรับปุ่มในหน้าต่างเพิ่มสถานที่: จุดล่าสุดที่มีพิกัด หรือที่พักต้นวัน */
function nearbyAnchor() {
  /* v124: เดิมใช้เฉพาะจุดของ "วันนี้" ถ้าวันนั้นยังว่าง (ทุกวันนอกจากวันที่มีสถานที่) ปุ่มใกล้เคียงหาย
     ตอนนี้ไล่หา: จุดล่าสุดของวันนี้ → ที่พักต้นวัน → จุดท้ายของวันก่อนหน้า → จุดแรกของวันถัดไป → ใจกลางเมืองของทริป */
  const pick = d => { const pts = (d.points || []).filter(p => p.ll && p.kind !== "air"); return pts[pts.length - 1] || null; };
  const first = d => (d.points || []).find(p => p.ll && p.kind !== "air") || null;
  const day = S.days[cur];
  let p = pick(day) || (day.start && day.start.ll ? day.start : null), why = "";
  for (let i = cur - 1; !p && i >= 0; i--) { p = pick(S.days[i]) || (S.days[i].start && S.days[i].start.ll ? S.days[i].start : null); if (p) why = "near-prev"; }
  for (let i = cur + 1; !p && i < S.days.length; i++) { p = first(S.days[i]); if (p) why = "near-next"; }
  if (p) return { ll: p.ll, label: String(p.name).split(" · ")[0] + (why === "near-prev" ? " (จุดท้ายของวันก่อนหน้า)" : why === "near-next" ? " (จุดแรกของวันถัดไป)" : ""), why };
  const city = typeof tripCity === "function" ? tripCity() : null, ci = city && CITIES[city];
  if (ci && ci.center) { const w = ci.center; return { ll: GEO.fromWgs(w, tripCountry()), label: ci.th + " (ใจกลางเมือง)", why: "center" }; }
  return null;
}

/* บรรทัดข้อมูลจริงบนการ์ดแนะนำ (v125): ป้ายตรงใจสมาชิก · ช่วงแสงถ่ายรูป · ช่วงเวลาที่ควรไป (ตัดจากเคล็ดลับของ spot-extras ไม่ใช่รีวิวที่ดึงมา ไม่มีดาวที่แต่งขึ้น) */
function nbInfoHTML(x) {
  const e = typeof sxFind === "function" ? sxFind(x.zh) : null, out = [];
  if (x.hits && x.hits.length) out.push(`<span class="nb-b mine">💖 ตรงใจ ${x.hits.map(h => (INT_CATS.find(c => c.id === h) || {}).ico).join("")}</span>`);
  const pi = typeof ptInfo === "function" ? ptInfo(e) : null;
  if (pi && (pi.late || pi.morning)) out.push(`<span class="nb-b">📸 ${pi.eve ? "สวยตอนเย็น" : pi.night ? "สวยช่วงค่ำ" : "สวยตอนเช้า"}</span>`);
  const bestFull = e && e.best ? String(e.best).trim() : "";
  const bestTr = bestFull && typeof LANG !== "undefined" && LANG !== "th" && typeof tl === "function" ? tl(bestFull) : bestFull;   // อังกฤษ: แปลทั้งข้อความก่อนค่อยตัดตอน
  const best = bestTr ? bestTr.split(/[;\n]/)[0].trim() : "";
  return (out.length ? `<span class="nb-bs">${out.join("")}</span>` : "") + (best ? `<span class="nb-best">🕒 ${esc(best.length > 70 ? best.slice(0, 68) + "…" : best)}</span>` : "");
}
