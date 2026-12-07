/* ===== ค้นหาสถานที่ตอนเพิ่ม: พิมพ์ชื่อ หรือสิ่งที่อยากหา (เช่น หม้อไฟ) แล้วเรียงตามระยะจากที่พัก/จุดของวันนั้น =====
   แหล่งข้อมูลในเครื่อง: ที่เที่ยวแนะนำ (SUGGEST) + ที่เที่ยว OSM (POI) + ร้านอาหาร/คาเฟ่ OSM (food/<city>.json โหลดเมื่อใช้)
   ออนไลน์เสริม: Photon (ค้นชื่อจาก OpenStreetMap) และปุ่มค้นต่อใน Amap รอบจุดที่เลือก */

/* คำไทย -> คำค้นภาษาจีน / ประเภทอาหารใน OSM / ประเภทที่เที่ยว */
const FIND_WORDS = [
  { re: /หม้อไฟ|ชาบู|สุกี้|hot ?pot/i, th: "หม้อไฟ", zh: ["火锅", "冒菜"], cu: ["hot_pot", "hotpot"], tag: "eat" },
  { re: /หมาล่า|เสียบไม้|ชวนชวน/, th: "หมาล่า/เสียบไม้", zh: ["串串", "麻辣烫", "钵钵鸡", "冒菜"], cu: [], tag: "eat" },
  { re: /ปิ้งย่าง|บาร์บีคิว|หมูกระทะ|bbq/i, th: "ปิ้งย่าง", zh: ["烧烤", "烤肉", "烤串"], cu: ["barbecue", "bbq"], tag: "eat" },
  { re: /เป็ดปักกิ่ง|เป็ด/, th: "เป็ดปักกิ่ง", zh: ["烤鸭", "鸭"], cu: ["peking_duck", "duck"], tag: "eat" },
  { re: /บะหมี่|ก๋วยเตี๋ยว|เส้น|ราเมง|noodle/i, th: "เส้น/บะหมี่", zh: ["面", "粉"], cu: ["noodle", "ramen"], tag: "eat" },
  { re: /เกี๊ยว|ติ่มซำ|ซาลาเปา|เสี่ยวหลงเปา|dumpling|dim ?sum/i, th: "เกี๊ยว/ติ่มซำ", zh: ["饺子", "抄手", "馄饨", "包子", "点心", "小笼", "生煎", "早茶"], cu: ["dumpling", "dim_sum"], tag: "eat" },
  { re: /ข้าวต้ม|โจ๊ก/, th: "ข้าวต้ม/โจ๊ก", zh: ["粥"], cu: ["congee"], tag: "eat" },
  { re: /เสฉวน/, th: "อาหารเสฉวน", zh: ["川菜", "川味"], cu: ["sichuan", "szechuan"], tag: "eat" },
  { re: /กวางตุ้ง|ฮ่องกง/, th: "อาหารกวางตุ้ง", zh: ["粤菜", "茶餐厅", "港式", "早茶"], cu: ["cantonese"], tag: "eat" },
  { re: /ญี่ปุ่น|ซูชิ|sushi/i, th: "อาหารญี่ปุ่น", zh: ["日本", "寿司", "日料", "拉面"], cu: ["japanese", "sushi", "ramen"], tag: "eat" },
  { re: /เกาหลี/, th: "อาหารเกาหลี", zh: ["韩国", "韩式"], cu: ["korean"], tag: "eat" },
  { re: /อาหารไทย|ร้านไทย/, th: "อาหารไทย", zh: ["泰国", "泰式", "泰餐"], cu: ["thai"], tag: "eat" },
  { re: /ฮาลาล|มุสลิม|halal/i, th: "ฮาลาล", zh: ["清真", "兰州"], cu: ["halal", "muslim", "uyghur", "lanzhou"], tag: "eat" },
  { re: /มังสวิรัติ|อาหารเจ|ร้านเจ|วีแกน|vegan|vegetarian/i, th: "มังสวิรัติ", zh: ["素食", "素菜", "斋"], cu: ["vegetarian", "vegan"], tag: "eat" },
  { re: /ฟาสต์ฟู้ด|แมค|เคเอฟซี|เบอร์เกอร์|kfc|mcdonald/i, th: "ฟาสต์ฟู้ด", zh: ["麦当劳", "肯德基", "汉堡", "德克士"], cu: ["burger", "chicken"], am: "f", tag: "eat" },
  { re: /พิซซ่า|pizza/i, th: "พิซซ่า", zh: ["披萨", "必胜客"], cu: ["pizza"], tag: "eat" },
  { re: /ชานม|ชาไข่มุก|ชาผลไม้|bubble ?tea|milk ?tea/i, th: "ชานม", zh: ["奶茶", "茶饮", "喜茶", "奈雪", "蜜雪", "茶百道", "霸王茶姬"], cu: ["bubble_tea"], tag: "cafe" },
  { re: /กาแฟ|คาเฟ่|coffee|cafe|starbucks|luckin/i, th: "กาแฟ/คาเฟ่", zh: ["咖啡", "星巴克", "瑞幸"], cu: ["coffee_shop", "coffee"], am: "c", tag: "cafe" },
  { re: /ขนม|ของหวาน|เบเกอรี่|เค้ก|dessert|bakery/i, th: "ของหวาน/เบเกอรี่", zh: ["甜品", "蛋糕", "面包", "烘焙", "糖水"], cu: ["dessert", "cake", "bakery", "ice_cream"], tag: "cafe" },
  { re: /ร้านอาหาร|อาหาร|ของกิน|ที่กิน|restaurant|food/i, th: "ร้านอาหาร", zh: [], cu: [], am: "rf", tag: "eat" },
  { re: /จุดถ่ายรูป|ถ่ายรูป|ถ่ายภาพ|วิวสวย|ไอจี|instagram|photo ?spot/i, th: "จุดถ่ายรูป", zh: [], photo: true, tag: "see" },
  { re: /วัด|temple/i, th: "วัด", zh: ["寺"], not: ["清真"], kinds: ["temple", "worship"], tag: "see" },
  { re: /ศาลเจ้า/, th: "ศาลเจ้า", zh: ["宫", "观", "庙", "祠"], kinds: ["taoist", "confucian"], tag: "see" },
  { re: /พิพิธภัณฑ์|museum/i, th: "พิพิธภัณฑ์", zh: ["博物馆", "美术馆"], kinds: ["museum", "gallery"], tag: "see" },
  { re: /จุดชมวิว|ชมวิว|viewpoint/i, th: "จุดชมวิว", zh: ["观景"], kinds: ["viewpoint"], tag: "see" },
  { re: /สวนสัตว์|แพนด้า|zoo|panda/i, th: "สวนสัตว์", zh: ["动物园", "熊猫"], kinds: ["zoo"], tag: "see" },
  { re: /ถนนคนเดิน|walking street/i, th: "ถนนคนเดิน", zh: ["步行街"], kinds: ["street"], tag: "shop" },
  { re: /เอาต์เล็ต|เอาท์เล็ท|เอ้าท์เล็ท|outlet/i, th: "เอาต์เล็ต", zh: ["奥特莱斯", "奥莱"], kinds: [], tag: "shop" },
  { re: /ห้าง|ช้อปปิ้ง|mall|shopping/i, th: "ห้าง", zh: ["商场", "百货", "购物中心"], kinds: ["mall"], tag: "shop" },
  { re: /โรงน้ำชา|ร้านน้ำชา|tea ?house/i, th: "โรงน้ำชา", zh: ["茶馆", "茶楼", "茶社"], cu: ["tea"], tag: "cafe" },
  { re: /ตลาด|market/i, th: "ตลาด", zh: ["市场", "集市"], kinds: ["market"], tag: "shop" },
  { re: /สวนสาธารณะ|สวน|park/i, th: "สวน", zh: ["公园"], kinds: ["park"], tag: "see" }
];
const FOOD_TYPE = { r: "ร้านอาหาร", c: "คาเฟ่", f: "ฟาสต์ฟู้ด" };
/* ประเภทอาหารจาก OSM (cuisine) -> ไทย */
const CUISINE_TH = { hot_pot: "หม้อไฟ", hotpot: "หม้อไฟ", sichuan: "อาหารเสฉวน", szechuan: "อาหารเสฉวน", chinese: "อาหารจีน", cantonese: "อาหารกวางตุ้ง", noodle: "เส้น/บะหมี่", ramen: "ราเมง",
  coffee_shop: "กาแฟ", coffee: "กาแฟ", bubble_tea: "ชานม", tea: "ชา", burger: "เบอร์เกอร์", pizza: "พิซซ่า", japanese: "อาหารญี่ปุ่น", sushi: "ซูชิ", korean: "อาหารเกาหลี",
  barbecue: "ปิ้งย่าง", bbq: "ปิ้งย่าง", dumpling: "เกี๊ยว", dim_sum: "ติ่มซำ", dessert: "ของหวาน", cake: "เค้ก", bakery: "เบเกอรี่", ice_cream: "ไอศกรีม", chicken: "ไก่ทอด",
  western: "อาหารฝรั่ง", italian: "อาหารอิตาเลียน", french: "อาหารฝรั่งเศส", american: "อาหารอเมริกัน", thai: "อาหารไทย", vietnamese: "อาหารเวียดนาม", indian: "อาหารอินเดีย",
  halal: "ฮาลาล", muslim: "ฮาลาล", vegetarian: "มังสวิรัติ", vegan: "วีแกน", regional: "อาหารท้องถิ่น", sandwich: "แซนด์วิช", seafood: "อาหารทะเล", steak_house: "สเต๊ก", congee: "ข้าวต้ม", duck: "เป็ด", peking_duck: "เป็ดปักกิ่ง" };
const cuisineTh = cu => [...new Set(String(cu || "").split(/[;,]/).map(c => CUISINE_TH[c.trim().toLowerCase()]).filter(Boolean))].slice(0, 2).join(", ");
/* ประเภทสถานที่จาก OSM (ผลค้นออนไลน์) -> [ไอคอน, ไทย, หมวด] */
function osmTypeTh(k, v) {
  const M = {
    amenity: { restaurant: ["🍜", "ร้านอาหาร", "eat"], cafe: ["☕", "คาเฟ่", "cafe"], fast_food: ["🍔", "ฟาสต์ฟู้ด", "eat"], bar: ["🍺", "บาร์", "eat"], pub: ["🍺", "ผับ", "eat"], food_court: ["🍜", "ศูนย์อาหาร", "eat"],
      marketplace: ["🧺", "ตลาด", "shop"], place_of_worship: ["🛕", "ศาสนสถาน", "see"], hospital: ["🏥", "โรงพยาบาล", "see"], pharmacy: ["💊", "ร้านขายยา", "shop"], bank: ["🏦", "ธนาคาร", "see"], bus_station: ["🚌", "สถานีรถบัส", "see"], theatre: ["🎭", "โรงละคร", "see"], university: ["🎓", "มหาวิทยาลัย", "see"] },
    shop: { mall: ["🛍️", "ห้าง/ศูนย์การค้า", "shop"], department_store: ["🛍️", "ห้างสรรพสินค้า", "shop"], supermarket: ["🛒", "ซูเปอร์มาร์เก็ต", "shop"], convenience: ["🏪", "ร้านสะดวกซื้อ", "shop"], clothes: ["👕", "ร้านเสื้อผ้า", "shop"], shoes: ["👟", "ร้านรองเท้า", "shop"], books: ["📚", "ร้านหนังสือ", "shop"], bakery: ["🥐", "เบเกอรี่", "cafe"], tea: ["🍵", "ร้านชา", "cafe"] },
    tourism: { attraction: ["📍", "ที่เที่ยว", "see"], museum: ["🏛️", "พิพิธภัณฑ์", "see"], gallery: ["🖼️", "แกลเลอรี", "see"], viewpoint: ["🌄", "จุดชมวิว", "see"], zoo: ["🐼", "สวนสัตว์", "see"], theme_park: ["🎢", "สวนสนุก", "see"], hotel: ["🏨", "โรงแรม", "see"], hostel: ["🏨", "โฮสเทล", "see"] },
    leisure: { park: ["🌳", "สวน", "see"], garden: ["🌳", "สวน", "see"], stadium: ["🏟️", "สนามกีฬา", "see"] },
    railway: { station: ["🚉", "สถานีรถไฟ/รถไฟฟ้า", "see"], halt: ["🚉", "สถานี", "see"], subway_entrance: ["🚇", "ทางเข้ารถไฟฟ้า", "see"] },
    aeroway: { aerodrome: ["✈️", "สนามบิน", "see"], terminal: ["✈️", "อาคารผู้โดยสาร", "see"] },
    historic: {}, landuse: { retail: ["🛍️", "ย่านช้อปปิ้ง", "shop"], commercial: ["🏢", "ย่านการค้า", "shop"] },
    place: { city: ["🏙️", "เมือง", "see"], town: ["🏘️", "เมือง", "see"], district: ["🏘️", "เขต", "see"], suburb: ["🏘️", "ย่าน", "see"], village: ["🏡", "หมู่บ้าน", "see"], neighbourhood: ["🏘️", "ย่าน", "see"] },
    highway: {}, building: {}
  };
  const g = M[k] || {};
  if (g[v]) return g[v];
  if (k === "shop") return ["🛍️", "ร้านค้า", "shop"];
  if (k === "historic") return ["🏯", "โบราณสถาน", "see"];
  if (k === "highway") return ["🛣️", "ถนน", "see"];
  if (k === "building") return ["🏢", "อาคาร", "see"];
  return ["📍", "สถานที่", "see"];
}
const normName = s => String(s || "").toLowerCase().replace(/[\s'’·\-_.()（）]/g, "");

const FOOD = {};
function loadFood(city) {
  if (!FOOD[city]) FOOD[city] = fetch("food/" + city + ".json").then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { delete FOOD[city]; return []; });
  return FOOD[city];
}

/* จุดอ้างอิงที่ให้เลือก "ค้นใกล้": ที่พักของวัน + จุดในวันที่มีพิกัด (ค่าเริ่มต้น = ที่พัก) */
function findAnchors() {
  const day = S.days[cur], out = [], seen = new Set();
  const push = (p, label) => { if (!p || !p.ll || p.kind === "air") return; const k = p.ll.join(","); if (seen.has(k)) return; seen.add(k); out.push({ ll: p.ll, label }); };
  [day.start, day.end].forEach(p => p && p.kind === "hotel" && push(p, "ที่พัก: " + String(p.name).split(" · ")[0]));
  day.points.forEach((p, i) => push(p, (i + 1) + ". " + String(p.name).split(" · ")[0]));
  if (!out.length) { const ci = CITIES[tripCity()]; if (ci) out.push({ ll: GEO.wgs2gcj(ci.center), label: "ใจกลาง" + ci.th }); }
  return out;
}

async function findPlaces(q, anchor) {
  q = q.trim(); if (!q) return { word: null, list: [] };
  const word = FIND_WORDS.find(w => w.re.test(q)) || null;
  const city = (anchor.ll && cityAt(anchor.ll)) || (CITIES[tripCity()] ? tripCity() : null);
  // ชื่อเทียบได้ทั้งตรงตัว และแบบไม่สนช่องว่าง/ขีด (พิมพ์ "xiaolongkan" เจอ "Xiao Long Kan", "kuanzhai" เจอ "Kuanzhai Alley")
  const ql = q.toLowerCase(), qn = normName(q);
  const byName = s => s && (String(s).toLowerCase().includes(ql) || (qn.length >= 3 && normName(s).includes(qn)));
  const hitZh = zh => word && word.zh.some(k => zh.includes(k)) && !(word.not || []).some(k => zh.includes(k));
  const out = [], seen = new Set();
  const add = x => { const k = x.zh + "|" + (x.ll ? x.ll[0].toFixed(3) + "," + x.ll[1].toFixed(3) : ""); if (seen.has(k)) return; seen.add(k); x.d = anchor.ll && x.ll ? km(anchor.ll, x.ll) : x.ll ? 0 : 3; out.push(x); };
  // ที่เที่ยวแนะนำ (ทุกเมือง ค้นด้วยชื่อ)
  const kwHit = s => s.kw && ql.length >= 2 && String(s.kw).toLowerCase().includes(ql);   // คำค้นไทย/อังกฤษ/จีนเพิ่มเติม เช่น "ไปรษณีย์" "post office"
  Object.keys(SUGGEST).forEach(c => SUGGEST[c].forEach(s => {
    if (word && city && c !== city) return;   // หาตามประเภท = เฉพาะเมืองของจุดอ้างอิง
    const nameHit = byName(s.name) || byName(s.zh) || byName(s.en) || kwHit(s);
    if (nameHit || (word && (hitZh(s.zh) || (word.photo && s.photo) || (word.tag === s.tag && !word.zh.length && !word.kinds && !word.photo))))
      add({ star: true, nameHit, name: s.name, zh: s.zh, en: s.en, sub: s.desc + (suggestLL(s) ? "" : " · พิกัด: Amap จะหาให้ตอนกดนำทาง"), type: (s.photo ? "📸 จุดถ่ายรูปฮิต · " : "⭐ ที่เที่ยวแนะนำ · ") + TAG[s.tag], tag: s.tag, icon: TAGI[s.tag], ll: suggestLL(s) });
  }));
  if (city) {
    (POI[city] || []).forEach(r => {
      const kd = POI_KIND[r[5]] || POI_KIND.attraction;
      const hit = word ? (word.kinds && word.kinds.includes(r[5]) && !(word.not || []).some(k => r[2].includes(k))) || hitZh(r[2]) && word.tag !== "eat" && word.tag !== "cafe" : byName(r[2]) || byName(r[3]) || byName(r[4]) || byName(r[7]);
      if (hit) add({ name: r[4] || r[3] || r[7] || r[2], zh: r[2], en: r[3] || r[7] || "", sub: kd[1], type: kd[0] + " " + kd[1], tag: kd[2], icon: kd[0], ll: GEO.wgs2gcj([r[0], r[1]]) });
    });
    const food = await loadFood(city);
    food.forEach(r => {
      const zh = r[2], cu = r[5] || "";
      const isFoodWord = word && (word.tag === "eat" || word.tag === "cafe");
      const hit = word ? isFoodWord && (hitZh(zh) || word.cu.some(c => cu.includes(c)) || (!!word.am && word.am.includes(r[4])))
        : byName(zh) || byName(r[3]) || byName(r[6]);
      if (!hit) return;
      const t = r[4] === "c" ? "cafe" : "eat", fic = foodIcon(zh, cu, r[4]);
      const ct = cuisineTh(cu), lab = FOOD_TYPE[r[4]] + (ct ? " · " + ct : isFoodWord && word.th !== "ร้านอาหาร" && !word.th.includes(FOOD_TYPE[r[4]]) ? " · " + word.th : "");
      add({ name: r[3] || r[6] || zh, zh, en: r[3] || r[6] || "", sub: lab, type: fic + " " + lab, tag: t, icon: fic, ll: GEO.wgs2gcj([r[0] / 1e5, r[1] / 1e5]), food: true });
    });
  }
  // หาตามประเภท = ใกล้สุดก่อน | หาตามชื่อ = ที่เที่ยวแนะนำ > ที่เที่ยว > ร้าน (ร้านสาขา "xx店" มักมีชื่อย่านติดมา)
  const rank = x => x.star && x.nameHit ? x.d - 1000 : word ? x.d - (x.star ? .5 : 0) : x.d + (x.food ? 4 : 0) - (x.star ? 8 : 0);
  out.sort((a, b) => rank(a) - rank(b));
  return { word, city, list: out.slice(0, 30) };
}

/* ออนไลน์: Photon (OpenStreetMap) ค้นชื่อ เอนเอียงไปทางจุดอ้างอิง */
let photonCtl = null;
async function photonSearch(q, anchor) {
  if (navigator.onLine === false) return [];
  try { photonCtl && photonCtl.abort(); } catch (e) { }
  photonCtl = new AbortController();
  const f4 = n => n.toFixed(4);
  let near = "";
  if (anchor.ll) {   // เฉพาะรอบเมือง (~100 กม.) ไม่เอาที่อื่นในโลก
    const w = GEO.gcj2wgs(anchor.ll);
    near = `&lat=${f4(w[1])}&lon=${f4(w[0])}&bbox=${[w[0] - 1.2, w[1] - .9, w[0] + 1.2, w[1] + .9].map(f4).join(",")}`;
  }
  try {
    const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}${near}&limit=8`, { signal: photonCtl.signal });
    if (!r.ok) return [];
    const j = await r.json();
    return (j.features || []).map(f => {
      const p = f.properties || {}, c = f.geometry && f.geometry.coordinates; if (!c || !p.name) return null;
      const ll = GEO.wgs2gcj([c[0], c[1]]), where = [p.district, p.city].filter(Boolean).join(" · ");
      const [ic, lab, tag] = osmTypeTh(p.osm_key, p.osm_value);
      return { web: true, name: p.name, zh: p.name, en: /[a-z]/i.test(p.name) ? p.name : "", sub: lab + (where ? " · " + where : ""), type: ic + " " + lab, tag, icon: ic, ll, d: anchor.ll ? km(anchor.ll, ll) : 0 };
    }).filter(Boolean).filter((x, i, a) => !a.slice(0, i).some(y => y.name === x.name && km(y.ll, x.ll) < .4));   // ชื่อซ้ำที่จุดเดียวกัน (สถานี/อาคาร/ชานชาลา)
  } catch (e) { return []; }
}
/* โหลดข้อมูลร้านของเมืองในทริปไว้ล่วงหน้า (ใช้ค้นตอนออฟไลน์ได้) */
setTimeout(() => { try { const c = tripCity(); if (CITIES[c]) loadFood(c); } catch (e) { } }, 4000);
const amapNear = (kw, ll) => `https://uri.amap.com/search?keyword=${encodeURIComponent(kw)}${ll ? `&center=${ll[0]},${ll[1]}` : ""}&view=map&coordinate=gaode&callnative=1`;

/* กล่องค้นหาในหน้าต่างเพิ่มสถานที่ onPick(x) = เติมฟอร์ม, onAdd(x) = เพิ่มเข้าแผนทันที */
function findBoxHTML() {
  const an = findAnchors();
  return `<div class="fd">
    <div class="fd-in"><span aria-hidden="true">🔎</span><input id="fd-q" type="search" placeholder="พิมพ์ชื่อสถานที่ หรือสิ่งที่อยากหา เช่น หม้อไฟ ชานม วัด" autocomplete="off" enterkeyhint="search"></div>
    ${an.length ? `<label class="fd-near">ค้นใกล้ <select id="fd-a">${an.map((a, i) => `<option value="${i}">${esc(a.label)}</option>`).join("")}</select></label>` : ""}
    <div id="fd-res"></div></div>`;
}
function bindFindBox(onPick, onAdd, onToggle) {
  const inp = $("#fd-q"), res = $("#fd-res"), sel = $("#fd-a"), an = findAnchors();
  if (!inp) return;
  let seq = 0, timer = null, last = { list: [] };
  const anchor = () => an[sel ? +sel.value : 0] || an[0] || { ll: null, label: "" };   // ไม่มีจุดอ้างอิง (เมืองอื่น วันว่าง) = ค้นตามชื่ออย่างเดียว
  const row = (x, i) => `<div class="sg-row fd-row" data-fdpick="${i}">${placeThumb(x.zh, x.icon)}<div class="sg-b"><b>${x.star ? "⭐ " : ""}${esc(x.name)}</b>${x.en && x.en !== x.name ? `<span class="sg-en">${esc(x.en)}</span>` : ""}${x.zh !== x.name ? `<span class="sg-z">${esc(x.zh)}</span>` : ""}${x.type ? `<span class="fd-type">${esc(x.type)}</span>` : ""}${x.sub && x.type && !x.type.includes(x.sub) && !x.sub.startsWith(x.type.replace(/^\S+ /, "")) ? `<span class="sg-d">${esc(x.sub)}</span>` : ""}${anchor().ll ? `<span class="nb-m">${fmtDist(x.d)} จาก${esc(anchor().label.replace(/^ที่พัก: /, "ที่พัก ").replace(/^\d+\. /, ""))}${x.d < 2.5 ? " · เดิน ~" + walkMin(x.d) + " นาที" : ""}</span>` : ""}<span class="fd-links"><a href="${esc(markerUrl(x.ll, x.zh))}" target="_blank" rel="noopener">📍 ดูหมุด</a><a href="${esc(tripcomUrl(x.zh))}" target="_blank" rel="noopener">⭐ คะแนน/รีวิว</a></span></div><button class="sg-add" data-fdadd="${i}" aria-label="เพิ่ม ${esc(x.name)}">+</button></div>`;
  const draw = (r, web, loadingWeb) => {
    const q = inp.value.trim(), a = anchor();
    if (!q) { res.innerHTML = ""; onToggle && onToggle(false); return; }
    onToggle && onToggle(true);
    const all = r.list.concat(web.filter(w => !r.list.some(x => x.zh === w.zh && Math.abs(x.d - w.d) < .2))); last = { list: all };
    const kw = r.word ? (r.word.zh[0] || r.word.th) : q;
    res.innerHTML = `${r.word && a.ll ? `<div class="fd-hint">หา <b>${esc(r.word.th)}</b> ใกล้${esc(a.label.replace(/^\d+\. /, ""))} · เรียงจากใกล้ไปไกล</div>` : ""}
      <div class="sg-list">${all.length ? all.map(row).join("") : `<p class="mut" style="margin:6px 2px">${loadingWeb ? "กำลังค้นออนไลน์…" : "ไม่พบในข้อมูลของแอป ลองค้นใน Amap ด้านล่าง หรือพิมพ์ชื่อจีน"}</p>`}</div>
      <a class="btn fd-amap" href="${esc(amapNear(kw, a.ll))}" target="_blank" rel="noopener">🔎 ค้น "${esc(kw)}" ใน Amap${a.ll ? " รอบจุดนี้" : ""} (มีรีวิว/คะแนน)</a>
      <p class="mut" style="margin:6px 2px 0;font-size:13px">ข้อมูลร้าน/สถานที่จาก OpenStreetMap อาจไม่ครบหรือร้านปิดไปแล้ว แตะ "ดูหมุดใน Amap" เพื่อตรวจตำแหน่งก่อน ถ้าเจอร้านใน Amap ให้คัดลอกลิงก์มาวางในช่องตำแหน่งด้านล่าง · รูปที่เที่ยวจาก Wikimedia Commons (แตะรูปเพื่อดูผู้ถ่าย) ร้านอาหารยังไม่มีรูป</p>`;
  };
  const run = async () => {
    const my = ++seq, q = inp.value.trim(), a = anchor();
    const r = await findPlaces(q, a); if (my !== seq) return;
    // ค้นออนไลน์เสริม: ค้นตามชื่อเสมอ / ค้นตามประเภทเมื่อข้อมูลในเครื่องได้น้อย (ใช้คำจีน เช่น 奥特莱斯)
    const wantWeb = q.length >= 2 && navigator.onLine !== false && (!r.word || (r.list.length < 5 && !!a.ll));   // หาตามประเภทต้องมีจุดอ้างอิง ไม่งั้นได้ร้านทั่วโลก
    draw(r, [], wantWeb && r.list.length < 5);
    if (wantWeb) { const web = await photonSearch(r.word && r.word.zh[0] ? r.word.zh[0] : q, a); if (my !== seq) return; draw(r, web, false); }
  };
  inp.oninput = () => { clearTimeout(timer); timer = setTimeout(run, 250); };
  if (sel) sel.onchange = run;
  res.onclick = e => {
    const add = e.target.closest("[data-fdadd]"), pick = e.target.closest("[data-fdpick]");
    if (e.target.closest("a")) return;
    e.stopPropagation();
    if (add) { const x = last.list[+add.dataset.fdadd]; if (x) { onAdd(x); add.outerHTML = `<span class="sg-ok">✓</span>`; } return; }
    if (pick) { const x = last.list[+pick.dataset.fdpick]; if (x) onPick(x); }
  };
}
