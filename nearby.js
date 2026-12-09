/* ===== ที่เที่ยวใกล้ๆ จุดที่ปักไว้ (ทำงานออฟไลน์) =====
   แหล่งข้อมูล: SUGGEST (ที่เที่ยวแนะนำที่คัดไว้ ⭐) + POI จาก OpenStreetMap (poi.js) */
const POI_KIND = {
  museum: ["🏛️", "พิพิธภัณฑ์", "see"], gallery: ["🖼️", "แกลเลอรี", "see"], viewpoint: ["🌄", "จุดชมวิว", "see"],
  zoo: ["🐼", "สวนสัตว์", "see"], theme_park: ["🎢", "สวนสนุก", "see"], aquarium: ["🐠", "อควาเรียม", "see"],
  temple: ["🛕", "วัด", "see"], taoist: ["⛩️", "ศาลเจ้าเต๋า", "see"], church: ["⛪", "โบสถ์", "see"], mosque: ["🕌", "มัสยิด", "see"],
  confucian: ["🏯", "ศาลขงจื๊อ", "see"], worship: ["🛕", "ศาสนสถาน", "see"], mall: ["🛍️", "ห้าง", "shop"], market: ["🧺", "ตลาด", "shop"],
  park: ["🌳", "สวน", "see"], street: ["🚶", "ถนนคนเดิน", "shop"], historic: ["🏯", "โบราณสถาน", "see"], attraction: ["📍", "ที่เที่ยว", "see"]
};
/* ลิงก์ดูรีวิว (ค้นด้วยชื่อจีน เปิดเว็บ/แอปของเขาเอง ไม่ได้ดึงข้อมูลมาเก็บ) */
const tripcomUrl = zh => "https://www.trip.com/global-search/searchlist/search?keyword=" + encodeURIComponent(zh);
const xhsUrl = zh => "https://www.xiaohongshu.com/search_result?keyword=" + encodeURIComponent(zh);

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
function cityAt(ll) { const w = GEO.gcj2wgs(ll); return Object.keys(CITIES).find(k => inBBox(w, CITIES[k].bbox)) || null; }

function nearbyList(ll, R) {
  const city = cityAt(ll); if (!city) return { city: null, list: [] };
  const out = [], seen = new Set();
  (typeof SUGGEST !== "undefined" && SUGGEST[city] || []).forEach(s => {
    const p = suggestLL(s); seen.add(s.zh); if (!p) return;
    const d = km(ll, p);
    if (d <= R && d > .03) out.push({ star: true, name: s.name, zh: s.zh, en: s.en, sub: s.desc, tag: s.tag, icon: TAGI[s.tag], ll: p, d, sc: 8, desc: s.desc });
  });
  (typeof POI !== "undefined" && POI[city] || []).forEach(r => {
    if (seen.has(r[2])) return;
    const p = GEO.wgs2gcj([r[0], r[1]]), d = km(ll, p); if (d > R || d < .03) return;
    const kd = POI_KIND[r[5]] || POI_KIND.attraction, en = r[3] || r[7] || "", main = r[4] || en || r[2];
    out.push({ name: main, zh: r[2], en, sub: kd[1], tag: kd[2], icon: kd[0], ll: p, d, sc: r[6], desc: kd[1] });
  });
  out.sort((a, b) => (a.d - a.sc * .22 - (a.star ? .8 : 0)) - (b.d - b.sc * .22 - (b.star ? .8 : 0)));   // ใกล้ + เด่น ขึ้นก่อน
  return { city, list: out.slice(0, 40) };
}

/* หน้าต่างที่เที่ยวใกล้ๆ: ll = จุดอ้างอิง (GCJ), label = ชื่อจุด, insertAt = ตำแหน่งที่จะแทรกในแผนวันนี้ */
function nearbyDialog(ll, label, insertAt) {
  let R = 2, tag = "all", at = insertAt;
  const day = S.days[cur];
  const draw = () => {
    const { city, list } = nearbyList(ll, R);
    const rows = list.filter(x => tag === "all" || x.tag === tag);
    const inDay = zh => day.points.some(p => p.zh === zh), inTrip = zh => { const d = S.days.find(x => x.points.some(p => p.zh === zh)); return d ? "DAY " + d.no : ""; };
    $("#nb").innerHTML = !city ? `<div class="warn">จุดนี้อยู่นอกเมืองที่มีข้อมูล (${cityNames()}) ยังแนะนำที่ใกล้ๆ ไม่ได้</div>` : `
      <div class="sg-f">${[["all", "ทั้งหมด"], ["see", "⛩️ เที่ยว"], ["shop", "🛍️ ช้อป"]].map(([k, l]) => `<button class="sg-tag ${k === tag ? "on" : ""}" data-nbtag="${k}">${l}</button>`).join("")}
        <span style="flex:0 0 8px"></span>${[1, 2, 5].map(r => `<button class="sg-tag ${r === R ? "on" : ""}" data-nbr="${r}">${r} กม.</button>`).join("")}</div>
      <div class="sg-list">${rows.length ? rows.map((x, i) => {
        const w = inDay(x.zh) ? "today" : inTrip(x.zh);
        return `<div class="sg-row${typeof sxHas === "function" && sxHas(x.zh) ? " sx-has" : ""}">${placeThumb(x.zh, x.icon)}<div class="sg-b"><b>${x.star ? "⭐ " : ""}${esc(x.name)}</b>${x.en && x.en !== x.name ? `<span class="sg-en">${esc(x.en)}</span>` : ""}<span class="sg-z">${esc(x.zh)}${w && w !== "today" ? " · มีใน " + w : ""}</span><span class="sg-d">${esc(x.sub)}</span><span class="nb-m">${fmtDist(x.d)} · เดิน ~${walkMin(x.d)} นาที · <a href="${esc(tripcomUrl(x.zh))}" target="_blank" rel="noopener">รีวิว</a></span></div>${w === "today" ? `<span class="sg-ok">✓</span>` : `<button class="sg-add" data-nb="${list.indexOf(x)}" aria-label="เพิ่ม ${esc(x.name)}">+</button>`}${typeof sxHas === "function" && sxHas(x.zh) ? `<details class="sx-det"><summary>🧳 ข้อมูลน่ารู้</summary>${sxHTML(x.zh, true, true)}<button type="button" class="sx-close" data-sxclose="1">ปิด ▲</button></details>` : ""}</div>`;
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
    <p class="mut" style="margin:10px 2px 0;font-size:13px">⭐ = ที่เที่ยวแนะนำที่คัดไว้ ที่เหลือมาจาก OpenStreetMap (ชื่อส่วนใหญ่เป็นอังกฤษ/จีน) แตะ "รีวิว" เพื่อดูคะแนนใน Trip.com ก่อนตัดสินใจ ระยะทางเป็นเส้นตรง</p>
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
  if (ci && ci.center) { const w = ci.center; return { ll: tripCountry() === "cn" ? GEO.wgs2gcj(w) : w, label: ci.th + " (ใจกลางเมือง)", why: "center" }; }
  return null;
}
