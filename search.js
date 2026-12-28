/* ===== ค้นหาสถานที่ตอนเพิ่ม: พิมพ์ชื่อ หรือสิ่งที่อยากหา (เช่น หม้อไฟ) หรือวางข้อความ/ลิงก์จาก Amap/Google Maps =====
   แหล่งข้อมูลในเครื่อง: ที่เที่ยวแนะนำ (SUGGEST + SPOTS) + ที่เที่ยว OSM (POI) + ร้านอาหาร/คาเฟ่ OSM (food/<city>.json)
   ออนไลน์ขนานกัน: Photon + Nominatim (OpenStreetMap) พร้อมขยายรัศมีค้นอัตโนมัติ และปุ่มค้นต่อใน Amap */

/* คำไทย -> คำค้นภาษาจีน / ประเภทอาหารใน OSM / ประเภทที่เที่ยว */
const FIND_WORDS = [
  { re: /มหาวิทยาลัย|\buniversity\b/i, th: "มหาวิทยาลัย", zh: ["大学"], kinds: [], tag: "see" },
  { re: /ร้านขายยา|ร้านยา|pharmacy|drug ?store/i, th: "ร้านขายยา", zh: ["药房", "药店"], kinds: [], tag: "shop" },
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
  { re: /กาแฟ|คาเฟ่|coffee|cafe|starbucks|luckin|ส?ตาร์?บั[คก](?:ส์)?|ลัคกิ้?น/i, th: "กาแฟ/คาเฟ่", zh: ["咖啡", "星巴克", "瑞幸"], cu: ["coffee_shop", "coffee"], am: "c", tag: "cafe" },
  { re: /ขนม|ของหวาน|เบเกอรี่|เค้ก|dessert|bakery/i, th: "ของหวาน/เบเกอรี่", zh: ["甜品", "蛋糕", "面包", "烘焙", "糖水"], cu: ["dessert", "cake", "bakery", "ice_cream"], tag: "cafe" },
  { re: /ร้านอาหาร|อาหาร|ของกิน|ที่กิน|restaurant|food/i, th: "ร้านอาหาร", zh: [], cu: [], am: "rf", tag: "eat" },
  { re: /จุดถ่ายรูป|ถ่ายรูป|ถ่ายภาพ|วิวสวย|ไอจี|instagram|photo ?spot/i, th: "จุดถ่ายรูป", zh: [], photo: true, tag: "see" },
  { re: /วัด|temple/i, th: "วัด", zh: ["寺"], not: ["清真"], kinds: ["temple", "worship"], tag: "see" },
  { re: /ศาลเจ้า/, th: "ศาลเจ้า", zh: ["宫", "观", "庙", "祠"], kinds: ["taoist", "confucian"], tag: "see" },
  { re: /พิพิธภัณฑ์|museum/i, th: "พิพิธภัณฑ์", zh: ["博物馆", "美术馆"], kinds: ["museum", "gallery"], tag: "see" },
  { re: /จุดชมวิว|ชมวิว|viewpoint/i, th: "จุดชมวิว", zh: ["观景"], kinds: ["viewpoint"], tag: "see" },
  { re: /สวนสัตว์|\bzoo\b/i, th: "สวนสัตว์", zh: ["动物园", "熊猫繁育", "熊猫基地", "野生动物"], kinds: ["zoo"], tag: "see" },
  { re: /แพนด้า|panda/i, th: "แพนด้า", zh: ["熊猫"], kinds: [], tag: "see" },
  { re: /สวนสนุก|theme ?park/i, th: "สวนสนุก", zh: ["欢乐谷", "游乐园", "乐园", "迪士尼"], kinds: ["theme_park"], tag: "see" },
  { re: /ถนนคนเดิน|walking street/i, th: "ถนนคนเดิน", zh: ["步行街"], kinds: ["street"], tag: "shop" },
  { re: /เอาต์เล็ต|เอาท์เล็ท|เอ้าท์เล็ท|outlet/i, th: "เอาต์เล็ต", zh: ["奥特莱斯", "奥莱"], kinds: [], tag: "shop" },
  { re: /ห้างสรรพสินค้า|ห้าง|(?:แหล่ง|ที่)?ช[้๊]?[อ็]+[้๊]?ป(?:ปิ้?ง?)?|\bmall\b|\bshop(?:s|ping)?\b/i, th: "ช้อป/ห้าง", zh: ["商场", "百货", "购物中心", "购物公园", "IFS", "太古里"], kinds: ["mall"], tag: "shop", only: true },
  { re: /สนามบิน|airport/i, th: "สนามบิน", zh: ["机场", "国际机场"], kinds: [], tag: "see" },
  { re: /สถานีรถไฟ|train ?station|railway ?station/i, th: "สถานีรถไฟ", zh: ["火车站", "高铁站", "东站", "南站", "西站", "北站"], zhRe: /站(?:$|[（(])/, kinds: ["station"], tag: "see" },
  { re: /โรงแรม|ที่พัก|hotel/i, th: "โรงแรม", zh: ["酒店", "宾馆", "饭店", "民宿"], kinds: [], tag: "see" },
  { re: /โรงน้ำชา|ร้านน้ำชา|tea ?house/i, th: "โรงน้ำชา", zh: ["茶馆", "茶楼", "茶社"], cu: ["tea"], tag: "cafe" },
  { re: /ตลาด|market/i, th: "ตลาด", zh: ["市场", "集市"], kinds: ["market"], tag: "shop" },
  { re: /สวนสาธารณะ|สวน|park/i, th: "สวน", zh: ["公园"], kinds: ["park"], tag: "see" }
];
/* ชื่อแบรนด์ในหมวดร้าน: พิมพ์แบรนด์ไหน สาขาแบรนด์นั้นต้องมาก่อนร้านอื่นในหมวดเดียวกัน */
const FIND_BRANDS = [[/starbucks|สตาร์?บั[คก]/i, /星巴克|starbucks|スターバックス/i], [/luckin|ลัคกิ้?น/i, /瑞幸|luckin/i], [/mc ?donald|แมคโดนั|แม็คโดนั|^แมค$/i, /麦当劳|mcdonald|マクドナルド/i], [/kfc|เคเอฟซี/i, /肯德基|kfc|ケンタッキー/i], [/pizza ?hut|พิซซ่าฮัท/i, /必胜客|pizza ?hut/i], [/heytea|เฮย์?ที/i, /喜茶|heytea/i], [/mixue|มี่เสวี่ย/i, /蜜雪|mixue/i], [/cha ?gee|ชาจี/i, /霸王茶姬|chagee/i], [/แพนด้า|panda/i, /熊猫繁育|熊猫基地/]];
/* คำค้นภาษาญี่ปุ่นของแต่ละหมวด (ทริปญี่ปุ่น: ค้นออนไลน์/Google Maps ด้วยคำจีนไม่ได้ผล) */
const FIND_JA = { "ช้อป/ห้าง": "ショッピングモール", "กาแฟ/คาเฟ่": "カフェ", "ร้านอาหาร": "レストラン", "วัด": "寺", "ศาลเจ้า": "神社", "พิพิธภัณฑ์": "博物館", "ตลาด": "市場", "สวน": "公園", "สวนสัตว์": "動物園", "แพนด้า": "パンダ", "สวนสนุก": "遊園地", "ปิ้งย่าง": "焼肉", "เส้น/บะหมี่": "ラーメン", "อาหารญี่ปุ่น": "寿司", "หม้อไฟ": "鍋料理", "ของหวาน/เบเกอรี่": "スイーツ", "ชานม": "タピオカ", "เกี๊ยว/ติ่มซำ": "餃子", "จุดชมวิว": "展望台", "สถานีรถไฟ": "駅", "สนามบิน": "空港", "โรงแรม": "ホテル", "ถนนคนเดิน": "商店街", "เอาต์เล็ต": "アウトレット", "พิซซ่า": "ピザ", "มังสวิรัติ": "ベジタリアン", "ฮาลาล": "ハラール", "ร้านขายยา": "薬局", "มหาวิทยาลัย": "大学" };
const findTerm = (w, ll) => w ? (countryOfLL(ll) === "jp" ? FIND_JA[w.th] : w.zh[0]) || "" : "";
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
  "歷": "历", "史": "史", "傳": "传", "統": "统", "遺": "遗", "址": "址", "寶": "宝", "藏": "藏", "佛": "佛",
  "運": "运", "灣": "湾", "島": "岛", "廳": "厅", "寧": "宁", "濱": "滨", "蘇": "苏", "漢": "汉", "黃": "黄", "劍": "剑", "鄉": "乡", "藥": "药", "畫": "画", "戲": "戏", "賓": "宾", "灘": "滩", "澤": "泽"
};
/* ตัวเต็ม→ตัวย่อของอักษรที่ใช้ในข้อมูลแอปและใบจอง (คู่ละ 2 ตัว) */
"愛爱奧奥鰲鳌壩坝擺摆貝贝邊边財财倉仓測测產产滻浐長长廠厂陳陈誠诚衝冲儲储創创叢丛從从達达帶带單单彈弹當当蕩荡燈灯澱淀電电釣钓頂顶動动鬥斗鵝鹅兒儿爾尔發发範范紡纺墳坟豐丰峯峰楓枫灃沣鋒锋復复撫抚幹干崗岗槓杠鋼钢閣阁鴿鸽鞏巩溝沟購购顧顾歸归韓韩蠔蚝鎬镐賀贺鶴鹤恆恒橫横紅红鴻鸿後后戶户樺桦懷怀歡欢暉晖匯汇輝辉濟济積积紀纪薊蓟計计記记賈贾駕驾筧笕將将蔣蒋講讲嬌娇較较結结進进淨净勁劲徑径涇泾經经荊荆鏡镜靜静舊旧舉举劇剧覺觉軍军凱凯塊块來来賴赖蘭兰嵐岚瀾澜籃篮藍蓝覽览勞劳麗丽瀝沥禮礼籬篱裏里裡里鯉鲤聯联蓮莲褳裢連连兩两涼凉獵猎臨临嶺岭靈灵劉刘籠笼婁娄蘆芦陸陆魯鲁鷺鹭巒峦倫伦輪轮羅罗蘿萝鑼锣騾骡綠绿媽妈螞蚂馬马貿贸夢梦閔闵鳴鸣繆缪內内紐纽農农盤盘鵬鹏蘋苹鋪铺啓启啟启棲栖氣气騎骑錢钱強强喬乔僑侨慶庆頃顷權权羣群饒饶榮荣灑洒賽赛剎刹曬晒陝陕設设聖圣師师溼湿濕湿獅狮視视壽寿樞枢樹树稅税順顺駟驷孫孙筍笋臺台壇坛曇昙濤涛騰腾條条銅铜頭头圖图塗涂團团託托駝驼窪洼爲为為为偉伟衛卫圍围韋韦溫温務务吳吴塢坞鵡鹉細细峽峡蝦虾鹹咸現现線线賢贤嘯啸曉晓蕭萧協协謝谢興兴繡绣潯浔燻熏亞亚巖岩煙烟鹽盐閻阎楊杨鴦鸯窯窑業业義义儀仪憶忆議议誼谊驛驿應应櫻樱營营鸚鹦擁拥湧涌遊游餘余員员圓圆淵渊遠远鴛鸳嶽岳悅悦粵粤約约韻韵棗枣皁皂閘闸張张趙赵貞贞徵征鄭郑織织腫肿鍾钟築筑顓颛莊庄狀状資资總总縱纵請请於于時时間间處处導导終终輸输說说説说話话認认識识這这還还沒没給给讓让見见與与專专絲丝丟丢嚴严個个麼么烏乌習习爭争畝亩親亲億亿們们價价衆众眾众優优夥伙傘伞傷伤俠侠側侧儂侬倆俩儉俭傾倾黨党養养冊册寫写馮冯況况凍冻準准減减鳧凫劃划剛刚別别勸劝辦办勱劢勳勋盧卢滷卤臥卧卻却厲厉壓压釐厘廂厢廚厨廝厮叄叁參参變变敘叙疊叠葉叶喫吃嗎吗聽听諮咨響响啞哑喚唤噴喷囂嚣堅坚塹堑牆墙壯壮聲声殼壳壺壶備备夾夹奪夺奐奂奮奋婦妇娛娱嬤嬷實实審审憲宪對对尋寻堯尧屆届屬属嶼屿峴岘崍崃巔巅幣币帥帅簾帘幫帮並并廬庐庫库廢废棄弃彌弥彎弯錄录彥彦態态戀恋愷恺憫悯慘惨願愿懶懒戰战執执揚扬護护報报擔担撥拨揮挥撈捞攬揽攝摄搖摇攤摊斂敛數数齋斋斷断無无暘旸顯显晉晋樸朴雜杂傑杰極极構构槍枪櫃柜檸柠柵栅標标棧栈棟栋櫟栎欄栏慄栗樣样檔档檢检欞棂稜棱檳槟歐欧殘残殯殡畢毕氳氲滄沧滬沪瀘泸潔洁淺浅漿浆濃浓淶涞渙涣潤润澗涧漁渔滿满灤滦濰潍潛潜竈灶災灾爐炉燉炖爛烂燴烩燙烫熱热煥焕燜焖爺爷犛牦牽牵犧牺猶犹獨独獄狱獻献瑪玛瑋玮瓏珑瓊琼瑤瑶甕瓮暢畅療疗盞盏監监蓋盖盜盗礦矿碼码磚砖硯砚礎础碩硕確确鹼碱祿禄禪禅離离種种祕秘稱称穠秾穌稣窩窝竇窦競竞筆笔箋笺箏筝籌筹籤签簡简類类糧粮糉粽級级紉纫緯纬純纯納纳綸纶紛纷紙纸紺绀練练組组紹绍繞绕繪绘絳绛絡络絕绝絞绞繼继綺绮維维綿绵綢绸綜综緬缅纜缆締缔編编緣缘縉缙縫缝繽缤網网罰罚罷罢羨羡翹翘聶聂職职肅肃腸肠餚肴膠胶脈脉腦脑腳脚臘腊艦舰節节葦苇蒼苍薦荐薈荟蔭荫蒞莅萊莱瑩莹鶯莺螢萤薩萨蔥葱薔蔷藪薮虛虚蟲虫蟻蚁蠶蚕蜆蚬蠻蛮螄蛳蠟蜡銜衔裝装規规覓觅觴觞觸触訂订討讨訓训訊讯許许論论證证評评譯译試试詩诗誕诞詢询該该語语誤误諸诸諾诺課课調调談谈諧谐諭谕諦谛謙谦謐谧譚谭負负貢贡貨货質质貪贪貫贯貳贰貼贴貴贵費费賞赏賜赐贈赠贍赡贏赢贛赣躍跃蹤踪軌轨軒轩轉转軟软軸轴輕轻軾轼輔辅輛辆輯辑轅辕轄辖遼辽遷迁過过邁迈跡迹選选遜逊遞递邏逻遙遥鄧邓鄔邬鄒邹鄰邻鬱郁醬酱釀酿採采鑑鉴釘钉釗钊欽钦鈞钧鉤钩鈎钩鉢钵缽钵鑽钻鉑铂鈴铃鉚铆鎧铠銘铭鑄铸鏈链銷销鎖锁錫锡錠锭鍵键鏤镂鎔镕鏞镛問问閒闲鬧闹聞闻閩闽閱阅閲阅閶阊闡阐闊阔闔阖闕阙隊队陣阵隴陇險险隨随隱隐隸隶難难雛雏霧雾韃鞑韜韬頓顿頌颂預预領领頡颉頤颐頻频穎颖題题顏颜額额颯飒飄飘飆飙饜餍飩饨飾饰飼饲餌饵餅饼餛馄餡馅饞馋饃馍饅馒馴驯驅驱駒驹駐驻驕骄駱骆驫骉驪骊驗验駿骏騏骐鮑鲍鮮鲜鯽鲫鯰鲶鯨鲸鷗鸥鴉鸦鸞鸾鵑鹃鷂鹞鷹鹰麥麦齊齐齡龄龜龟鐘钟鍾钟臺台檯台裏里裡里綫线線线麪面".match(/../g).forEach(p => { TRAD_SIMP[p[0]] = p[1]; });
const trad2simp = s => String(s || "").replace(/[\u4e00-\u9fff]/g, ch => TRAD_SIMP[ch] || ch);
const normName = s => trad2simp(s).normalize("NFD").toLowerCase().replace(/[̀-ͯ็-๎]/g, "").replace(/[\s'’·\-_.,()（）【】「」『』]/g, "");

/* คำทั่วไป ไทย/อังกฤษ -> คำที่มักอยู่ในชื่อจีน/อังกฤษ (ใช้ค้นชื่อสถานที่ ไม่ต้องพิมพ์ครบ) */
const NAME_ALIAS = [
  [/วัด|temple|monastery/i, ["temple", "monastery", "寺"]], [/ศาลเจ้า|shrine/i, ["shrine", "temple", "祠", "庙", "宫", "神社"]],
  [/สวน|park|garden/i, ["park", "garden", "公园", "公園", "花园", "园林", "庭園"]], [/พิพิธภัณฑ์|museum/i, ["museum", "博物馆", "博物館", "美术馆"]],
  [/(?:หมี)?แพนด้า|panda/i, ["panda", "熊猫"]], [/ตรอก|ซอย|alley|lane/i, ["alley", "lane", "xiang", "巷", "横丁"]], [/ถนน|street|road/i, ["street", "road", "街", "路", "通り"]],
  [/สะพาน|bridge/i, ["bridge", "桥", "橋"]], [/ภูเขา|เขา|mount|mountain/i, ["mount", "mountain", "山"]], [/ทะเลสาบ|lake/i, ["lake", "湖"]],
  [/ตลาด|market/i, ["market", "市场", "市場", "夜市"]], [/สถานี|station/i, ["station", "站", "駅"]], [/ห้าง|mall/i, ["mall", "商场", "百货", "购物中心"]], [/plaza/i, ["plaza", "广场"]],
  [/หอคอย|หอ|tower/i, ["tower", "塔", "タワー"]], [/พระราชวัง|วัง|palace/i, ["palace", "宫", "城"]], [/กำแพงเมืองจีน|great ?wall/i, ["great wall", "长城"]],
  [/เมืองโบราณ|ancient ?town|old ?town/i, ["ancient town", "old town", "古镇", "古城", "古街"]], [/สวนสัตว์|zoo/i, ["zoo", "动物园"]], [/ปราสาท|castle/i, ["castle", "城", "城跡"]],
  [/ทะเล|beach|sea/i, ["beach", "sea", "海", "ビーチ"]], [/น้ำพุร้อน|ออนเซ็น|onsen|hot ?spring/i, ["onsen", "hot spring", "温泉"]], [/สนามบิน|airport/i, ["airport", "机场", "空港"]],
  [/โรงแรม|hotel/i, ["hotel", "酒店", "宾馆", "饭店", "ホテル"]]
];
/* ชื่อไทยที่ถอดเสียงจากจีนสะกดได้หลายแบบ (ปี้เผิงโกว / ปี้เพิ้งโกว): ยุบวรรณยุกต์ การันต์ พยัญชนะเสียงเดียวกัน และสระสั้น-ยาว ให้เหลือรูปเดียวก่อนเทียบ */
const TH_SOUND_MAP = Object.fromEntries([["ขคฃฅฆ", "ก"], ["ชฌซศษส", "ฉ"], ["ญ", "ย"], ["ฎฏดฐฑฒถทธ", "ต"], ["ณ", "น"], ["ผพภบป", "พ"], ["ฝ", "ฟ"], ["ฬร", "ล"], ["ห", "ฮ"], ["ีึื", "ิ"], ["ู", "ุ"], ["แ", "เ"], ["โ", "อ"]].flatMap(([a, b]) => [...a].map(c => [c, b])));
/* เสียง "อะ/อา" เขียนได้หลายแบบ (ัน, าน, ไ, าย) จึงตัดออกให้เหลือตัวสะกด */
const thaiKey = s => String(s || "").split(" · ")[0].replace(/[(（].*$/, "").replace(/[ก-ฮ][ิุ]?์/g, "").replace(/[^ก-ฮะ-ฺเ-ๅ]/g, "").replace(/ห(?=[ลนมงยรว])/g, "").replace(/[ไใ]([ก-ฮ])/g, "$1ย").replace(/ำ/g, "ม").replace(/[ะาัๅ็ฺ]/g, "").replace(/./g, c => TH_SOUND_MAP[c] || c);
const TH_KEYS = new Map();   // ชื่อ → รูปย่อ (คิดครั้งเดียว ค้นทุกตัวอักษรที่พิมพ์)
const thaiKeyOf = s => { let k = TH_KEYS.get(s); if (k === undefined) TH_KEYS.set(s, k = thaiKey(s)); return k; };
/* ใกล้เคียงพอไหม: เป็นส่วนหนึ่งของชื่อ หรือต่างจากช่วงใดช่วงหนึ่งของชื่อไม่เกิน 1 เสียง (คำยาวมาก 2) */
function thaiNear(q, k) {
  if (q.length < 3 || k.length < q.length - 1) return false;
  if (q.length >= 4 ? k.includes(q) : k === q) return 2;   // 2 = เสียงตรง · 1 = เพี้ยนเล็กน้อย
  const lim = q.length >= 10 ? 2 : q.length >= 6 ? 1 : 0; if (!lim) return false;
  let row = new Array(k.length + 1).fill(0);
  for (let i = 1; i <= q.length; i++) { const n = [i]; for (let j = 1; j <= k.length; j++) n[j] = Math.min(n[j - 1] + 1, row[j] + 1, row[j - 1] + (q[i - 1] === k[j - 1] ? 0 : 1)); row = n; }
  return Math.min(...row) <= lim ? 1 : 0;
}
/* คำทั่วไปหน้าชื่อ (วัด ถนน เขา ...) ตัดออกก่อนเทียบเสียง · คำประกอบในประโยคค้น (แถว ใกล้ อร่อย) ไม่ใช่ชื่อสถานที่ */
const TH_PRE = /^(?:พระใหญ่|พระราชวัง|พิพิธภัณฑ์|เมืองโบราณ|หมู่บ้าน|อุทยาน|ทะเลสาบ|สถานี|ศาลเจ้า|ภูเขา|เกาะ|ตรอก|ถนน|ตลาด|ห้าง|ย่าน|เขา|สวน|วัด|หาด|หอ)/;
const TH_COMMON = /เชียง(?:ใหม่|ราย)|กรุงเทพ|พัทยา|ภูเก็ต|กระบี่|ธนาคาร|โรงพยาบาล|คลินิก|ห้องน้ำ|นวด|สปา|รองเท้า|เสื้อผ้า|คาราโอเกะ|ข้าวซอย|เอทีเอ็ม|ปั๊ม|ที่จอดรถ/;
const TH_FILL = "reserve|ร้าน|แหล่ง|ซื้อของ|ศูนย์|หมี(?=$)|ปลา|สด|แถว|ใกล้|ย่าน|บริเวณ|รอบ|ละแวก|อร่อย|ยอดฮิต|ฮิต|ดัง|แนะนำ|เด็ด|ดี|ที่|ใน|นัด|กลางคืน|กลางแจ้ง|เช้า|สาธารณะ|สวย|ท้องถิ่น|เมือง|จีน|ถูก|ใหญ่|ๆ";
/* ชื่อเมืองล้วนๆ ไม่พอจะชี้สถานที่ ("ปราสาทโอซาก้า" ต้องไม่ได้ทุกอย่างที่มีคำว่าโอซาก้า) */
let CITY_KEYS = null;
const isCityName = s => { if (!CITY_KEYS) CITY_KEYS = new Set(Object.keys(CITIES).flatMap(c => [CITIES[c].th, CITIES[c].zh, CITY_EN[c]].filter(Boolean).flatMap(x => [normName(x), thaiKey(x)])).concat(["โตเกียว", "โอซาก้า", "เกียวโต"].map(thaiKey)).filter(x => x.length > 1)); return CITY_KEYS.has(normName(s)) || (/[ก-ฮ]/.test(s) && CITY_KEYS.has(thaiKey(s))); };
const NAME_SYN = [[/ประชาชน/, ["人民", "people"]], [/ถนนปักกิ่ง/, ["北京路"]]];   // ชื่อแปล (ไม่ใช่ถอดเสียง)
function findRest(q, word, city) {   // ส่วนที่เป็นชื่อสถานที่ในคำค้นที่มีคำหมวดหมู่ ("กาแฟ แถวไท่กู่หลี่" → "ไท่กู่หลี่") ไม่มี = ""
  const c = CITIES[city], drop = new RegExp("^(?:" + TH_FILL + ")+|(?:" + TH_FILL + ")+$", "gi");
  let t = q.replace(word.re, " "); if (c) [c.th, c.zh, CITY_EN[city]].forEach(x => { if (x) t = t.replace(new RegExp(x, "ig"), " "); });
  t = t.split(/\s+/).map(x => x.replace(drop, "")).filter(Boolean).join(" ").trim();
  const n = normName(t); return n.length >= (/[\u4e00-\u9fff]/.test(n) ? 2 : 3) && !FIND_WORDS.some(w => w !== word && normName(t.replace(w.re, "")).length < 2) ? t : "";
}
/* คำค้นหลายคำ (เว้นวรรค) ต้องเจอครบทุกคำ ในชื่อไทย/อังกฤษ/จีน/พินอิน ตัวไหนก็ได้ · คำทั่วไปขยายเป็นอังกฤษ/จีนให้ */
function nameMatcher(q) {
  const spaced = String(q || "").replace(/([\u4e00-\u9fff])([a-z0-9])/gi, "$1 $2").replace(/([a-z0-9])([\u4e00-\u9fff])/gi, "$1 $2");
  const toks = spaced.split(/\s+/).filter(t => normName(t).length >= 1);
  /* คำขยาย (วัด → temple/寺) ใช้แทนได้เฉพาะเมื่อคำนั้นเป็นคำทั่วไปล้วนๆ · "วัดเหวินซู" ต้องเจอ "เหวินซู" ไม่ใช่วัดไหนก็ได้ · คำไทยต้องขึ้นต้นคำ ("เหอ" ไม่ใช่ "หอ") */
  const groups = toks.map(t => { const a = [normName(t)]; NAME_ALIAS.forEach(([re, v]) => { const m = re.exec(t); if (!m || (m.index && /[ก-ฮ]/.test(m[0]))) return; const rest = normName(t.replace(m[0], "")); if (rest.length >= 2) { if (/[ก-ฮ]/.test(m[0]) && !isCityName(rest)) a.push(rest); return; } v.forEach(x => a.push(/^[a-z ]+$/.test(x) ? new RegExp("(?:^|[^a-z])" + x) : normName(x))); }); NAME_SYN.forEach(([re, v]) => { if (re.test(t)) a.push(...v); }); return a; });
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

const FOOD = {}, FOOD_CITIES = ["beijing", "chengdu", "chongqing", "guangzhou", "hangzhou", "harbin", "shanghai", "shenzhen", "xian"];   // เมืองที่มีไฟล์ร้านอาหาร (food/<เมือง>.json) เมืองอื่นไม่ต้องไปขอไฟล์ที่ไม่มี
function loadFood(city) {
  if (!FOOD_CITIES.includes(city)) return Promise.resolve([]);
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

/* ข้อมูลร้าน/ที่เที่ยวเมืองจีนโหลดทีละเมือง: รอไม่เกินครู่เดียว มีเท่าไหนค้นเท่านั้นก่อน ครบแล้วค่อยค้นซ้ำ (run() ใน bindFindBox) */
let CN_ALL_OK = typeof loadAllCn !== "function", CN_ALL_P = null;
function cnAll() { if (CN_ALL_OK) return null; return CN_ALL_P || (CN_ALL_P = loadAllCn().then(() => { CN_ALL_OK = true; }, () => { CN_ALL_P = null; })); }
/* 3 แบบ: หมวดล้วน ("กาแฟ") · ชื่อสถานที่ ("ชุนซีลู่") · หมวด+ชื่อ ("กาแฟ ไท่กู่หลี่" = หมวดนั้นใกล้ที่นั้น, "วัดเหวินซู" = ที่นั้นเอง) */
async function findPlaces(q, anchor) {
  q = String(q || "").trim(); if (!q) return { word: null, list: [] };
  const pend = cnAll(); if (pend) await Promise.race([pend, new Promise(r => setTimeout(r, 700))]);
  /* หลายหมวดในคำเดียว: คำที่ขึ้นก่อนคือหมวด ("พิพิธภัณฑ์เสฉวน" = พิพิธภัณฑ์) · "ร้านอาหาร" กว้างที่สุด ใช้เมื่อไม่มีหมวดอื่น */
  const lead = q.split(/ใกล้|แถว|ข้าง|ติด|\bnear\b/i)[0], wq = FIND_WORDS.some(w => w.re.test(lead)) ? lead : q;   // "ร้านอาหารใกล้โรงแรม" = หาร้านอาหาร
  const word = FIND_WORDS.map((w, i) => { const m = w.re.exec(wq); return m && { w, k: (w.th === "ร้านอาหาร" ? 1e3 : w.th === "แพนด้า" && /^สวน/.test(q) ? -50 : 0) + m.index + i / 1e3 }; }).filter(Boolean).sort((a, b) => a.k - b.k).map(x => x.w)[0] || null;
  const city = (anchor.ll && cityAt(anchor.ll)) || (CITIES[tripCity()] ? tripCity() : null), jp = !!city && countryOfCity(city) === "jp";
  const rest = word ? findRest(q, word, city) : "", catOnly = !!word && !rest;
  const names = [...new Set([q, rest].filter(Boolean))].map(x => ({ l: x.toLowerCase(), n: normName(x), re: /^[a-z]{2,5}$/i.test(x) ? new RegExp("(?:^|[^a-z])" + x, "i") : null }));
  const byName = s => !!s && names.some(x => x.re ? x.re.test(s) : String(s).toLowerCase().includes(x.l) || (x.n.length >= 2 && normName(s).includes(x.n)));
  const nm = nameMatcher(rest || q), core0 = (rest || q).replace(TH_PRE, ""), core = isCityName(core0) ? q : core0, tq = !catOnly && /[ก-ฮ]/.test(core) ? thaiKey(core) : "", near = s => !!tq && !!s && thaiNear(tq, thaiKeyOf(s));
  const kwHit = s => !!s.kw && names.some(x => x.n.length >= 2 && (String(s.kw).toLowerCase().includes(x.l) || normName(s.kw).includes(x.n)));
  const hit = (kw, ...f) => f.some(byName) || kw || (!catOnly && nm(...f)) ? 1 : 0;   // 1 = ชื่อตรง
  const hitZh = zh => !!word && (word.zhRe ? word.zhRe.test(zh) : word.zh.some(k => zh.includes(k))) && !(word.not || []).some(k => zh.includes(k));
  const isFoodWord = !!word && (word.tag === "eat" || word.tag === "cafe"), foodTag = t => t === "eat" || t === "cafe", tagOk = t => !!word && foodTag(t) === isFoodWord;
  const named = [], cats = [], seen = new Set();
  /* พิมพ์ชื่อเต็มของที่ไหนมา ที่นั้นในเมืองนี้ต้องขึ้นก่อนเสมอ ไม่ว่าในชื่อจะมีคำหมวดหมู่อะไรปนอยู่ ("Zoo Coffee", "พิพิธภัณฑ์ซูโจว") */
  const bq = normName(q), more = !word || normName(q.replace(word.re, "")).length > 0, nmQ = /[a-z]/i.test(q) && /\S\s+\S/.test(q) ? nameMatcher(q) : null;
  const isFull = f => more && bq.length >= 3 && (f.some(z => z && String(z).split(/[(（)）]| · /).some((y, i) => { const n = normName(y); return i ? n.startsWith(bq) : n.includes(bq); })) || !!nmQ && nmQ(...f));
  const full = [], add = (x, isName, fz) => {
    const k = x.zh + "|" + (x.ll ? x.ll[0].toFixed(3) + "," + x.ll[1].toFixed(3) : ""); if (seen.has(k)) return; seen.add(k);
    x.d = anchor.ll && x.ll ? km(anchor.ll, x.ll) : null; x.nameHit = isName; x.fz = fz; if (x.sameCity !== false && isFull([x.name, x.zh, x.en])) full.push(x); (isName ? named : cats).push(x);
  };
  Object.keys(SUGGEST).filter(cityShown).forEach(c => SUGGEST[c].forEach(s => {
    const sameCity = !city || c === city;
    if (!catOnly) (s.nb || []).forEach(n => {   // ที่เที่ยวใกล้ฐานทริปนอกเมือง (เช่น ทะเลสาบ/เมืองใกล้ปี้เผิงโกว)
      const h = hit(false, n.th, n.z, n.e), fz = !h && near(n.th); if (!h && !fz) return;
      const ct = (typeof NB_CAT !== "undefined" && NB_CAT[n.ct]) || ["📍", "สถานที่"];
      add({ city: c, sameCity, name: n.th || n.z, disp: LANG === "en" ? n.e || n.z : "", zh: n.z, en: n.e || "", sub: ct[1], type: ct[0] + " " + ct[1], tag: "see", icon: ct[0], ll: suggestLL({ w: n.w }) }, true, fz);
    });
    const h = hit(kwHit(s), s.name, s.zh, s.en), fz = !h && near(s.name);
    const cat = !!word && sameCity && tagOk(s.tag) && (hitZh(s.zh) || (catOnly && !!h) || (word.photo && s.photo) || (s.tag === word.tag && (word.only || jp && (word.am || word.th === "กาแฟ/คาเฟ่") || (!word.zh.length && !word.kinds && !word.photo))));
    const isName = !catOnly && !!(h || fz); if (!isName && !cat && !(sameCity && isFull([s.name, s.zh, s.en]))) return;
    const cityTag = !sameCity ? `📍 ${(CITIES[c] && CITIES[c].th) || c} (ต่างเมือง) · ` : "";
    add({ star: true, cat, city: c, sameCity, name: s.name, disp: typeof spDisp === "function" ? spDisp(s) : s.name, zh: s.zh, en: s.en, sub: s.desc + (suggestLL(s) ? "" : " · พิกัด: " + navName(tripCountry()) + " จะหาให้ตอนกดนำทาง"), type: cityTag + (s.photo ? "📸 จุดถ่ายรูปฮิต · " : "⭐ ที่เที่ยวแนะนำ · ") + (trHasBadge(s) ? trBadgeText(s) + " · " : "") + TAG[s.tag], tag: s.tag, icon: TAGI[s.tag], ll: suggestLL(s) }, isName, fz);
  }));
  if (city) {
    (POI[city] || []).forEach(r => {
      const kd = POI_KIND[r[5]] || POI_KIND.attraction, h = hit(false, r[2], r[3], r[4], r[7]);
      const cat = !!word && !isFoodWord && (r[5] !== "place" || (catOnly && !!h)) && (!!(word.kinds && word.kinds.includes(r[5]) && !(word.not || []).some(k => r[2].includes(k))) || hitZh(r[2]) || (catOnly && !!h)), isName = !catOnly && !!h;
      if (isName || cat || isFull([r[2], r[3], r[4], r[7]])) add({ cat, city, sameCity: true, name: r[4] || r[3] || r[7] || r[2], disp: LANG === "en" ? r[3] || r[7] || r[2] : "", zh: r[2], en: r[3] || r[7] || "", sub: kd[1], type: kd[0] + " " + kd[1], tag: kd[2], icon: kd[0], more: r.more, al: r[8], ll: GEO.fromWgs([r[0], r[1]], countryOfCity(city)) }, isName, false);
    });
    (await loadFood(city)).forEach(r => {
      const zh = r[2], cu = r[5] || "", h = hit(false, zh, r[3], r[6]);
      const cat = isFoodWord && (hitZh(zh) || word.cu.some(c => cu.includes(c)) || (!!word.am && word.am.includes(r[4])) || (catOnly && !!h)), isName = !catOnly && !!h && (!word || isFoodWord);
      if (!isName && !cat && !isFull([zh, r[3], r[6]])) return;
      const t = r[4] === "c" ? "cafe" : "eat", fic = foodIcon(zh, cu, r[4]);
      const ct = cuisineTh(cu), lab = FOOD_TYPE[r[4]] + (ct ? " · " + ct : isFoodWord && word.th !== "ร้านอาหาร" && !word.th.includes(FOOD_TYPE[r[4]]) ? " · " + word.th : "");
      add({ cat, city, sameCity: true, name: r[3] || r[6] || zh, zh, en: r[3] || r[6] || "", sub: lab, type: fic + " " + lab, tag: t, icon: fic, ll: GEO.fromWgs([r[0] / 1e5, r[1] / 1e5], countryOfCity(city)), food: true }, isName, false);
    });
  }
  const dist = x => x.d ?? 9000;   // ไม่รู้พิกัด = ท้ายรายการ
  let hits = named.some(x => !x.fz) ? named.filter(x => !x.fz || (x.fz === 2 && (x.cat || (word && word.re.test(x.name))))) : named;   // มีชื่อที่ตรงอยู่แล้ว ไม่ต้องเดาตัวสะกด
  /* เดาตัวสะกดเฉพาะเมืองนี้ก่อน ไม่กี่รายการ · คำไทยทั่วไป/จังหวัดไทยไม่ใช่ชื่อจีนที่สะกดเพี้ยน */
  if (hits.length && hits.every(x => x.fz)) { const strong = hits.filter(x => x.fz === 2), near1 = hits.filter(x => x.sameCity !== false); hits = TH_COMMON.test(q) ? [] : strong.length ? strong : (near1.length ? near1 : hits).slice(0, 6); }
  const brand = (FIND_BRANDS.find(b => b[0].test(q)) || [])[1], isBrand = x => !!brand && [x.name, x.zh, x.en].some(z => z && brand.test(z));
  const tier = x => (isBrand(x) ? -5 : 0) + (x.sameCity === false ? 20 : 0) + (word && !x.cat ? 5 : 0) - (word && word.re.test(x.name) ? 3 : 0) + (x.fz === 1 ? 2 : 0) + (names.some(n => [x.name, x.zh, x.en].some(s => s && normName(s).startsWith(n.n))) ? 0 : 1) + (x.food ? 3 : x.star ? 0 : 1);
  hits.sort((a, b) => tier(a) - tier(b) || dist(a) - dist(b));
  const fr = x => { const n = [x.name, x.zh, x.en].filter(Boolean).map(z => normName(String(z).split(" · ")[0].replace(/[(（].*$/, ""))); return n.includes(bq) ? 0 : n.some(z => z.startsWith(bq)) ? 1 : 2; };
  const eatQ = !!word && foodTag(word.tag); full.sort((a, b) => (eatQ ? 0 : foodTag(a.tag) - foodTag(b.tag)) || (a.ll ? 0 : 1) - (b.ll ? 0 : 1) || fr(a) - fr(b) || (a.food ? 1 : 0) - (b.food ? 1 : 0) || dist(a) - dist(b));
  /* v168: แถวจาก poi-more.js ที่เป็นที่เดียวกับอีกแถวในผล (ชื่อหลัก/ชื่อจีนเดียวกัน หรือต่างกันแค่คำบอกประเภท) โชว์แถวเดียว · ตัดเฉพาะเมื่ออีกแถวอยู่ในผลจริง */
  const czh = city ? CITIES[city].zh : "", core2 = z => z.replace(/\s*[（(].*$/, "").replace(/中国|人民|革命|国家|遗址|风景|旅游|景区|度假|古镇|古城|购物中心|民俗村|文化|历史|街区|区$/g, "").replace(czh, "");
  const twin = (x, y) => !y.food && x.ll && y.ll && !/[-—]|观景|店[)）]?$/.test(y.zh) && (d => y.zh === x.zh ? d < 5 : d < 1.2 && core2(x.zh).length > 1 && core2(x.zh) === core2(y.zh))(km(x.ll, y.ll));
  const once = l => l.filter((x, i) => !x.more || !l.some((y, j) => y !== x && y.sameCity !== false && (y.zh === x.al && !!x.al || (!y.more || j < i) && (!!x.al && y.al === x.al || twin(x, y)))));
  const back = (w, list, at) => ({ word: w, city, list: once(at ? list : [...new Set([...full, ...list])]).slice(0, 30), near: at || null, pend: CN_ALL_OK ? null : pend });
  if (!word) return back(null, hits);
  /* ชื่อเต็มที่พิมพ์ตรงกับสถานที่ ("พิพิธภัณฑ์ซูโจว") หรือแบรนด์ที่พิมพ์ มาก่อนของในหมวดเดียวกันที่ใกล้กว่า */
  const kq = more && /[ก-ฮ]/.test(q) ? thaiKey(q) : "";
  const top = x => { const f = [x.name, x.zh, x.en].filter(Boolean); return isBrand(x) ? 1 : !rest && kq.length >= 6 && thaiKeyOf(x.name).includes(kq) ? 1 : 0; };
  const byDist = l => l.sort((a, b) => top(b) - top(a) || dist(a) - (a.star ? .5 : 0) - (dist(b) - (b.star ? .5 : 0)));
  if (catOnly || !hits.length) return back(word, byDist(cats.filter(x => x.cat)));
  /* จุดอ้างอิง = ตัวสถานที่เอง ไม่ใช่ร้านที่มีชื่อย่านนั้นในวงเล็บสาขา ("ตงจื่อโข่ว (สาขาไท่กู่หลี่)") */
  const rk = thaiKey(core0), rn = normName(rest), own = x => word.re.test(x.name) || [x.name, x.zh, x.en].some(z => z && normName(String(z).replace(TH_PRE, "")).startsWith(rn)) || (rk.length >= 3 && thaiKey(String(x.name).replace(TH_PRE, "")).startsWith(rk)) ? 0 : 2;
  const at = hits.filter(x => x.sameCity !== false && x.ll).map((x, i) => [own(x) + (foodTag(x.tag) ? 1 : 0) + (x.food ? 1 : 0) + i / 1e3, x]).sort((a, b) => a[0] - b[0]).map(x => x[1])[0];
  if (full.length) return back(null, hits);   // ในเมืองนี้มีที่ชื่อนี้อยู่จริง ไม่ใช่ หมวด+ย่าน
  if (!at) return back(word, [...hits, ...byDist(cats)]);   // มีแต่ต่างเมือง: ต่อด้วยของหมวดนั้นในเมืองนี้
  if (word.re.test(at.name) || [at.name, at.zh, at.en].some(z => z && normName(z).includes(names[0].n))) return back(null, hits);   // ชื่อที่พิมพ์คือสถานที่ประเภทนั้นอยู่แล้ว (วัดเหวินซู)
  [...cats, ...hits].forEach(x => { if (x.ll) x.d = km(at.ll, x.ll); });
  return back(word, [...(at.cat ? [at] : []), ...byDist(hits.filter(x => x.cat).concat(cats)), at].filter((x, i, a) => a.indexOf(x) === i), at);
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
async function webSearch(q, anchor, city, useNom, generic, onPart) {
  if (navigator.onLine === false) return { list: [], expanded: false, failed: true };
  try { webCtl && webCtl.abort(); } catch (e) { }
  webCtl = new AbortController();
  const sig = webCtl.signal;
  const cityEn = city ? CITY_EN[city] : "";
  const needCityHint = cityEn && !new RegExp(cityEn, "i").test(q) && !/[\u4e00-\u9fff]/.test(q);
  const nomQ = needCityHint ? `${q} ${cityEn}` : q;
  const cjk = s => /[\u4e00-\u9fff\u3040-\u30ff]/.test(s || "");
  const dedup = arr => arr.filter(x => !(generic && x.d > WEB_FAR_KM)).sort((a, b) => cjk(b.zh) - cjk(a.zh)).filter((x, i, a) => !a.slice(0, i).some(y => (normName(y.name) === normName(x.name) || normName(y.zh) === normName(x.zh) || (y.ll && x.ll && km(y.ll, x.ll) < .03 && y.type === x.type)) && (!y.ll || !x.ll || km(y.ll, x.ll) < .4)));
  const nom = (w) => useNom ? nominatimSearch(nomQ, anchor, city, w, sig) : Promise.resolve([]);
  const part = async pr => { const l = await pr; if (l.length && onPart && !sig.aborted) onPart(dedup([...l])); return l; };   // แหล่งไหนตอบก่อนโชว์ก่อน ไม่ต้องรออีกแหล่ง
  const [p1, n1] = await Promise.all([part(photonSearch(q, anchor, false, sig)), part(nom(false))]);
  let merged = dedup([...n1, ...p1]);
  let expanded = false, failed = !merged.length && !!p1.fail && (!useNom || !!n1.fail);
  if (!merged.length && !failed && !sig.aborted) {
    expanded = true;
    const [p2, n2] = await Promise.all([photonSearch(q, anchor, true, sig), nom(true)]);
    merged = dedup([...n2, ...p2]);
    failed = !merged.length && !!(p2.fail || n2.fail || p1.fail || n1.fail);   // แหล่งใดล่มแล้วไม่เจออะไร = ยังสรุปไม่ได้ว่า "ไม่พบ"
  }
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
  let seq = 0, timer = null, last = { list: [] }, busyQ = ""; const added = new Set(), addKey = x => x.zh + "|" + (x.ll ? x.ll.join() : "");
  const anchor = () => an[sel ? +sel.value : 0] || an[0] || { ll: null, label: "" };
  let from = "";
  const row = (x, i) => `<div class="sg-row fd-row" data-fdpick="${i}">${placeThumb(x.zh, x.icon)}<div class="sg-b"><b>${x.star ? "⭐ " : ""}${esc(x.disp || x.name)}</b>${x.en && x.en !== (x.disp || x.name) ? `<span class="sg-en">${esc(x.en)}</span>` : ""}${x.zh !== (x.disp || x.name) ? `<span class="sg-z">${esc(x.zh)}</span>` : ""}${x.type ? `<span class="fd-type">${esc(x.type)}</span>` : ""}${x.sub && x.type && !x.type.includes(x.sub) && !x.sub.startsWith(x.type.replace(/^\S+ /, "")) ? `<span class="sg-d">${esc(x.sub)}</span>` : ""}${anchor().ll && x.d != null ? `<span class="nb-m">${fmtDist(x.d)} จาก${esc(from || anchor().label.replace(/^ที่พัก: /, "ที่พัก ").replace(/^\d+\. /, ""))}${x.d < 2.5 ? " · เดิน ~" + walkMin(x.d) + " นาที" : ""}</span>` : ""}<span class="fd-links">${x.ll ? `<a class="rw-lk" href="${esc(markerUrl(x.ll, x.zh))}" target="_blank" rel="noopener">📍 ดูหมุด</a>` : ""}${reviewLinkHTML(x, "⭐ คะแนน/รีวิว")}</span></div>${added.has(addKey(x)) ? `<span class="sg-ok">✓</span>` : `<button class="sg-add" data-fdadd="${i}" aria-label="เพิ่ม ${esc(LANG === "en" ? x.disp || x.en || x.name : x.name)}">+</button>`}</div>`;
  const draw = (r, web, loadingWeb, parsed, failed) => {
    const raw = inp.value.trim();
    if (!raw) { res.innerHTML = ""; onToggle && onToggle(false); return; }
    onToggle && onToggle(true);
    const a = anchor();
    const all = r.list.concat((web || []).filter(w => !r.list.some(x => normName(x.zh) === normName(w.zh) || (x.ll && w.ll && km(x.ll, w.ll) < .2 && normName(x.name) === normName(w.name)))));
    last = { list: all };
    const searchQ = parsed && parsed.cleanQ ? parsed.cleanQ : raw;
    const at = r.near, atNm = at ? String(at.disp || at.name).split(" · ")[0] : "", atLL = at && at.ll ? at.ll : a.ll; from = atNm;
    const kw = r.word ? findTerm(r.word, atLL) || r.word.th : searchQ;
    const shortNote = parsed && parsed.isShortLink && !parsed.cleanQ
      ? `<p class="mut" style="margin:6px 2px;color:var(--accent-ink)">ลิงก์ย่ออ่านชื่อ/พิกัดจากเบราว์เซอร์โดยตรงไม่ได้ กรุณาก๊อปเฉพาะ "ชื่อสถานที่" มาวางแทน หรือเปิดลิงก์แล้ววางที่อยู่เต็มในช่องตำแหน่งด้านล่าง</p>` : "";
    const cleanNote = parsed && parsed.wasCleaned && parsed.cleanQ
      ? `<div class="fd-hint">ตัดข้อความแชร์เหลือชื่อ: <b>${esc(parsed.cleanQ)}</b></div>` : "";
    const statusLine = loadingWeb
      ? `<p class="mut" style="margin:6px 2px">⏳ กำลังค้นออนไลน์…</p>`
      : failed ? `<p class="mut" style="margin:6px 2px" role="status">${all.length ? "ค้นออนไลน์ไม่ได้ชั่วคราว แสดงเฉพาะที่มีในแอป" : "ไม่พบในแอป และค้นออนไลน์ไม่ได้ชั่วคราว"} กดปุ่มด้านล่างเพื่อค้นใน ${navName(tripCountry())}</p>`
      : (!all.length ? `<p class="mut" style="margin:6px 2px">ไม่พบในแอปและแผนที่ออนไลน์ ลองค้นชื่อ${tripCountry() === "jp" ? "ญี่ปุ่น" : "จีน"} หรือกดปุ่มด้านบน/ด้านล่างเพื่อตรวจใน ${navName(tripCountry())}</p>` : "");
    res.innerHTML = `${shortNote}${cleanNote}${r.word && a.ll ? `<div class="fd-hint">หา <b>${esc(r.word.th)}</b> ใกล้${esc(atNm || a.label.replace(/^\d+\. /, ""))} · เรียงจากใกล้ไปไกล</div>` : ""}
      ${all.length ? `<div class="sg-list">${all.map(row).join("")}</div>` : ""}${statusLine}
      <a class="btn fd-amap" href="${esc(amapNear(kw, atLL))}" target="_blank" rel="noopener">🔎 ค้น "${esc(kw)}" ใน ${navName(a.ll ? countryOfLL(a.ll) : tripCountry())}${a.ll ? " รอบจุดนี้" : ""} (มีรีวิว/คะแนน)</a>
      <p class="mut" style="margin:6px 2px 0;font-size:15px">ข้อมูลร้าน/สถานที่จาก OpenStreetMap อาจไม่ครบหรือร้านปิดไปแล้ว แตะ "ดูหมุด" เพื่อตรวจตำแหน่งก่อน หรือก๊อปชื่อ/ลิงก์เต็มจาก ${navName(tripCountry())} มาวาง · รูปที่เที่ยวจาก Wikimedia Commons ร้านอาหารยังไม่มีรูป</p>`;
  };
  const run = async (explicit) => {
    const raw = inp.value.trim(), a = anchor(), key = raw + "|" + (sel ? sel.value : "");
    if (explicit === true && raw && busyQ === key) return;   // กดค้นซ้ำคำเดิมระหว่างรอ = ไม่เริ่มใหม่ (ต้องเช็กก่อนนับรอบ ไม่งั้นผลของรอบแรกถูกทิ้ง)
    const my = ++seq;
    if (!raw) { res.innerHTML = ""; busyQ = ""; onToggle && onToggle(false); return; }
    busyQ = explicit === true ? key : "";
    if (!res.innerHTML) { onToggle && onToggle(true); res.innerHTML = `<p class="mut" style="margin:6px 2px" role="status">⏳ กำลังค้น…</p>`; }
    const parsed = parsePastedPlace(raw);
    const q = parsed.cleanQ || raw;
    const city = (a.ll && cityAt(a.ll)) || (CITIES[tripCity()] ? tripCity() : null);
    const wantWeb = q.length >= 2 && navigator.onLine !== false && !(parsed.isShortLink && !parsed.cleanQ);
    // ค้นในเครื่องและออนไลน์ขนานกันทุกครั้ง ไม่รอให้ผลในเครื่องน้อยกว่า 5
    let late = null, web = [], waiting = wantWeb, failed = false;
    const localP = (async () => {
      let r = await findPlaces(q, a);
      if (!r.list.length && parsed.baseQ && parsed.baseQ !== q) r = await findPlaces(parsed.baseQ, a);
      return r;
    })();
    const webQueryPromise = localP.then(r => {
      if (my !== seq) return [];
      draw(r, [], wantWeb, parsed);
      if (r.pend) r.pend.then(() => { if (my === seq) findPlaces(q, a).then(r2 => { if (my === seq) { late = r2; draw(r2, web, waiting, parsed, failed); } }); });   // ข้อมูลเมืองอื่นโหลดครบแล้ว เติมผล
      return r;
    });
    const webQ = parsed.baseQ && parsed.baseQ !== q ? parsed.baseQ : q;
    const webP = wantWeb ? webQueryPromise.then(r => {
      const t = r && findTerm(r.word, r.near ? r.near.ll : a.ll), wq = t ? (r.near ? r.near.zh + " " + t : t) : webQ;
      return webSearch(wq, a, r && r.city ? r.city : city, explicit === true, !!(r && r.word), l => { if (my === seq && !web.length) { web = l; draw(late || r, web, true, parsed); } });
    }).catch(() => ({ list: [], failed: true })) : Promise.resolve({ list: [], expanded: false, failed: navigator.onLine === false });
    const [r, webRes] = await Promise.all([localP.catch(() => ({ word: null, list: [] })), webP]);
    if (my !== seq) return; busyQ = ""; waiting = false; web = webRes.list || []; failed = webRes.failed;
    draw(late || r, web, false, parsed, failed);
  };
  inp.oninput = () => { clearTimeout(timer); timer = setTimeout(() => run(false), 250); };
  inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(timer); run(true); } };
  const go = $("#fd-go"); if (go) go.onclick = e => { e.stopPropagation(); clearTimeout(timer); run(true); };
  if (sel) sel.onchange = () => run(false);
  res.onclick = e => {
    const add = e.target.closest("[data-fdadd]"), pick = e.target.closest("[data-fdpick]");
    if (e.target.closest("a")) return;
    e.stopPropagation();
    if (add) { const x = last.list[+add.dataset.fdadd]; if (x) { added.add(addKey(x)); onAdd(x); add.outerHTML = `<span class="sg-ok">✓</span>`; } return; }
    if (pick) { const x = last.list[+pick.dataset.fdpick]; if (x) onPick(x); }
  };
}
