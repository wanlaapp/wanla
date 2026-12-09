/* ===== ความสนใจของสมาชิก (v125): หมวดจากข้อมูลจริงในแอป + ตัวช่วยจัดอันดับที่เที่ยวใกล้เคียง =====
   ฟังก์ชันบริสุทธิ์ (ไม่แตะหน้าจอ/ที่เก็บ) เพื่อให้ scripts/check-interests.mjs ทดสอบด้วยข้อมูลจริงได้
   หมวดมาจากสิ่งที่มีในข้อมูลจริงเท่านั้น:
   - SUGGEST/japan.js: tag eat · cafe · shop · see (แยก see ต่อด้วยคำในชื่อจีน/ญี่ปุ่น)
   - POI (OpenStreetMap): kind เช่น museum · temple · park · zoo · mall (POI_KIND ใน nearby.js)
   - food/*.json: type r/f/c + cuisine เช่น hotpot · coffee_shop · bubble_tea
   - spot-extras: มีมุมถ่ายรูป (angle) = 📸 จุดถ่ายรูปสวย
   ห้ามเดา: ที่ไม่เข้าหมวดไหนก็ไม่ได้คะแนนเพิ่ม (ไม่ถูกซ่อน แค่ไม่ถูกดันขึ้น) */
const INT_CATS = [
  { id: "cafe", ico: "☕", th: "คาเฟ่ · ชา · ของหวาน" },
  { id: "eat", ico: "🍜", th: "ร้านอาหารอร่อย" },
  { id: "hotpot", ico: "🌶️", th: "หม้อไฟ · หมาล่า" },
  { id: "shop", ico: "🛍️", th: "ช้อปปิ้ง · ตลาด" },
  { id: "temple", ico: "🛕", th: "วัด · โบราณสถาน" },
  { id: "museum", ico: "🏛️", th: "พิพิธภัณฑ์ · ศิลปะ" },
  { id: "nature", ico: "🌳", th: "สวน · ธรรมชาติ · วิว" },
  { id: "family", ico: "🎢", th: "สวนสัตว์ · สวนสนุก" },
  { id: "photo", ico: "📸", th: "จุดถ่ายรูปสวย" }
];
const INT_IDS = INT_CATS.map(c => c.id);
const INT_KIND = {
  museum: "museum", gallery: "museum", temple: "temple", taoist: "temple", church: "temple", mosque: "temple", confucian: "temple", worship: "temple", historic: "temple",
  park: "nature", viewpoint: "nature", zoo: "family", theme_park: "family", aquarium: "family", mall: "shop", market: "shop", street: "shop"
};
/* ชื่อจีน/ญี่ปุ่นของที่ "see" ที่ไม่มี kind (ที่เที่ยวแนะนำที่คัดไว้) */
const INT_SEE = [
  ["family", /动物园|熊猫|乐园|欢乐|水族|海洋|動物園|水族館|パーク|ランド|遊園/],
  ["museum", /博物|美术|纪念馆|展览|博物館|美術館|記念館/],
  ["temple", /寺|庙|祠|观$|道观|塔|遗址|石刻|古城|城墙|故宫|王府|神社|城跡|城址|宮|殿|院$/],
  ["nature", /公园|山|湖|江|河|岛|观景|花园|湿地|滩|瀑|园$|公園|庭園|岳|渓|浜|海岸|展望/]
];
const INT_HOT = /火锅|冒菜|串串|麻辣烫|钵钵鸡|麻辣|hot_?pot/i;
const INT_CAFE_CU = /coffee|bubble_tea|tea|dessert|cake|bakery|ice_cream|cafe/i;
const INT_CAFE_ZH = /咖啡|奶茶|茶饮|茶馆|茶楼|甜品|蛋糕|烘焙|糖水|喜茶|奈雪|蜜雪|茶百道|霸王茶姬/;

/* ตัดให้เหลือเฉพาะ id ที่รู้จัก ไม่ซ้ำ (ข้อมูลที่อ่านกลับจากเครื่อง/บัญชีผ่านฟังก์ชันนี้เสมอ) */
const intClean = a => [...new Set((Array.isArray(a) ? a : []).filter(x => typeof x === "string" && INT_IDS.includes(x)))];

/* หมวดของที่เที่ยว/ร้านหนึ่งแห่ง · it = { tag, kind, zh, cu, ft ("r"|"f"|"c"), angle:boolean } → อาร์เรย์ id */
function intCats(it) {
  const out = new Set(), zh = String(it.zh || ""), cu = String(it.cu || "");
  if (it.ft) {   // ร้านจาก food/*.json
    if (it.ft === "c" || INT_CAFE_CU.test(cu) || INT_CAFE_ZH.test(zh)) out.add("cafe");
    if (INT_HOT.test(cu) || INT_HOT.test(zh)) out.add("hotpot");
    if (it.ft === "r" && !out.has("cafe")) out.add("eat");
  } else {
    if (it.kind && INT_KIND[it.kind]) out.add(INT_KIND[it.kind]);
    if (it.tag === "shop") out.add("shop");
    if (it.tag === "cafe") out.add("cafe");
    if (it.tag === "eat") { out.add("eat"); if (INT_HOT.test(zh)) out.add("hotpot"); }
    if (it.tag === "see" && !it.kind) { const m = INT_SEE.find(([, re]) => re.test(zh)); if (m) out.add(m[0]); }
  }
  if (it.angle) out.add("photo");
  return [...out];
}
/* ตรงกับที่สมาชิกสนใจกี่หมวด */
const intHits = (it, ids) => { const w = intClean(ids); return intCats(it).filter(c => w.includes(c)); };
/* ตัวช่วยจัดอันดับ: ลบออกจากคะแนน (หน่วยเทียบเป็น กม.) = ยิ่งตรงยิ่งขึ้นก่อน · ไม่ใช่สมาชิก/ไม่ได้เลือก = 0 เสมอ */
const INT_BOOST = 1.5;
const intBoost = (it, ids, active) => active && intClean(ids).length ? (intHits(it, ids).length ? INT_BOOST : 0) : 0;
/* ร้านจาก food/*.json ที่จะเสริมเข้ารายการใกล้เคียง: เฉพาะเมื่อสมาชิกเลือกหมวดอาหาร/คาเฟ่ */
const intWantsFood = ids => intClean(ids).some(c => c === "cafe" || c === "eat" || c === "hotpot");
