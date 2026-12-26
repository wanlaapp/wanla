/* ===== ค้นหาสถานที่ตอนเพิ่ม: พิมพ์ชื่อ หรือสิ่งที่อยากหา (เช่น หม้อไฟ) หรือวางข้อความ/ลิงก์จาก Amap/Google Maps =====
   แหล่งข้อมูลในเครื่อง: ที่เที่ยวแนะนำ (SUGGEST + SPOTS) + ที่เที่ยว OSM (POI) + ร้านอาหาร/คาเฟ่ OSM (food/<city>.json)
   ออนไลน์ขนานกัน: Photon + Nominatim (OpenStreetMap) พร้อมขยายรัศมีค้นอัตโนมัติ และปุ่มค้นต่อใน Amap */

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
  { re: /ห้างสรรพสินค้า|ห้าง|ช้?[อ็]+้?ป|\bmall\b|\bshop(?:s|ping)?\b/i, th: "ช้อป/ห้าง", zh: ["商场", "百货", "购物中心", "购物公园", "IFS", "太古里"], kinds: ["mall"], tag: "shop", only: true },
  { re: /สนามบิน|airport/i, th: "สนามบิน", zh: ["机场", "国际机场"], kinds: [], tag: "see" },
  { re: /สถานีรถไฟ|train ?station|railway ?station/i, th: "สถานีรถไฟ", zh: ["火车站", "高铁站", "东站", "南站", "西站", "北站", "站"], kinds: ["station"], tag: "see" },
  { re: /โรงแรม|ที่พัก|hotel/i, th: "โรงแรม", zh: ["酒店", "宾馆", "饭店", "民宿"], kinds: [], tag: "see" },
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

/* แปลงอักษรจีนตัวเต็มที่พบบ่อย -> ตัวย่อ เพื่อให้ก๊อปชื่อจาก Apple/Google/HK-TW มาค้นเจอ */
const TRAD_SIMP = {
  "寬": "宽", "窄": "窄", "國": "国", "際": "际", "中": "中", "機": "机", "場": "场", "車": "车", "站": "站",
  "鐵": "铁", "高": "高", "東": "东", "西": "西", "南": "南", "北": "北", "門": "门", "廣": "广", "場": "场",
  "飯": "饭", "店": "店", "酒": "酒", "館": "馆", "園": "园", "公": "公", "寺": "寺", "廟": "庙", "宮": "宫",
  "廈": "厦", "樓": "楼", "橋": "桥", "街": "街", "路": "路", "區": "区", "縣": "县", "省": "省", "號": "号",
  "華": "华", "萬": "万", "象": "象", "城": "城", "樂": "乐", "陽": "阳", "陰": "阴", "開": "开", "關": "关",
  "點": "点", "麵": "面", "茶": "茶", "飲": "饮", "湯": "汤", "魚": "鱼", "雞": "鸡", "鴨": "鸭", "豬": "猪",
  "鍋": "锅", "燒": "烧", "烤": "烤", "餃": "饺", "龍": "龙", "鳳": "凤", "雲": "云", "飛": "飞", "鳥": "鸟",
  "體": "体", "育": "育", "博": "博", "物": "物", "藝": "艺", "術": "术", "買": "买", "賣": "卖", "書": "书",
  "銀": "银", "行": "行", "郵": "邮", "政": "政", "醫": "医", "學": "学", "會": "会", "社": "社", "觀": "观",
  "景": "景", "風": "风", "勝": "胜", "古": "古", "鎮": "镇", "村": "村", "巷": "巷", "弄": "弄", "層": "层",
  "雙": "双", "流": "流", "天": "天", "府": "府", "錦": "锦", "里": "里", "武": "武", "侯": "侯", "祠": "祠",
  "大": "大", "熊": "熊", "貓": "猫", "基": "基", "地": "地", "環": "环", "球": "球", "銀": "银", "泰": "泰",
  "歷": "历", "史": "史", "傳": "传", "統": "统", "遺": "遗", "址": "址", "寶": "宝", "藏": "藏", "佛": "佛"
};
const trad2simp = s => String(s || "").replace(/[\u4e00-\u9fff]/g, ch => TRAD_SIMP[ch] || ch);
const normName = s => trad2simp(s).normalize("NFD").toLowerCase().replace(/[̀-ͯ็-๎]/g, "").replace(/[\s'’·\-_.,()（）【】「」『』]/g, "");

/* คำทั่วไป ไทย/อังกฤษ -> คำที่มักอยู่ในชื่อจีน/อังกฤษ (ใช้ค้นชื่อสถานที่ ไม่ต้องพิมพ์ครบ) */
const NAME_ALIAS = [
  [/วัด|temple|monastery/i, ["temple", "monastery", "寺", "院"]], [/ศาลเจ้า|shrine/i, ["shrine", "temple", "祠", "庙", "宫", "神社"]],
  [/สวน|park|garden/i, ["park", "garden", "公园", "园", "公園", "庭園"]], [/พิพิธภัณฑ์|museum/i, ["museum", "博物馆", "博物館", "美术馆"]],
  [/แพนด้า|panda/i, ["panda", "熊猫"]], [/ตรอก|ซอย|alley|lane/i, ["alley", "lane", "xiang", "巷", "横丁"]], [/ถนน|street|road/i, ["street", "road", "街", "路", "通り"]],
  [/สะพาน|bridge/i, ["bridge", "桥", "橋"]], [/ภูเขา|เขา|mount|mountain/i, ["mount", "mountain", "山"]], [/ทะเลสาบ|lake/i, ["lake", "湖"]],
  [/ตลาด|market/i, ["market", "市场", "市場", "市"]], [/สถานี|station/i, ["station", "站", "駅"]], [/ห้าง|mall/i, ["mall", "商场", "百货", "购物中心"]], [/plaza/i, ["plaza", "广场"]],
  [/หอคอย|หอ|tower/i, ["tower", "塔", "タワー"]], [/พระราชวัง|วัง|palace/i, ["palace", "宫", "城"]], [/กำแพงเมืองจีน|great ?wall/i, ["great wall", "长城"]],
  [/เมืองโบราณ|ancient ?town|old ?town/i, ["ancient town", "old town", "古镇", "古城", "古街"]], [/สวนสัตว์|zoo/i, ["zoo", "动物园"]], [/ปราสาท|castle/i, ["castle", "城", "城跡"]],
  [/ทะเล|beach|sea/i, ["beach", "sea", "海", "ビーチ"]], [/น้ำพุร้อน|ออนเซ็น|onsen|hot ?spring/i, ["onsen", "hot spring", "温泉"]], [/สนามบิน|airport/i, ["airport", "机场", "空港"]],
  [/โรงแรม|hotel/i, ["hotel", "酒店", "宾馆", "饭店", "ホテル"]]
];
/* ชื่อไทยที่ถอดเสียงจากจีนสะกดได้หลายแบบ (ปี้เผิงโกว / ปี้เพิ้งโกว): ยุบวรรณยุกต์ การันต์ พยัญชนะเสียงเดียวกัน และสระสั้น-ยาว ให้เหลือรูปเดียวก่อนเทียบ */
const TH_SOUND = [["ขฃคฅฆ", "ค"], ["ฉชฌ", "ช"], ["ซศษส", "ส"], ["ญย", "ย"], ["ฎด", "ด"], ["ฏต", "ต"], ["ฐฑฒถทธ", "ท"], ["ณน", "น"], ["ผพภ", "พ"], ["ฝฟ", "ฟ"], ["ฬล", "ล"], ["อีึื", "ิ"], ["ู", "ุ"], ["ใ", "ไ"]].flatMap(([a, b]) => [...a].filter(c => c !== "อ").map(c => [c, b]));
const TH_SOUND_MAP = Object.fromEntries(TH_SOUND);
const thaiKey = s => String(s || "").split(" · ")[0].replace(/[(（].*$/, "").replace(/[ก-ฮ][ิุ]?์/g, "").replace(/[^ก-ฮะ-ฺเ-ๅ]/g, "").replace(/[ฺ]/g, "").replace(/./g, c => TH_SOUND_MAP[c] || c).replace(/ห(?=[ลนมงยรวค])/g, "").replace(/ะ|็/g, "").replace(/ไ([ก-ฮ])/g, "$1าย").replace(/ำ/g, "ัม");   // ไจ้ = จ้าย
const TH_KEYS = new Map();   // ชื่อ → รูปย่อ (คิดครั้งเดียว ค้นทุกตัวอักษรที่พิมพ์)
/* ใกล้เคียงพอไหม: ตรงทั้งคำ/เป็นส่วนหนึ่ง หรือต่างกันไม่เกิน 1 ตัว (คำยาว 8 ตัวขึ้นไป 2 ตัว) */
function thaiNear(q, k) {
  if (q.length < 4 || k.length < 4) return false;
  if (k.includes(q)) return true;
  const lim = q.length >= 8 ? 2 : q.length >= 6 ? 1 : 0; if (!lim) return false;
  const t = k.slice(0, Math.min(k.length, q.length + lim)); let row = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= q.length; i++) { const n = [i]; for (let j = 1; j <= t.length; j++) n[j] = Math.min(n[j - 1] + 1, row[j] + 1, row[j - 1] + (q[i - 1] === t[j - 1] ? 0 : 1)); row = n; }
  return Math.min(...row.slice(Math.max(1, q.length - lim))) <= lim;
}
/* คำค้นหลายคำ (เว้นวรรค) ต้องเจอครบทุกคำ ในชื่อไทย/อังกฤษ/จีน/พินอิน ตัวไหนก็ได้ · คำทั่วไปขยายเป็นอังกฤษ/จีนให้ */
function nameMatcher(q) {
  const spaced = String(q || "").replace(/([\u4e00-\u9fff])([a-z0-9])/gi, "$1 $2").replace(/([a-z0-9])([\u4e00-\u9fff])/gi, "$1 $2");
  const toks = spaced.split(/\s+/).filter(t => normName(t).length >= 1);
  const groups = toks.map(t => { const a = [normName(t)]; NAME_ALIAS.forEach(([re, v]) => { if (re.test(t)) v.forEach(x => a.push(/^[a-z ]+$/.test(x) ? new RegExp("(?:^|[^a-z])" + x) : normName(x))); }); return a; });   // คำอังกฤษต้องขึ้นต้นคำ (mall ไม่ใช่ Small, park ไม่ใช่ CARPARK)
  const whole = normName(q);
  return (...fields) => {
    const h = fields.filter(Boolean).map(normName).join("|"); if (!h || !groups.length) return false;
    if (whole.length >= 2 && h.includes(whole)) return true;
    const raw = fields.filter(Boolean).join("|").toLowerCase();
    return groups.every(g => g.some(n => n && (n instanceof RegExp ? n.test(raw) : h.includes(n))));
  };
}

/* แกะข้อความหรือลิงก์ที่ก๊อปมาจาก Amap / Google Maps / Dianping / Xiaohongshu / Baidu / Booking */
function parsePastedPlace(raw) {
  const s = String(raw || "").trim();
  if (!s) return { raw: "", cleanQ: "", baseQ: "", ll: null, isShortLink: false, wasCleaned: false };
  const ll = typeof parsePos === "function" ? parsePos(s) : null;
  const isShortLink = /https?:\/\/(?:surl\.amap\.com|maps\.app\.goo\.gl|goo\.gl\/maps|dpurl\.cn|xhslink\.com|j\.map\.baidu\.com|b23\.tv|maps\.apple\.com)\S*/i.test(s);
  let extracted = "";
  const mParam = s.match(/[?&](?:name|q|query)=([^&\s]+)/i);
  if (mParam) {
    try {
      const dec = decodeURIComponent(mParam[1].replace(/\+/g, " "));
      if (!/^-?\d+\.\d+/.test(dec.trim())) extracted = dec;
    } catch (e) { }
  }
  if (!extracted) {
    const mGmap = s.match(/google\.[^/]+\/maps\/place\/([^/@?]+)/i);
    if (mGmap) { try { extracted = decodeURIComponent(mGmap[1].replace(/\+/g, " ")); } catch (e) { } }
  }
  let t = extracted || s;
  t = t.replace(/https?:\/\/\S+/gi, " ");
  // ตัดข้อความแชร์ยอดนิยมของแอปจีน
  t = t.replace(/我在高德地图发现一个好地方|我在高德地图发现|分享自高德地图|打开高德地图|大众点评|小红书|百度地图|复制口令[\s\S]*$/g, " ");
  // ถ้ามี 【ชื่อสถานที่】 ให้ดึงชื่อด้านในมาก่อน
  const mBr = t.match(/【([^【】]{2,50})】/);
  if (mBr) t = mBr[1];
  t = t.replace(/[【】「」『』]/g, " ");
  // ตัดเบอร์โทร
  t = t.replace(/(?:电话|tel|phone)[:：]?\s*[\d\-\s+()]{5,}/gi, " ");
  t = t.replace(/\b\d{3,4}-\d{6,8}\b/g, " ");
  // ตัดที่อยู่ต่อท้าย (ไทย/จีน/อังกฤษ) หลังเว้นวรรค, คอมม่า หรือขึ้นบรรทัดใหม่
  t = t.split(/[\r\n]+/)[0].trim();
  t = t.replace(/[\s,，]+(?:中国)?[\u4e00-\u9fff]{1,6}(?:省|市|区|县|镇).*$/g, "");
  t = t.replace(/,\s*(?:[^,]*\b(?:District|City|Province|China|Japan|Sichuan|Chengdu|Beijing|Shanghai|Guangzhou|Shenzhen|Xi'an|Hangzhou|Harbin|Tokyo|Osaka|Kyoto)\b|\d{5,6}).*$/i, "");
  t = t.replace(/\s+/g, " ").trim();
  // ชื่อหลักแบบตัดชื่อสาขาในวงเล็บ เช่น 宽窄巷子(东广场店) -> 宽窄巷子
  const baseQ = t.replace(/[（(][^()（）]{1,24}(?:店|分店|广场店|旗舰店|总店|Branch|Store)[)）]/gi, "").trim() || t;
  const cleanQ = t;
  const wasCleaned = !!cleanQ && normName(cleanQ) !== normName(s);
  return { raw: s, cleanQ, baseQ, ll, isShortLink, wasCleaned };
}

const FOOD = {};
function loadFood(city) {
  if (!FOOD[city]) FOOD[city] = fetch("food/" + city + ".json").then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => { delete FOOD[city]; return []; });
  return FOOD[city];
}

/* จุดอ้างอิงที่ให้เลือก "ค้นใกล้": ที่พักของวัน + จุดในวันที่มีพิกัด (ค่าเริ่มต้น = ที่พัก) */
function findAnchors() {
  const day = S.days[cur], out = [], seen = new Set();
  const push = (p, label, at) => { if (!p || !p.ll || p.kind === "air") return; const k = p.ll.join(","); if (seen.has(k)) return; seen.add(k); out.push({ ll: p.ll, label, at, nm: String(p.name).split(" · ")[0] }); };
  if (day.start && day.start.kind === "hotel") push(day.start, "ที่พัก: " + String(day.start.name).split(" · ")[0], 0);
  if (day.end && day.end.kind === "hotel") push(day.end, "ที่พัก: " + String(day.end.name).split(" · ")[0], day.points.length);
  day.points.forEach((p, i) => push(p, (i + 1) + ". " + String(p.name).split(" · ")[0], i + 1));
  if (!out.length) { const ci = CITIES[tripCity()]; if (ci) out.push({ ll: GEO.fromWgs(ci.center, countryOfCity(tripCity())), label: "ใจกลาง" + ci.th }); }
  return out;
}

async function findPlaces(q, anchor) {
  q = String(q || "").trim(); if (!q) return { word: null, list: [] };
  const word = FIND_WORDS.find(w => w.re.test(q)) || null;
  const city = (anchor.ll && cityAt(anchor.ll)) || (CITIES[tripCity()] ? tripCity() : null);
  const ql = q.toLowerCase(), qn = normName(q);
  const tq = /[ก-ฮ]/.test(q) && !word ? thaiKey(q) : "", near = s => { if (!tq || !s) return false; let k = TH_KEYS.get(s); if (k === undefined) TH_KEYS.set(s, k = thaiKey(s)); return thaiNear(tq, k); };
  const nm = nameMatcher(q), byName = s => s && (String(s).toLowerCase().includes(ql) || (qn.length >= 2 && normName(s).includes(qn)));
  const hitZh = zh => word && word.zh.some(k => zh.includes(k)) && !(word.not || []).some(k => zh.includes(k));
  const out = [], seen = new Set();
  const add = x => {
    const k = x.zh + "|" + (x.ll ? x.ll[0].toFixed(3) + "," + x.ll[1].toFixed(3) : "");
    if (seen.has(k)) return; seen.add(k);
    x.d = anchor.ll && x.ll ? km(anchor.ll, x.ll) : null;
    out.push(x);
  };
  const kwHit = s => s.kw && qn.length >= 2 && (String(s.kw).toLowerCase().includes(ql) || normName(s.kw).includes(qn));
  if (typeof loadAllCn === "function") await loadAllCn();   // ชื่อจีน/อังกฤษของร้านและที่เที่ยวทั้ง 11 เมือง (โหลดครั้งแรกที่ค้น แล้วแคชไว้)
  Object.keys(SUGGEST).filter(cityShown).forEach(c => SUGGEST[c].forEach(s => {
    (s.nb || []).forEach(n => {   // ที่เที่ยวใกล้ฐานทริปนอกเมือง (เช่น ทะเลสาบ/เมืองใกล้ปี้เผิงโกว)
      const hit = byName(n.th) || byName(n.z) || byName(n.e), fz = !hit && near(n.th); if (!hit && !fz) return;
      const ct = (typeof NB_CAT !== "undefined" && NB_CAT[n.ct]) || ["📍", "สถานที่"];
      add({ nameHit: true, fz, city: c, sameCity: !city || c === city, name: n.th || n.z, disp: LANG === "en" ? n.e || n.z : "", zh: n.z, en: n.e || "", sub: ct[1], type: ct[0] + " " + ct[1], tag: "see", icon: ct[0], ll: suggestLL({ w: n.w }) });
    });
    const exact = byName(s.name) || byName(s.zh) || byName(s.en) || kwHit(s) || nm(s.name, s.zh, s.en, s.kw), fz = !exact && near(s.name), nameHit = exact || fz;
    if (word && city && c !== city) return;
    if (nameHit || (word && !(word.only && s.tag !== "shop") && (hitZh(s.zh) || (word.photo && s.photo) || (word.tag === s.tag && !word.zh.length && !word.kinds && !word.photo)))) {
      const sameCity = !city || c === city;
      const cityTag = !sameCity ? `📍 ${(CITIES[c] && CITIES[c].th) || c} (ต่างเมือง) · ` : "";
      add({ star: true, city: c, sameCity, nameHit, fz, name: s.name, disp: typeof spDisp === "function" ? spDisp(s) : s.name, zh: s.zh, en: s.en, sub: s.desc + (suggestLL(s) ? "" : " · พิกัด: " + navName(tripCountry()) + " จะหาให้ตอนกดนำทาง"), type: cityTag + (s.photo ? "📸 จุดถ่ายรูปฮิต · " : "⭐ ที่เที่ยวแนะนำ · ") + (trHasBadge(s) ? trBadgeText(s) + " · " : "") + TAG[s.tag], tag: s.tag, icon: TAGI[s.tag], ll: suggestLL(s) });
    }
  }));
  if (city) {
    (POI[city] || []).forEach(r => {
      const kd = POI_KIND[r[5]] || POI_KIND.attraction;
      const nameHit = byName(r[2]) || byName(r[3]) || byName(r[4]) || byName(r[7]) || nm(r[2], r[3], r[4], r[7]);
      const hit = nameHit || (word && ((word.kinds && word.kinds.includes(r[5]) && !(word.not || []).some(k => r[2].includes(k))) || (hitZh(r[2]) && word.tag !== "eat" && word.tag !== "cafe")));
      if (hit) add({ nameHit, city, sameCity: true, name: r[4] || r[3] || r[7] || r[2], disp: LANG === "en" ? r[3] || r[7] || r[2] : "", zh: r[2], en: r[3] || r[7] || "", sub: kd[1], type: kd[0] + " " + kd[1], tag: kd[2], icon: kd[0], ll: GEO.fromWgs([r[0], r[1]], countryOfCity(city)) });
    });
    const food = await loadFood(city);
    food.forEach(r => {
      const zh = r[2], cu = r[5] || "";
      const isFoodWord = word && (word.tag === "eat" || word.tag === "cafe");
      const nameHit = word && word.only ? [zh, r[3], r[6]].some(x => x && String(x).toLowerCase().includes(ql)) : byName(zh) || byName(r[3]) || byName(r[6]) || nm(zh, r[3], r[6]);   // "ห้าง" ขยายเป็น mall แล้วไปโดน "Small …"
      const hit = nameHit || (word && isFoodWord && (hitZh(zh) || word.cu.some(c => cu.includes(c)) || (!!word.am && word.am.includes(r[4]))));
      if (!hit) return;
      const t = r[4] === "c" ? "cafe" : "eat", fic = foodIcon(zh, cu, r[4]);
      const ct = cuisineTh(cu), lab = FOOD_TYPE[r[4]] + (ct ? " · " + ct : isFoodWord && word.th !== "ร้านอาหาร" && !word.th.includes(FOOD_TYPE[r[4]]) ? " · " + word.th : "");
      add({ nameHit, city, sameCity: true, name: r[3] || r[6] || zh, zh, en: r[3] || r[6] || "", sub: lab, type: fic + " " + lab, tag: t, icon: fic, ll: GEO.fromWgs([r[0] / 1e5, r[1] / 1e5], countryOfCity(city)), food: true });
    });
  }
  const rank = x => {
    const d = x.d ?? 50, cb = x.sameCity === false ? 10000 : 0;
    const ex = qn.length >= 2 && [x.name, x.zh, x.en].some(s => s && normName(s).includes(qn)) ? 2000 : 0;   // ชื่อมีคำค้นทั้งคำ มาก่อนที่ตรงแค่คำขยาย (สวน → park)
    return cb - ex + (x.fz ? 3000 : 0) + (x.star && x.nameHit ? d - 1000 : x.nameHit ? d - 100 : word ? d - (x.star ? .5 : 0) : d + (x.food ? 4 : 0) - (x.star ? 8 : 0));
  };
  out.sort((a, b) => rank(a) - rank(b));
  return { word, city, list: out.slice(0, 30) };
}

/* ออนไลน์: Photon + Nominatim (OpenStreetMap) ค้นขนานกัน และขยายรัศมีอัตโนมัติเมื่อไม่เจอใกล้จุดอ้างอิง */
const CITY_EN = { chengdu: "Chengdu", beijing: "Beijing", shanghai: "Shanghai", harbin: "Harbin", chongqing: "Chongqing", guangzhou: "Guangzhou", shenzhen: "Shenzhen", xian: "Xi'an", hangzhou: "Hangzhou", tokyo: "Tokyo", osaka: "Osaka", kyoto: "Kyoto", sapporo: "Sapporo", fukuoka: "Fukuoka", kunming: "Kunming", lijiang: "Lijiang", zhangjiajie: "Zhangjiajie", suzhou: "Suzhou" };
let webCtl = null;
async function fetchWithTimeout(url, ms, signal) {
  const ctl = new AbortController();
  const tid = setTimeout(() => ctl.abort(), ms);
  const onAbort = () => ctl.abort();
  if (signal) signal.addEventListener("abort", onAbort, { once: true });
  try {   // หมดเวลาครอบทั้งการเชื่อมต่อและการอ่านเนื้อหา (เดิมหยุดจับเวลาก่อนอ่านจบ เน็ตสะดุดตรงนั้น = ค้าง) · แข่งกับตัวจับเวลาเอง ไม่พึ่งว่า fetch จะยอมยกเลิก
    return await Promise.race([fetch(url, { signal: ctl.signal }).then(async r => r.ok ? await r.json() : null),
      new Promise((_, no) => ctl.signal.addEventListener("abort", () => no(new Error("timeout")), { once: true }))]);
  } finally {
    clearTimeout(tid);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}
async function photonSearch(q, anchor, wide, signal) {
  const f4 = n => n.toFixed(4);
  let near = "";
  if (anchor.ll && !wide) {
    const w = GEO.toWgs(anchor.ll, countryOfLL(anchor.ll));
    near = `&lat=${f4(w[1])}&lon=${f4(w[0])}&bbox=${[w[0] - 1.2, w[1] - .9, w[0] + 1.2, w[1] + .9].map(f4).join(",")}`;
  } else if (anchor.ll) {
    const w = GEO.toWgs(anchor.ll, countryOfLL(anchor.ll));
    near = `&lat=${f4(w[1])}&lon=${f4(w[0])}`;
  }
  try {
    const j = await fetchWithTimeout(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}${near}&limit=8&lang=default`, 2500, signal);   // lang=default = ชื่อท้องถิ่น (จีน) ไม่ใช่ชื่ออังกฤษตามภาษาเครื่อง
    if (!j) return webFail();
    return (j.features || []).map(f => {
      const p = f.properties || {}, c = f.geometry && f.geometry.coordinates; if (!c || !p.name) return null;
      const co = p.countrycode ? String(p.countrycode).toLowerCase() : countryOfLL([c[0], c[1]]);
      const ll = GEO.fromWgs([c[0], c[1]], co), where = [p.district, p.city].filter(Boolean).join(" · ");
      const [ic, lab, tag] = osmTypeTh(p.osm_key, p.osm_value);
      return { web: true, src: "Photon", name: p.name, zh: p.name, en: /[a-z]/i.test(p.name) ? p.name : "", sub: lab + (where ? " · " + where : ""), type: ic + " " + lab, tag, icon: ic, ll, d: anchor.ll ? km(anchor.ll, ll) : null };
    }).filter(Boolean);
  } catch (e) { return webFail(); }
}
/* Nominatim ห้ามทำ autocomplete: เรียกเฉพาะตอนผู้ใช้กด Enter/ปุ่มค้น และเว้นห่างอย่างน้อย 1 วินาทีต่อคำขอ */
let nomNext = 0;
async function nominatimSearch(q, anchor, city, wide, signal) {
  const wait = nomNext - Date.now();
  nomNext = Math.max(Date.now(), nomNext) + 1000;
  if (wait > 0) await new Promise(res => setTimeout(res, wait));
  if (signal && signal.aborted) return [];
  const f4 = n => n.toFixed(4);
  let box = "";
  const co = wide && city && CITIES[city] ? countryOfCity(city) : countryOfLL(anchor.ll);
  const centerLL = wide && city && CITIES[city] ? GEO.fromWgs(CITIES[city].center, co) : anchor.ll;
  if (centerLL) {
    const w = GEO.toWgs(centerLL, co);
    const dx = wide ? 2.5 : 1.0, dy = wide ? 2.0 : 0.8;
    box = `&viewbox=${[w[0] - dx, w[1] + dy, w[0] + dx, w[1] - dy].map(f4).join(",")}&bounded=${wide ? 0 : 0}`;
  }
  try {
    const j = await fetchWithTimeout(`https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&limit=8&addressdetails=1&namedetails=1${box}`, 5000, signal);
    if (!j) return webFail();
    return (Array.isArray(j) ? j : []).map(x => {
      const lon = +x.lon, lat = +x.lat; if (!isFinite(lon) || !isFinite(lat)) return null;
      const name = x.name || String(x.display_name || "").split(",")[0].trim(); if (!name) return null;
      const addr = x.address || {};
      const rco = addr.country_code ? String(addr.country_code).toLowerCase() : countryOfLL([lon, lat]);
      const ll = GEO.fromWgs([lon, lat], rco);
      const where = [addr.suburb || addr.district || addr.county, addr.city || addr.town].filter(Boolean).join(" · ");
      const [ic, lab, tag] = osmTypeTh(x.category || x.class, x.type);
      const nd = x.namedetails || {}, cjk = s => /[\u4e00-\u9fff\u3040-\u30ff]/.test(s || ""), zh = [nd["name:zh-Hans"], nd["name:zh"], nd["name:ja"], nd.name, name].find(cjk) || name;   // ช่องชื่อจีนใช้โชว์คนขับ/ค้นใน Amap ต้องเป็นอักษรจีนจริง
      return { web: true, src: "OSM", name, zh, en: /[a-z]/i.test(name) ? name : nd["name:en"] || "", sub: lab + (where ? " · " + where : ""), type: ic + " " + lab, tag, icon: ic, ll, d: anchor.ll ? km(anchor.ll, ll) : null };
    }).filter(Boolean);
  } catch (e) { return webFail(); }
}
const webFail = () => Object.assign([], { fail: true }), WEB_FAR_KM = 150;
/* generic = คำหมวดหมู่ (ช้อป/วัด/กาแฟ): ผลที่ไกลเกิน WEB_FAR_KM ไม่มีประโยชน์ ตัดออก · failed = ทุกแหล่งล่ม/หมดเวลา */
async function webSearch(q, anchor, city, useNom, generic) {
  if (navigator.onLine === false) return { list: [], expanded: false, failed: true };
  try { webCtl && webCtl.abort(); } catch (e) { }
  webCtl = new AbortController();
  const sig = webCtl.signal;
  const cityEn = city ? CITY_EN[city] : "";
  const needCityHint = cityEn && !new RegExp(cityEn, "i").test(q) && !/[\u4e00-\u9fff]/.test(q);
  const nomQ = needCityHint ? `${q} ${cityEn}` : q;
  const cjkQ = !generic && /^[\u4e00-\u9fff]{2,}$/.test(q) ? q : "";
  const dedup = arr => arr.filter(x => !(generic && x.d > WEB_FAR_KM)).filter((x, i, a) => !a.slice(0, i).some(y => (normName(y.name) === normName(x.name) || normName(y.zh) === normName(x.zh)) && (!y.ll || !x.ll || km(y.ll, x.ll) < .4)));
  const nom = (w) => useNom ? nominatimSearch(nomQ, anchor, city, w, sig) : Promise.resolve([]);
  const [p1, n1] = await Promise.all([photonSearch(q, anchor, false, sig), nom(false)]);
  let merged = dedup([...n1, ...p1]);
  let expanded = false, failed = !!p1.fail && (!useNom || !!n1.fail);
  if (!merged.length && !failed && !sig.aborted) {
    expanded = true;
    const [p2, n2] = await Promise.all([photonSearch(q, anchor, true, sig), nom(true)]);
    merged = dedup([...n2, ...p2]);
    failed = !merged.length && !!p2.fail && (!useNom || !!n2.fail);
  }
  if (cjkQ && merged.length === 1 && !/[\u4e00-\u9fff\u3040-\u30ff]/.test(merged[0].zh)) merged[0].zh = cjkQ;   // แผนที่ไม่มีชื่อจีน แต่ผู้ใช้พิมพ์จีนมาเอง และเจอที่เดียว
  return { list: merged, expanded, failed };
}
/* โหลดข้อมูลร้านของเมืองในทริปไว้ล่วงหน้า (ใช้ค้นตอนออฟไลน์ได้) */
setTimeout(() => { try { const c = tripCity(); if (CITIES[c]) loadFood(c); } catch (e) { } }, 4000);
const amapNear = (kw, ll) => NAV.near(kw, ll, ll ? countryOfLL(ll) : tripCountry());

/* กล่องค้นหาในหน้าต่างเพิ่มสถานที่ onPick(x) = เติมฟอร์ม, onAdd(x) = เพิ่มเข้าแผนทันที */
function findBoxHTML() {
  const an = findAnchors();
  return `<div class="fd">
    <div class="fd-in"><span aria-hidden="true">🔎</span><input id="fd-q" type="search" placeholder="${tripCountry() === "jp" ? "ค้นชื่อ ไทย / English / 日本語 หรือวางข้อความจาก Google Maps" : "ค้นชื่อ ไทย / English / 中文 หรือวางข้อความจาก Amap"}" autocomplete="off" enterkeyhint="search"><button type="button" id="fd-go" class="btn" style="min-height:44px;font-size:15px">ค้น</button></div>
    ${an.length ? `<label class="fd-near">ค้นใกล้ <select id="fd-a">${an.map((a, i) => `<option value="${i}">${esc(a.label)}</option>`).join("")}</select></label><button type="button" class="btn fd-nb" id="fd-nb">📌 ที่เที่ยวใกล้ๆ จุดนี้</button>` : ""}
    <div id="fd-res"></div></div>`;
}
function bindFindBox(onPick, onAdd, onToggle) {
  const inp = $("#fd-q"), res = $("#fd-res"), sel = $("#fd-a"), an = findAnchors();
  if (!inp) return;
  const nb = $("#fd-nb"); if (nb) nb.onclick = () => { const a = an[sel ? +sel.value : 0]; if (a && a.ll && typeof nearbyDialog === "function") nearbyDialog(a.ll, a.nm || a.label, a.at); };
  let seq = 0, timer = null, last = { list: [] };
  const anchor = () => an[sel ? +sel.value : 0] || an[0] || { ll: null, label: "" };
  const row = (x, i) => `<div class="sg-row fd-row" data-fdpick="${i}">${placeThumb(x.zh, x.icon)}<div class="sg-b"><b>${x.star ? "⭐ " : ""}${esc(x.disp || x.name)}</b>${x.en && x.en !== (x.disp || x.name) ? `<span class="sg-en">${esc(x.en)}</span>` : ""}${x.zh !== (x.disp || x.name) ? `<span class="sg-z">${esc(x.zh)}</span>` : ""}${x.type ? `<span class="fd-type">${esc(x.type)}</span>` : ""}${x.sub && x.type && !x.type.includes(x.sub) && !x.sub.startsWith(x.type.replace(/^\S+ /, "")) ? `<span class="sg-d">${esc(x.sub)}</span>` : ""}${anchor().ll && x.d != null ? `<span class="nb-m">${fmtDist(x.d)} จาก${esc(anchor().label.replace(/^ที่พัก: /, "ที่พัก ").replace(/^\d+\. /, ""))}${x.d < 2.5 ? " · เดิน ~" + walkMin(x.d) + " นาที" : ""}</span>` : ""}<span class="fd-links">${x.ll ? `<a class="rw-lk" href="${esc(markerUrl(x.ll, x.zh))}" target="_blank" rel="noopener">📍 ดูหมุด</a>` : ""}${reviewLinkHTML(x, "⭐ คะแนน/รีวิว")}</span></div><button class="sg-add" data-fdadd="${i}" aria-label="เพิ่ม ${esc(x.name)}">+</button></div>`;
  const draw = (r, web, loadingWeb, parsed, failed) => {
    const raw = inp.value.trim();
    if (!raw) { res.innerHTML = ""; onToggle && onToggle(false); return; }
    onToggle && onToggle(true);
    const a = anchor();
    const all = r.list.concat((web || []).filter(w => !r.list.some(x => normName(x.zh) === normName(w.zh) || (x.ll && w.ll && km(x.ll, w.ll) < .2 && normName(x.name) === normName(w.name)))));
    last = { list: all };
    const searchQ = parsed && parsed.cleanQ ? parsed.cleanQ : raw;
    const kw = r.word ? (r.word.zh[0] || r.word.th) : searchQ;
    const shortNote = parsed && parsed.isShortLink && !parsed.cleanQ
      ? `<p class="mut" style="margin:6px 2px;color:var(--accent-ink)">ลิงก์ย่ออ่านชื่อ/พิกัดจากเบราว์เซอร์โดยตรงไม่ได้ กรุณาก๊อปเฉพาะ "ชื่อสถานที่" มาวางแทน หรือเปิดลิงก์แล้ววางที่อยู่เต็มในช่องตำแหน่งด้านล่าง</p>` : "";
    const cleanNote = parsed && parsed.wasCleaned && parsed.cleanQ
      ? `<div class="fd-hint">ตัดข้อความแชร์เหลือชื่อ: <b>${esc(parsed.cleanQ)}</b></div>` : "";
    const statusLine = loadingWeb
      ? `<p class="mut" style="margin:6px 2px">⏳ กำลังค้นออนไลน์…</p>`
      : failed ? `<p class="mut" style="margin:6px 2px" role="status">${all.length ? "ค้นออนไลน์ไม่ได้ชั่วคราว แสดงเฉพาะที่มีในแอป" : "ไม่พบในแอป และค้นออนไลน์ไม่ได้ชั่วคราว"} กดปุ่มด้านล่างเพื่อค้นใน ${navName(tripCountry())}</p>`
      : (!all.length ? `<p class="mut" style="margin:6px 2px">ไม่พบในแอปและแผนที่ออนไลน์ ลองค้นชื่อ${tripCountry() === "jp" ? "ญี่ปุ่น" : "จีน"} หรือกดปุ่มด้านบน/ด้านล่างเพื่อตรวจใน ${navName(tripCountry())}</p>` : "");
    res.innerHTML = `${shortNote}${cleanNote}${r.word && a.ll ? `<div class="fd-hint">หา <b>${esc(r.word.th)}</b> ใกล้${esc(a.label.replace(/^\d+\. /, ""))} · เรียงจากใกล้ไปไกล</div>` : ""}
      ${all.length ? `<div class="sg-list">${all.map(row).join("")}</div>` : ""}${statusLine}
      <a class="btn fd-amap" href="${esc(amapNear(kw, a.ll))}" target="_blank" rel="noopener">🔎 ค้น "${esc(kw)}" ใน ${navName(a.ll ? countryOfLL(a.ll) : tripCountry())}${a.ll ? " รอบจุดนี้" : ""} (มีรีวิว/คะแนน)</a>
      <p class="mut" style="margin:6px 2px 0;font-size:15px">ข้อมูลร้าน/สถานที่จาก OpenStreetMap อาจไม่ครบหรือร้านปิดไปแล้ว แตะ "ดูหมุด" เพื่อตรวจตำแหน่งก่อน หรือก๊อปชื่อ/ลิงก์เต็มจาก ${navName(tripCountry())} มาวาง · รูปที่เที่ยวจาก Wikimedia Commons ร้านอาหารยังไม่มีรูป</p>`;
  };
  const run = async (explicit) => {
    const my = ++seq, raw = inp.value.trim(), a = anchor();
    if (!raw) { res.innerHTML = ""; onToggle && onToggle(false); return; }
    const parsed = parsePastedPlace(raw);
    const q = parsed.cleanQ || raw;
    const city = (a.ll && cityAt(a.ll)) || (CITIES[tripCity()] ? tripCity() : null);
    const wantWeb = q.length >= 2 && navigator.onLine !== false && !(parsed.isShortLink && !parsed.cleanQ);
    // ค้นในเครื่องและออนไลน์ขนานกันทุกครั้ง ไม่รอให้ผลในเครื่องน้อยกว่า 5
    const localP = (async () => {
      let r = await findPlaces(q, a);
      if (!r.list.length && parsed.baseQ && parsed.baseQ !== q) r = await findPlaces(parsed.baseQ, a);
      return r;
    })();
    const webQueryPromise = localP.then(r => {
      if (my !== seq) return [];
      draw(r, [], wantWeb, parsed);
      return r;
    });
    const webQ = parsed.baseQ && parsed.baseQ !== q ? parsed.baseQ : q;
    const webP = wantWeb ? webQueryPromise.then(r => {
      const wq = r && r.word && r.word.zh[0] ? (q.split(/\s+/).length > 1 ? q : r.word.zh[0]) : webQ;
      return webSearch(wq, a, r && r.city ? r.city : city, explicit === true, !!(r && r.word));
    }).catch(() => ({ list: [], failed: true })) : Promise.resolve({ list: [], expanded: false, failed: navigator.onLine === false });
    const [r, webRes] = await Promise.all([localP.catch(() => ({ word: null, list: [] })), webP]);
    if (my !== seq) return;
    draw(r, webRes.list || [], false, parsed, webRes.failed);
  };
  inp.oninput = () => { clearTimeout(timer); timer = setTimeout(() => run(false), 250); };
  inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); run(true); } };
  const go = $("#fd-go"); if (go) go.onclick = e => { e.stopPropagation(); clearTimeout(timer); run(true); };
  if (sel) sel.onchange = () => run(false);
  res.onclick = e => {
    const add = e.target.closest("[data-fdadd]"), pick = e.target.closest("[data-fdpick]");
    if (e.target.closest("a")) return;
    e.stopPropagation();
    if (add) { const x = last.list[+add.dataset.fdadd]; if (x) { onAdd(x); add.outerHTML = `<span class="sg-ok">✓</span>`; } return; }
    if (pick) { const x = last.list[+pick.dataset.fdpick]; if (x) onPick(x); }
  };
}
