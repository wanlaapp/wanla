/* ===== v166: หาตำแหน่งจากชื่อให้เจอมากขึ้น (ทั้งหมดหาในเครื่อง ไม่ส่งชื่อออกไปไหน) =====
   1) ชื่อเรียกติดปาก (远洋太古里, 熊猫基地, รถไฟทะลุตึก) → ชื่อเต็มที่แอปรู้จัก
   2) ชื่อไทย/อังกฤษ (วัดเหวินซู, Kuanzhai Alley) → ที่เที่ยวในแอป แล้วเติมชื่อจีนให้การ์ดด้วย
   3) ชื่อจีนที่ไม่ตรงทั้งคำ: ตัดคำท้าย (毕棚沟景区) · เป็นส่วนหนึ่งของชื่อเต็ม (东方明珠) · ขึ้นต้นด้วยที่ที่รู้จัก (武侯祠大街) · ชื่อย่านก่อนคำว่า 店 (蜀大侠火锅春熙路店)
   ชื่อตรงทั้งคำ = หมุดเต็ม · นอกนั้น = "โดยประมาณ" ให้ผู้ใช้แตะตรวจ ปุ่มพาไปเลยยังค้นจากชื่อ */
const PIN_NICK = {
  chengdu: { "远洋太古里": "成都太古里", "成都远洋太古里": "成都太古里", "太古里": "成都太古里", "ifs": "成都国际金融中心", "成都ifs": "成都国际金融中心", "ifs国际金融中心": "成都国际金融中心", "国际金融中心": "成都国际金融中心", "ifs熊猫": "成都国际金融中心", "成都ifs熊猫": "成都国际金融中心", "爬墙熊猫": "成都国际金融中心", "熊猫基地": "成都大熊猫繁育研究基地", "成都熊猫基地": "成都大熊猫繁育研究基地", "大熊猫基地": "成都大熊猫繁育研究基地", "成都大熊猫基地": "成都大熊猫繁育研究基地", "339": "天府熊猫塔", "339电视塔": "天府熊猫塔", "成都339": "天府熊猫塔", "四川广播电视塔": "天府熊猫塔", "都江堰水利工程": "都江堰景区", "东郊记忆音乐公园": "东郊记忆", "成都东郊记忆": "东郊记忆", "宽窄": "宽窄巷子",
    "ศูนย์แพนด้า": "成都大熊猫繁育研究基地", "ศูนย์แพนด้าเฉิงตู": "成都大熊猫繁育研究基地", "ศูนย์หมีแพนด้า": "成都大熊猫繁育研究基地", "ศูนย์อนุรักษ์แพนด้า": "成都大熊猫繁育研究基地", "ศูนย์วิจัยหมีแพนด้า": "成都大熊猫繁育研究基地", "วัดชิงหยาง": "青羊宫", "สวนประชาชน": "人民公园", "สวนสาธารณะประชาชน": "人民公园", "people's park": "人民公园", "ซอยกว้างซอยแคบ": "宽窄巷子", "ตรอกกว้างแคบ": "宽窄巷子", "ซอยกว้างแคบ": "宽窄巷子", "ภูเขาสี่ดรุณี": "四姑娘山", "เขาสี่ดรุณี": "四姑娘山", "สี่ดรุณี": "四姑娘山", "แพนด้าปีนตึก": "成都国际金融中心", "panda base": "成都大熊猫繁育研究基地", "chengdu panda base": "成都大熊猫繁育研究基地", "chengdu research base of giant panda breeding": "成都大熊猫繁育研究基地", "four sisters mountain": "四姑娘山", "chengdu ifs": "成都国际金融中心", "taikoo li": "成都太古里", "kuanzhai alley": "宽窄巷子", "wide and narrow alley": "宽窄巷子" },
  chongqing: { "武隆天生三桥": "天生三桥", "李子坝轻轨站": "李子坝站", "轻轨穿楼": "李子坝站", "李子坝轻轨穿楼": "李子坝站", "来福士": "重庆来福士", "鹅岭二厂": "鹅岭二厂文创公园", "南山一棵树": "一棵树观景台", "李子坝观景平台": "李子坝站观景平台", "hongya cave": "洪崖洞", "hongyadong": "洪崖洞", "hong ya dong": "洪崖洞", "รถไฟทะลุตึก": "李子坝站", "สถานีรถไฟทะลุตึก": "李子坝站", "รถไฟฟ้าทะลุตึก": "李子坝站" },
  xian: { "兵马俑": "秦始皇兵马俑博物馆", "秦兵马俑": "秦始皇兵马俑博物馆", "秦始皇兵马俑": "秦始皇兵马俑博物馆", "兵马俑博物馆": "秦始皇兵马俑博物馆", "不夜城": "大唐不夜城", "กองทัพทหารดินเผา": "秦始皇兵马俑博物馆", "ทหารดินเผา": "秦始皇兵马俑博物馆", "terracotta army": "秦始皇兵马俑博物馆", "terracotta warriors": "秦始皇兵马俑博物馆" },
  shanghai: { "东方明珠": "东方明珠广播电视塔", "东方明珠塔": "东方明珠广播电视塔", "上海迪士尼": "上海迪士尼乐园", "迪士尼": "上海迪士尼乐园", "迪士尼乐园": "上海迪士尼乐园", "1000树": "天安千树", "千树": "天安千树", "nanjing road": "南京路步行街", "nanjing road pedestrian street": "南京路步行街", "หาดไว่ทาน": "外滩", "ไว่ทาน": "外滩", "ดิสนีย์แลนด์เซี่ยงไฮ้": "上海迪士尼乐园", "เซี่ยงไฮ้ดิสนีย์แลนด์": "上海迪士尼乐园", "หอไข่มุก": "东方明珠广播电视塔", "หอไข่มุกเซี่ยงไฮ้": "东方明珠广播电视塔", "shanghai disneyland": "上海迪士尼乐园", "oriental pearl tower": "东方明珠广播电视塔" },
  beijing: { "环球影城": "北京环球影城", "北京环球度假区": "北京环球影城", "鸟巢": "国家体育场", "紫禁城": "故宫", "故宫博物院": "故宫", "forbidden city": "故宫", "พระราชวังกู้กง": "故宫", "พระราชวังต้องห้าม": "故宫", "กู้กง": "故宫", "ยูนิเวอร์แซลปักกิ่ง": "北京环球影城", "รังนก": "国家体育场", "สนามกีฬารังนก": "国家体育场" },
  guangzhou: { "小蛮腰": "广州塔", "广州小蛮腰": "广州塔", "canton tower": "广州塔", "หอคอยกว่างโจว": "广州塔", "หอคอยแคนตัน": "广州塔", "沙面岛": "沙面", "上下九": "上下九商业步行街", "上下九步行街": "上下九商业步行街" },
  harbin: { "哈尔滨冰雪大世界": "冰雪大世界", "索菲亚教堂": "圣索菲亚教堂", "圣索菲亚大教堂": "圣索菲亚教堂" }
};
const PIN_CJK = /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/;
/* คำบอกชนิดสถานที่หน้า/หลังชื่อ + ชื่อเมือง: ตัดออกแล้วค่อยเทียบแกนชื่อ (ถ้ำหงหยาต้ง = หงหยาต้ง) */
const PIN_TH_CAT = /^(?:แหล่งท่องเที่ยว|กระเช้าข้าม|กระเช้า|พระใหญ่|จัตุรัส|ศาลเจ้า|หอคอย|สะพาน|น้ำตก|โบสถ์|เกาะ|พิพิธภัณฑ์|เมืองโบราณ|ถนนโบราณ|ถนนคนเดิน|สวนสาธารณะ|พระราชวัง|เมืองเก่า|ทะเลสาบ|หมู่บ้าน|อุทยาน|ภูเขา|เจดีย์|ตลาด|ย่าน|ถนน|ตรอก|ซอย|ถ้ำ|เขา|สวน|วัด|หอ)/;
const PIN_EN_CAT = /(?:ancient|old|town|street|road|alley|temple|monastery|museum|park|square|mountain|mount|scenic|area|spot|photo|pedestrian|walking|the)/g;
const pinFlat = s => normName(String(s || "").split(" · ")[0].replace(/[(（][^)）]*[)）]/g, ""));
function pinCore(s, city) {
  let n = pinFlat(s); const c = CITIES[city] || {}, en = normName(typeof CITY_EN !== "undefined" && CITY_EN[city] || c.en || city);
  [normName(c.th || ""), en].forEach(x => { if (x && n.length > x.length + 3) n = n.startsWith(x) ? n.slice(x.length) : n.endsWith(x) ? n.slice(0, -x.length) : n; });
  if (/[\u0e00-\u0e7f]/.test(n)) { const cat = normName((PIN_TH_CAT.exec(String(s).trim()) || [""])[0]); if (cat && n.startsWith(cat)) n = n.slice(cat.length); } else n = n.replace(PIN_EN_CAT, "");
  return n;
}
/* ชนิดของสถานที่จากคำในชื่อ: แกนชื่อตรงแต่คนละชนิด (ถนนจงซาน / สวนจงซาน) = คนละที่ */
const PIN_KINDS = [["square", /^จัตุรัส|\bsquare\b/i], ["street", /^(?:ถนน|ตรอก|ซอย|ย่าน|ตลาด|เมืองโบราณ|เมืองเก่า|หมู่บ้าน)|\b(?:street|road|alley|lane|(?:ancient|old) town)\b/i], ["temple", /^(?:วัด|ศาลเจ้า|เจดีย์|โบสถ์)|\b(?:temple|monastery|shrine|church)\b/i], ["park", /^(?:สวน|อุทยาน)|\bpark\b/i], ["museum", /^พิพิธภัณฑ์|\bmuseum\b/i], ["mount", /^(?:ภูเขา|เขา)|\b(?:mountain|mount|mt)\b/i], ["water", /^(?:ทะเลสาบ|น้ำตก|เกาะ)|\b(?:lake|island)\b/i], ["bridge", /^สะพาน|\bbridge\b/i], ["tower", /^(?:หอคอย|หอ)|\btower\b/i]];
const pinKindOf = s => (PIN_KINDS.find(k => k[1].test(String(s || "").trim())) || [""])[0];
const pinKindOk = (q, d) => q === d || (!q && d !== "museum") || (!d && /^(?:street|square)$/.test(q)) || (q === "square" && d === "street");
/* วงเล็บบอกสาขา ประตู ฝั่ง: พิพิธภัณฑ์ (ตะวันออก) ไม่ใช่สาขาหลัก */
const PIN_PAREN = /[(（]([^)）]*)[)）]/, PIN_PART = /ตะวัน|เหนือ|ใต้|กลาง|ประตู|สาขา|สถานี|เก่า|ใหม่|\b(?:east|west|north|south|middle|gate|branch|station|old|new)\b/i;
const pinWhole = s => normName(String(s || "").split(" · ")[0]);   // รวมคำในวงเล็บ
/* ข้อความที่เติม/ตัดเป็นแค่โน้ตเวลาหรือกิจกรรม = ยังเป็นที่เดิมแน่ */
/* ร้านชื่อเดียวกันมีหลายสาขา = ให้ตรวจ แต่ถนน/ย่านที่จัดหมวดคาเฟ่ไว้ (安福路, 思南公馆) มีที่เดียว */
/* v168: ย่าน/ตลาด/ถนนของกินที่อยู่ในหมวดกินหรือคาเฟ่ แต่มีที่เดียว ไม่ใช่ร้านที่มีหลายสาขา = หมุดตรงที่ */
const PIN_SPOT = new Set("798艺术区 上海城隍庙 新天地 中华巴洛克街区 马迭尔宾馆 华梅西餐厅 红专街早市 师大夜市 永庆坊 海上世界 华侨城创意文化园 蛇口市场 水围社区 永兴坊 老菜场市井文化创意街区 龙井村 鹤鸣茶社 篆新农贸市场 木水花野生菌交易市场 忠义市场 築地場外市場 思い出横丁 仙台朝市 塩釜水産物仲卸市場 壱弐参横丁 黒門市場 新世界 大阪木津卸売市場 ジャンジャン横丁 錦市場 先斗町 二条市場 元祖さっぽろラーメン横丁 小樽三角市場 柳橋連合市場".split(" "));
const PIN_ROAD = /^[一-龥]{1,8}(?:路|街|巷|公馆|文创公?园|记忆)$/, pinShopRow = x => pinShopTag(x.tag) && !PIN_SPOT.has(x.zh) && (!PIN_ROAD.test(x.zh) || /包|之路|鹿角巷/.test(x.zh));   // 东北大包玉林街, 花马天堂丝绸之路, 鹿角巷 = ชื่อร้าน
const PIN_JUST = /^(?:[\s(（)）\-–:·,./+]|(?:ตอน|ช่วง|มื้อ)?(?:เช้า|สาย|เที่ยง|บ่าย|เย็น|ค่ำ|กลางคืน|กลางวัน)|ถ่ายรูป|เดินเล่น|แวะ|เที่ยว|ไป|กินข้าว|กินเจ|เจ|ไหว้พระ|จองแล้ว|ซื้อตั๋วแล้ว|วันแรก|วันสุดท้าย|กับ\s*(?:คุณ)?(?:พ่อแม่|แม่|พ่อ|เพื่อน|แฟน|ครอบครัว|ลูก|พี่|น้อง|ยาย|ตา|ภรรยา|สามี|เมีย|หลาน|ไกด์|ทัวร์)ๆ?|with\s+(?:my\s+)?(?:mom|mum|dad|parents|friends?|family|wife|husband|kids?)|!|น\.|at|morning|noon|afternoon|evening|night|photos?|lunch|dinner|booked|\d{1,2}[:.]\d{2}|\d{1,2}(?:\s*(?:[ap]m|น\.|โมง|ทุ่ม|ชั่วโมง|ชม\.?|นาที|hours?|hrs?|mins?))|[ap]m|[\p{Extended_Pictographic}\ufe0f])*$/iu;
/* ชื่อที่ตัดโน้ตเวลา/กิจกรรมออกแล้ว: "วัด ก 09.30 น." กับ "วัด ก (แวะถ่ายรูป)" คือที่เดียวกัน · เลขเปล่า ("ร้าน 1" / "ร้าน 2") ไม่ใช่โน้ต */
const pinNoNote = s => normName(String(s || "").replace(/[(（]([^)）]*)[)）]/g, (m, x) => PIN_JUST.test(x) ? " " : m).split(/\s+/).filter(t => t && !PIN_JUST.test(t)).join(" "));
function pinSameName(a, b) {
  const x = pinNoNote(a), l = a.length > b.length ? a : b, s = l === a ? b : a; return (!!x && x === pinNoNote(b)) || (l.includes(s) && PIN_JUST.test(l.replace(s, "")));
}
/* ชื่อใหม่เป็นที่ที่แอปรู้จัก และเป็นคนละที่กับการ์ดเดิม */
function pinOther(p, name, city) {
  const y = pinKnow(name, city); if (!y || !y.ll) return false; if (PIN_CJK.test(p.zh || "")) return !!y.zh && y.zh !== p.zh && (p.ll ? km(y.ll, p.ll) > (y.by === "area" ? 1 : .3) : y.by !== "area");
  const x = pinKnow(p.name, city); return !!x && !!x.ll && km(x.ll, y.ll) > .3;
}
/* สองชื่อของที่เดียวกัน (Wenshu Monastery / วัดเหวินซู) */
function pinAlias(a, b, city) {
  const x = pinKnow(a, city), y = pinKnow(b, city), d = v => (String(v).match(/\d+/g) || []).join(); if (!x || !y || !x.zh || !y.zh || d(a) !== d(b)) return false;
  if (x.zh === y.zh) return true; const l = x.zh.length > y.zh.length ? x : y, s = l === x ? y : x, t = l.zh.startsWith(s.zh) ? l.zh.slice(s.zh.length) : "";   // 故宫 = 故宫博物院 แต่ 李子坝站 ≠ 李子坝站观景平台
  return !!t && (t === "博物院" || PIN_ADD.test(t)) && !!x.ll && !!y.ll && km(x.ll, y.ll) < .3;
}
/* ชื่อเรียกติดปากก่อน แล้วชื่อไทย/อังกฤษ */
function pinKnow(nm, city) { const z = pinNick(nm, city) || (PIN_CJK.test(nm) ? nm : ""), k = z ? knownSpot(z, pinCity(city)) : null; return z ? { zh: z, ll: (k && k.ll) || null, by: "known" } : pinForeign(nm, city); }
/* แก้คำผิด: ต่างกันไม่เกิน 1 ใน 5 ของชื่อ และไม่เกิน 2 ตัว (นับตัวอักษรที่เพิ่ม ลบ เปลี่ยน) */
const pinSig = s => (String(s || "").toLowerCase().match(/\d+|\b[a-z]\d*\b|ตะวันออก|ตะวันตก|เหนือ|ใต้|\b(?:north|south|east|west|old|new)\b/g) || []).join();   // เลข ตัวอักษรเดี่ยว ทิศ ต่างกัน = คนละที่ (Bar A / Bar B, ประตูตะวันออก / ตะวันตก)
function pinTypo(a, b) {
  if (pinSig(a) !== pinSig(b)) return false;
  a = normName(a); b = normName(b); if (!a || !b) return false; const lim = Math.min(2, Math.max(1, Math.floor(Math.max(a.length, b.length) / 5))); if (Math.abs(a.length - b.length) > lim) return false;
  let row = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(n[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = n; } return row[b.length] <= lim;
}
const PIN_NM = {};
/* ดัชนีชื่อไทย/อังกฤษของเมือง: ทั้งชื่อรวมวงเล็บ · ชื่อนอกวงเล็บ · แกนชื่อ → [{ ll, zh, en, name, sg, part, kind }] */
function pinNameIx(city) {
  const n0 = (SUGGEST[city] || []).length; let ix = PIN_NM[city]; if (ix && ix.n0 === n0) return ix;   // ที่เที่ยวเพิ่มโหลดมาทีหลัง = ทำดัชนีใหม่
  ix = PIN_NM[city] = { n0, whole: new Map(), full: new Map(), core: new Map() }; const co = countryOfCity(city);
  const put = (nm, x) => { if (!nm || PIN_CJK.test(nm)) return; const y = Object.assign({}, x, { part: PIN_PART.test((PIN_PAREN.exec(nm) || [])[1] || ""), kind: pinKindOf(nm) }); [[ix.whole, pinWhole(nm)], [ix.full, pinFlat(nm)], [ix.core, pinCore(nm, city)]].forEach(([m, k]) => { if (k.length < 4) return; if (!m.has(k)) m.set(k, []); m.get(k).push(y); }); };
  (SUGGEST[city] || []).forEach(s => { const ll = suggestLL(s); if (!ll) return; const x = { ll, zh: s.zh, en: s.en || "", name: s.name, sg: 1, tag: s.tag }; put(s.name, x); put(s.en, x); put(s.zh, x); if (typeof LANG_EN_ZH !== "undefined" && LANG_EN_ZH[s.zh]) put(LANG_EN_ZH[s.zh][0], x); });
  ((typeof POI !== "undefined" && POI[city]) || []).forEach(r => { const x = { ll: GEO.fromWgs([r[0], r[1]], co), zh: r[2], en: r[3] || "", name: r[4] || r[3] || r[2] }; put(r[2], x); put(r[3], x); put(r[4], x); });
  return ix;
}
/* v168: พิมพ์ตรงกับชื่อที่แอปแสดงทั้งข้อความ (ไทย อังกฤษ จีน รวมวงเล็บ) = ที่นั้นเลย · คำกว้างและแบรนด์หลายสาขาไม่นับ เว้นแต่ห้าง/ที่เที่ยวที่ทั้งเมืองมีที่เดียว */
const PIN_SELF = {};
function pinSelf(nm, city) {
  const one = pinChain(nm) && ((typeof POI !== "undefined" && POI[city]) || []).find(r => r.more && r[2] === nm); if (one) return { ll: pinRound(GEO.fromWgs([one[0], one[1]], countryOfCity(city))), by: "name", at: "", zh: one[2], en: one[3] || "" };   // ห้างแบรนด์ที่ตรวจแล้วว่าเมืองนี้มีที่เดียว (来福士 ฉงชิ่ง)
  const rows = SUGGEST[city] || []; let ix = PIN_SELF[city];
  if (!ix || ix.n0 !== rows.length) { ix = PIN_SELF[city] = { n0: rows.length, m: new Map() }; rows.forEach(s => { const ll = suggestLL(s); if (!ll) return; new Set([s.zh, s.name, s.en].filter(Boolean).map(normName)).forEach(k => { if (k.length < 2) return; if (!ix.m.has(k)) ix.m.set(k, []); ix.m.get(k).push({ ll, zh: s.zh, en: s.en || "", name: s.name, sg: 1, tag: s.tag }); }); }); }
  const n = normName(nm), l = ix.m.get(n), c0 = (CITIES[city] || {}).zh || "", nc = !l && c0 && String(nm).startsWith(c0) ? String(nm).slice(c0.length) : ""; if (nc && pinChain(nc)) return pinSelf(nc, city);   // 成都来福士广场 = แถว 来福士广场 ของเมืองนี้
  if (!l || PIN_GENERIC.test(n) || PIN_EN_GEN.test(String(nm).trim()) || l.some(x => PIN_GENERIC.test(normName(x.zh)))) return null;
  const x = pinNamed(l) || pinMain(l); if (!x || ((pinChain(x.zh) || pinChain(nm)) && pinShopTag(x.tag))) return null;
  return { ll: pinRound(x.ll), by: pinShopRow(x) || pinChain(nm) ? "shop" : "known", at: "", zh: x.zh, en: x.en };
}
/* หลายที่ใช้ชื่ออังกฤษเดียวกัน (虎跳峡 กับ 中虎跳峡 = Tiger Leaping Gorge): ที่หลักคืออันที่ชื่อจีนอยู่ในชื่อของทุกอัน */
const pinMain = l => { if (l.some(x => pinShopTag(x.tag))) return null; const c = l.filter(x => PIN_CJK.test(x.zh)); return c.length === 1 ? c[0] : c.find(x => c.every(y => y.zh.includes(x.zh))) || null; };
/* ที่เที่ยวแนะนำมาก่อน OSM · หลายแห่งคนละย่าน = ไม่รู้ว่าอันไหน */
function pinNamed(l) { if (!l || !l.length) return null; const s = l.filter(x => x.sg), u = s.length ? s : l, ll = pinOne(u.map(x => x.ll)); return ll ? u.find(x => x.ll === ll) || u[0] : null; }
/* ชื่อไทย/อังกฤษ → { ll, by, at, zh, en } · ชื่อเดียวกับคำทั่วไป (แพนด้า ตลาด สวน) ไม่นับ */
const PIN_TH_GEN = /^(?:แพนดา|หมีแพนดา|โบราณ|กลางคืน|กลางเมือง|รถไฟ|รถไฟฟา|ชมวิว|ดอกไม|พฤกษศาสตร|สัตว|วัฒนธรรม|ศิลปะ|ประวัติศาสตร|วิทยาศาสตร|คนเดิน|อาหาร|ของกิน|panda|night|view|food|tea|hotpot|cafe|coffee|city|center|centre|central|people|river|lake|hotel|station|airport|market|bridge|tower|garden)$/;
const PIN_ODD = /雕像|雕塑|界碑|石碑|牌坊|顶$/;   // ป้ายใน OSM ที่ใช้ชื่ออังกฤษของทั้งย่าน (Ghost Street = รูปปั้น) ไม่ใช่ชื่อจีนของที่นั้น
const PIN_WHEN = /\s*[(（]\s*(?:ตอน|ช่วง|มื้อ)?(?:เช้า|สาย|เที่ยง|บ่าย|เย็น|ค่ำ|กลางคืน|กลางวัน|ถ่ายรูป|เดินเล่น|ช้อปปิ้ง|แวะ|กินข้าว|morning|noon|afternoon|evening|night|sunset|sunrise|photo|shopping|lunch|dinner|breakfast)\s*[)）]\s*$/i;   // โน้ตเวลา/กิจกรรม ไม่ใช่สาขา
const PIN_WHO = /(?:\s*!+|\s*กับ\s*(?:คุณ)?(?:พ่อแม่|แม่|พ่อ|เพื่อน|แฟน|ครอบครัว|ลูก|พี่|น้อง|ยาย|ภรรยา|สามี|เมีย|หลาน)ๆ?|\s+with\s+(?:my\s+)?(?:mom|mum|dad|parents|friends?|family|wife|husband|kids?))+$/i;
/* "วัด ก ตอนเช้า" หาไม่เจอทั้งชื่อ = ลองตัดโน้ตเวลา/กิจกรรมหัวท้ายออก */
function pinForeign(nm, city) {
  const x = pinForeign1(nm, city); if (x) return pinChain(nm) && x.by !== "area" ? Object.assign(x, { by: "shop" }) : x; const s = String(nm || "").trim(), s1 = s.replace(PIN_WHO, "").trim(), t = (s1 || s).split(/\s+/), n0 = s1 && s1 !== s ? 99 : t.length;   // 99 = ตัด "กับแม่" / "!" ไปแล้ว ต้องหาอีกครั้ง
  while (t.length > 1 && PIN_JUST.test(t[t.length - 1])) t.pop(); while (t.length > 1 && /[\u0e00-\u0e7f\d]/.test(t[0]) && PIN_JUST.test(t[0])) t.shift(); return t.length < n0 ? pinForeign1(t.join(" "), city) : null;
}
const PIN_EN_GEN = /^(?:(?:food|snacks?|night|morning|old|ancient|shopping|pedestrian|walking|bar|cafe|coffee|art|local|street|flower|tea)\s+)+(?:street|market|town|road|area|district|food|park)$|^(?:view ?point|scenic spot|observation (?:deck|platform)|viewing platform|lookout|temple|church|museum|park|restaurant|cafe|hotel|mall|market)$/i;   // คำกว้าง (Food Street, Viewpoint) ไม่ใช่ชื่อที่
function pinForeign1(nm, city) {
  nm = String(nm || "").replace(PIN_WHEN, "");
  if (!pinCity(city) || !nm || PIN_CJK.test(nm) || PIN_EN_GEN.test(nm.trim())) return null;
  const ix = pinNameIx(city), at = x => (typeof LANG !== "undefined" && LANG === "en" && x.en ? x.en : String(x.name)).split(" · ")[0], out = (x, by) => !x ? null : PIN_ODD.test(x.zh) || by === "area" ? { ll: pinRound(x.ll), by: "area", at: at(x), zh: PIN_ODD.test(x.zh) ? "" : x.zh, en: x.en } : { ll: pinRound(x.ll), by, at: "", zh: x.zh, en: x.en }, by = x => x.sg ? (pinShopRow(x) ? "shop" : "known") : "name";
  const e = pinNamed(ix.whole.get(pinWhole(nm))); if (e) return out(e, by(e));
  /* มีวงเล็บที่ไม่ตรงกับข้อมูล: ใช้ได้เมื่อในวงเล็บเป็นอีกชื่อของที่เดียวกัน (วัดเหวินซู (Wenshu Monastery)) นอกนั้นไม่เดา */
  const pr = PIN_PAREN.exec(nm); if (pr) { const x = pinForeign1(nm.replace(PIN_PAREN, " ").trim(), city), y = x && pinForeign1(pr[1], city); return y && km(x.ll, y.ll) < .3 ? x : null; }
  const f = pinFlat(nm), c = pinCore(nm, city), kd = pinKindOf(nm), fl = ix.full.get(f) || [];
  const b = pinNamed(fl.filter(x => !x.part)); if (b) return out(b, by(b)); const b2 = pinNamed(fl); if (b2) return out(b2, "area");
  if (c.length < 4 || PIN_TH_GEN.test(c)) return null;
  const k = pinNamed((ix.core.get(c) || ix.full.get(c) || []).filter(x => pinKindOk(kd, x.kind))); if (k) return out(k, "area");
  /* สะกดต่างกันเล็กน้อย: เสียงต้องตรงทั้งชื่อ */
  if (/[\u0e00-\u0e7f]/.test(nm) && typeof thaiKeyOf === "function") {
    const q = thaiKeyOf(nm.trim().replace(PIN_TH_CAT, "")); if (q.length < 4) return null;
    const l = []; (SUGGEST[city] || []).forEach(s => { const ll = suggestLL(s), n = String(s.name || ""); if (ll && !PIN_CJK.test(n) && !PIN_PART.test((PIN_PAREN.exec(n) || [])[1] || "") && pinKindOk(kd, pinKindOf(n)) && [n, n.replace(PIN_TH_CAT, "")].some(y => thaiKeyOf(y) === q)) l.push({ ll, zh: s.zh, en: s.en || "", name: n, sg: 1 }); });
    const z = pinNamed(l); if (z) return out(z, "area");
  }
  return null;
}
/* ชื่อเรียกติดปาก → ชื่อเต็มในข้อมูลของแอป */
const PIN_NICK_IX = {};
function pinNick(nm, city) {
  let m = PIN_NICK_IX[city]; if (!m) { m = PIN_NICK_IX[city] = new Map(); Object.entries(PIN_NICK[city] || {}).forEach(([k, v]) => m.set(normName(k), v)); }
  const n = normName(nm); if (m.has(n)) return m.get(n);
  const c = CITIES[city] || {}; for (const x of [c.th, typeof CITY_EN !== "undefined" ? CITY_EN[city] : "", city].map(normName)) if (x && n.length > x.length) { const r = n.startsWith(x) ? n.slice(x.length) : n.endsWith(x) ? n.slice(0, -x.length) : ""; if (r && m.has(r)) return m.get(r); }   // Chengdu Taikoo Li, ไท่กู่หลี่เฉิงตู
  return "";
}
/* ชื่อจีนที่ไม่ตรงทั้งคำ · exact(ชื่อ) = หาแบบตรงทั้งชื่อ → { ll, by } · คืนผลแบบโดยประมาณ เว้นแต่ตัดแค่คำบอกประเภท */
const PIN_SAME_TAIL = /(?:风景名胜区|旅游景区|旅游度假区|风景区|景区|新馆|总店)$/;
function pinLoose(zh, city, ix, exact, stn) {
  const out = (r, by, at) => r ? { ll: pinRound(r.ll || r), by, at } : null;
  const cut = zh.replace(PIN_SAME_TAIL, ""); for (const z of cut !== zh ? [cut] : [zh + "景区", zh + "风景区", ((CITIES[city] || {}).zh || "") + zh]) { const r = z.length >= 2 && exact(z); if (r) return out(r, /总店$/.test(zh) ? "shop" : r.by, ""); }
  const n = normName(zh), c = normName((CITIES[city] || {}).zh); if (n.length < 3 || /駅$/.test(zh)) return null;
  /* ร้าน + ย่าน + 店 ที่ไม่มีวงเล็บ: หาคำที่ยาวที่สุดหน้า 店 ที่เป็นสถานีหรือที่เที่ยว */
  const b = /^(.{4,})店$/.exec(zh); if (b) { const s = b[1].replace(/(?:旗舰|直营|体验|分)$/, ""); for (let k = Math.min(6, s.length - 2); k >= 2; k--) { const w = s.slice(-k), r = stn(w) || stn(w + "路") || (k >= 3 && (exact(w) || {}).ll) || pinOne(ix.br.get(normName(w))); if (r) return out(r, "area", w); } return null; }
  const base = PIN_CHAIN.test(n) || PIN_BRAND.test(n) ? null : pinOne(ix.base.get(n)); if (base) return out(base, "shop", "");
  const names = pinZhNames(city);
  /* ที่ที่รู้จัก + ร้านที่รู้จัก: 人民公园鹤鸣茶社 = 鹤鸣茶社 ที่อยู่ใกล้ 人民公园 · ขึ้นต้นด้วยที่ที่รู้จักอย่างเดียว = แถวนั้น */
  let head = null; for (let k = n.length - 1; k >= 3 && !head; k--) { const h = n.slice(0, k); if (h !== c && !PIN_GENERIC.test(h) && !PIN_WIDE_HEAD.test(h) && names.has(h)) head = { h, ll: names.get(h), k }; }
  if (head) { const t = n.slice(head.k); if (PIN_AWAY.test(t)) return null; const r = t.length >= 3 && !PIN_GENERIC.test(t) ? exact(t) : null; return r && km(r.ll, head.ll) < 3 ? out(r, "shop", "") : out(head.ll, "area", head.h); }
  /* ชื่อเต็มยาวกว่าแค่คำนำหน้าประเทศ/เมือง หรือคำบอกประเภทต่อท้าย (国家博物馆 = 中国国家博物馆) · ต่างกันมากกว่านั้น = คนละที่ (白云观 ≠ 白云观界碑, 城隍庙 ≠ 小城隍庙) */
  if (PIN_CHAIN.test(n) || PIN_GENERIC.test(n)) return null;
  const l = []; let at = ""; names.forEach((ll, k) => { if (k === n || !k.includes(n)) return; const i = k.indexOf(n), pre = k.slice(0, i), end = k.slice(i + n.length); if ((!pre || pre === "中国" || pre === c || pre === c + "市") && (!end || PIN_ADD.test(end))) { l.push(ll); at = at || k; } });
  const ll = pinOne(l); return ll ? out(ll, "area", at) : null;
}
const PIN_ADD = /^(?:景区|风景区|遗址公园|文创园|文创公园|商业街|商业步行街|步行街|老街|古街|广播电视塔|旅游区)$/;
/* ที่กว้างเป็นสิบกิโล (ภูเขา หุบเขา ทะเลสาบ) ใช้เป็น "แถว" ไม่ได้ · ส่วนที่มักอยู่ไกลจากจุดหลัก (กระเช้า ประตู ศูนย์นักท่องเที่ยว) */
const PIN_WIDE_HEAD = /[山沟湖源峡江河岛堰岭原寨]$|水库$|^(?:若尔盖|沙坪坝|香格里拉|马尔康|普达措|武陵源|新都桥)$/, PIN_AWAY = /索道|缆车|游客中心|门$|站$|县$|镇$|基地|谷$|机场|酒店|宾馆|民宿|分馆|新馆|[东西南北]馆$/;
/* แบรนด์หลายสาขา: ในข้อมูลมีสาขาเดียวไม่ได้แปลว่ามีสาขาเดียวจริง */
const PIN_BRAND = /^(?:星巴克|starbucks|瑞幸|麦当劳|肯德基|海底捞|小龙坎|蜀大侠|大龙燚|喜茶|奈雪|霸王茶姬|蜜雪冰城|茶百道|必胜客|汉堡王|全家|罗森|7eleven|盒马|永辉|万达|万象|龙湖|吾悦)/;
/* ชื่อจีนของที่เที่ยวในเมือง (ไม่รวมร้านสาขา) → พิกัด · ชื่อเดียวหลายที่ไกลกัน = ไม่เก็บ */
const PIN_ZN = {};
function pinZhNames(city) {
  const n0 = (SUGGEST[city] || []).length; if (PIN_ZN[city] && PIN_ZN[city].n0 === n0) return PIN_ZN[city].m;
  const g = new Map(), co = countryOfCity(city), put = (z, ll) => { if (!ll || !z || /店[)）]?$/.test(z)) return; const n = normName(z); if (n.length < 3) return; if (!g.has(n)) g.set(n, []); g.get(n).push(ll); };
  (SUGGEST[city] || []).forEach(s => { if (!pinShopTag(s.tag)) put(s.zh, suggestLL(s)); }); ((typeof POI !== "undefined" && POI[city]) || []).forEach(r => put(r[2], GEO.fromWgs([r[0], r[1]], co)));
  const m = new Map(); g.forEach((l, k) => { const ll = pinOne(l); if (ll) m.set(k, ll); }); PIN_ZN[city] = { n0, m }; return m;
}
/* การ์ดที่ใส่ชื่อไทย/อังกฤษอย่างเดียว: รู้แล้วว่าเป็นที่ไหน เติมชื่อจีนไว้โชว์คนขับและค้นใน Amap · เครื่องหมาย "ไปแล้ว" ผูกกับชื่อจีน ต้องตามไปด้วย */
function pinFillZh(p, day, zh, en) {
  if (!zh || !PIN_CJK.test(zh) || PIN_CJK.test(p.zh || "")) return;
  zh = zh.split(/[;；]/)[0].trim(); const a = day.id + "|" + p.zh, b = day.id + "|" + zh; [S.done, S.autoSeen].forEach(m => { if (m && m[a] !== undefined && !day.points.some(q => q !== p && q.zh === p.zh)) { if (m[b] === undefined) m[b] = m[a]; delete m[a]; } });
  p.zhBy = p.zhBy || p.zh; p.zh = zh; if (en && !p.en) p.en = en;   // zhBy = ชื่อเดิมก่อนเติม: สองเครื่องยังรู้ว่าเป็นใบเดียวกัน และเปลี่ยนชื่อการ์ดแล้วรู้ว่าต้องหาใหม่
}
