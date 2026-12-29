/* ===== v164: ใบจองรถ/รถบัส → ปักจุดขึ้นรถให้เอง =====
   ใบจองมักบอกจุดขึ้นรถเป็น "ทางออก X สถานีรถไฟใต้ดิน ..." ทั้งไทย (ถอดเสียง) จีน และอังกฤษ → หาสถานีในข้อมูลรถไฟฟ้าของแอป
   ทำในเครื่องทั้งหมด ข้อความในใบจองไม่ถูกส่งออกไปค้นที่ไหน · ข้อมูลมีตำแหน่งสถานี ไม่มีตำแหน่งทางออก จึงบอกผู้ใช้ตรงๆ ว่าหมุดอยู่กลางสถานี */
/* พินอิน → เสียงแบบเดียวกับ thaiKey (search.js) เพื่อเทียบกับคำถอดเสียงไทยที่สะกดได้หลายแบบ */
const PY_INI = { zh: "จ", ch: "ฉ", sh: "ฉ", b: "พ", p: "พ", m: "ม", f: "ฟ", d: "ต", t: "ต", n: "น", l: "ล", g: "ก", k: "ก", h: "ฮ", j: "จ", q: "ฉ", x: "ฉ", r: "ล", z: "จ", c: "ฉ", s: "ฉ", y: "ย", w: "ว", "": "อ" };
const PY_FIN = { a: "_", ai: "_ย", ei: "เ_ย", ao: "เ_", ou: "อ_ว", an: "_น", en: "เ_ิน", ang: "_ง", eng: "เ_ิง", ong: "_ง", i: "_ิ", ia: "เ_ิย", ie: "เ_ิย", iao: "เ_ิยว", iu: "_ิว", ian: "เ_ิยน", in: "_ิน", iang: "เ_ิยง", ing: "_ิง", iong: "_ง", u: "_ุ", ua: "_ว", uo: "_ว", uai: "_วย", ui: "_ุย", uan: "_วน", un: "_ุน", uang: "_วง", ue: "เ_วิย", o: "อ_", e: "เ_อ", er: "เอล" };
const PY_RE = /(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(iang|iong|uang|ang|eng|ing|ong|ian|iao|uai|uan|ai|ei|ao|ou|an|en|er|in|un|ia|ie|iu|ua|ui|ue|uo|a|o|e|i|u)/y;
/* ส่วนพินอินของชื่ออังกฤษของสถานี ("Chunxi Road" → chunxi) */
/* แยกเสียงที่ thaiKey ยุบรวมกัน (ซ่าง 上 ≠ ฉาง 场 · ตง 东 ≠ ถัง 塘) ใช้ตัดสินว่า "แน่ใจ" */
const PY_CLS = { d: "D", t: "T", g: "G", k: "K", b: "B", p: "P", s: "S", x: "S", ch: "C", q: "C" }, TH_CLS = { D: "ตดฎฏ", T: "ทถธฐฒฑ", G: "กฆ", K: "ขคฃฅ", B: "ปบ", P: "ผพภ", S: "ซสศษ", C: "ชฉฌ" };
const thaiRaw = s => String(s || "").replace(/[(（].*$/, "").replace(/[ก-ฮ][ิุ]?์/g, "").replace(/[^ก-ฮะ-ฺเ-ๅ]/g, "").replace(/ห(?=[ลนมงยรว])/g, "").replace(/[ไใ]([ก-ฮ])/g, "$1ย").replace(/ำ/g, "ม").replace(/[ะาัๅ็ฺ]/g, "");   // ขั้นตอนเดียวกับ thaiKey แต่ยังไม่ยุบเสียง
/* ฉาง (chang) ≠ ฉง (chong): thaiKey ตัดสระอาทิ้ง จึงเทียบสระหน้า "ง" แยก */
const thaiAng = w => (String(w || "").replace(/[ก-ฮ][ิุ]?์/g, "").replace(/[^ก-ฮะ-ฺเ-ๅ]/g, "").match(/.?.ง/g) || []).map(m => { const [p, v] = m.length === 3 ? [m[0], m[1]] : ["", m[0]]; return /[าัๅ]/.test(v) ? (p === "ว" ? "U" : "A") : v === "ว" ? "U" : /[ิีึืเแ]/.test(v) || (v === "ย" && /[ิี]/.test(p)) ? "" : "O"; }).join("");
const thaiSame = (raw, cls) => raw.length === cls.length && [...cls].every((c, i) => !TH_CLS[c] || TH_CLS[c].includes(raw[i]));
const PY_WORDS = /\b(?:road|street|avenue|station|stop|bus|coach|passenger|transport|terminal|railway|train|square|plaza|bridge|park|north|south|east|west|middle|gate|university|college|hospital|airport|temple|international|center|centre|city|new|district|lake|river|hall|of|the|exhibition|sports|stadium|museum|high|tech|zone|metro|subway|alleys?|lanes?|monastery|garden|village|mountain|palace|market|tower|interchange|overpass|tomb|town|community|industrial|logistics|government|people|peoples)\b/gi;
function pyKeys(e, z) {
  const full = pyFull(z), s = String(e || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(PY_WORDS, " ").replace(/[^a-z]/g, "");
  const r = s.length < 4 ? null : pyTh(s); if (!r) return full.length ? { py: "", th: "", c: "", a: "", tail: "", full } : null;
  return { py: s, th: r.k, c: r.c, a: r.a, tail: String(z || "").slice(r.n), full };
}
/* พินอินของตัวจีนที่อยู่ในชื่อสถานี: ชื่ออังกฤษหลายที่แปลความหมาย (People's Square) แต่ใบจองไทยถอดเสียงทั้งชื่อ (เหรินหมินกว่างฉ่าง) */
const STN_PY = "ai爱 an安岸庵鞍 ao坳奥翱鳌 ba八坝巴灞笆霸 bai摆柏白百 ban半坂板湴班 bang傍塝浜 bao保堡宝葆 bei北碑碚背贝陂 bi壁璧碧 bian边 bin宾滨 bing冰 bo伯博渤壆 bu不埠布步部 cai彩才菜蔡财 cang仓 cao曹漕草 ce测 cen岑 cha岔差茶 chan产浐 chang长厂场常昌 chao朝潮超 che车 chen宸辰陈 cheng城成澄程诚 chi池赤 chong冲崇重涌 chu储楚 chuan传川船 chuang创窗 chun春椿 ci慈次磁祠 cong丛从 cu簇 cui崔翠萃 cun寸村邨 da大打褡达 dai代带戴 dan丹单弹旦 dang当荡 dao岛稻道 de德 deng灯登磴等 di低地堤棣滴第迪的 dian佃店殿淀电甸靛 diao钓 die碟 ding丁定顶鼎 dong东冬动洞 dou斗 du度杜渡都 dui堆 dun墩 e阿鹅 er二儿尔珥 fa发垡法 fan帆繁翻范 fang坊房方纺芳 fei非飞 fen分坟芬 feng丰俸凤奉封峰枫沣锋风 fo佛 fu伏复孵富府抚甫福芙阜 gai溉 gan干甘 gang岗杠港钢 gao皋高 ge各葛阁鸽 gen根 geng耕耿 gong公共宫工巩拱 gou枸沟购 gu古固姑谷顾骨鼓 gua卦瓜 guan关冠官管观馆 guang光广 gui归桂 guo国果郭 ha哈 hai海 han含寒汉翰韩 hang杭航 hao号好浩蚝郝镐 he何合和河禾荷贺鹤 hei黑 heng恒横衡 hong洪红虹鸿 hou侯候后 hu呼户湖滹胡虎 hua化华桦花 huai怀槐淮 huan欢浣环 huang凰皇蝗隍黄 hui会卉回惠慧晖汇辉 huo火霍 ji吉基姬季技机济积箕纪蓟计记际鸡 jia佳假加嘉家架贾驾 jian健剑尖建笕箭 jiang将江疆蒋讲 jiao交娇教滘漖焦蕉角较郊 jie界结街 jin津近进金锦劲 jing井京净境径景泾经荆警镜靖静 jiu九旧 ju举剧局居巨桔聚菊 jue桷觉 jun军君 kai凯开 kan坎看 kang康 ke克客柯棵科 keng坑 kong控空 kou口 kuai块 kuan宽 kui魁 lai来赖 lan兰岚澜篮蓝览 lang塱朗浪蓢郎 lao劳老 le乐 lei雷 li丽力李梨沥犁理璃礼立篱荔里鲤黎 lian联莲裢连 liang两亮凉梁良 liao廖料 lie烈猎 lin临林麟 ling凌岭灵菱陵 liu六刘柳榴流琉留瘤 long笼隆龙 lou娄楼 lu潞芦路陆鲁鹭鹿麓 luan峦 lun伦轮 luo洛罗萝落锣骡 lv绿 ma妈孖蚂马 mao帽猫茂茅贸 mei媒梅美 men门 meng梦檬 mi米蜜 mian棉面 miao庙缪 min民闵 ming命明鸣 mo模磨莫 mu墓木牡牧睦穆 nan南 nei内 nen嫩 ni倪尼泥 nian年念碾 niang娘 ning宁 niu牛纽 nong农弄 pa琶 pai牌 pan潘番盘蟠 pao炮 pei培 pen盆 peng彭朋蓬鹏 pi匹郫 pin品 ping坪屏平苹萍 po坡泊 pu圃埔普浦蒲铺 qi七启器奇旗栖气汽碁祁起骑麒 qian前千茜钱 qiang强 qiao乔侨桥 qie茄 qin琴秦 qing庆清青顷 qiu球秋邱 qu区曲渠 quan全权棬泉 qun群 ran冉然 rao饶 ren人仁 rong荣蓉融 ru儒如 rui瑞 sa洒 sai赛 san三 sen森 sha刹沙 shai晒 shan善山杉陕 shang上商尚 shao少稍芍邵韶 she佘蛇设 shen沈深申神莘身 sheng升圣生盛省胜 shi世事十士室市师式湿狮石视什 shou受寿首 shu书恕戍曙术枢树殊熟薯蜀 shuang双 shui水税 shun顺 si司四寺思泗驷 song宋松淞 su苏 sun孙笋 suo所 ta塔踏 tai台太泰 tan坛坦昙檀滩潭碳 tang唐堂塘棠 tao桃洮涛淘陶 teng腾藤 ti体提 tian天田 tiao条跳 tie铁 ting亭汀 tong同桐潼瞳童筒通铜 tou头投 tu图土涂 tuan团 tun屯 tuo托沱驼 wa洼瓦 wai外 wan万宛湾 wang旺望王 wei为伟卫围圩威尾微未渭韦魏 wen文汶温 weng翁 wu五务吴坞婺屋梧武物鹉 xi夕戏樨溪熙犀细西 xia下夏峡虾霞厦 xian仙冼咸暹现线贤 xiang乡享向巷湘祥翔象降香 xiao啸小晓校肖萧霄 xie协歇谢邪 xin信心新芯辛鑫 xing兴幸星杏行 xiong熊 xiu秀绣 xu墟徐旭 xuan宣萱 xue学雪 xun浔熏 ya亚崖芽雅 yan堰岩延沿烟燕盐眼阎雁 yang央杨氧洋羊阳鸯 yao姚曜爻窑耀药 ye业夜野 yi一义乙亦仪伊医宜忆怡意沂益艺衣议谊逸遗邑驿 yin殷银音 ying应影樱瀛盈营迎鹦 yong拥永泳甬雍 you友有油游邮 yu余宇峪御愉榆渝玉禹禺育裕豫鱼 yuan元原员园圆渊源苑袁远院鸳 yue岳悦月粤约越 yun云运韵 zang藏 zao枣皂造 ze泽 zeng增曾 zha闸 zhai寨窄 zhan展旃站 zhang丈嶂张掌 zhao兆昭照爪肇赵 zhe浙 zhen圳振真贞镇 zheng征政正郑 zhi之址志智植治直知织芝芷 zhong中冢忠肿钟 zhou周州洲舟 zhu主朱渚珠祝竹筑 zhuan颛 zhuang庄状 zi子字梓紫自资 zong总纵 zu祖租足 zui嘴醉 zuo左", STN_PY2 = { 长: "zhang", 朝: "zhao", 乐: "yue", 会: "kuai", 陂: "pi", 堡: "pu", 涌: "yong", 厦: "sha", 曾: "ceng", 的: "de", 弄: "long" };
let STN_PYM = null;
function pyFull(z) {
  if (!STN_PYM) { STN_PYM = new Map(); STN_PY.split(" ").forEach(w => { const m = /^([a-z]+)(.+)$/.exec(w); if (m) [...m[2]].forEach(c => STN_PYM.set(c, m[1])); }); }
  const l = [...String(z || "").replace(/[(（].*$/, "").replace(/(?:地铁)?站$/, "")].filter(c => c !== "·"), one = f => { let th = "", c = "", a = ""; for (const x of l) { const y = f(x), r = y && pyTh(y); if (!r) return null; th += r.k; c += r.c; a += r.a; } return th ? { th, c, a } : null; };
  const a = one(x => STN_PYM.get(x)), b = l.some(x => STN_PY2[x]) ? one(x => STN_PY2[x] || STN_PYM.get(x)) : null; const c = a && /站$/.test(String(z || "")) ? pyTh("zhan") : null; return [a, b, c && { th: a.th + c.k, c: a.c + c.c, a: a.a + c.a }].filter(Boolean);
}
function pyTh(s) {
  let i = 0, k = "", cl = "", a = "", syl = 0; while (i < s.length) {
    PY_RE.lastIndex = i; const m = PY_RE.exec(s); if (!m) return null; let ini = m[1] || "", fin = m[2]; i = PY_RE.lastIndex;
    /* xinan = xi-nan: พยัญชนะท้าย n/g ที่ตามด้วยสระเป็นของพยางค์ถัดไป */
    if (i < s.length && /[aeiou]/.test(s[i]) && /[ng]$/.test(fin) && PY_FIN[fin.slice(0, -1)] !== undefined) { fin = fin.slice(0, -1); i--; }
    if (/(?:ang|ong)$/.test(fin) && fin !== "iang") a += fin === "uang" || (ini === "w" && fin === "ang") ? "U" : /ang$/.test(fin) ? "A" : "O";
    let f = PY_FIN[fin]; if (f === undefined) return null;
    if (fin === "i" && /^(?:zh|ch|sh|r|z|c|s)$/.test(ini)) f = "_ิอ"; if (ini === "y" && fin[0] === "i") ini = ""; if (ini === "w" && fin === "u") ini = "";
    if (ini === "y" && fin === "an") f = "เ_ิยน", ini = "";
    k += f.replace("_", PY_INI[ini]); cl += f.replace("_", PY_CLS[ini] || PY_INI[ini]); syl++;
  }
  return { k, c: cl, a, n: syl };
}
const STN_IX = {};
function stnIndex(city) {
  if (STN_IX[city]) return STN_IX[city];
  const m = typeof METRO_DATA !== "undefined" && METRO_DATA[city], co = pinCity(city) ? countryOfCity(city) : "cn";
  return STN_IX[city] = m && m.stations ? Object.values(m.stations).filter(s => s && s.z && s.p).map(s => ({ z: s.z, e: s.e || "", ll: GEO.fromWgs(s.p, co), k: pyKeys(s.e, s.z), bus: /客运|汽车|bus|coach|passenger/i.test(s.z + " " + s.e) })) : [];
}
const STN_WORD = /ทางออก|สถานี|รถไฟใต้ดิน|รถไฟฟ้า|เอ็มอาร์ที|地铁|站|出口|[A-Za-z0-9]口|metro|subway|station|\bexit\b/i, STN_BUS = /ขนส่ง|สถานีรถ(?:บัส|โดยสาร|ประจำทาง)|客运|汽车站|\b(?:bus|coach|passenger)(?:\s+\w+){0,2}\s+(?:station|terminal)\b/i;
function stnExit(t0) {
  const t = trad2simp(t0);
  const m = /ทางออก(?:ที่|หมายเลข)?\s*([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)(?![A-Za-z])/.exec(t) || /\bexit\s*(?:no\.?\s*)?([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)(?![A-Za-z])/i.exec(t) || /([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)\s*(?:号)?(?:出站口|出入口|出口|口)/.exec(t);
  return m ? m[1].toUpperCase() : "";
}
/* ชื่ออังกฤษ → ชุดคำสำหรับเทียบ "ทั้งชื่อ" (North/South/Temple ห้ามตัดทิ้ง: Wuhou Temple ≠ Wuhou Avenue) */
const STN_FILL = /^(?:metro|subway|mrt|rail|station|stop|line|line\d+|of|at|the|a|an|is|be|in|on|from|for|and|with|outside|front|please|your|our|you|we|us|will|guide|driver|staff|depart|departs|departing|departure|departures|boarding|board|assemble|assembly|collection|pick|up|pickup|pickups|meet|meets|meeting|point|location|place|address|time|am|pm|hrs|hours|here|china)$/;
/* "East Exit" / "南出口": ทิศติดกับทางออก แยกไม่ออกว่าเป็นทางออกฝั่งตะวันออกของ X หรือสถานี "X ตะวันออก" = ให้ผู้ใช้เลือก */
const STN_COMPASS = /\b(?:north|south|east|west)(?:ern|[- ]?(?:east|west))?[- ](?:exits?|entrance)\b|\bexit\s+(?:north|south|east|west)\b|[东南西北]{1,2}(?:进站|出站|出|入|进)?口|ทางออก(?:ฝั่ง|ด้าน|ทิศ)/i;
/* ส่วนที่ไม่ใช่ชื่อสถานที่ในใบจอง (เวลา สาย ทะเบียนรถ จำนวนคน ทางออก) ตัดก่อนดูว่าเหลือคำที่แอปไม่เข้าใจไหม */
const stnPlain = t => trad2simp(String(t || "").normalize("NFKC")).toLowerCase().replace(/['’]/g, "")
  .replace(/(?:车牌号?|ทะเบียน(?:รถ)?|plate(?: no\.?)?)?\s*[:：]?\s*[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼]\s*[a-z]\s*[·・.\-\s]?\s*[a-z0-9]{5,6}(?![a-z0-9])/g, " ")
  .replace(/\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?|\d{1,2}月\d{1,2}[日号]/g, " ").replace(/\d{1,2}\s*[:.]\s*\d{2}(?!\d)\s*(?:น\.?(?![ก-ฮ])|a\.?m\b\.?|p\.?m\b\.?)?|\b\d{1,2}\s*(?:am|pm)\b|\d{1,2}\s*(?:นาฬิกา|โมง(?:เช้า|เย็น)?|点半?)/g, " ")
  .replace(/(?:地铁|轻轨|轨道交通)?\d{1,2}号线|\bline\s*\d{1,2}\b|สาย(?:ที่)?\s*\d{1,2}/g, " ").replace(/\bx\s*\d+(?:\s*(?:หน่วย|คน|ท่าน|pax|people|persons?|人|位))?|\d+\s*(?:หน่วย|คน|ท่าน|pax|people|persons?|人|位)/g, " ")
  .replace(/ทางออก(?:ที่|หมายเลข)?\s*(?:\d{1,2}[a-z]?|[a-z]\d{0,2})?(?![a-z])/g, " ").replace(/\bexit\s*(?:no\.?\s*)?(?:\d{1,2}[a-z]?|[a-z]\d{0,2})\b|\bexit\b/g, " ")
  .replace(/(?:[a-z]\d{0,2}|\d{1,2}[a-z]?)\s*号?(?:出站|出入|进站|出|入)?口|(?:出站|出入|进站|出|入)口/g, " ");
function stnTokens(t, city, keep) {
  const cen = String((typeof CITY_EN !== "undefined" && CITY_EN[city]) || "").toLowerCase().replace(/[^a-z]/g, "");
  return [...new Set(stnPlain(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/(\d)(?:st|nd|rd|th)\b/g, "$1").replace(/\bterminals?\s*(\d)\b/g, " t$1 ").replace(/สถานีขนส่ง|สถานีรถ(?:บัส|โดยสาร|ประจำทาง)/g, " busterm ")
    .replace(/\b(?:(?:long[- ]distance )?(?:bus|coach)(?: passenger)?(?: transport)? (?:terminal|station)(?: station)?|passenger (?:transport )?(?:terminal|station))\b/g, " busterm ").replace(/\b(?:railway|train) station\b/g, " railstn ")
    .replace(/^\s*[a-z]+ (?:district|province)\s*$/, " ").replace(cen ? new RegExp("\\b" + cen + " city\\b", "g") : /$^/, cen).replace(/\b(?:rd|lu)\b/g, "road").replace(/\bjie\b/g, "street").replace(/\bst\b(?=\s*(?:station|metro|subway|$))/g, "street").replace(/\bave\b/g, "avenue").replace(/\bsq\b/g, "square").split(/[^a-z0-9]+/).filter(w => w && !STN_FILL.test(w) && (keep || w !== cen)))].sort();
}
/* ชื่ออังกฤษที่คนใช้กันจริง แต่ในข้อมูลสถานีสะกดอีกแบบ */
const STN_ALIAS = { "宽窄巷子": ["Kuanzhai Alley", "Kuanzhai Alleys", "Kuanzhai Xiangzi", "Wide and Narrow Alley"], "春熙路": ["Chunxi Lu", "Chunxilu"], "天府广场": ["Tianfu Guangchang"], "南锣鼓巷": ["Nanluogu Xiang", "Nanluogu Alley"], "大学城": ["University City", "University Town"] };
/* คำที่ตัดชื่อเมืองออกแล้วเหลือแค่นี้ = ไม่ใช่ชื่อเฉพาะ (University City Station ≠ Chongqing University) */
const STN_WEAK = /^(?:university|college|library|zoo|museum|airport|station|busterm|railstn|north|south|east|west|road|street|avenue|square|bridge|temple|park|gate|stadium|hospital|center|centre|central|international|technology|science|medical|normal|t?\d+|of|and)$/;
function stnEnHit(x, k, city, cen) {
  if (x.tk === undefined) { x.tk = stnTokens(x.e, city).join(" "); x.tf = [x.e].concat(STN_ALIAS[x.z] || []).map(a => stnTokens(a, city, true)).filter(a => a.length); }
  const key = k.join(" "), bare = k.filter(w => w !== cen).join(" "), has = k.includes(cen);
  return x.tf.some(f => { const own = f.includes(cen); if (f.join(" ") === key) return own || f.some(w => !STN_WEAK.test(w)); if (has && !own) return f.join(" ") === bare && f.some(w => !STN_WEAK.test(w)); if (!has && own) { const g = f.filter(w => w !== cen); return g.join(" ") === key && g.some(w => !STN_WEAK.test(w)); } return false; });
}
/* แบ่งเป็นช่วง: จุดขึ้นรถหลายจุดในข้อความเดียว ต้องไม่เอาสถานีหนึ่งไปจับกับทางออกของอีกสถานี */
const STN_SPLIT = /[\/／|;；\n，,、()（）【】\[\]]|\s[-–—]\s|\s(?:และ|หรือ|or|and|then)\s/i;
/* คำที่ใบจองใช้กันปกติรอบๆ ชื่อจุดนัด · เหลือคำอื่นนอกจากนี้ = แอปยังอ่านไม่ครบ ห้ามบอกว่าแน่ใจ */
const STN_OKTH = /สถานที่นัดพบ|สถานที่ขึ้นรถ|จุดขึ้นรถบัส|พบไกด์ที่|พบไกด์|จุดนัดพบ|จุดนัดหมาย|จุดนัด|นัดพบ|จุดขึ้นรถ|จุดขึ้น|จุดรับ|พบกันที่|พบกัน|เจอกันที่|เจอกัน|ขึ้นรถที่|ขึ้นรถ|ขึ้นที่|รถออก|ออกรถ|ออกเดินทางจาก|ออกเดินทาง|สถานีรถไฟใต้ดิน|สถานีรถไฟฟ้า|สถานีขนส่ง|สถานี|รถไฟใต้ดิน|รถไฟฟ้า|เมโทร|เวลานัดหมาย|เวลานัด|เวลา|บริเวณ|หน้า|รถตู้|รถบัส|ตอนเช้า|(?:^|[\s:])(?:เช้า|รับ|ที่|ณ|น|เมือง|อำเภอ|เขต|จีน|ประเทศจีน)(?=$|[\s:.])/g;
const STN_OKZH = /集合(?:地点|地址|地|点|时间|处)?|上车(?:地点|地址|点|处|时间)?|乘车(?:地点|点)?|接(?:客|人)?(?:地点|点)|见面(?:地点)?|碰面|候车|准时|发车(?:时间)?|出发(?:时间|地点|地)?|时间|地点|地铁|轻轨|轨道交通|站|中国|早上|上午|中午|下午|晚上|早(?=\s|$)|路边|正门口|正门|门口|请|于|在|处$/g;
const STN_CITYTH = c => { const x = CITIES[c] || {}; return [x.th, x.zh && x.zh + "市", x.zh].filter(Boolean); };
function stnLeft(rest, city) {
  let r = stnPlain(rest); STN_CITYTH(city).forEach(n => { r = r.split(trad2simp(n).toLowerCase()).join(" "); });
  r = r.replace(/[一-龥]{2}线/g, " ").replace(/(^|市|省|[^一-龥])[一-龥]{1,3}(?:区|省)(?=$|[^一-龥])/g, (m, a) => /[景小园社街厂校片港库发新]区$/.test(m) ? m : a + " ").replace(STN_OKZH, " ").replace(STN_OKTH, " ").replace(STN_OKTH, " ");
  return r.replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter(w => w && !/^[a-z]+$/.test(w)).join(" ") + (stnTokens(r.replace(/[^\x00-\x7f]+/g, " "), city).length ? " x" : "");
}
function stnChunk(t, city) {   // → [{ s, sure }] ทุกสถานีที่พบในช่วงนี้ · .rest = ข้อความที่เหลือหลังตัดชื่อสถานีออก
  const ix = stnIndex(city), out = [], add = (s, sure, how) => { if (!out.some(x => x.s === s)) out.push({ s, sure, how }); }; out.rest = t;
  if (/[一-龥]/.test(t)) {   // จีน: ชื่อต้องตามด้วย 地铁/站/ทางออก หรือจบข้อความ (莲花南路店 ไม่ใช่สถานี 莲花) · ชื่อยาวชนะชื่อสั้นที่ซ้อนอยู่
    const n = trad2simp(t).toLowerCase().replace(/([一-龥])\s+(?=[一-龥])/g, "$1|"), used = [];
    ix.map(x => ({ x, z: trad2simp(x.z).toLowerCase() })).sort((a, b) => b.z.length - a.z.length).forEach(({ x, z }) => { for (let at = n.indexOf(z); at >= 0; at = n.indexOf(z, at + 1)) { const end = at + z.length; if (used.some(u => at < u[1] && end > u[0])) continue; if (!(/站$/.test(z) || /^\s*(?:$|[|:：]|地铁|轻轨|站|[a-z]?\d{0,2}号?(?:出站|出入|出)?口|上车|下车|集合)/.test(n.slice(end)))) continue; used.push([at, end]); add(x, true, "zh"); } });
    let left = n; used.sort((a, b) => b[0] - a[0]).forEach(([a, e]) => { left = left.slice(0, a) + " " + left.slice(e).replace(/^\s*(?:地铁|轻轨)?站?/, " "); }); out.rest = left;
    if (/[一-龥](?:地铁|轻轨)?站/.test(left)) out.miss = true;   // พูดถึงสถานี/ทางออกที่แอปไม่รู้จัก
    if (out.length || !/[ก-ฮ]|[a-z]{4}/i.test(t)) return out;
  }
  if (/[ก-ฮ]/.test(t)) {   // ไทย: เทียบเสียงทั้งช่วง ไม่ใช่แค่บางส่วนของชื่อที่ยาวกว่า
    const left = [];
    t.replace(/ทางออก(?:ที่|หมายเลข)?\s*(?:\d{1,2}[A-Za-z]?|[A-Za-z]\d{0,2})?(?![A-Za-z])/g, " ").split(/[·–—\-\s]+/).forEach(w => {
      /* ชื่อสถานี = ส่วนหลังคำว่า "สถานี..." คำสุดท้าย · ข้างหน้าเก็บไว้ดูว่าเป็นคำปกติของใบจองไหม */
      const m = /^(.*(?:สถานีรถไฟ(?:ใต้ดิน|ฟ้า)?|รถไฟ(?:ใต้ดิน|ฟ้า)|สถานีขนส่ง(?:ผู้โดยสาร)?|สถานีรถ(?:บัส|โดยสาร|ประจำทาง)|สถานี|เมโทร))(.*)$/.exec(w), said = !!m, w0 = (m ? m[2].replace(/^ถนน/, "") : w.replace(/^(?:ถนน|[^ก-ฮเ-ไ]+)/, "")).replace(/ห(?=[่้๊๋]?ว[่้๊๋]?[งนย])/g, "ฮ").replace(/โห(?=[่้๊๋]?ว)/g, "โฮ").replace(/ว(?=[ุู])/g, "อ"), soft = z => z.replace(/เยว(?![ิี])/g, "เยวิย").replace(/เ([ก-ฮ])ว[ิี]ยน/g, "$1วน").replace(/เย([ิี])ยน/g, "เอ$1ยน").replace(/(^|[^เ])([ก-ฮ])ว[ิี]/g, (m, a, c) => a + (c === "อ" ? "ย" : c) + "ุ"), q = soft(thaiKey(w0)), raw = soft(thaiRaw(w0));
      if (q.length < 4) { if (said && q.length) out.miss = true; left.push(w); return; }
      /* แน่ใจ = เสียงตรงทั้งชื่อ และชื่อที่ไม่ได้พูดถึงมีแค่ 路/街/站 (เฉาหยางลู่ ≠ 朝阳公园) · สะกดเพี้ยน = แค่ตัวเลือก */
      const ang = thaiAng(w0), full = x => (x.k.th === q && ang === x.k.a && thaiSame(raw, x.k.c) && (/^(?:|路|街|站|地铁站)$/.test(x.k.tail) || x.bus)) || x.k.full.some(f => f.th === q && ang === f.a && thaiSame(raw, f.c));
      const l = ix.filter(x => x.k), sure = l.filter(full); if (sure.length) { sure.forEach(x => { add(x, true, "th"); if (x.bus && x.k.th !== q) out.find(y => y.s === x).whole = true; }); left.push(m ? m[1] : ""); return; }
      left.push(w); const near = l.map(x => ({ s: x, q: Math.max(stnNear(x.k.th, q), ...x.k.full.map(f => stnNear(f.th, q))) })).filter(x => x.q > 0), top = Math.max(0, ...near.map(x => x.q));
      near.filter(x => x.q === top).slice(0, 4).forEach(x => add(x.s, false, "th")); if (said && !near.length) out.miss = true;
    });
    out.rest = left.join(" ");
    if (out.length) return out;
  }
  if (/[a-z]{4}/i.test(t)) {   // อังกฤษ: ต้องตรงทั้งชื่อ · ตรงแค่บางส่วน = แค่ตัวเลือก
    const cen = String((typeof CITY_EN !== "undefined" && CITY_EN[city]) || "").toLowerCase().replace(/[^a-z]/g, ""), k = stnTokens(t, city, true); if (!k.filter(w => w !== cen).length) return out;
    ix.forEach(x => { if (stnEnHit(x, k, city, cen)) add(x, true, "en"); });
    if (out.length) out.rest = String(out.rest).replace(/[a-z0-9]+/gi, " ");
    else { const core = k.filter(w => w !== cen && w.length >= 5 && !STN_WEAK.test(w)); if (core.length) ix.filter(x => core.every(w => x.tk.split(" ").includes(w))).slice(0, 4).forEach(x => add(x, false, "en")); }
  }
  return out;
}
const STN_ON = /ขึ้นรถ|ขึ้นที่|จุดรับ|รับรถ|จุดนัด|นัดพบ|พบกัน|เจอกัน|จุดขึ้น|รถออก|ออกเดินทาง|^\s*รับ|上车|集合|乘车|见面|出发|发车|接|pick.?up|board|meet|depart/i, STN_OFF = /ลงรถ|ลงที่|จุดลง|ส่ง|คืน|ขากลับ|กลับถึง|รับกลับ|เที่ยวกลับ|回来|返回|\bback\b|ปลายทาง|จุดหมาย|จบ|สิ้นสุด|ไปยัง|下车|送|还车|到达|终点|目的地|解散|结束|返程|drop|destination|return|finish|\bends?\b/i, STN_NEG = /ไม่ใช่|ไม่ได้|ยกเว้น|不在|不是|非|\bnot\b|except|ยกเลิก|ย้าย|เปลี่ยน|取消|改(?:为|到|在|至)|\bcancel|\bmoved?\b|\bchanged?\b/i, STN_OR = /หรือ|หากพัก|ถ้าพัก|\bor\b|或/i;
/* ข้อความประกอบที่ไม่เปลี่ยนจุดนัด · คำจุดลงล้วนๆ ในวงเล็บ (หมายถึงสถานีข้างหน้า) */
const STN_ASIDE = /^(?:具体)?(?:地点|时间)?以导游(?:短信|电话|微信)?通知为准$|^导游(?:联系)?电话.*通知$|^请?提前\s*\d+\s*分钟(?:到达|到|抵达|集合|候车|等候)?$|^(?:please )?look for (?:the|your|our|a) (?:\w+ )?(?:guide|driver|staff|flag|sign|banner|umbrella)(?!.*\b(?:at|in|near|outside|by|beside|opposite|behind|under|below|beneath|next|across|front|from|to)\b)[^,]*$|^please (?:arrive|be there|be here|come)(?: at least)? \d+ ?min\w* (?:early|earlier|in advance|before departure)$|^กรุณามา(?:ถึง)?(?:ก่อนเวลา|ล่วงหน้า)\s*(?:อย่างน้อย)?\s*\d+\s*นาที$|^(?:ไกด์|หัวหน้าทัวร์)(?:ถือ|ชู|ใส่|สวม)(?:เสื้อ(?:สี)?|ธง(?:สี)?|ป้าย(?:สี)?|ร่ม(?:สี)?|หมวก(?:สี)?)(?:แดง|เหลือง|น้ำเงิน|ฟ้า|เขียว|ส้ม|ขาว|ดำ|ชมพู|ม่วง|เทา|ชื่อทัวร์|บริษัท|สัญลักษณ์)?$|^(?:sichuan|shaanxi|guangdong|zhejiang)$|^\d{6}$/i, STN_OFFONLY = /ลงรถ|จุดลง|จุดส่ง|ส่ง|คืนรถ|ลง|คืน|ปลายทาง|返程|回程|下车|送达|送|终点|到达|解散|结束|地点|点|处|drop[- ]?offs?|drop|return|end(?:s|ing)?|finish|destination|tour|point|location|place|only|\bof\b|\bthe\b|\bat\b/gi;
/* มีคำที่บอกว่าเป็นสถานีจริง: "上海野生动物园出口" = ประตูสวนสัตว์ ไม่ใช่สถานีชื่อเดียวกัน */
const STN_REAL = /สถานี|รถไฟ|地铁|地鐵|轻轨|輕軌|站|metro|subway|station|\bmrt\b/i;
const stnBase = z => String(z || "").replace(/(?:长途)?(?:汽车|客运|火车|公交)?(?:客运)?(?:中心|枢纽|总)?站?$/, "");
/* ข้อความจุดขึ้นรถ → { list: ตัวเลือก [{ s, exit }] (มากสุด 5), hit: สถานีเดียวที่มั่นใจ หรือ null, exit }
   hit ต้องอ่านข้อความออก "ทั้งหมด": สถานีเดียว + ทางออก + คำปกติของใบจอง · มีคำอื่นที่ไม่รู้จัก (โรงแรม จุดลง จุดแวะ) = ให้ผู้ใช้เลือกเอง เว้นแต่ใบบอกชัดว่าจุดนี้คือจุดขึ้นรถ
   title = ชื่อแพ็กเกจ/โน้ต: ต้องมีคำบอกจุดขึ้นรถหรือเวลาออก และมีทางออกกำกับเสมอ */
function stnFind(text, city, title) {
  const t0 = String(text || "").replace(/\|\|[^()（）\n;；]*/g, " ").replace(/(?:รถ)?รับ\s*-?\s*ส่ง/g, " ").replace(/(集合|上车)(?:及|和|\/|、)(?:解散|下车)(?=地|点|处)/g, "$1").replace(/(集合|上車)(?:及|和|\/|、)(?:解散|下車)(?=地|點|處)/g, "$1").replace(/接送(?=地点|点|处|地址)/g, "接").replace(/\bpick[- ]?up\s*(?:&|and|\/)\s*drop[- ]?off\b/gi, "pickup").replace(/(?:地铁|轻轨|轨道交通)?\d{1,2}(?:号线)?(?:\s*[\/、，,&和]\s*\d{1,2}(?:号线)?)*号线|\blines?\s*\d{1,2}(?:\s*(?:[\/,&]|and)\s*(?:line\s*)?\d{1,2}(?![\d:.]))*|สาย(?:ที่)?\s*\d{1,2}(?:\s*[\/,]\s*(?:สาย\s*)?\d{1,2}(?![\d:.]))*/gi, " "), out = { list: [], exit: "", hit: null }; if (!t0 || !STN_WORD.test(t0)) return out;
  /* ชื่อแพ็กเกจแบบไม่มีขีดคั่น: "都江堰一日游 07:30 春熙路地铁站E口" · หลังลูกศร = ปลายทาง ไม่ใช่จุดขึ้นรถ */
  const t1 = title ? t0.replace(/(\d{1,2}[:.：]\d{2}(?:\s*[-–~]\s*\d{1,2}[:.：]\d{2})?)(?!\d)/g, " - $1 - ").replace(/(ออกเดินทาง|รถออก|\bdepart(?:s|ure)?\b)/gi, " - $1") : t0;
  let on = false, off = false, wait = false, lost = false; const parts = t1.split(/[→➜]|->|=>/).filter(x => x.trim()).flatMap((g, gi) => g.split(STN_SPLIT).map(x => x && x.trim()).filter(Boolean).map(x => ({ x, gi }))).map(({ x, gi }) => {
    const l = stnChunk(x, city), y = x.replace(/ขนส่ง/g, " "), left = stnLeft(l.rest, city), aside = !l.some(z => z.sure) && STN_ASIDE.test(x), m1 = STN_ON.test(y) || (!!title && !left && !l.length && /\d{1,2}[:.]\d{2}/.test(x)), m2 = gi > 0 || STN_OFF.test(y);
    if (aside) return { x, l: [], left: "", exit: "", mark: false, on, off, miss: false, near: false };
    if (m1 && !m2) wait = true; if (l.length || m2) wait = false; else if (left && wait) { lost = true; wait = false; }   // "จุดนัด: <ที่ที่อ่านไม่ออก>" = จุดนัดจริงไม่ใช่สถานีที่อยู่ส่วนอื่นของข้อความ
    if (m1 || m2) { on = m1 && !m2; off = m2; } else if (left) on = false;   // "จุดนัดพบ: ทางออก K, สถานี X" → คำว่าจุดนัดคลุมช่วงถัดไปด้วย จนเจอคำที่อ่านไม่ออก · จุดลงคลุมจนกว่าจะเจอคำบอกจุดขึ้น
    return { x, l, left, exit: stnExit(x), mark: m1, on, off, miss: !!l.miss || (!!left && !l.length && STN_WORD.test(x)), near: /ใกล้|แถว|ห่าง|เดิน|ตรงข้าม|\bnear|opposite|walk|\b(?:min(?:s|utes?)?|m|km)\s+from\b|附近|旁|对面|步行/i.test(y) };
  });
  parts.forEach((p, i) => { const n = parts[i + 1]; if (p.l.length && n && STN_OFF.test(n.x) && !/[\p{L}\p{N}]/u.test(n.x.replace(STN_OFFONLY, ""))) p.off = true; if (p.l.length && !p.on && !p.off && !p.left && n && n.mark && n.on && !n.left && !n.l.length && !n.exit) p.on = true; });   // "春熙路站E口，07:20集合"
  let f = parts.filter(p => !p.off).flatMap(p => p.l.map(x => Object.assign({ exit: p.exit, on: p.on, many: p.l.length > 1, p }, x)));
  if (!f.length) return out;
  if (f.some(x => x.on) && f.some(x => !x.on)) f = f.filter(x => x.on);
  const seen = []; f.forEach(x => { const y = seen.find(z => z.s === x.s || (z.s.z === x.s.z && km(z.s.ll, x.s.ll) < .4)); if (!y) seen.push(x); else { if (!y.exit) y.exit = x.exit; y.sure = y.sure || x.sure; if (!x.p.left && x.sure) y.p = y.p.left ? x.p : y.p; } });
  const exits = [...new Set(parts.filter(p => !p.off).map(p => p.exit).filter(Boolean))], only = exits.length === 1 ? exits[0] : "";
  const twin = (a, b) => a !== b && km(a.ll, b.ll) > .4 && stnBase(a.z) === stnBase(b.z);   // ชื่อพ้อง 茶店子 / 茶店子客运站 (ห่างกัน 2 กม.)
  const ix = stnIndex(city), tk = s => { if (s.tk === undefined) stnEnHit(s, [], city, ""); return s.tk; }, bare = s => tk(s).split(" ").filter(w => !/^(?:busterm|railstn)$/.test(w)).join(" ");
  let pick = null;
  const zh = seen.filter(x => x.how === "zh"), rest = seen.filter(x => x.how !== "zh");
  if (zh.length) { if (zh.length === 1 && rest.every(x => twin(x.s, zh[0].s) || !x.sure)) pick = zh[0]; }   // มีชื่อจีนกำกับ = ยึดชื่อจีน เว้นแต่ข้อความส่วนอื่นพูดถึงสถานีอื่นด้วย
  else if (seen.every(x => x.sure)) {
    /* ใบจองบอกว่าสถานีขนส่ง = อันที่เป็นสถานีขนส่ง · ไม่บอกแต่มีชื่อพ้อง หรือบอกแต่สถานีที่เจอไม่ใช่สถานีขนส่ง = ไม่เดา ให้ผู้ใช้เลือก */
    const tw = ix.filter(s => !seen.some(x => x.s === s) && seen.some(x => x.how === "en" ? tk(x.s) !== tk(s) && bare(x.s) === bare(s) && !!bare(s) && km(x.s.ll, s.ll) > .4 : !x.whole && twin(x.s, s)));
    tw.forEach(s => seen.push({ s, sure: true, exit: "", how: "tw" }));
    const same = seen.every(x => x === seen[0] || twin(x.s, seen[0].s) || bare(x.s) === bare(seen[0].s) && !!bare(x.s)), bus = seen.filter(x => x.s.bus);
    if (STN_BUS.test(t0)) { if (same && bus.length === 1) pick = bus[0]; } else if (seen.length === 1) pick = seen[0];
  }
  /* ทางออก: ผูกกับสถานีในช่วงข้อความเดียวกัน · ทั้งข้อความมีทางออกเดียวและพูดถึงที่เดียว (รวมชื่อพ้อง) = ของที่นั่น */
  const fam = seen.every(x => x === seen[0] || twin(x.s, seen[0].s) || x.how === "tw");
  seen.forEach(x => { if (fam || x === pick && seen.filter(y => y.sure && y !== x && !twin(y.s, x.s)).length === 0) x.exit = x.exit || only; else if (x.many) x.exit = ""; });
  const p = pick && (pick.p || seen[0].p), at = parts.indexOf(p), odd = parts.filter(q => q !== p && !q.off && q.left);
  const times = new Set((t0.normalize("NFKC").replace(/\d{1,2}[:.]\d{2}\s*(?:[ap]\.?m\.?|น\.?)?\s*[-–~至到]\s*(?=\d{1,2}[:.]\d{2})/gi, "").match(/\d{1,2}[:.]\d{2}(?!\d)/g) || []).map(x => x.replace(".", ":").replace(/^0/, "")));
  /* ส่วนที่อ่านไม่ออกยอมได้แค่: "(ใกล้ X)" เมื่อใบบอกชัดว่าสถานีนี้คือจุดนัด · ชื่อแพ็กเกจที่อยู่ก่อนเวลาออก (โหมดชื่อแพ็กเกจ) */
  const okOdd = q => p.on && !q.mark && !STN_OR.test(t0) && (title ? parts.indexOf(q) < at && !STN_REAL.test(q.x) : q.near && !q.miss);
  if (p && (lost || p.left || (p.near && !p.on) || times.size > 1 || STN_NEG.test(t0) || STN_COMPASS.test(trad2simp(t0)) || !(STN_REAL.test(t0) || /^[A-K]\d?$/.test(pick.exit)) || /^[P-Z]/.test(pick.exit) || parts.some(q => !q.off && q.miss) || !odd.every(okOdd) || (!p.on && parts.slice(0, at).some(q => q.off)) || (title && (!p.on || !pick.exit || parts.some(q => q.off))))) pick = null;
  if (pick) { out.hit = pick.s; out.exit = pick.exit || ""; seen.sort((a, b) => (b === pick) - (a === pick)); }
  out.list = seen.slice(0, 5).map(x => ({ s: x.s, exit: x.exit || "", sure: !!x.sure && x.how !== "tw" && !(x.p && x.p.near && !x.p.on) }));
  return out;
}
/* คะแนนความเหมือนของเสียง: ตรงทั้งชื่อ = ความยาว · เพี้ยน 1–2 เสียงในชื่อยาว = หักคะแนน · ไม่พอ = 0 (เคยเทียบแค่บางช่วง 宽窄巷子 เลยไปโดน 沈阳路) */
function stnNear(k, q0) {
  let best = 0;
  for (const q of [q0]) {
    if (q === k) { best = Math.max(best, k.length + 1); continue; }
    const lim = k.length >= 12 ? 2 : k.length >= 7 ? 1 : 0; if (!lim || Math.abs(q.length - k.length) > lim) continue;
    let row = [...Array(q.length + 1).keys()]; for (let i = 1; i <= k.length; i++) { const n = [i]; for (let j = 1; j <= q.length; j++) n[j] = Math.min(n[j - 1] + 1, row[j] + 1, row[j - 1] + (k[i - 1] === q[j - 1] ? 0 : 1)); row = n; }
    const d = row[q.length]; if (d <= lim) best = Math.max(best, k.length + 1 - d * 2.5);
  }
  return best;
}
/* ชื่ออังกฤษของสถานีที่ปักไว้ ให้คนอ่านจีนไม่ออกเทียบกับใบจองได้ */
const stnEn = (p, city) => { const s = stnIndex(city).find(x => { const l = pinRound(x.ll); return p.ll && l[0] === p.ll[0] && l[1] === p.ll[1]; }); return s ? s.e : ""; };
const stnLabel = (s, exit) => s.z + "地铁站" + (exit ? exit + "口" : "");
/* การ์ดจากใบจอง (รถ รถไฟ ตั๋ว) ที่ยังไม่มีหมุด หรือจุดขึ้นรถบนใบเพิ่งเปลี่ยน · llFor = ข้อความบนใบตอนที่ผู้ใช้ปักเอง/เอาหมุดออก (เปลี่ยนจุดขึ้นรถแล้ว หมุดเก่าใช้ไม่ได้) */
const stnCard = p => !!p && !!p.rsvPart && !!p.rsv && (p.kind || "stop") === "stop" && !!p.zh && p.zh !== p.pub;
/* ข้อความจุดขึ้นรถเต็มๆ จากใบจองในเครื่องนี้ ("" = เครื่องนี้ไม่มีใบนั้น) · p.zh เก็บแค่ชื่อจีนที่ยาวสุด อ่านจากนั้นอย่างเดียวจะไม่เห็นคำว่า "ใกล้/ส่ง/จุดแวะอื่น" */
const stnRaw = p => { const it = typeof rsvLoad === "function" ? rsvLoad().find(x => rpIds(p).includes(x.id)) : null; return !it ? "" : it.type === "transfer" ? String((p.rsvPart === "b" ? it.dropoff : it.pickup) || "") : it.type === "rail" ? String(it.from || "") : ""; };
/* เก็บแค่รหัสย่อของข้อความ (ไว้เทียบว่าเปลี่ยนไหม) ไม่ก๊อปข้อความในใบจองมาไว้ในแผน */
const stnSum = s => { let h = 5381; for (const c of s) h = (Math.imul(h, 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
const stnTx = p => { const it = rsvLoad().find(x => rpIds(p).includes(x.id)); return it ? stnSum([it.title, it.note, it.time].join("\n")) : ""; };
const stnZ = p => stnHas(p) && !stnRaw(p) ? "" : p.zh;   // ช่องจุดรับว่าง ชื่อบนการ์ดมาจากชื่อแพ็กเกจ: แก้ชื่อแพ็กเกจแล้วหมุดที่คนปักเองต้องไม่หาย
const stnKeyOf = (p, tx, city) => { const r = stnRaw(p); if (city && !r) tx = 1; return stnHas(p) ? stnZ(p) + "\n" + stnSum(r) + (city ? "\n" + (tx ? stnTx(p) : "") + "\n" + city : "") : p.zh; };   // tx = หมุดนี้อ่านมาจากชื่อแพ็กเกจ/โน้ต แก้ตรงนั้นก็ต้องหาใหม่ · city = หมุดที่แอปหาให้ ย้ายไปวันของเมืองอื่นแล้วต้องหาใหม่ (หมุดที่คนปักเองไม่ใส่ จึงอยู่ที่เดิม)
const stnOld = (p, city) => { const f = pinKind(p) ? p.llAuto[4] : p.llFor; if (f === undefined) return false; const [z, r, x, c] = String(f).split("\n"), has = stnHas(p); return z !== stnZ(p) || (!!x && has && stnTx(p) !== x) || (!!c && !!city && c !== city) || (r !== undefined && has && stnSum(stnRaw(p)) !== r); };
/* ใบจองอยู่เฉพาะในเครื่องที่เพิ่ม: เครื่องอื่นเห็นแค่ชื่อจีนบนการ์ด (อาจเป็นจุดลงหรือจุดแวะ) จึงไม่หาให้ รอหมุดจากเครื่องที่มีใบ */
const stnHas = p => rsvLoad().some(x => rpIds(p).includes(x.id));
const stnWant = (p, di) => stnCard(p) && stnHas(p) && (stnOld(p, pinDay(di)) || (!p.ll && !p.noPin));
/* ปักจุดขึ้นรถในเครื่องทันที → จำนวนที่ปัก */
async function stnRun(tid) {
  let mark = 0; S.days.forEach(d => d.points.forEach(p => { if (stnCard(p) && stnHas(p) && (p.ll || p.noPin) && !pinKind(p) && p.llFor === undefined) { p.llFor = stnKeyOf(p); mark++; } })); if (mark) save();   // หมุดที่ปักไว้ก่อนหน้านี้: จำจุดขึ้นรถปัจจุบันไว้เทียบ
  const l = []; S.days.forEach((d, di) => d.points.forEach(p => { if (stnWant(p, di)) l.push({ p, city: pinDay(di) }); })); if (!l.length) return 0;
  const foods = {}; for (const c of new Set(l.map(x => x.city))) if (pinCity(c)) foods[c] = await pinData(c);
  return pinWhenIdle(() => {
    const t = pinTrip(); if (!t || t.id !== tid) return 0; let n = 0, ch = 0;
    S.days.forEach((d, di) => d.points.forEach(p => {
      if (!stnWant(p, di)) return; const r = stnPin(p, pinDay(di), foods[pinDay(di)], stnAlt(di));
      delete p.noPin; delete p.llFor; delete p.llMe;
      if (r) { p.ll = r.ll.slice(); p.llAuto = [r.ll[0], r.ll[1], r.by, r.at || "", stnKeyOf(p, 1, pinDay(di))]; n++; } else if (p.ll) { delete p.ll; delete p.llAuto; ch++; }   // จุดขึ้นรถเปลี่ยนแล้วหาที่ใหม่ไม่เจอ = เอาหมุดเก่าออก ไม่ให้พาไปผิดที่
    }));
    if (n || ch) pinRedraw(); return n;
  });
}
/* สถานีรถไฟความเร็วสูง: "成都东站" / "เฉิงตูตะวันออก" / "Chengdu East Railway Station" → 成都东站 · ต้องเป็นชื่อเมือง + ทิศ + คำว่าสถานี ล้วนๆ ("Shanghai West Bund Museum" / "ประตูทิศใต้" ไม่ใช่สถานี) */
/* ชื่อบนตั๋วรถไฟ → ชื่อสถานีเดียวกันในข้อมูลรถไฟฟ้า */
const STN_RAILAS = { "上海虹桥站": "虹桥火车站", "上海站": "上海火车站", "成都南站": "火车南站", "成都站": "火车北站", "成都东站": "成都东客站", "北京朝阳站": "朝阳站", "广州站": "广州火车站", "杭州东站": "火车东站", "杭州西站": "火车西站", "杭州南站": "火车南站" }, STN_RAILEN = { "shanghai hongqiao": "上海虹桥站", "เซี่ยงไฮ้หงเฉียว": "上海虹桥站", "beijing chaoyang": "北京朝阳站" };
function stnRail(text, city, rail) {
  const c = CITIES[city] || {}, en = String((typeof CITY_EN !== "undefined" && CITY_EN[city]) || "").toLowerCase().replace(/[^a-z ]/g, ""); if (!c.zh) return "";
  const z = trad2simp(c.zh), t = trad2simp(String(text || "").normalize("NFKC")).toLowerCase().replace(/['’]/g, "").replace(/[.,]+$/, "").trim(), D = { 东: "ตะวันออก|east|dong", 西: "ตะวันตก|west|xi", 南: "ใต้|south|nan", 北: "เหนือ|north|bei" };
  const as = STN_RAILEN[t.replace(/\s*(?:railway |train )?station$/, "").replace(/^สถานี(?:รถไฟ)?/, "")]; if (as) return as.startsWith(z) ? as : "";
  const zh = new RegExp("^" + z + "([东西南北]?)(?:高铁|火车|动车)?(站?)$").exec(t); if (zh) return zh[2] || (rail && zh[1]) ? z + zh[1] + "站" : "";
  const st = "(?:high[- ]?speed |hsr )?(?:railway|train|rail)? ?station", th = "สถานี(?:รถไฟ)?(?:ความเร็วสูง)?\\s*";
  for (const d of ["", ...Object.keys(D)]) {
    const w = d ? "(?:" + D[d] + ")" : "", m = new RegExp("^(" + th + ")?" + c.th + (w && "\\s*(?:ทิศ|ฝั่ง)?" + w) + "$").exec(t) || (en && new RegExp("^" + en + (w && "[ -]?" + w) + "( " + st + ")?$").exec(t)); if (m && (m[1] || (rail && d))) return z + d + "站";
  }
  return "";
}
/* เวลาในข้อความ → นาทีของวัน (07:30 / 07.30 น. / 4:30 PM) */
const STN_TM = /(^|[^\d:.])(\d{1,2})[:.](\d{2})(?![\d%])\s*(น\.?(?![ก-ฮะ-์])|a\.?m\b\.?|p\.?m\b\.?)?/gi;
function stnTimes(x) {
  const l = []; for (const m of String(x).matchAll(STN_TM)) { let h = +m[2]; if (/^p/i.test(m[4] || "") && h < 12) h += 12; if (/^a/i.test(m[4] || "") && h === 12) h = 0; if (h < 24 && +m[3] < 60) l.push({ t: h * 60 + +m[3], i: m.index + m[1].length, e: m.index + m[0].length }); }
  const out = []; l.forEach(x1 => { const p = out[out.length - 1]; if (p && p.b === undefined && /^\s*(?:-|–|—|~|至|到|ถึง|to)\s*$/i.test(String(x).slice(p.e, x1.i))) { p.b = x1.t; p.e = x1.e; } else out.push({ a: x1.t, i: x1.i, e: x1.e }); }); return out;
}
/* แปลงตัวอักษรเต็มความกว้าง (０-９：；（）) เป็นปกติโดยไม่แตะสระไทย "ำ" (NFKC แตก ำ เป็น ํ+า ทำให้ regex ไทยไม่ตรง) */
const stnFW = s => String(s || "").replace(/[\uff01-\uff5e]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/\u3000/g, " ");
const STN_TC = { 暫: "暂", 閉: "闭", 關: "关", 換: "换", 兌: "兑", 簽: "签", 遲: "迟", 園: "园", 館: "馆", 檯: "台", 櫃: "柜", 攜: "携" };
const stnSimp = s => trad2simp(String(s || "")).replace(/[暫閉關換兌簽遲園館檯櫃攜]/g, c => STN_TC[c] || c);
const STN_SPLIT_SENT = /[\n;；。]+|(?<!\b(?:[Nn]o|[Mm]rs?|[Mm]s|[Dd]r|[Ss]t|[Rr]d|[Aa]ve|[Mm]t|[Vv]s|[Ee]tc|[AaPp]\.?[Mm]|[Hh]rs?|[Mm]ins?))(?<!(?<![ก-ฮะ-์])(?:น|ชม|กม|ซม))\.(?:\s+(?=[A-Za-z0-9(（\u4e00-\u9fff\u0e00-\u0e7f])|(?=[A-Z(（\u4e00-\u9fff\u0e00-\u0e7f]))/;
/* โน้ตที่ลิสต์จุดรับตามเวลา → [{ a, b, x: ข้อความของจุดนั้น }] · จับคู่เวลากับสถานที่ในบรรทัดเดียวกันเท่านั้น (เวลาอยู่หน้าหรือหลังก็ได้) · บรรทัดที่จับคู่ไม่ได้ a = null */
function stnSlots(note) {
  const out = [], cut = (x, t) => (x.slice(0, t.i) + " " + x.slice(t.e)).trim(), one = x => { const l = stnTimes(x); out.push(l.length === 1 ? { a: l[0].a, b: l[0].b, x: cut(x, l[0]) } : { a: null, x }); };
  stnSimp(stnFW(String(note || "").replace(/[①-⑳⑴-⒇]/g, "\n"))).split(STN_SPLIT_SENT).map(x => x.replace(/^\s*(?:[-•·*●▪◦]+|\d{1,2}[.)、]\s*(?=\D|\d{1,2}[:.]\d{2}))\s*/, "").trim()).filter(Boolean).forEach(x => {
    const l = stnTimes(x); if (l.length < 2) return one(x);
    const cm = x.split(/[,、|\/•]+/).map(y => y.trim()).filter(Boolean); if (cm.length === l.length && cm.every(y => stnTimes(y).length === 1)) return cm.forEach(one);
    const lead = !x.slice(0, l[0].i).replace(/[\s(:：-]/g, ""), tail = !x.slice(l[l.length - 1].e).replace(/[\s).,-]/g, "");
    if (lead && !tail) l.forEach((t, k) => out.push({ a: t.a, b: t.b, x: x.slice(t.e, k + 1 < l.length ? l[k + 1].i : x.length) })); else if (tail && !lead) l.forEach((t, k) => out.push({ a: t.a, b: t.b, x: x.slice(k ? l[k - 1].e : 0, t.i) })); else out.push({ a: null, x });
  });
  return out;
}
/* โน้ตบอกว่าจุดนัดถูกย้าย/ยกเลิก ("集合地点改为..." / "จุดนี้ยกเลิก") = ห้ามปักเอง · "ยกเลิกฟรีก่อน 24 ชม." เป็นเงื่อนไขปกติ ไม่นับ */
const STN_POL_KEY = /free\s+cancel(?:l?ation)?(?!\s*(?:is\s+)?(?:not|unavailable|no longer))|cancel(?:l?ation)?\s+for\s+free|no\s+refund|non[- ]?refundable|ยกเลิกฟรี|ไม่คืนเงิน|免费取消|免费退改|免费退|出发后不可退|不退不改/i;
const STN_POL_LOC = /\b(?:at|outside|near|in\s+front\s+of|beside|opposite|behind|next\s+to|under)\s+(?!(?:least|most|any\s+time|all|no\s+extra|full|\d|(?:the\s+)?(?:time\s+of|(?:meeting|pick[- ]?up|boarding)\s+(?:point|location)))\b)[a-z]|\bfrom\s+(?:the\s+|your\s+)?(?:hotel|hostel|homestay|guesthouse|lobby|station|exit|park|gate|square|alley|temple|monastery|mall|cafe|coffee|starbucks|kfc|mcdonald)\b|[在到于往从][\u4e00-\u9fff]{2}|(?:(?<!ล่วง|เจ้า|หัว)หน้า(?!ที่)|(?<!กรณี|เจ้าหน้า|หน้า|วัน|เวลา|หลัง|ก่อน|เพื่อ|ไม่)ที่|ตรง|(?<![ก-ฮะ-์])ณ\s+|(?<!เนื่อง|นอก)จาก\s*)(?!จุดนัด|จุดรับ|จุดขึ้น|กำหนด|เวลา|วัน|ชั่วโมง|ชม|นาที|แอป|แอพ|แจ้ง|ระบุ|เลือก|จอง|ชำระ|ซื้อ|เดินทาง|พัก|นั่ง|สุด|แล้ว|นี่|นั่น|จะ|ต้อง|มี|ได้|เป็น|อยู่)[\u0e00-\u0e7f]{2}/i;
const STN_POL_APP = /\b(?:at|in|on|via|through)\s+(?:the\s+)?(?:klook|trip\.com|ctrip|kkday|viator|getyourguide|wechat|line|app)(?:\s+app)?\b(?!\s+(?:(?:service|ticket|tour|help|info|information|airport|hotel|local|pick[- ]?up|meeting|departure|check[- ]?in)\s+)?(?:counter|desk|office|booth|kiosk|shop|store|center|centre|branch|lounge|station|exit|gate|point|spot|stand|window|terminal|lobby|hall)\b)|(?:ที่|ใน|ผ่าน)(?:ทาง)?(?:แอป|แอพ|(?:klook|trip\.com|ctrip|kkday)(?!\s*(?:counter|desk|office|booth|kiosk|shop|store|center|centre|branch|lounge|station|exit|gate|เคาน์เตอร์|สำนักงาน|บูธ|บูท|จุด|สาขา|ร้าน)))/gi;
const STN_POL_SAFE = /\b(?:within\s+\d+\s*(?:hours?|hrs?|days?)\s+of|after)\s+(?:(?:the\s+)?(?:tour\s+)?(?:pick[- ]?up|departure|boarding|meeting)|(?:the\s+)?tour)\b|\b(?:for|on)\s+(?:late\s+arrival|no[- ]?show)(?:\s+at\s+(?:the\s+)?(?:meeting|pick[- ]?up|boarding)\s+(?:point|location))?\b|หลัง(?:เวลา|วัน(?:ที่)?)?(?:ขึ้นรถ|ออกเดินทาง|รถออก|นัดพบ|นัด)|(?:出发|发车|上车|集合)后/gi;
const STN_POL_HDR = /(?:free\s+cancel(?:l?ation)?|cancel(?:l?ation)?\s+policy|refund\s+policy|ยกเลิกฟรี|นโยบายการยกเลิก|免费取消|退改政策)\s*[:：]/gi;
const STN_POL_REDIR = /ย้าย|เปลี่ยน|ใหม่|ปรับ|เลื่อน|งด(?:รับ|ส่ง|จอด|แวะ|บริการ|จัด|เดินรถ|ออกเดินทาง|ให้บริการ|เข้า|ทัวร์|\s)|ระงับ|หยุดรับ|ไม่รับ|ปิด|แทน|调整|更[换換]|更新|变动|[换換]到|挪|转移到|停用|暂停|停运|不停靠|关闭|封闭|新(?:的)?(?:集合|上车|接)|改(?:为|到|在|至|成|去)|变更|\bnew\s+(?:meeting|pick[- ]?up|boarding|departure|stop|location|point|address|exit|station)\b|\bupdated?\b|\bshift|\badjust|\bmoved?\b|\bchang|relocat|no longer|instead|suspend|closed|discontinu|replac/i;
const STN_HOTEL_NEG = /(?:no|without|excludes?|excluding|not\s+includ\w*|doesn'?t\s+(?:include|offer|provide|cover)|does\s+not\s+(?:include|offer|provide|cover)|do\s+not\s+(?:include|offer|provide|cover))\s+(?:[a-z]+\s+){0,2}(?:hotel|hostel|homestay|guesthouse|guest house|resort|accommodation)\s*(?:shuttle|pick[- ]?up|drop[- ]?off|transfer)?(?:\s+(?:or|and|\/)\s*(?:pick[- ]?up|drop[- ]?off|transfer))?(?:\s+included)?|\b(?:hotel|hostel|homestay|guesthouse|guest house|resort|accommodation)\s*(?:shuttle|pick[- ]?up|drop[- ]?off|transfer)(?:\s+(?:or|and|\/)\s*(?:pick[- ]?up|drop[- ]?off|transfer))?\s+(?:is\s+|are\s+)?not\s+(?:included|provided|available|offered)\b|(?:ไม่รวม|ไม่มี|ไม่ได้มี|งด)(?:บริการ)?(?:รถ)?รับ(?:\s*-?\s*ส่ง)?(?:ที่|ถึง|จาก)?(?:โรงแรม|ที่พัก)|(?:不含|不提供|不包含|无|没有)(?:[\u4e00-\u9fff]{0,4}市区|市区|市中心)?(?:酒店|民宿|客栈|宾馆)(?:[\/、或及和]?(?:酒店|民宿|客栈|宾馆)){0,2}(?:上门)?(?:接送|接|送)/gi;
const STN_MOVED_TO = /改(?:为|到|在|至|成|去)|[换換]到|[换換]至|挪到|转移到|เปลี่ยนเป็น|ย้ายไป|\bmoved?\s+to\b|\bchanged?\s+to\b|\brelocat\w*\s+to\b|\binstead\s+of\b/i;
const STN_MOVED = /ยกเลิก|ย้าย|เปลี่ยน|ใหม่|ปรับ|เลื่อน|งด(?:รับ|ส่ง|จอด|แวะ|บริการ|จัด|เดินรถ|ออกเดินทาง|ให้บริการ|เข้า|ทัวร์|\s)|ระงับ|หยุดรับ|ไม่รับ|ปิด|แทน|调整|更[换換]|更新|变动|[换換]到|挪|转移到|停用|暂停|停运|不停靠|关闭|封闭|新(?:的)?(?:集合|上车|接)|\bnew\s+(?:meeting|pick[- ]?up|boarding|departure|stop|location|point|address|exit|station)\b|\bupdated?\b|\bshift|\badjust|取消|改(?:为|到|在|至|成|去)|变更|cancel|\bmoved?\b|\bchang|relocat|no longer|instead|suspend|closed|discontinu|replac/i;
const STN_SPOT = /จุดนัด|จุดรับ|จุดขึ้น|จุดจอด|จุดรวม|ป้าย|นัด|ขึ้นรถ|ขึ้นที่|รับที่|สถานที่(?:นัด|ขึ้น|รับ|รวม|จอด)|สถานี|ทางออก|ล็อบบี้|集合|上车|停靠|地点|出口|站|大堂|[a-z0-9]口|meet|pick.?up|point|location|station|\bstop\b|\bdepart(?:ure)?\b|\bexit\b|\blobb(?:y|ies)\b/i;
const STN_HOTEL = /(?:hotel|hostel|homestay|guesthouse|guest house|resort|villa|lodge|motel|accommodation|b&b|bnb|\binn\b|apartment|lobby|โรงแรม|ที่พัก|โฮสเทล|เกสต์เฮาส์|เกสท์เฮาส์|รีสอร์ต|รีสอร์ท|บ้านพัก|ล็อบบี้|酒店|宾馆|民宿|客栈|公寓|旅馆|旅社|青旅|大堂).*(?:pick|meet|board|gather|wait|รับ|นัด|เจอ|ขึ้นรถ|รอ|接|集合|上车|等)|(?:pick|meet|board|gather|wait|รับ|นัด|เจอ|ขึ้นรถ|รอ|接|集合|上车|等).*(?:hotel|hostel|homestay|guesthouse|guest house|resort|villa|lodge|motel|accommodation|b&b|bnb|\binn\b|apartment|lobby|โรงแรม|ที่พัก|โฮสเทล|เกสต์เฮาส์|เกสท์เฮาส์|รีสอร์ต|รีสอร์ท|บ้านพัก|ล็อบบี้|酒店|宾馆|民宿|客栈|公寓|旅馆|旅社|青旅|大堂)/i;
const STN_BEFORE = /(?:\d+\s*(?:hours?|hrs?|mins?|minutes?|days?|ชม\.?|ชั่วโมง|นาที|วัน|小时|分钟|天)\s*)?(?:before|prior to)\s+(?:(?:the\s+)?(?:tour\s+)?(?:pick[- ]?up|departure|boarding|meeting)|(?:the\s+)?tour)\b(?!\s+(?:at|from|in|outside|near|by)\s+(?!(?:the\s+)?(?:meeting|pick[- ]?up|boarding)\s+(?:point|location)\b)[A-Za-z])|(?:upon|when|on|during|while)\s+(?:boarding|check[- ]?in|pick[- ]?up|departure|arrival)\b(?!\s*(?:at|from|in|outside|near|by|[:：]))|(?:นำ|เอา|พก|ห้ามนำ|ห้ามเอา)?(?:กระเป๋า|สัมภาระ|อาหาร|เครื่องดื่ม|สัตว์เลี้ยง|รถเข็น)[\u0e00-\u0e7f ]{0,10}ขึ้นรถ(?!\s*(?:ที่|หน้า|ตรง|ข้าง|บริเวณ))|ก่อน(?:เวลา|วัน(?:ที่)?)?(?:ขึ้นรถ|ออกเดินทาง|รถออก|นัดพบ|นัด)|(?:出发|发车|上车|集合)前/gi;
const STN_DEST_ONLY = /^(?:\d{1,2}[:.]\d{2}\s*(?:น\.?|a\.?m\.?|p\.?m\.?)?\s*)?(?:(?:the\s+)?(?:tour|bus|coach|shuttle)\s+)?(?:出发前往|发车前往|出发去|depart(?:s|ing)?\s+(?:for|to|towards?)\s+|ออกเดินทาง(?:ไป|สู่|มุ่งหน้า))[A-Za-z\u4e00-\u9fff\u0e00-\u0e7f]{2,20}(?:\s+[A-Za-z]{2,15}){0,2}(?:\s+at\s+\d{1,2}[:.]\d{2})?$/i;
const STN_EARLY_PRE = /(?:请?\s*提前\s*\d+\s*分钟(?:到达|抵达|到场|到)?|(?:please\s+)?(?:arrive|be there|be here|come)(?:\s+at least)?\s+\d+\s*(?:mins?|minutes?)\s*(?:early|earlier|in advance|before\s+(?:departure|pick[- ]?up|boarding|the tour))\s*)/gi;
const STN_REMIND_PAREN = /[（(]\s*(?:请勿[迟遲]到|不要[迟遲]到|勿[迟遲]到|准时到达|don'?t be late|please be on time|ห้ามสาย|กรุณาตรงเวลา|(?:guide|driver|staff|leader)\s+(?:holds?|holding|wears?|wearing|carries?|carrying|with)\s+(?:a\s+|an\s+|the\s+)?(?:[a-z]+\s+){0,2}(?:flag|sign|banner|umbrella|vest|jacket|shirt|t-shirt|cap|hat|badge|lanyard|placard|board)|(?:导游|领队)(?:举|拿|持|打|穿|戴|佩戴)[\u4e00-\u9fff]{0,4}(?:旗|小旗|牌|牌子|举牌|手牌|伞|马甲|背心|外套|衣服|上衣|帽|帽子|工作牌|胸牌)|(?:ไกด์|หัวหน้าทัวร์)(?:ถือ|ชู|ใส่|สวม)(?:เสื้อ(?:สี)?|ธง(?:สี)?|ป้าย(?:สี)?|ร่ม(?:สี)?|หมวก(?:สี)?)(?:แดง|เหลือง|น้ำเงิน|ฟ้า|เขียว|ส้ม|ขาว|ดำ|ชมพู|ม่วง|เทา|ชื่อทัวร์|บริษัท|สัญลักษณ์)?|(?:โปรด|กรุณา)?(?:เตรียม|นำ|พก)(?:พาสปอร์ต|หนังสือเดินทาง|บัตรประชาชน|บัตรประจำตัว|เอกสาร(?:การจอง|ยืนยัน)?|เวาเชอร์|ตั๋ว|น้ำดื่ม|น้ำเปล่า|เสื้อกันหนาว|เสื้อคลุม|เสื้อแขนยาว|ร่ม|หมวก|รองเท้า(?:ผ้าใบ|สบาย)?|พาวเวอร์แบงก์|แบตสำรอง|ยาประจำตัว|ของใช้ส่วนตัว)(?:(?:\s*(?:และ|กับ|หรือ|[,\/·])\s*|\s+)(?:พาสปอร์ต|หนังสือเดินทาง|บัตรประชาชน|บัตรประจำตัว|เอกสาร(?:การจอง|ยืนยัน)?|เวาเชอร์|ตั๋ว|น้ำดื่ม|น้ำเปล่า|เสื้อกันหนาว|เสื้อคลุม|เสื้อแขนยาว|ร่ม|หมวก|รองเท้า(?:ผ้าใบ|สบาย)?|พาวเวอร์แบงก์|แบตสำรอง|ยาประจำตัว|ของใช้ส่วนตัว)){0,2}(?:\s*(?:มาด้วย|ไปด้วย|ติดตัว(?:มาด้วย)?))?)\s*[）)]/gi;
const STN_ACTOR = /\b(?:guide|driver|leader|staff|host|bus|coach|van|shuttle|minibus|car|tour|group)\b|导游|领队|司机|工作人员|大巴|中巴|商务车|旅游车|班车|车辆|ไกด์|คนขับ|หัวหน้าทัวร์|เจ้าหน้าที่|รถตู้|รถบัส|รถโค้ช|รถทัวร์|รถรับส่ง|รถจะ|รถจอด/i;
const STN_LOC_PREP = /\b(?:at|in front of|outside|near|beside|opposite|behind|next to|inside|across(?:\s+the\s+(?:street|road))?\s+from|on\s+the\s+corner(?:\s+of)?|by|from)\b|\b(?:under|below|beneath)\s+(?!\d)|(?<!前|后|正)在(?!出发前|前一天|一天前|晚上|白天|车上|微信|短信|电话|应用|app)|(?<![收接])到(?!期|账)|往|门口|门前|楼下|对面|旁边|附近|大堂|大厅|站(?![台点牌])[\u4e00-\u9fff]{2}|[东西南北正大]门|广场|公园|大厦|商场|星巴克|麦当劳|肯德基|瑞幸|太古里|(?<!เจ้า|หัว|ล่วง)หน้า(?!ที่)|ตรง|ข้าง|ใต้|ใกล้|แถว|ฝั่ง|ตรงข้าม|บริเวณ|(?<!อาหาร|เวลา|วันที่|คน|ตอน|ไม่|เพื่อ|เจ้าหน้า|หน้า)ที่(?!พัก|นั่ง|สุด|แล้ว|นี่|นั่น|จะ|ต้อง|มี|ได้|เป็น|อยู่)/i;
const STN_NOTE_ON = /ขึ้นรถ|ขึ้นที่|จุดรับ|รับ(?:ที่|หน้า|ข้าง|ตรง|ใต้|แถว|ฝั่ง|บริเวณ|ใน|ตาม|รถ|ผู้โดยสาร|แขก|ลูกค้า|คน|ส่ง|\s*[:：])|มารับ|จุดนัด|นัดพบ|นัดเจอ|จุดรวม|รวมตัว|พบกัน|พบไกด์|เจอกัน|เจอไกด์|เจอคนขับ|ไปเจอ|มาเจอ|มาพบ|ไปพบ|(?:ไป|มา)(?:ที่|หน้า|ข้าง|ตรง|ใต้|แถว|ฝั่ง|บริเวณ|พบ|เจอ|รอ)|รอ(?:ที่|หน้า|ข้าง|ตรง|ใต้|ใน|อยู่|แถว|ฝั่ง|บริเวณ|หลัง|ใกล้|ตรงข้าม|รถ|พบ|เจอ|ขึ้นรถ|ไกด์|คนขับ)|มารอ|เริ่มทัวร์ที่|เริ่มเดิน|เริ่มที่|เริ่ม|(?:ยืน|จอด)(?:ที่|หน้า|ข้าง|ตรง|ใต้|ใน|แถว|ฝั่ง|บริเวณ|ใกล้|ตรงข้าม|รอ)|แจ้งชื่อ|ลงทะเบียน|ปล่อยตัว|ออกจาก|จุดจอด|จุดขึ้น|รถออก|ออกรถ|ออกเดินทาง|เปลี่ยนเป็น|ย้ายไป|(?:แลก(?:ตั๋ว|เวาเชอร์|บัตร)|รับ(?:ตั๋ว|เวาเชอร์|บัตร)|ติดต่อ|เช็คอิน|เช็กอิน)\s*(?:ที่|หน้า|ตรง|ใน|บริเวณ)?\s*(?:เคาน์เตอร์|บูธ|บูท|จุด|สำนักงาน|ออฟฟิศ)|(?:แลก(?:ตั๋ว|เวาเชอร์|บัตร)|รับ(?:ตั๋ว|เวาเชอร์|บัตร))\s*(?:ที่|หน้า|ตรง|ใน|บริเวณ)|上车|集合|乘车|见面|碰面|汇合|候车|等车|出发|发车|前往|请到|请往|到达|抵达|提前\s*\d+\s*分钟(?:到|去|往|来)|转移到|等待|等候|在[\u4e00-\u9fffA-Za-z0-9]{2,14}[等见](?=$|[\s,，。.!！?？)）我你您人导司领])|(?<!不|相|平|同|中|一|二|三|特|优|高|低|上)(?:门口|门前|楼下|对面|旁边|附近|大堂|大厅|[东西南北正大]门|(?:前|后|里|外|下|上)面|广场|公园|大厦|商场|星巴克|麦当劳|肯德基|瑞幸|太古里|寺|庙|巷|桥|街|路|站|口|[旁下里内外前后侧边])[等见](?=$|[\s,，。.!！?？)）我你您人导司领])|等(?:您|你|我|人|导游|司机|领队|大巴|着)|找导游|找领队|找司机|发团|签到|报到|始发|改为|改在|改到|改至|改成|改去|[换換]到|[换換]至|挪到|(?:[换換]票|取票|[兑兌]票|[兑兌][换換]|领取|核销)(?:地点|点|处|柜台|窗口|服务台)?(?=\s*[:：]|[\u4e00-\u9fffA-Za-z])|(?:柜台|窗口|服务台|办事处|门店|营业部|接待处|休息室)(?:[换換]票|取票|[兑兌]票|[兑兌][换換]|领取|集合|报到|签到|核销|办理|联系)|(?:上门|酒店|楼下|门口|地址|点|车|送)?接(?:客|人|送|车|您|你|我)|(?<![\u4e00-\u9fff])接(?![听待收受近触口通线入续着班])|pick[- ]?up|\bpick\s+\w+\s+up\b|\bboard(?:ing)?\b|\bmeet(?:ing|s|up)?\b|\bdepart(?:s|ing|ure)?\b|\bgather(?:ing)?\b|\bassembl(?:e|y|ing)\b|\blook\s+for\b|\bgo\s+to\b|\bhead\s+to\b|\bcome\s+to\b|\bproceed\s+to\b|\breport\s+to\b|\bjoin\s+(?:the\s+|your\s+|our\s+)?(?:group|tour|guide|bus|coach|van|shuttle|us)\b|\bcollect\s+(?:you|us|guests?|passengers?)\b|\bstart(?:ing)?\s+(?:point|place|location|at|from)\b|\bbegin(?:s|ning)?\s+(?:at|from)\b|\b(?:transfer|shuttle|bus|coach|van|ride|car)s?\s+(?:from|at)\b|\b(?:shuttle(?:\s+bus)?|tour\s+bus|bus|coach|van|minibus|transfer)\s*[:：]\s*(?!\d+\s*[- ]?seat|\b(?:ac|a\/c|air[- ]?con|plate|no\.|number|white|black|blue|red|silver|toyota|king\s+long|yutong)\b)|\b(?:bus|coach|shuttle)\s+(?:leaves?|departs?|waits?|stops?)\b|\bleaves?\s+from\b|\b(?:be|arrive|stop|park|wait|waits|waiting|greet|stand|stands|standing|stay|stays|staying|find\s+us|meet\s+us|join\s+us|see\s+you)\s+(?:(?:right|just|directly|immediately|straight)\s+)?(?:at|in(?:\s+front\s+of)?|inside|outside(?:\s+of)?|near(?:\s+to)?|by|under(?:neath)?|below|beneath|beside|alongside|opposite(?:\s+to)?|behind|next\s+to|across(?:\s+the\s+(?:street|road))?\s+from|(?:on|around)\s+the\s+corner(?:\s+of|\s+from)?)\b|\b(?:redeem(?:ed|ing)?|exchange(?:d|ing)?|claim(?:ed|ing)?|collect(?:ed|ing)?)\b(?:\s+(?:your|the|e-?|paper|physical)?\s*(?:vouchers?|tickets?|pass(?:es)?|wristbands?|badges?))?\s+(?:at|in|on|from|near|outside|inside)\b|\b(?:tickets?|vouchers?|pass(?:es)?)\s+(?:are\s+|can\s+be\s+|must\s+be\s+|to\s+be\s+)?(?:redeemed|exchanged|claimed|collected|picked\s+up)\s+(?:at|in|on|from|near|outside|inside)\b|\b(?:at|in|on|via|near|outside|inside|from)\s+(?:the\s+|our\s+|your\s+)?(?:[a-z0-9.&'-]+\s+){0,2}(?:counter|desk|booth|kiosk|lounge|office|ticket\s+window|service\s+cent(?:er|re))\b|\b(?:on|at|around)\s+the\s+corner\s+(?:of|from)\b|\b(?:right|just|directly)\s+(?:outside|in\s+front\s+of|next\s+to|beside|opposite(?:\s+to)?|behind|across(?:\s+the\s+(?:street|road))?\s+from|near)\b|^\s*(?:in\s+front\s+of|outside(?!\s+(?:food|drinks?|beverages?|alcohol|snacks?|items?|visitors?|guests?|temperature|weather)\b)|next\s+to|beside|opposite(?:\s+to)?|across(?:\s+the\s+(?:street|road))?\s+from|behind|under(?:neath)?\s+the)\s+\S|\bcheck[- ]?in\b|\bp\s*\/\s*u\b|(?:^|\b)(?:location|address|venue)\s*(?:is\b|[:：])|(?:สถานที่|ที่อยู่|地点|地址)\s*(?:is\b|คือ|为|是|[:：])/i;
const STN_NOTE_ASIDE = /^(?:具体)?(?:集合|上车)?(?:地点|时间)?以导游(?:短信|电话|微信)?通知为准$|^请?提前\s*\d+\s*分钟(?:到达|到|抵达|在)?(?:集合|上车)?(?:地点|点)?(?:集合|候车|等候)?$|^(?:please )?(?:arrive|be there|be here|come)(?: at (?:the )?(?:meeting|pick[- ]?up) (?:point|location))?(?: at least)? \d+ ?min\w* (?:early|earlier|in advance|before (?:departure|pick[- ]?up|boarding|the tour))(?:\s*(?:with|and bring)\s+(?:your\s+)?(?:passport|id|water|warm clothes|tickets?))?$|^กรุณามา(?:ถึง|รอที่)?(?:จุดนัดพบ|จุดนัด|จุดขึ้นรถ|จุดรับ)?(?:ก่อน(?:เวลา)?(?:นัด|รถออก|ขึ้นรถ|ออกเดินทาง)?|ล่วงหน้า)\s*(?:อย่างน้อย)?\s*\d+\s*นาที(?:\s*พร้อม(?:พาสปอร์ต|หนังสือเดินทาง|บัตรประชาชน|เอกสาร|น้ำดื่ม))?$/i;
const STN_DROP_TAIL = /^(?:\s*\d{1,2}[:.]\d{2}\s*(?:น\.?|a\.?m\.?|p\.?m\.?|点|分)?\s*)?(?:(?:下车|解散|结束|返程|回程|送达|终点|到达)\s*[:：]?\s*(?!.*(?:先|去|请|再|回来|签到|报到|集合|上车|等待|等候|找|酒店|民宿|大堂|星巴克))[\u4e00-\u9fff]{2,12}(?:地铁站|轻轨站|站|景区|广场|巷子|公园|机场|市)?(?:[A-Za-z]\d?口)?|(?!.*(?:先|去|请|再|回来|签到|报到|集合|上车|等待|等候|找|酒店|民宿|大堂|星巴克))[\u4e00-\u9fff]{2,12}(?:地铁站|轻轨站|站|景区|广场|巷子|公园|机场|市)?(?:[A-Za-z]\d?口)?\s*(?:下车|解散|结束|返程|回程|送达)|(?:drop[- ]?off(?:\s+at)?|ends?\s+at|finish(?:es)?\s+at)\s*[:：]?\s*(?!.*\b(?:back|go|please|first|so|and|then|meet|pick|hotel|lobby|guesthouse|hostel|cafe|starbucks|guide|driver|check|wait)\b)[A-Za-z0-9' -]{2,32}|(?:ส่งที่|ลงรถ(?:ที่)?|ลงที่|จุดลง|จุดส่ง|กลับถึง|จบที่|สิ้นสุดที่)\s*[:：]?\s*(?!.*(?:ให้|ไป(?!๋)|(?<!ต)รอ(?!ก)|พบ|เจอ|นัด|ข้อความ|ไกด์|คนขับ|โรงแรม|ที่พัก|ล็อบบี้))(?:เมือง)?[\u0e00-\u0e7f ]{2,24})\s*$/i;
const STN_PARK_SLOT = /^\s*[（(]\s*(?:ที่จอดรถ|停车场|parking)[^()（）]{0,20}[）)]\s*$/i;
const STN_PARK_PAREN = /\s*[（(]\s*(?:停车场|ที่จอดรถ|parking)\s*[）)]\s*$/i;
const STN_HOURS_LINE = /ปิด|เปิด|关门|闭园|闭馆|停止入|营业时间|开放时间|入园时间|เวลาเปิด|เวลาปิด|เวลาทำการ|\b(?:closes?|closing|opening\s+hours?|operating\s+hours?|business\s+hours?|visiting\s+hours?|service\s+hours?|park\s+hours?|open(?:s|ing)?\s*(?:at|from|daily|every\s*day|mon|tue|wed|thu|fri|sat|sun|\d+)|last\s+(?:entry|admission))\b/i;
const STN_MULTI_EXIT = /(?:\bexit\s*(?:no\.?\s*)?|ทางออก(?:ที่|หมายเลข)?\s*)(?:[A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)\s*(?:[\/／|、,&]|หรือ|or|and|或)\s*(?:(?:exit|ทางออก)\s*)?(?:[A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)\b|(?:[A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)\s*(?:[\/／|、,&]|或)\s*(?:[A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)\s*号?(?:出站口|出入口|出口|口)/i;
const stnCleanSlot = x => String(x || "").replace(STN_PARK_PAREN, "").replace(/^[\s(（:：.,\-–—]+|[\s)）:：.,\-–—(（]+$/g, "");
const stnPolLine = (s, city) => {
  const t = String(s || "").trim();
  if (!t || !STN_POL_KEY.test(t) || STN_MOVED_TO.test(t) || STN_POL_REDIR.test(t) || STN_HOTEL.test(t.replace(STN_HOTEL_NEG, " "))) return false;
  const t2 = t.replace(STN_POL_HDR, " ").replace(STN_POL_APP, " ").replace(STN_BEFORE, " ").replace(STN_POL_SAFE, " ");
  if (/[:：](?!\d{2}\b)/.test(t2) || STN_POL_LOC.test(t2) || STN_NOTE_ON.test(t2) || (STN_ACTOR.test(t2) && STN_LOC_PREP.test(t2))) return false;
  return !stnFind(t, city).list.length;
};
const STN_EXITS = t => {
  const s = trad2simp(stnFW(t)), out = new Set();
  for (const m of s.matchAll(/ทางออก(?:ที่|หมายเลข)?\s*([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)(?![A-Za-z])/g)) out.add(m[1].toUpperCase());
  for (const m of s.matchAll(/\bexit\s*(?:no\.?\s*)?([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)(?![A-Za-z])/gi)) out.add(m[1].toUpperCase());
  for (const m of s.matchAll(/([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)\s*(?:号)?(?:出站口|出入口|出口|口)/g)) out.add(m[1].toUpperCase());
  return [...out];
};
const stnMoved = it => [it.title, it.note].some(x => stnSimp(stnFW(String(x || "").replace(/[①-⑳⑴-⒇]/g, "\n"))).split(STN_SPLIT_SENT).some(l0 => {
  if (stnPolLine(l0, "")) return false;
  const l = l0.replace(STN_HOTEL_NEG, " ").replace(/parking\s+closed|停车场关闭|ที่จอดรถปิด/gi, " ").trim();
  return !!l && (STN_MOVED_TO.test(l) || (STN_MOVED.test(l) && STN_SPOT.test(l)));
}));
/* โน้ตมีบรรทัดที่พูดถึงการนัด/ขึ้นรถ/ไปเจอ แล้วมีคำที่แอปอ่านไม่ออก หรือพูดถึงสถานี/ทางออกอื่น = ขัดกัน ห้ามปักเอง */
function stnOther(it, city, hit, exit, skipAt) {
  const bTm = stnTimes((it && it.time) || "")[0], bAt = bTm ? bTm.a : null;
  const sameHit = s => {
    if (STN_OR.test(s) || STN_MULTI_EXIT.test(s) || STN_EXITS(s).length > 1 || STN_OFF.test(s.replace(/(?:รถ)?รับ\s*-?\s*ส่ง|接送|ขนส่ง/g, " "))) return false;
    if (hit && hit.z && !hit.ll) { const tz = trad2simp(hit.z), ts = trad2simp(String(s || "")); return ts.includes(tz) && !stnFind(s, city).list.length && !stnLeft(ts.split(tz).join(" "), city); }
    const r = stnFind(s, city);
    return !!r.hit && r.hit === hit && (!r.exit || !exit || r.exit === exit);
  };
  const slotClean = s => !STN_MOVED.test(s) && !STN_MOVED_TO.test(s) && !STN_NEG.test(s) && !STN_HOTEL.test(s);
  return stnSimp(stnFW(String((it && it.note) || "").replace(/[①-⑳⑴-⒇]/g, "\n"))).split(STN_SPLIT_SENT).map(x => x.replace(/^\s*(?:[-•·*●▪◦]+|\d{1,2}[.)、]\s*(?=\D|\d{1,2}[:.]\d{2}))\s*/, "").trim()).filter(Boolean).some(l0 => {
    if (STN_ASIDE.test(l0) || STN_NOTE_ASIDE.test(l0) || stnPolLine(l0, city)) return false;
    const lNoNeg = l0.replace(STN_HOTEL_NEG, " ").replace(/^[\s.,，:：-]+|[\s.,，:：-]+$/g, "");
    if (!lNoNeg || STN_ASIDE.test(lNoNeg) || STN_NOTE_ASIDE.test(lNoNeg)) return false;
    if (STN_POL_KEY.test(lNoNeg) && STN_POL_LOC.test(lNoNeg.replace(STN_POL_HDR, " ").replace(STN_POL_APP, " ").replace(STN_BEFORE, " ").replace(STN_POL_SAFE, " "))) return true;
    if (STN_DEST_ONLY.test(lNoNeg) && !/[(（]|meet|pick|gather|board|via|after|from|集合|上车|见面|等|นัด|พบ|เจอ|รอ/i.test(lNoNeg)) return false;
    const forSameHit = lNoNeg.replace(STN_EARLY_PRE, " ").replace(STN_REMIND_PAREN, " ").replace(STN_PARK_PAREN, " ").replace(/\s+/g, " ").replace(/^[\s.,，:：-]+|[\s.,，:：-]+$/g, "");
    if (!forSameHit || STN_ASIDE.test(forSameHit) || STN_NOTE_ASIDE.test(forSameHit)) return false;
    if (skipAt !== null && skipAt !== undefined) {
      const ts = stnTimes(lNoNeg);
      if (skipAt === "any" && ts.length >= 2) {
        const sl = stnSlots(lNoNeg).map(s => ({ ...s, q: stnFind("จุดขึ้นรถ: " + stnCleanSlot(s.x), city) }));
        const slUniq = sl.every((x, i) => sl.every((y, j) => i >= j || x.a === null || y.a === null || (x.b ?? x.a) < y.a || (y.b ?? y.a) < x.a || (!!x.q.hit && x.q.hit === y.q.hit && (!x.q.exit || !y.q.exit || x.q.exit === y.q.exit))));
        if (sl.length >= 2 && slUniq && sl.every(s => s.a !== null && slotClean(s.x) && (!!s.q.hit || STN_PARK_SLOT.test(s.x.trim()) || STN_PARK_SLOT.test("(" + s.x.trim() + ")"))) && sl.some(s => s.q.hit === hit && (!s.q.exit || !exit || s.q.exit === exit))) return false;
      }
      if (ts.length === 1 && (skipAt === "any" || !(skipAt >= ts[0].a && skipAt <= (ts[0].b === undefined ? ts[0].a : ts[0].b)))) {
        const rawSlot = (lNoNeg.slice(0, ts[0].i) + " " + lNoNeg.slice(ts[0].e)).trim(), bareSlot = stnCleanSlot(rawSlot);
        const stOk = slotClean(lNoNeg) && !!stnFind("จุดขึ้นรถ: " + bareSlot, city).hit;
        const tailOk = slotClean(lNoNeg) && !STN_NOTE_ON.test(lNoNeg) && !(STN_ACTOR.test(lNoNeg) && STN_LOC_PREP.test(lNoNeg)) && (STN_DROP_TAIL.test(lNoNeg) || STN_PARK_SLOT.test(rawSlot) || STN_PARK_SLOT.test(bareSlot) || STN_PARK_SLOT.test("(" + bareSlot + ")"));
        if (stOk || tailOk) return false;
      }
    }
    const lTs = stnTimes(lNoNeg);
    if (lTs.length === 1 && bAt !== null && !(bAt >= lTs[0].a && bAt <= (lTs[0].b ?? lTs[0].a))) {
      const rs = (lNoNeg.slice(0, lTs[0].i) + " " + lNoNeg.slice(lTs[0].e)).trim();
      if (slotClean(lNoNeg) && !STN_NOTE_ON.test(lNoNeg) && !(STN_ACTOR.test(lNoNeg) && STN_LOC_PREP.test(lNoNeg)) && (STN_PARK_SLOT.test(rs) || STN_PARK_SLOT.test("(" + stnCleanSlot(rs) + ")"))) return false;
    }
    if (sameHit(forSameHit)) return false;
    if (/[,，]/.test(forSameHit)) {
      const pcs = forSameHit.split(/[,，]/);
      let k = pcs.length;
      while (k > 1 && STN_DROP_TAIL.test(pcs[k - 1].trim())) k--;
      if (k < pcs.length && sameHit(pcs.slice(0, k).join(", "))) return false;
    }
    const ts = stnTimes(lNoNeg), chk = lNoNeg.replace(STN_BEFORE, " ").replace(/^\s*\d{1,2}[:.]\d{2}\s*/, " ");
    const hasDir = STN_NOTE_ON.test(chk) || (STN_ACTOR.test(lNoNeg) && STN_LOC_PREP.test(lNoNeg));
    const hasAlt = STN_OR.test(lNoNeg) || STN_MULTI_EXIT.test(lNoNeg) || STN_EXITS(lNoNeg).length > 1;
    const altStn = STN_OR.test(lNoNeg) && lNoNeg.split(/หรือ|\bor\b|或/i).some(seg => stnChunk(seg.trim(), city).some(x => x.sure && x.s !== hit));
    const r = stnFind(lNoNeg, city);
    const bare = !r.list.length && !STN_DROP_TAIL.test(lNoNeg) && !STN_HOURS_LINE.test(lNoNeg) && !STN_OFF.test(lNoNeg.replace(/(?:รถ)?รับ\s*-?\s*ส่ง|接送|ขนส่ง/g, " ")) ? stnChunk(lNoNeg, city) : [];
    const bareConflict = bare.length > 0 && !stnLeft(bare.rest, city) && bare.some(x => x.sure && (hit && hit.ll ? x.s !== hit : !hit || !hit.z || trad2simp(x.s.z) !== trad2simp(hit.z)));
    const hasTimePlace = ts.length > 0 && !STN_DROP_TAIL.test(lNoNeg) && !STN_HOURS_LINE.test(lNoNeg) && (bAt === null || ts.some(t => Math.abs(t.a - bAt) <= 90)) && (!!stnLeft(chk, city) || (!!r.hit && r.hit !== hit) || r.list.some(x => x.s !== hit));
    const hasStnConflict = (!!r.hit && (r.hit !== hit || (!!r.exit && !!exit && r.exit !== exit))) || r.list.some(x => x.s !== hit) || (!STN_DROP_TAIL.test(lNoNeg) && !!exit && STN_EXITS(lNoNeg).some(e => e !== exit)) || bareConflict;
    if ((hasAlt && (hasDir || STN_WORD.test(lNoNeg) || r.list.length)) || altStn) return true;
    if (!hasDir && !hasTimePlace && !hasStnConflict) return false;
    if (hasStnConflict) return true;
    if (hasDir || hasTimePlace) return !!stnLeft(chk, city);
    return false;
  });
}
/* จุดขึ้นรถจากชื่อแพ็กเกจ/โน้ตในใบจอง → { hit, exit } · hit null = พูดถึงสถานีแต่ไม่ชัด · null = ไม่ได้พูดถึง
   โน้ตที่มีหลายจุด = ใช้จุดที่ตรงกับเวลาออกบนใบเท่านั้น · มีจุดเดียวแต่เวลาไม่เข้ากับเวลาออก (ขากลับ 17:30) = ไม่ใช้ */
function stnBook(it, city) {
  if (!it) return null; const t = stnFind(it.title, city, true), tm = stnTimes(it.time || "")[0], at = tm ? tm.a : null, all = stnSlots(it.note);
  const st = all.map(s => ({ ...s, r: STN_WORD.test(s.x) || /[一-龥]/.test(s.x) ? stnFind(s.x, city) : { list: [], hit: null } })).filter(s => s.r.list.length || STN_REAL.test(s.x)), list = []; st.forEach(s => s.r.list.forEach(x => { if (!list.some(y => y.s === x.s)) list.push(x); }));
  const pick = l => { const r = stnFind("จุดขึ้นรถ: " + stnCleanSlot(l.x), city); return r.hit ? r : { ...r, hit: null }; };
  let n = { hit: null, list };
  if (st.length === 1) { const s = st[0], back = all.slice(0, all.indexOf(s) + 1).some(x => STN_OFF.test(x.x.replace(/ขนส่ง|รับ\s*-?\s*ส่ง/g, " "))); if (!back && s.a !== null && (at === null || (at >= s.a - 15 && at <= (s.b === undefined ? s.a : s.b) + 90))) n = pick(s); else if (!back && s.a === null && !stnTimes(s.x).length) n = stnFind(s.x, city, true); }
  else if (st.length > 1 && at !== null) {
    const l = st.filter(s => s.a !== null && at >= s.a && at <= (s.b === undefined ? s.a : s.b));
    const sp = st.map(s => ({ ...s, p: pick(s) }));
    const stUniq = sp.every((x, i) => sp.every((y, j) => i >= j || x.a === null || y.a === null || (x.b ?? x.a) < y.a || (y.b ?? y.a) < x.a || (!!x.p.hit && x.p.hit === y.p.hit && (!x.p.exit || !y.p.exit || x.p.exit === y.p.exit))));
    if (l.length === 1 && st.every(s => s.a !== null) && stUniq && !all.slice(0, all.indexOf(l[0]) + 1).some(x => STN_OFF.test(x.x.replace(/ขนส่ง|รับ\s*-?\s*ส่ง/g, " ")))) n = pick(l[0]);
  }
  if (!n.list.length) n = { ...n, list };
  const noteSafe = stnSimp(String(it.note || "")).replace(STN_HOTEL_NEG, " ");
  if ((t.list.length || list.length) && (stnMoved(it) || STN_HOTEL.test(noteSafe) || /返程|回程|ขากลับ|เที่ยวกลับ|\breturn\b/i.test(stnSimp(String(it.title || ""))))) return { hit: null };   // ตั๋วขากลับ สถานีที่บอกคือที่ลง
  const multiOk = st.length > 1 && !!n.hit && !!t.hit && n.hit === t.hit && (!n.exit || !t.exit || n.exit === t.exit);
  if (t.hit && stnOther(it, city, t.hit, t.exit, multiOk ? at : null)) return { hit: null };
  if (t.hit) return list.length && !(n.hit ? n.hit === t.hit && (!n.exit || !t.exit || n.exit === t.exit) : list.some(x => x.s === t.hit)) ? { hit: null } : { hit: t.hit, exit: t.exit, title: true };
  if (t.list.length) return { hit: null };
  if (n.hit && stnOther(it, city, n.hit, n.exit, st.length > 1 ? at : null)) return { hit: null };
  return n.hit ? { hit: n.hit, exit: n.exit } : list.length ? { hit: null } : null;
}
/* ตัวเลือกในหน้าต่างหมุด: จากช่องจุดรับ ไม่มีก็จากชื่อแพ็กเกจ/โน้ต */
function stnPicks(p, city) {
  const a = stnFind(stnRaw(p) || p.zh, city); if (a.list.length || p.rsvPart !== "a") return a;
  const it = rsvLoad().find(x => rpIds(p).includes(x.id)), l = []; if (it) [it.title].concat(String(it.note || "").split(/[\n;；]/)).forEach(t => stnFind(t, city).list.forEach(x => { if (!l.some(y => y.s === x.s)) l.push(x); })); return { ...a, list: l.slice(0, 6) };
}
/* วันเดินทางข้ามเมือง: เมืองของวันก่อน/วันถัดไปที่ไม่ใช่เมืองของวันนี้ */
const stnAlt = di => { const c = pinDay(di); return [...new Set([di - 1, di + 1].filter(i => S.days[i]).map(pinDay))].filter(x => x !== c && pinCity(x) && stnIndex(x).length); };
/* การ์ดจากใบจองที่ยังไม่มีหมุด → หมุด (ในเครื่องเท่านั้น) · alt = เมืองข้างเคียงในวันเดินทาง: ถ้ามีสถานีชื่อเดียวกันและข้อความไม่บอกเมือง (人民广场 มีทั้งเซี่ยงไฮ้และหางโจว) = ให้ผู้ใช้เลือก */
function stnPin(p, city, food, alt) {
  const says = t => { const n = trad2simp(String(t).split(/[→➜]|->|=>/)[0].split(STN_SPLIT).filter(x => x && !STN_OFF.test(x.replace(/ขนส่ง|รับ\s*-?\s*ส่ง/g, " "))).join(" ")).toLowerCase().replace(/['’]/g, ""); return STN_CITYTH(city).concat(String((typeof CITY_EN !== "undefined" && CITY_EN[city]) || "~").replace(/'/g, "")).some(z => n.includes(trad2simp(z).toLowerCase())); }, both = (t, z, title) => !!t && !says(t) && (alt || []).some(c => { const q = stnFind(t, c, title); return !!q.hit || q.list.some(x => x.s.z === z); });
  const loc = z => { const l = pinLocal(z, city, food); return l ? { ll: l.ll, by: l.by === "known" ? "name" : l.by, at: l.at } : null; }, cjk = /[一-龥぀-ヿ]/;
  if (!stnHas(p)) return null;
  const it = rsvLoad().find(x => rpIds(p).includes(x.id)), noteSafe = stnSimp(String((it && it.note) || "")).replace(STN_HOTEL_NEG, " "), sure = p.rsvPart === "a" ? stnBook(it, city) : null, book = sure && sure.hit && [it.title, it.note].some(tx => both(tx, sure.hit.z, true)) ? { hit: null } : sure, tell = b => ({ ll: pinRound(b.hit.ll), by: "stn", at: stnLabel(b.hit, b.exit), tx: 1 });
  const isRide = (it && (it.type === "transfer" || it.type === "rail")) || /^(?:🚕|🚆|🚌)/u.test(p.name || "");
  /* ตั๋วเข้าชม = ชื่อสถานที่ ไม่ใช่จุดขึ้นรถ · เว้นแต่ชื่อบอกเองว่าขึ้นรถที่สถานีไหน (ตั๋วรถที่ถูกอ่านเป็นตั๋วทั่วไป) */
  if (!isRide) return book && book.hit && book.title ? tell(book) : book ? null : cjk.test(p.zh || "") && !(it && (stnMoved(it) || STN_HOTEL.test(noteSafe) || stnOther(it, city, { z: p.zh }, "", null))) ? loc(p.zh) : null;
  const rail = (it && it.type === "rail" && !/^🚌/.test(p.name || "")) || /^🚆/.test(p.name || ""), raw = stnRaw(p);
  /* ตั๋วรถไฟ "北京南站" = สถานีรถไฟ ไม่ใช่สถานีใต้ดินชื่อเดียวกัน: ให้ค้นด้วยชื่อสถานีรถไฟ */
  const own = trad2simp(raw).replace(/市$/, "") === (CITIES[city] || {}).zh;   // "成都" เฉยๆ อาจเป็นแค่ชื่อเมือง ไม่ใช่สถานี 成都站
  const rz = own ? "" : rail && /^[一-龥]{2,8}$/.test(raw) ? raw.replace(/站$/, "") + "站" : stnRail(raw, city, rail);
  const r = own ? { list: [], hit: null } : stnFind(rz || raw, city), tHit = it ? stnFind(it.title, city, true) : { hit: null, exit: "" };
  const tTitleSep = String((it && it.title) || "")
    .replace(/((?:ทางออก(?:ที่|หมายเลข)?\s*(?:[A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)|\bexit\s*(?:no\.?\s*)?(?:[A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)|(?:[A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)\s*号?(?:出站口|出入口|出口|口)))(?=\s*[^\s\-–—\/／|;；,，()（）→➜])/gi, "$1 - ")
    .replace(/((?:metro|subway|mrt)\s+station|\bstation)\b(?!\s*(?:exit|gate|entrance|no\.?|[A-Za-z]\d?\b))(?=\s*[^\s\-–—\/／|;；,，()（）→➜])/gi, "$1 - ")
    .replace(/((?:地铁|轻轨)站)(?![A-Za-z0-9\s]*(?:出站口|出入口|出口|口))(?=\s*[\u4e00-\u9fffA-Za-z])/g, "$1 - ");
  const tChk = it && it.title ? stnFind(tTitleSep, city, true) : { hit: null, exit: "", list: [] };
  if (it && it.title && !tChk.list.some(x => x.sure) && /[a-z]{4}/i.test(it.title) && STN_WORD.test(it.title)) {
    const pre0 = String(it.title).split(/[→➜]|->|=>/)[0];
    const segs = pre0.split(STN_SPLIT).map(x => x.trim()).filter(x => x && !STN_OFF.test(x.replace(/ขนส่ง|รับ\s*-?\s*ส่ง/g, " ")) && !(/\b(?:near|opposite|walk)\b/i.test(x) && !STN_ON.test(x)));
    const normEn = s => stnFW(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(/\b(?:rd|lu)\b/g, "road").replace(/\bst\b(?=\s*(?:metro|subway|mrt)?\s*station\b)/g, "street").replace(/\bave\b/g, "avenue").replace(/\bsq\b/g, "square").replace(/[^a-z0-9]+/g, " ").trim();
    const cands = [];
    stnIndex(city).forEach(s => {
      [s.e].concat(STN_ALIAS[s.z] || []).filter(Boolean).forEach(nm => {
        const b = normEn(nm).replace(/\s*(?:metro|subway|mrt)?\s*station$/, "").trim();
        if (!b || b.length < 4) return;
        const toks = b.split(" ").filter(w => w && !STN_FILL.test(w));
        if (!toks.length || toks.every(w => STN_WEAK.test(w))) return;
        cands.push({ s, b });
      });
    });
    cands.sort((a, b) => b.b.length - a.b.length);
    const hits = [];
    segs.forEach(seg => {
      const ns = normEn(seg), segExits = STN_EXITS(seg), used = [];
      cands.forEach(({ s, b }) => {
        if (hits.some(h => h.s === s)) return;
        const re = new RegExp("\\b" + b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:\\s+(?:metro|subway|mrt)?\\s*station|\\s+exit\\s*(?:no\\s*)?[a-z0-9]{1,3})\\b(?:\\s*exit\\s*(?:no\\s*)?([a-z]\\d{0,2}|\\d{1,2}[a-z]?)(?![a-z]))?", "i");
        const m = re.exec(ns);
        if (!m) return;
        const a = m.index, e = a + m[0].length;
        if (used.some(u => a < u[1] && e > u[0])) return;
        used.push([a, e]);
        let ex = m[1] ? m[1].toUpperCase() : "";
        if (!ex) { const em = /\bexit\s*(?:no\s*)?([a-z]\d{0,2}|\d{1,2}[a-z]?)\b/i.exec(m[0]); if (em) ex = em[1].toUpperCase(); }
        hits.push({ s, exit: ex, sure: true });
      });
      if (hits.length === 1 && !hits[0].exit && segExits.length === 1) hits[0].exit = segExits[0];
    });
    if (hits.length) tChk.list = hits.slice(0, 5);
  }
  const rzTitleConflict = s => {
    if (!it || !it.title) return false;
    if ((tHit.hit && tHit.hit !== s) || tChk.list.some(x => x.sure && x.s !== s)) return true;
    if (!rz) return false;
    const rawT = String(it.title), hasArr = /[→➜]|->|=>/.test(rawT), pre = trad2simp(rawT.split(/[→➜]|->|=>/)[0]);
    if (!hasArr && !STN_ON.test(pre) && !(/(?:高铁|动车|火车|列车|rail|train|hsr|รถไฟ|\b[GDCZTK]\d{1,4}\b)/i.test(pre) || (rail && !STN_OFF.test(pre)))) return false;
    const co = CITIES[city] || {}, cz = trad2simp(co.zh || ""), cen = String((typeof CITY_EN !== "undefined" && CITY_EN[city]) || "").toLowerCase().replace(/[^a-z ]/g, ""), found = [];
    if (cz) (pre.match(new RegExp(cz + "[东西南北]?(?:高铁|火车|动车)?站", "g")) || []).forEach(z => found.push(z.replace(/(?:高铁|火车|动车)(?=站$)/, "")));
    if (cz) (pre.match(new RegExp(cz + "[东西南北](?=$|[^\\u4e00-\\u9fff]|站|高铁|火车|动车|客)", "g")) || []).forEach(z => found.push(z.endsWith("站") ? z : z + "站"));
    if (cz) Object.keys(STN_RAILAS).forEach(z => { if (z.startsWith(cz) && (pre.includes(z) || (z.length >= 5 && pre.includes(z.slice(0, -1)) && !pre.includes(z.slice(0, -1) + "机场")))) found.push(z); });
    if (co.th && cz) {
      const DTH = { ตะวันออก: "东", ตะวันตก: "西", ใต้: "南", เหนือ: "北" };
      for (const m of pre.matchAll(new RegExp("(สถานี(?:รถไฟ)?(?:ความเร็วสูง)?\\s*)?" + co.th + "(?:\\s*(?:ทิศ|ฝั่ง)?\\s*(ตะวันออก|ตะวันตก|ใต้|เหนือ))?(?![ก-ฮ])", "g")))
        if (m[1] || m[2]) found.push(cz + (DTH[m[2]] || "") + "站");
    }
    const low = stnFW(pre).toLowerCase().replace(/['’]/g, "");
    if (cen && cz) {
      const DEN = { east: "东", west: "西", south: "南", north: "北" };
      for (const m of low.matchAll(new RegExp("\\b" + cen + "(?:[ -]+(east|west|south|north))?\\s+(?:(?:high[- ]?speed|hsr)\\s+)?(?:(?:railway|train|rail)\\s+)?station\\b", "g")))
        found.push(cz + (DEN[m[1]] || "") + "站");
      for (const m of low.matchAll(new RegExp("\\b" + cen + "[ -]+(east|west|south|north)\\b", "g")))
        found.push(cz + DEN[m[1]] + "站");
    }
    if (cz) Object.entries(STN_RAILEN).forEach(([k, v]) => { if (v.startsWith(cz) && low.includes(k)) found.push(v); });
    const normRz = rz.replace(/(?:高铁|火车|动车)(?=站$)/, "");
    return found.some(z => z !== normRz);
  };
  /* ตั๋วรถไฟ/รถบัสจาก "桂林" ในวันที่อยู่เฉิงตู = เมืองกุ้ยหลิน ไม่ใช่สถานีใต้ดิน 桂林: ต้องเป็นสถานีรถไฟของเมืองนี้ หรือบอกทางออก/รถไฟใต้ดินไว้ */
  if (rail && r.hit && !(rz && rz.startsWith((CITIES[city] || {}).zh || "~")) && !(r.exit && STN_REAL.test(raw)) && !(r.hit.bus && STN_BUS.test(raw)) && !/ใต้ดิน|รถไฟฟ้า|地铁|轻轨|metro|subway/i.test(raw)) return null;
  const tSure = tChk.list.filter(x => x.sure);
  if (tSure.length === 1 && !tSure[0].exit && it && it.title) {
    const preEx = STN_EXITS(String(it.title).split(/[→➜]|->|=>/)[0].split(STN_SPLIT).filter(x => x && !STN_OFF.test(x.replace(/ขนส่ง|รับ\s*-?\s*ส่ง/g, " "))).join(" "));
    if (preEx.length === 1) tSure[0] = { ...tSure[0], exit: preEx[0] };
  }
  const effExit = r.exit || (tHit.hit && r.hit && tHit.hit === r.hit ? tHit.exit : (tSure.length === 1 && r.hit && tSure[0].s === r.hit ? tSure[0].exit : ""));
  const rSlots = r.hit && !rz && it && it.note ? stnSlots(it.note) : [];
  const rSt = rSlots.map(s => ({ ...s, q: stnFind("จุดขึ้นรถ: " + stnCleanSlot(s.x), city) })).filter(s => s.a !== null && s.q.hit);
  const uniqTimes = rSt.every((x, i) => rSt.every((y, j) => i >= j || (x.q.hit === y.q.hit && (!x.q.exit || !y.q.exit || x.q.exit === y.q.exit)) || (x.b ?? x.a) < y.a || (y.b ?? y.a) < x.a));
  const bTm = stnTimes((it && it.time) || "")[0], bAt = bTm ? bTm.a : null;
  const atSlots = bAt !== null ? rSt.filter(s => bAt >= s.a && bAt <= (s.b ?? s.a)) : [];
  const atOk = !atSlots.length || atSlots.every(s => s.q.hit === r.hit && (!effExit || !s.q.exit || s.q.exit === effExit));
  const matchSlots = rSt.filter(s => s.q.hit === r.hit && (!effExit || !s.q.exit || s.q.exit === effExit));
  const timeNear = bAt === null || matchSlots.some(s => bAt >= s.a - 15 && bAt <= (s.b ?? s.a) + 45);
  const rawMulti = rSt.length >= 2 && uniqTimes && atOk && matchSlots.length > 0 && timeNear;
  const tConflict = (tHit.hit && (tHit.hit !== r.hit || (r.exit && tHit.exit && r.exit !== tHit.exit))) || tSure.some(x => x.s !== r.hit) || (tSure.length === 1 && tSure[0].s === r.hit && r.exit && tSure[0].exit && tSure[0].exit !== r.exit);
  if (r.hit && !rz && (both(raw, r.hit.z) || stnMoved(it) || STN_HOTEL.test(noteSafe) || tConflict || stnOther(it, city, r.hit, effExit, rawMulti ? "any" : null))) return null;
  if (r.hit && rz && (rzTitleConflict(r.hit) || stnMoved(it) || STN_HOTEL.test(noteSafe) || stnOther(it, city, r.hit, r.exit, null))) return null;
  if (r.hit) return { ll: pinRound(r.hit.ll), by: "stn", at: rz || stnLabel(r.hit, r.exit) };
  if (rz && rz.startsWith((CITIES[city] || {}).zh || "~")) { const x = STN_RAILAS[rz] && stnIndex(city).find(s => s.z === STN_RAILAS[rz]), l = x ? { ll: pinRound(x.ll), by: "stn", at: rz } : loc(rz); if (l && l.by !== "area" && l.by !== "shop") return rzTitleConflict(x) || stnMoved(it) || STN_HOTEL.test(noteSafe) || stnOther(it, city, x || { z: rz }, "", null) ? null : l; if (rail) return null; } else if (rail && !r.list.length && stnLeft(raw, city)) return null;
  /* จุดรับกำกวม (茶店子 / 茶店子客运站) แต่ชื่อแพ็กเกจบอกชัดว่าเป็นอันไหน */
  if (r.list.length) return book && book.hit && r.list.some(x => x.s === book.hit) ? tell(book) : null;
  if (book && !stnLeft(raw, city)) return book.hit ? tell(book) : null;   // ช่องจุดรับว่าง/เป็นแค่ชื่อเมือง
  return !own && cjk.test(raw) && !STN_OFF.test(raw) && !/[ก-๙]/.test(raw) && !(it && (tHit.hit || tChk.list.some(x => x.sure) || stnMoved(it) || STN_HOTEL.test(noteSafe) || stnOther(it, city, { z: raw }, "", null))) ? loc(raw) : null;
}
