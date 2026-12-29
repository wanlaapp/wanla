/* ===== v164: ปักหมุดให้เองจากชื่อสถานที่ (ผลอ่านคลิป/รีวิว และสถานที่ที่เพิ่มด้วยชื่ออย่างเดียว) =====
   AI ส่งมาแค่ชื่อ ไม่มีพิกัด · แอปหาให้เป็นลำดับ
   1) ในเครื่อง: ที่เที่ยวแนะนำ → ที่เที่ยว OSM → ร้าน OSM → สถานีรถไฟฟ้า (ชื่อต้องตรงกันทั้งชื่อ)
   2) ในเครื่อง แบบย่าน: ชื่อหลักของที่นั้น (成都大学夜市 → 成都大学) หรือร้านที่วงเล็บสาขาเป็นชื่อนั้น = "โดยประมาณ"
   3) ออนไลน์: Photon + Nominatim (OpenStreetMap) รับเฉพาะชื่อตรงกันทั้งชื่อและอยู่ไม่ไกลจากเมืองของวันนั้น
   หาไม่เจอหรือเจอหลายที่ห่างกัน = ไม่เดา ให้ผู้ใช้แตะเลือกเอง
   p.llAuto = [lng, lat, "name"|"shop"|"area"|"crowd"|"crowd2"|"stn"|"stn2", ชื่อย่าน/จำนวนคน/ชื่อสถานี, ชื่อบนใบจองตอนปัก] ใช้ได้เฉพาะเมื่อตรงกับ p.ll (ใครแก้หมุดเอง ป้ายนี้หมดผลทันที) · p.noPin = ผู้ใช้เอาหมุดออกเอง ไม่ปักซ้ำ */
const PIN_SHARE_ZOOM = 14, PIN_R = 1.2, PIN_FAR = 40, PIN_MISS_KEY = "cd-pin-miss-v1", PIN_MISS_MS = 7 * 864e5, PIN_RUN_MAX = 15;
/* ชื่อทั่วไปที่ซ้ำกันได้ทุกย่าน ใช้ระบุตำแหน่งไม่ได้ */
const PIN_GENERIC = /^(?:博物馆|博物院|美术馆|科技馆|图书馆|体育馆|体育场|体育中心|动物园|植物园|火车站|高铁站|地铁站|客运站|汽车站|步行街|商业街|美食街|小吃街|美食城|美食广场|购物中心|购物广场|商场|市场|夜市|早市|超市|便利店|古镇|古城|老街|大街|大剧院|剧院|中心广场|文化广场|市民广场|市民中心|市中心|公园|广场|大学|医院|酒店|宾馆|民宿|餐厅|饭店|火锅|火锅店|咖啡|咖啡馆|咖啡店|奶茶店|观景台|观景平台|牌坊|游乐园|游乐场|水族馆|展览馆|展览中心|会展中心|艺术中心|游泳馆|文化宫|少年宫|食堂|西餐厅|中餐厅|快餐|快餐店|荷花池|文化馆|海洋馆|花鸟市场|天主教堂|基督教堂|教堂广场|\d+号门|城门|码头|亭子|凉亭|石桥|栈道|步道|瀑布|沙滩|售票处|游客服务中心|文化中心|活动中心|体育公园|湿地公园|东门|西门|南门|北门|东站|西站|南站|北站|菜市场|农贸市场|水果店|书店|药店|茶馆|茶楼|酒吧|酒吧街|面馆|小面|牛肉面|米线|冒菜|串串|串串香|麻辣烫|烧烤|烤肉|烤鸭|烤鱼|饺子馆|包子铺|早餐店|小吃店|自助餐|自助火锅|川菜馆|私房菜|家常菜|大排档|理发店|教堂|清真寺|派出所|幼儿园|小学|中学|停车场|游客中心|入口|出口|旗舰店|总店|分店)$/;
/* แบรนด์หลายสาขา: ชื่อแบรนด์เปล่าๆ บอกไม่ได้ว่าสาขาไหน (มีวงเล็บสาขา = ใช้ย่านของสาขาได้) */
const PIN_CHAIN = /^(?:来福士|来福士广场|印象城|环球港|银座|大悦春风里|万达|万达广场|万达茂|万达影城|银泰|银泰城|银泰百货|凯德|凯德广场|吾悦广场|龙湖天街|天街|万科广场|奥特莱斯|奥莱|沃尔玛|家乐福|永辉超市|大润发|盒马|盒马鲜生|山姆会员店|红旗连锁|全家|全家便利店|罗森|711|7eleven|屈臣氏|名创优品|优衣库|星巴克|starbucks|wandaplaza|wandasquare|瑞幸|瑞幸咖啡|luckincoffee|魏家凉皮|袁记串串香|钢管厂五区小郡肝串串香|伊藤洋华堂|麦当劳|肯德基|kfc|必胜客|汉堡王|德克士|华莱士|海底捞|海底捞火锅|小龙坎|小龙坎火锅|小龙坎老火锅|大龙燚|大龙燚火锅|蜀大侠|呷哺呷哺|喜茶|奈雪的茶|蜜雪冰城|霸王茶姬|茶百道|书亦烧仙草|古茗|沪上阿姨|茶颜悦色|coco|一点点|绝味鸭脖|周黑鸭|老乡鸡|西贝|西贝莜面村|外婆家|点都德|陶陶居|太二酸菜鱼|兰州拉面|沙县小吃|黄焖鸡米饭|全季酒店|汉庭酒店|如家酒店|亚朵酒店|ローソン|ファミリーマート|セブンイレブン|スターバックス|マクドナルド|すき家|吉野家|松屋)$/i;
const PIN_TAIL = /(?:夜市|早市|美食街|小吃街|酒吧街|老街|灯光秀|小吃|美食|美食城|美食广场|步行街|商业街|商圈|购物中心|购物广场|商场|广场|附近|周边|旁边|对面|门口|店)$/;
/* ชื่อเขต/อำเภอ/เมือง กว้างหลายกิโลเมตร ไม่ใช่ย่านที่ปักได้ */
const pinWide = z => /(?:区|县|市|省|州|镇|乡|街道|新城)$/.test(z) && !/(?:景区|园区|度假区|小区|社区|街区|保护区|生活区|商务区|古镇|小镇|超市|夜市|早市|集市|花市|菜市|鱼市|城市)$/.test(z);
const PIN_CAMPUS = /(?:大学|学院).*(?:校区|分校)|(?:大学|学院)(?!城|路|[东西南北正后校]门|食堂|校园|本部)[一-龥]{2,3}$/;
const PIN_ST = /(?:地铁|轻轨)?站$/;
const PIN_IX = {}, PIN_STATE = new Map();   // PIN_STATE: เมือง|ชื่อ → "run" (กำลังหา)
const PIN_SOFT_MS = 6e5, PIN_LATER = new Map();   // PIN_LATER: บริการล่มบางส่วน ลองที่นี้ใหม่หลังเวลานี้
let PIN_BUSY = false, PIN_T = 0, PIN_AGAIN = false, PIN_DOWN = 0;

const pinKey = (city, zh) => (city || "") + "|" + zh;
const pinCity = c => typeof CITIES !== "undefined" && CITIES[c] ? c : "";
/* ชื่อเดียวกันเขียนมี/ไม่มีชื่อเมืองนำหน้า (成都博物馆 = 博物馆 ใช้ไม่ได้ เพราะเหลือแต่ชื่อทั่วไป) */
function pinNames(zh, city) {
  const n = normName(zh), out = [], c = pinCity(city) ? normName(CITIES[city].zh) : ""; if (!n) return out;
  const vague = x => PIN_GENERIC.test(x) || PIN_CHAIN.test(x);
  if (!vague(n)) out.push(n);
  [c + "市", c].forEach(k => { if (c && n.startsWith(k)) { const r = n.slice(k.length); if (r.length >= 3 && !vague(r) && !out.includes(r)) out.push(r); } });
  return out;
}
/* หลายจุดชื่อเดียวกัน: อยู่ย่านเดียวกัน = ใช้จุดกลาง · กระจายหลายย่าน = ไม่รู้ว่าอันไหน ไม่ปัก */
function pinOne(list) {
  if (!list || !list.length) return null;
  const m = [0, 1].map(i => list.map(x => x[i]).sort((a, b) => a - b)[list.length >> 1]);
  return list.some(x => km(x, m) > PIN_R) ? null : list.slice().sort((a, b) => km(a, m) - km(b, m))[0];
}
/* วงเล็บสาขา: "锡纸包烧米线(新建广场店)" → 新建广场 */
const pinBranch = s => { const m = /[(（]([^()（）]{2,24})[)）]\s*$/.exec(String(s || "")); return m ? m[1].replace(/(?:分店|总店|旗舰店|直营店|体验店|店)$/, "") : ""; };
function pinIndex(city, food) {
  let ix = PIN_IX[city]; const co = countryOfCity(city), put = (m, z, ll) => pinNames(z, city).forEach(n => { if (!m.has(n)) m.set(n, []); m.get(n).push(ll); });
  if (!ix) {
    ix = PIN_IX[city] = { poi: new Map(), st: new Map(), food: null, br: new Map(), base: new Map() };
    ((typeof POI !== "undefined" && POI[city]) || []).forEach(r => put(ix.poi, r[2], GEO.fromWgs([r[0], r[1]], co)));
    const mt = typeof METRO_DATA !== "undefined" && METRO_DATA[city]; if (mt && mt.stations) Object.values(mt.stations).forEach(s => { if (s && s.z && s.p) put(ix.st, s.z, GEO.fromWgs(s.p, co)); });
  }
  if (!ix.food && Array.isArray(food) && food.length) {
    ix.food = new Map();
    food.forEach(r => { const ll = GEO.fromWgs([r[0] / 1e5, r[1] / 1e5], co), b = pinBranch(r[2]); put(ix.food, r[2], ll); if (b) { put(ix.br, b, ll); put(ix.base, r[2].replace(/[(（][^()（）]*[)）]\s*$/, ""), ll); } });
    (SUGGEST[city] || []).forEach(s => { const ll = pinBranch(s.zh) && suggestLL(s); if (ll) put(ix.base, s.zh.replace(/[(（][^()（）]*[)）]\s*$/, ""), ll); });   // v166: ชื่อร้านไม่บอกสาขา แต่ในข้อมูลมีสาขาเดียว
  }
  return ix;
}
/* คำที่บอกย่านของที่นี้: สาขาในวงเล็บ · จุดใกล้เคียงที่ AI เห็นในคลิป · ชื่อเต็ม · ชื่อที่ตัดคำท้ายอย่าง 夜市 */
function pinWords(zh, city, near) {
  const bare = String(zh || "").replace(/[(（][^()（）]*[)）]\s*$/, "").trim(), out = [], add = w => { w = String(w || "").trim(); if (w && !out.includes(w) && pinNames(w, city).length && !pinWide(w) && normName(w) !== normName((CITIES[city] || {}).zh)) out.push(w); };
  add(pinBranch(zh)); String(near || "").split(/[,，、;；|/]/).slice(0, 3).forEach(add); add(bare);
  let b = bare; for (let i = 0; i < 2; i++) { const c = b.replace(PIN_TAIL, ""); if (c === b || normName(c).length < 3) break; add(b = c); }
  return out;
}
const pinRound = ll => [+(+ll[0]).toFixed(6), +(+ll[1]).toFixed(6)];   // เท่ากับที่ช่องพิกัดในฟอร์มแสดง บันทึกฟอร์มโดยไม่แตะหมุดแล้วป้ายไม่หลุด
const pinChain = z => PIN_CHAIN.test(normName(z));
const pinShopTag = t => t === "eat" || t === "cafe";
/* หาในเครื่อง → { ll, by, at } หรือ null · by: "known" = ที่เที่ยวในแอป (แม่นเท่ากับเพิ่มจากแอปเอง) · "name" = ชื่อตรงในแผนที่ · "shop" = ร้านชื่อตรง อาจเป็นคนละสาขา · "area" = แค่ย่าน */
function pinLocal(zh, city, food, near) {
  if (!zh || !pinCity(city)) return null;
  const nk = () => { const z = pinNick(zh, city), r = z && z !== zh ? pinLocal(z, city, food) : null; return r && r.by !== "area" ? Object.assign(r, { zh: z }) : null; };
  const self = pinSelf(zh, city); if (self) return self;
  if (!PIN_CJK.test(zh)) return nk() || pinForeign(zh, city);
  const ix = pinIndex(city, food), sg = SUGGEST[city] || [], get = (m, z) => { for (const n of pinNames(z, city)) { const l = m && m.get(n); if (l) return l; } return null; };
  const stn = z => pinOne(get(ix.st, z)) || (PIN_ST.test(z) ? pinOne(get(ix.st, z.replace(PIN_ST, ""))) : null);
  const known = z => { if (pinChain(z) || PIN_GENERIC.test(normName(z))) return null; const ns = pinNames(z, city), eq = sg.filter(x => x.zh === z), l = (eq.length ? eq : sg.filter(x => pinNames(x.zh, city).some(n => ns.includes(n)))).filter(x => suggestLL(x)), ll = pinOne(l.map(suggestLL)); return ll ? { ll, by: l.some(pinShopRow) ? "shop" : "known" } : null; };
  const out = (ll, by, at) => ll ? { ll: pinRound(ll), by, at: at || "" } : null, k0 = known(zh);
  const full = z => { const k = known(z); return k ? out(k.ll, k.by) : out(pinOne(get(ix.poi, z)), "name") || out(normName(z).length >= 3 ? pinOne(get(ix.food, z)) : null, "shop"); };
  const exact = k0 ? out(k0.ll, k0.by) : out(pinOne(get(ix.poi, zh)), "name") || (PIN_ST.test(zh) ? out(stn(zh), "name") : null);
  if (exact) return exact;
  const nick = nk(); if (nick) return nick;
  if (PIN_CAMPUS.test(zh) && !PIN_TAIL.test(zh)) return null;   // วิทยาเขตที่ไม่มีในข้อมูล ห้ามใช้วิทยาเขตหลักแทน (同济大学嘉定校区 ห่างกัน 27 กม.)
  if (PIN_ST.test(zh)) return null;   // สถานีรถไฟที่ไม่มีในข้อมูล ห้ามเดาจากชื่อที่ขึ้นต้นคล้ายกัน (北京南站 ≠ 北京南海子)
  let area = null;
  for (const w of pinWords(zh, city, near)) {
    const ns = pinNames(w, city), pre = m => { const l = []; m.forEach((v, k) => { if (ns.some(n => n.length >= 4 && k.startsWith(n))) l.push(...v); }); return l; };
    const ll = (w !== zh && ((known(w) || {}).ll || pinOne(get(ix.poi, w)))) || stn(w) || pinOne(get(ix.br, w)) || pinOne(pre(ix.poi)) || pinOne(pre(ix.br));
    if (ll) { area = out(ll, "area", w); break; }
  }
  /* ร้านชื่อตรงกันแต่อยู่คนละย่านกับที่ชื่อบอก (城隍庙小吃 ที่ห่างจาก 城隍庙 14 กม.) = คนละร้าน ใช้ย่าน */
  const shop = normName(zh).length >= 3 ? out(pinOne(get(ix.food, zh)), "shop") : null; return shop && !(area && km(shop.ll, area.ll) > PIN_R * 2.5) ? shop : (area && PIN_SAME_TAIL.test(zh) ? null : area) || pinLoose(zh, city, ix, full, stn) || area;
}
/* หาออนไลน์ → { ll, by, at } / null (หาแล้วไม่มี) / { fail, all } (บริการล่ม ยังสรุปไม่ได้ว่าไม่มี · all = ล่มทุกแหล่ง) */
async function pinWeb(zh, city, refs, near, tag) {
  if (!refs.length) return null;
  const an = { ll: refs[0] }, close = x => x.ll && refs.some(r => km(r, x.ll) <= PIN_FAR); let bad = 0, good = 0;
  const ask = async (q, pick) => {
    for (const src of [() => photonSearch(q, an, false), () => nominatimSearch(q, an, city, false)]) {
      const l = await src(); if (l.fail) { bad++; continue; }
      good++; const r = pick(l.filter(close)); if (r) return r;
    }
    return null;
  };
  const same = q => { const ns = pinNames(q, city); return x => [x.zh, x.name].some(z => pinNames(z, city).some(n => ns.includes(n))); };
  const me = normName(zh), branch = x => me.length >= 4 && [x.zh, x.name].some(z => normName(z).startsWith(me) && (/店/.test(z) || pinBranch(z)));
  let by = "name"; const full = me && pinNames(zh, city).length ? await ask(zh, l => { const s = l.filter(same(zh)), u = s.length ? s : l.filter(branch); by = !s.length || u.some(x => pinShopTag(x.tag)) || pinShopTag(tag) ? "shop" : "name"; return pinOne(u.map(x => x.ll)); }) : null;
  if (full) return { ll: pinRound(full), by, at: "" };
  for (const w of pinWords(zh, city, near).filter(w => w !== zh).slice(0, 2)) {
    const ll = await ask(w, l => pinOne(l.filter(same(w)).map(x => x.ll)));
    if (ll) return { ll: pinRound(ll), by: "area", at: w };
  }
  return bad ? { fail: true, all: !good } : null;
}

/* ---------- ปักให้สถานที่ในแผนที่ยังไม่มีหมุด ---------- */
/* เฉพาะสถานที่ชื่อจีน/ญี่ปุ่น/เกาหลีที่ผู้ใช้เพิ่มเอง · การ์ดจากใบจองไม่ค้นเอง (ชื่อในใบจองไม่ส่งออกนอกเครื่องโดยไม่ได้สั่ง) */
const pinPriv = p => !!(p.rsv || p.bkId || p.pub || p.pk);
/* ชื่อที่ดูเป็นเรื่องส่วนตัว (เบอร์โทร เลขห้อง/ตึก บ้าน/ชื่อคนรู้จัก โน้ตไทย) = ไม่ส่งออกจากเครื่องเลย ไม่ว่าค้นหมุดหรือแบ่งหมุด */
const PIN_KIN = "我|咱|朋友|同事|同学|亲戚|邻居|客户|先生|小姐|太太|师傅|老师|医生|经理|爸|妈|父|母|娘|爷|奶|姥|外公|外婆|婆婆|公公|岳|叔|伯|舅|姑|姨|哥|姐|弟|妹|老公|老婆|男友|女友|儿子|女儿|孩子";
const PIN_PRIV = new RegExp(["[\\u0e00-\\u0e7f@]", "(?:\\d[\\s\\-–_./()（）+]*){5}", "(?:[零一二三四五六七八九〇幺]\\s*){7}",
  "[\\d一二三四五六七八九十]\\s*(?:栋|幢|单元|室|户|弄)", "비밀번호|\\d\\s*호|号室|\\d\\s*楼|之\\s*\\d|[\\d一二三四五六七八九十]\\s*(?:号楼|层)|[\\d一二三四五六七八九十]楼$|\\d\\s*房|房间|#\\s*\\d{3,}|[)\\u3400-\\u9fff]\\s*[-–—]\\s*\\d{3,}", "[零一二三四五六七八九〇]{3,}\\s*(?:房|号)", "[\\u3400-\\u9fff)]\\s*[a-z]?\\d{3,5}\\s*(?:号|房|室)?\\s*[)]?$", "[(]\\s*(?:room|rm\\.?|房间?号?)?\\s*[a-z]?\\d{3,5}\\s*[)]", "(?:^|[^a-z])(?:room|rm|apt|apartment|pin|code|tel)(?![a-z])|wi-?fi|password|passcode|whatsapp|line\\s*id", "单元", "(?:座|楼|号|附)\\s*\\d{2,}", "号附", "^[a-z]?(?:\\d{3,4}|[零一二三四五六七八九〇]{3,4})\\s*[\\u3400-\\u9fff].*(?:酒店|宾馆|民宿|公寓|客栈|旅馆|旅舍|饭店)", "\\d\\s*[-–—]\\s*\\d{1,4}(?:$|\\D)", "(?:酒店|宾馆|民宿|公寓|客栈|旅馆|旅舍)\\s*\\d{3,4}(?!\\d)", "小区.*\\d",
  "微信|加微|weixin|wechat|\\bvx\\b|\\bqq\\b|电话|手机|密码|门锁|快递", "房东|女士|司机|导游|对接人|联系人|订的|租的|出租[屋房]|宿舍|住所|住处|住址|寓所|地址|我的|我们", "家(?:门|前|后|里|中|楼上|楼下|门口|附近|对面|旁|隔壁|小区|地下|车库|阳台|院子)|的家(?!常|乡|宴|具|居|园)",
  "(?:" + PIN_KIN + ")(?:的|们)*(?:家(?!常|乡|宴|具|居)|老?房子|房间|屋|公寓|住)", "的(?:老?房子|房间|公寓|住处|家$)", "^.{1,3}(?:先生|小姐|太太|师傅|老师|医生|经理|总)$", "^(?:小|老|阿)?[一-龥](?:哥|姐|叔|姨|伯)$"].join("|"), "i");
const PIN_WAIPO = /^外婆家(?:[(（]?[^里中楼附对旁隔小的]*店[)）]?)?$/;   // ร้านอาหารชื่อดัง ไม่ใช่บ้านยาย
/* ชื่อที่มีในข้อมูลสถานที่ของแอปอยู่แล้ว (公园1903, 成都339) = ที่สาธารณะ แม้หน้าตาเหมือนเลขห้อง */
let PIN_OWN = null;
function pinOwn(z) {
  if (!PIN_OWN) { PIN_OWN = new Set(); if (typeof SUGGEST !== "undefined") Object.values(SUGGEST).forEach(l => l.forEach(x => PIN_OWN.add(x.zh))); if (typeof POI !== "undefined") Object.values(POI).forEach(l => l.forEach(x => { if (!/^(?:\d|原)|号$|宿舍/.test(x[2])) PIN_OWN.add(x[2]); })); }
  return PIN_OWN.has(z);
}
const pinSafe = zh => { const z = trad2simp(String(zh || "").normalize("NFKC")).trim(); if (pinOwn(String(zh || "").trim())) return /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]{2}/.test(z); return /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]{2}/.test(z) && (PIN_WAIPO.test(z) || (!PIN_PRIV.test(z) && !(/家$/.test(z) && !/^(?:宜家|全家|如家)$|(?:之|酒|人|厨|农|皇|专|商|百|名|大赢|艺术|画|作)家$/.test(z)))); };
/* ไม่ใช่เรื่องส่วนตัวชัดๆ แต่ก็ไม่ชัดว่าสาธารณะ: ที่อยู่มีเลขที่ โน้ตหลายคำ โรงเรียนลูก ที่ทำงาน หมู่บ้าน */
const PIN_VAGUE = new RegExp("[一二三四五六七八九十百]\\s*号(?!门|线|码头|航站楼|院|店|仓|公路|桥|馆|公园|坑)|上班|下班|집$|우리|엄마|아빠|친구|の家|実家|自宅|我|咱|朋友|同事|同学|客户|住的|开的|做的|(?:先生|小姐|太太|老师|医生)的|\\d\\s*号(?!门|线|码头|航站楼|院|店|仓|公路|桥|馆|公园|坑)|[\\u3400-\\u9fff]\\s+[^\\s(（]|公司|单位|办公|工作室|幼儿园|小学|中学|墓地|医院|诊所|门诊|化疗|体检|产检|(?:花园|小区|家园|嘉园|名邸|新村|华庭|雅居|公寓|苑)$|^(?:" + PIN_KIN + ")(?!.*(?:店|馆|粉|面|鱼|虾|锅|串|菜|饭|饺|烧烤|蹄花|肉|鸡|鸭|汤|茶|咖啡|坊|味道|抄手)$)");
/* หน้าตาชื่อร้าน/ที่เที่ยวปกติ: (798/M50/OPPO) + จีนล้วน + (สาขา) · มีเลขหรืออังกฤษแทรกตรงอื่น = อาจเป็นเลขห้อง/โน้ต ให้กดค้นเอง */
const PIN_NEAT = /^(?!.*\d{5})(?!.*(?:楼上|楼下|旁边|隔壁)$)(?:[a-z0-9%&'\-.]{1,12} ?)?[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af·・]+(?:\s?[(][\u3400-\u9fff·]{1,14}(?:店|馆|广场|城|场|楼)[)])?$/i;
/* ชื่อที่เห็นชัดว่าเป็นสถานที่สาธารณะ (มีคำว่า ร้าน วัด ถนน พิพิธภัณฑ์ ...) = ค้น/แบ่งให้เองได้ · ชื่อที่พิมพ์เองแล้วดูไม่ออก = ต้องกดค้นเอง */
const PIN_PUB = /店|馆|院|寺|庙|庵|观|宫|殿|塔|园|山|峰|岭|湖|河|江|海|岛|湾|溪|沟|谷|峡|瀑|泉|洞|桥|路|街|巷|胡同|弄堂|里弄|广场|中心|大厦|大楼|商场|商城|市场|集市|夜市|早市|超市|便利|百货|古镇|古城|小镇|水镇|老街|城墙|景区|度假|公园|乐园|动物|植物|熊猫|门$|机场|码头|车站|酒店|宾馆|客栈|民宿|饭|餐|食|火锅|涮|烧烤|烤|炸|面|粉|米线|饺|包子|馄饨|抄手|汤|粥|鸡|鸭|鱼|虾|蟹|牛|羊|肉|兔|豆|菜|茶|咖啡|珈琲|酒吧|酒馆|串|小吃|美食|蛋糕|甜品|冰|书|剧|戏|影|艺术|文创|文化|创意|展|博物|美术|遗址|故居|旧址|陵|墓|祠|教堂|楼|阁|亭|台|堂|府|坊|轩|斋|记$|庄|寨|碉|草原|森林|沙滩|滑雪|温泉|大学|体育|宜家|外婆家|全家|神社|御苑|城$|村$|站$|里$|堤$|滩$|碑$|酒家|之家|商圈|仓库|记忆|锅|凉皮|春饼|肺片|泡馍|泡饃|石刻|兵马俑|上下九|蹄花|[\u3040-\u30ff\uac00-\ud7af]/;
const pinPublic = (zh, clip) => pinSafe(zh) && (!!clip || pinOwn(String(zh).trim()) || (z => PIN_NEAT.test(z) && PIN_PUB.test(z) && (PIN_WAIPO.test(z) || !PIN_VAGUE.test(z)))(trad2simp(String(zh).normalize("NFKC")).trim()));   // clip = ชื่อที่อ่านมาจากคลิปสาธารณะ
const pinWeb1 = p => pinPublic(p.zh, p.clip);   // ชื่อที่ส่งไปค้นนอกเครื่องได้
const pinWant = p => !!p && (p.kind || "stop") === "stop" && !p.ll && !p.noPin && !pinPriv(p) && !!p.zh && (pinWeb1(p) || !PIN_CJK.test(p.zh));   // ชื่อไทย/อังกฤษหาในเครื่องอย่างเดียว ไม่ส่งออก (v166)
const pinTrip = () => { const t = typeof hasTrips === "function" && hasTrips() ? activeTrip() : null; return t && !(t.shared && t.shared.role === "viewer") ? t : null; };
/* เมืองของวันสำหรับหาหมุด: วันที่ตั้งเป็น "เมืองอื่น" ห้ามใช้เมืองหลักของทริปแทน (Zhongshan Park ที่ชิงเต่าเคยไปโดนสถานีชื่อเดียวกันที่เซี่ยงไฮ้) · ไม่รู้เมือง ดูจากจุดที่คนปักไว้ในวันนั้น ไม่นับสนามบิน */
function pinDay(di) {
  const d = S.days[di], t = activeTrip(); if (d && d.city && CITIES[d.city]) return d.city; if (!(d && d.city) && t.city && t.city !== "other") return t.city;
  return guessCity({ days: [{ points: d ? [d.start, ...d.points, d.end].filter(p => p && p.ll && p.kind !== "air" && !pinKind(p)) : [] }] }) || "other";
}
/* เมืองที่ใช้หา: เมืองของคลิปมาก่อนเมืองของวัน */
const pinWhere = (p, di) => p.cty || pinDay(di);
/* จุดเทียบว่าอยู่แถวนี้จริง: ใจกลางเมืองของวัน + จุดที่มีหมุดแล้วของวันนั้น */
function pinRefs(day, city, cty) {
  if (cty && cty !== city) return pinCity(cty) ? [GEO.fromWgs(CITIES[cty].center, countryOfCity(cty))] : [];
  const c = pinCity(city) ? [GEO.fromWgs(CITIES[city].center, countryOfCity(city))] : [];
  return c.concat([day.start, ...day.points, day.end].filter(q => q && q.ll && q.kind !== "air" && !pinKind(q)).map(q => q.ll)).slice(0, 12);
}
const pinMiss = () => { try { const o = JSON.parse(localStorage.getItem(PIN_MISS_KEY) || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } };
function pinMissAdd(k) {
  const o = pinMiss(), now = Date.now(); o[k] = now;
  const keep = Object.entries(o).filter(([, v]) => now - v < PIN_MISS_MS).sort((a, b) => b[1] - a[1]).slice(0, 200);
  try { localStorage.setItem(PIN_MISS_KEY, JSON.stringify(Object.fromEntries(keep))); } catch (e) { }
}
function pinTodo() {
  const m = new Map(); S.days.forEach((d, di) => d.points.forEach(p => {
    if (!pinWant(p)) return; const city = pinWhere(p, di), k = pinKey(city, p.zh);
    if (!m.has(k)) m.set(k, { k, zh: p.zh, tag: p.tag, city, near: p.near || "", pub: pinWeb1(p), refs: pinRefs(d, pinDay(di), city) });
  }));
  return [...m.values()];
}
const pinSet = (p, r) => { p.ll = r.ll.slice(); delete p.cty; delete p.llMe; if (r.by === "known") delete p.llAuto; else p.llAuto = [r.ll[0], r.ll[1], r.by].concat(r.at ? [r.at] : []); };
/* ใส่หมุด: ทริปต้องยังเป็นอันเดิม และสถานที่ต้องยังไม่มีหมุด (ระหว่างค้น ผู้ใช้อาจปักเองหรือลบไปแล้ว) */
function pinApply(tid, found) {
  const t = pinTrip(); if (!t || t.id !== tid) return [0, 0];
  let n = 0, rough = 0, up = 0; S.days.forEach((d, di) => d.points.forEach(p => {
    const want = pinWant(p), r = (want || pinSoft(p) && !pinPriv(p)) && found.get(pinKey(pinWhere(p, di), p.zh)); if (!r) return;
    if (!want) { if (!/^(?:crowd|known)/.test(r.by) || r.by === pinKind(p) && r.ll.join() === p.ll.join()) return; pinSet(p, r); up++; return; }   // หมุดเดิมที่ยังไม่แน่ เปลี่ยนได้เฉพาะเมื่อหมุดกลางดีกว่า
    pinSet(p, r); if (r.by !== "area" && r.zh) pinFillZh(p, d, r.zh, r.en); n++; if (pinSoft(p)) rough++;
  }));
  if (!n && !up) return [0, 0];
  pinRedraw(); return [n, rough];
}
/* บันทึกแล้ววาดหน้าแผนใหม่ โดยไม่เลื่อนจอและไม่ล้างสิ่งที่พิมพ์ค้าง */
function pinRedraw() {
  save();
  if (view === "days") { const y = window.scrollY, typed = uiTyped(); renderDays(); typed(); window.scrollTo(0, y); } else if (typeof daysStale !== "undefined") daysStale = true;
  if (typeof renderHero === "function") renderHero();
}
/* ข้อมูลของเมือง: ที่เที่ยวเพิ่ม + ร้านอาหาร โหลดตอนใช้ (รอไม่เกิน 4 วินาที ไม่มา = ใช้เท่าที่มี) → รายการร้าน */
const pinData = c => { const lim = pr => Promise.race([pr, new Promise(r => setTimeout(r, 4000))]).catch(() => null); return Promise.all([lim(loadFood(c)), typeof loadCnSpots === "function" ? lim(loadCnSpots(c)) : null]).then(([f]) => f || []); };
const pinWhenIdle = fn => new Promise(res => { const go = () => res(fn()); if (uiBusy()) uiIdle("pin", go); else go(); });
function pinKick() { clearTimeout(PIN_T); PIN_T = setTimeout(pinRun, 600); }
/* หมุดที่ยังไม่แน่ (ย่าน/ร้านชื่อตรง/คนเดียวปัก): เช็กหมุดกลางเผื่อมีคนปักหรือยืนยันแล้ว */
function pinSoftTodo() {
  const m = new Map(); S.days.forEach((d, di) => d.points.forEach(p => { if (!pinSoft(p) || pinPriv(p) || !pinPublic(p.zh, p.clip)) return; const city = pinWhere(p, di), k = pinKey(city, p.zh); m.set(k, { k, zh: p.zh, tag: p.tag, city }); }));
  return [...m.values()];
}
async function pinRun() {
  const t = pinTrip(); if (!t) return;
  if (PIN_BUSY) { PIN_AGAIN = true; return; }   // เพิ่ม/เปลี่ยนชื่อ/สลับทริประหว่างค้น = ทำต่อให้เมื่อรอบนี้จบ
  if (typeof ppFlush === "function") ppFlush();   // หมุดที่ปักตอนไม่มีเน็ต ส่งเมื่อเปิดแอป/เน็ตกลับมา แม้ไม่มีอะไรต้องหา
  let list = pinTodo(), more = false; const soft = typeof ppOn === "function" && ppOn() ? pinSoftTodo() : []; const book = typeof stnWant === "function" && S.days.some((d, di) => d.points.some(p => stnWant(p, di))); if (!list.length && !soft.length && !book) return;
  PIN_BUSY = true; PIN_AGAIN = false; let done = 0, rough = 0;
  const put = async found => { const n = await pinWhenIdle(() => pinApply(t.id, found)); done += n[0]; rough += n[1]; };
  try {
    if (book) done += await stnRun(t.id);
    const foods = {}; await Promise.all([...new Set(list.map(x => x.city))].filter(pinCity).map(async c => { foods[c] = await pinData(c); }));
    const found = new Map(); list.forEach(x => { const r = pinLocal(x.zh, x.city, foods[x.city], x.near); if (r) found.set(x.k, r); });
    if (found.size) await put(found);
    if (typeof ppFind === "function") { const cr = await ppFind(list.filter(x => x.pub && (found.get(x.k) || {}).by !== "known").concat(soft)); if (cr.size) { cr.forEach((r, k) => found.set(k, r)); await put(cr); } }
    const miss = pinMiss(), now = Date.now();
    list = list.filter(x => x.pub && !found.has(x.k) && x.refs.length && !(now - miss[x.k] < PIN_MISS_MS) && !(PIN_LATER.get(x.k) > now) && !pinWide(x.zh));   // ชื่อเขตทั้งเขต ไม่ใช่จุดที่ปักได้
    more = list.length > PIN_RUN_MAX; list = list.slice(0, PIN_RUN_MAX);
    if (list.length && navigator.onLine !== false && now >= PIN_DOWN) {
      list.forEach(x => PIN_STATE.set(x.k, "run")); pinPaint();
      for (const x of list) {
        const cur = pinTrip(); if (!cur || cur.id !== t.id) break;
        const r = await pinWeb(x.zh, x.city, x.refs, x.near, x.tag).catch(() => ({ fail: true, all: true }));
        PIN_STATE.delete(x.k);
        if (r && r.all) { PIN_DOWN = Date.now() + 6e4; more = false; break; }   // ล่มทุกแหล่ง: หยุดทั้งชุด เว้น 1 นาที
        if (r && r.fail) PIN_LATER.set(x.k, Date.now() + PIN_SOFT_MS);           // ล่มบางแหล่ง: ที่นี้ลองใหม่ภายหลัง ที่อื่นหาต่อ
        else if (r) await put(new Map([[x.k, r]])); else pinMissAdd(x.k);
        pinPaint();
      }
    } else more = false;
  } catch (e) { console.warn("autopin", e); }
  PIN_BUSY = false; PIN_STATE.clear(); pinPaint();
  if (done) toast(rough ? tl(`ปักหมุดให้แล้ว ${done} ที่ (โดยประมาณ ${rough} ที่)`) : tl(`ปักหมุดให้แล้ว ${done} ที่`));
  if (PIN_AGAIN || more) pinKick();
}
window.addEventListener("online", () => { PIN_DOWN = 0; PIN_LATER.clear(); pinKick(); });

/* ---------- หมุดตรงกับ Amap: ผู้ใช้กดแชร์จากแอป Amap แล้ววางลิงก์ ----------
   ลิงก์แชร์มีพิกัดของ Amap อยู่แล้ว (ระบบเดียวกับที่แอปเก็บ ใช้ตรงๆ) · ลิงก์สั้นเบราว์เซอร์เปิดอ่านเองไม่ได้ ให้ ai-worker อ่านให้ · ไม่ได้เรียก API ของ Amap */
const amapShort = t => (/https?:\/\/surl\.amap\.com\/[A-Za-z0-9_-]{4,40}/i.exec(String(t || "")) || [""])[0];
async function amapRead(text) {   // → { ll, name, addr } หรือ { err }
  const ll = parsePos(text), url = amapShort(text), bad = "อ่านลิงก์นี้ไม่ได้ ลองคัดลอกลิงก์จากปุ่มแชร์ใน Amap อีกครั้ง หรือแตะปักบนแผนที่";
  if (ll) { const m = /[?&]p=[^,\s]*,[^,\s]+,[^,\s]+,([^,&\s]+)/.exec(String(text).replace(/%2C/gi, ",")); let name = ""; try { name = m ? decodeURIComponent(m[1]) : ""; } catch (e) { } return { ll, name, addr: "" }; }
  if (!url) return { err: bad };
  if (navigator.onLine === false) return { err: "ต้องต่อเน็ตเพื่ออ่านลิงก์ของ Amap" };
  let tok; try { tok = await aiqToken(); } catch (e) { return { err: e && e.code === "net" ? "เน็ตมีปัญหา ลองใหม่อีกครั้ง" : "เข้าสู่ระบบบัญชีออนไลน์ก่อน จึงอ่านลิงก์สั้นของ Amap ได้" }; }
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000), q = await fetch(CFG.supabaseUrl.replace(/\/$/, "") + "/functions/v1/ai-worker", { method: "POST", signal: ctl.signal, headers: { Authorization: "Bearer " + tok, apikey: CFG.supabaseAnonKey, "Content-Type": "application/json" }, body: JSON.stringify({ amap: url }) });
    const j = await q.json().catch(() => ({})); clearTimeout(t);
    if (q.ok && Array.isArray(j.ll) && parsePos(j.ll.join(","))) return { ll: j.ll.map(Number), name: String(j.name || "").slice(0, 80), addr: String(j.addr || "").slice(0, 120) };
    return { err: q.status === 400 ? "ตัวอ่านลิงก์ Amap ยังไม่เปิดใช้บนเซิร์ฟเวอร์ ตอนนี้แตะปักบนแผนที่แทนได้" : q.status === 429 ? "อ่านลิงก์บ่อยเกินไป รอสักครู่แล้วลองใหม่" : q.status === 503 ? "ระบบอ่านลิงก์ขัดข้องชั่วคราว ลองใหม่อีกครั้งหรือแตะปักบนแผนที่" : bad };
  } catch (e) { return { err: "เน็ตมีปัญหา ลองใหม่อีกครั้ง" }; }
}
/* ชื่อในลิงก์กับชื่อบนการ์ดเป็นที่เดียวกันไหม (มีตัวอักษรตรงกันต่อเนื่องอย่างน้อย 3 ตัว หรือครึ่งหนึ่งของชื่อที่สั้นกว่า) */
function pinAlike(a, b) {
  a = normName(a); b = normName(b); if (!a || !b) return true; if (a.length > b.length) [a, b] = [b, a];
  const n = Math.min(3, Math.ceil(a.length / 2)); for (let i = 0; i + n <= a.length; i++) if (b.includes(a.slice(i, i + n))) return true;
  return false;
}
async function pinPaste(text) {
  const g = PIN_DLG, box = document.getElementById("pin-msg"); if (!g || !box || !String(text || "").trim() || g.reading) return;
  g.reading = true; box.textContent = tl("⏳ กำลังอ่านลิงก์…");
  const r = await amapRead(text); g.reading = false; if (PIN_DLG !== g || !document.getElementById("pin-msg")) return;
  if (r.err) { box.textContent = tl(g.slot && placeCountry(g.p) !== "cn" && navigator.onLine !== false ? "อ่านตำแหน่งไม่ออก ใช้ลิงก์เต็มของ Google Maps หรือพิกัดแทน" : r.err); return; }
  if (r.name && !pinAlike(r.name, g.p.zh) && !(await askYes(`ลิงก์นี้คือ “${r.name}” ไม่ตรงกับ “${g.p.zh}” ใช้ตำแหน่งนี้ไหม?`, "ใช้ตำแหน่งนี้", "ยกเลิก"))) return pinDialog(g.i, g.slot);
  g.put(r.ll, "ปักตรงกับ Amap แล้ว");
  if (g.slot) return; const next = pinLeft()[0]; if (next !== undefined) pinDialog(next);   // วางเสร็จแล้วต่อที่ถัดไปของวันให้เลย ไม่ต้องหาการ์ดเอง
}
/* สถานที่ของวันที่ยังไม่มีหมุด หรือหมุดยังไม่ยืนยัน (ที่ยังไม่มีหมุดมาก่อน) */
function pinLeft() {
  const l = S.days[cur].points.map((p, i) => ({ p, i })).filter(({ p }) => (p.kind || "stop") === "stop" && !p.noPin && (!p.ll || pinKind(p) && !/2$/.test(pinKind(p))));
  return l.sort((a, b) => !!a.p.ll - !!b.p.ll || a.i - b.i).map(x => x.i);
}
/* กลับมาจาก Amap: ปุ่มวางเป็นปุ่มหลักให้กดได้ทันที */
document.addEventListener("visibilitychange", () => {
  const g = PIN_DLG, b = document.querySelector("#dlg [data-pinpaste]"); if (document.hidden || !g || !g.went || !b) return;
  b.classList.add("primary"); b.style.setProperty("--c", "var(--accent)"); const m = document.getElementById("pin-msg"); if (m && !m.textContent) m.textContent = tl("คัดลอกลิงก์มาแล้ว กด “วาง” ได้เลย");
});

/* ---------- v165: หมุดที่พัก ---------- */
/* เช้าวันถัดไปที่พักยังอยู่เมืองที่นอนเมื่อคืน */
const hoCity = (di, slot) => pinDay(slot === "start" && di > 0 ? di - 1 : di);
/* ที่พักแห่งเดียวกันทุกคืนใช้หมุดเดียว: ใบจองเดียวกัน หรือชื่อเดียวกันในเมืองเดียวกันที่ยังไม่มีหมุดของตัวเอง · ll = null คือเอาหมุดออก */
function hoPinSet(di, slot, ll) {
  const p = S.days[di][slot], was = p.ll, city = hoCity(di, slot), nm = q => q.zh || q.name, hit = [];
  S.days.forEach((d, n) => ["start", "end"].forEach(k => { const q = d[k]; if (q && q.kind === "hotel" && (q === p || (p.rsv && q.rsv === p.rsv) || (nm(q) === nm(p) && hoCity(n, k) === city && (!q.ll || (was && km(q.ll, was) < .003))))) hit.push(q); }));
  hit.forEach(q => { if (ll) q.ll = ll.slice(); else delete q.ll; delete q.llAuto; delete q.link; });
  if (typeof RP_HO_LL !== "undefined") RP_HO_LL.forEach((v, k) => { if (!was || !v.nm || !v.nm.includes(nm(p)) || km(v, was) > .003) return; if (ll) RP_HO_LL.set(k, Object.assign(ll.slice(), { nm: v.nm })); else RP_HO_LL.delete(k); });   // ใบที่ยกเลิกไว้ของโรงแรมเดียวกัน (หมุดเดิมตรงกัน) คืนใบแล้วได้หมุดล่าสุด · ชื่อเดียวกันคนละเมืองไม่แตะ
  return S.days.filter(d => ["start", "end"].some(k => d[k] && d[k].kind === "hotel" && nm(d[k]) === nm(p) && !d[k].ll)).length;   // วันที่ชื่อเดียวกันแต่ยังไม่มีหมุด (คนละเมือง)
}
const hoNoteHTML = p => p.ll ? "" : `<button type="button" class="pt-note noll pin-note" data-hpin="${p._ho}">⚠ ยังไม่รู้ตำแหน่งที่พัก เวลาเดินทางจึงไม่ครบ · แตะเพื่อปักหมุด</button>`;

/* ---------- บนการ์ด ---------- */
const pinMissText = k => PIN_STATE.has(k) ? "⏳ กำลังหาตำแหน่งให้…" : "⚠ ยังไม่มีตำแหน่ง จึงไม่ขึ้นแผนที่ · แตะเพื่อปักหมุด";
const pinPaint = () => document.querySelectorAll("[data-pink]").forEach(e => { const s = pinMissText(e.dataset.pink); if (e.dataset.pint !== s) { e.dataset.pint = s; e.textContent = tl(s); } });
function pinNoteHTML(p, i, open) {
  const kd = pinKind(p); if (p.ll && !kd) return "";
  if (!p.ll) { const k = pinKey(pinWhere(p, cur), p.zh), s = pinMissText(k); return `<button type="button" class="pt-note noll pin-note" data-pin="${i}" data-pink="${esc(k)}" data-pint="${esc(s)}">${s}</button>`; }
  if (kd === "area") return `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 <span>หมุดโดยประมาณ แถว</span> ${esc(p.llAuto[3] || p.zh)} · <span>แตะเพื่อตรวจ</span></button>`;
  if (kd === "stn2") return open ? `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 ${esc(p.llAuto[3])}</button>` : "";
  if (kd === "stn") return `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 ${esc(p.llAuto[3])}${(e => e ? ` (${esc(e)})` : "")(stnEn(p, pinDay(cur)))} · <span>หมุดอยู่กลางสถานี แตะเพื่อตรวจ</span></button>`;
  if (kd === "crowd") return `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 <span>${+p.llAuto[3] > 1 ? `มีคนปักไว้ ${+p.llAuto[3]} คน อาจเป็นคนละสาขา` : "มีคนปักไว้ 1 คน ยังไม่มีคนยืนยัน"}</span> · <span>แตะเพื่อตรวจ</span></button>`;
  if (kd === "crowd2") return open ? `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 ${`ผู้ใช้ ${+p.llAuto[3] || 2} คนปักตรงกัน`}</button>` : "";
  if (kd === "shop") return `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 <span>ปักจากชื่อร้าน อาจเป็นคนละสาขา</span> · <span>แตะเพื่อตรวจ</span></button>`;
  return open ? `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 <span>แอปปักให้จากชื่อ</span> · <span>แตะเพื่อตรวจ</span></button>` : "";
}
const pinWhyHTML = (p, kd) => kd === "area" ? (near => near === p.zh ? `<span>ปักตามสถานีหรือร้านที่มีชื่อนี้ อาจห่างจากที่จริงได้ 1 กม. หรือมากกว่า</span>` : `<span>ไม่เจอชื่อนี้ในแผนที่ จึงปักไว้แถว</span> ${esc(near)} <span>อาจห่างจากที่จริงได้ 1 กม. หรือมากกว่า</span>`)(p.llAuto[3] || p.zh)
  : /^stn/.test(kd) ? `<span>อ่านจากใบจองได้เป็น</span> <b>${esc(p.llAuto[3])}</b>${(e => e ? ` (${esc(e)})` : "")(stnEn(p, pinDay(cur)))} <span>หมุดอยู่กลางสถานี ไม่ใช่ตัวทางออก กด “พาไปเลย” จะให้ Amap ค้นทางออกนี้ · เทียบกับใบจองก่อนวันเดินทาง</span>`
  : kd === "shop" ? "ปักจากร้านชื่อเดียวกันในแผนที่ ถ้าร้านนี้มีหลายสาขา ตรวจว่าใช่สาขาที่จะไป"
  : kd === "crowd" && +p.llAuto[3] > 1 ? `<span>ผู้ใช้ ${+p.llAuto[3]} คนปักไว้ที่จุดนี้ ร้านอาจมีหลายสาขา ตรวจว่าใช่สาขาที่จะไป</span>`
  : kd === "crowd" ? "<span>ผู้ใช้คนหนึ่งปักไว้ตรงนี้ ยังไม่มีคนยืนยัน ถ้าถูกกดยืนยัน คนถัดไปจะได้ไม่ต้องตรวจอีก</span>"
  : kd === "crowd2" ? `<span>ผู้ใช้ ${+p.llAuto[3] || 2} คนปักตรงกันที่จุดนี้</span>` : "ปักจากชื่อที่ตรงกันในแผนที่ OpenStreetMap";
/* หน้าต่างหมุด: ยืนยัน / เลือกจากผลค้น / แตะแผนที่ / วางพิกัด / เอาออก */
let PIN_SEQ = 0, PIN_DLG = null;
function pinDialog(i, slot) {   // slot = "start"|"end": หมุดของที่พัก (v165)
  const day = S.days[cur], p = day && (slot ? day[slot] : day.points[i]), ho = !!slot, di0 = cur; if (!p || (ho && p.kind !== "hotel")) return;
  if (!pinTrip()) return toast("ทริปนี้ดูอย่างเดียว แก้หมุดไม่ได้");
  const priv = !ho && pinPriv(p), kd = pinKind(p), city = ho ? hoCity(cur, slot) : pinWhere(p, cur), refs = pinRefs(day, ho ? city : pinDay(cur), city), my = ++PIN_SEQ, nav = navName(placeCountry(p)), dl = $("#dlg");
  const canPick = !!BM.get("day") && !!document.getElementById("v-days").querySelector(".bmap");
  const left = ho ? 0 : pinLeft().length, stn = priv && typeof stnFind === "function" ? stnPicks(p, city) : null, bookZh = pinZh(p);
  dlg(`<h3 style="margin-top:0">${ho ? "📍 ตำแหน่งที่พัก" : "📍 ตำแหน่งบนแผนที่"}</h3>${left > 1 ? `<p class="mut" style="margin:0 0 6px;font-size:15px">วันนี้ยังต้องตรวจหมุด ${left} ที่</p>` : ""}<p style="margin:0 0 10px;font-size:15px"><b>${esc(String(p.name).split(" · ")[0])}</b>${!String(p.name).includes(p.zh) ? ` <span class="mut">${esc(p.zh)}</span>` : ""}</p>
    ${kd ? `<p class="mut" style="margin:0 0 8px;font-size:15px">${pinWhyHTML(p, kd)}${/^stn|crowd2/.test(kd) ? "" : ` <span>ระหว่างนี้ปุ่ม “พาไปเลย” ยังค้นจากชื่อ ไม่ใช้หมุดนี้</span>`}</p>
    <div class="pin-acts two">${kd === "stn2" ? "" : `<button class="btn primary" type="button" data-pinok="1" style="--c:var(--accent)">✓ หมุดถูกแล้ว</button>`}<a class="btn" href="${esc(markerUrl(p.ll, bookZh))}" target="_blank" rel="noopener">ดูหมุดใน ${nav}</a><button class="btn" type="button" data-pinoff="1">${/^crowd/.test(kd) ? "✗ หมุดผิด" : "เอาหมุดออก"}</button></div>` : ""}${ho && p.ll && !kd ? `<div class="pin-acts two"><a class="btn" href="${esc(markerUrl(p.ll, p.zh))}" target="_blank" rel="noopener">ดูหมุดใน ${nav}</a><button class="btn" type="button" data-pinoff="1">เอาหมุดออก</button></div>` : ""}
    <div id="pin-res" role="status"><p class="mut" style="margin:6px 2px">⏳ กำลังหาตัวเลือก…</p></div>
    ${placeCountry(p) === "cn" ? `<div class="pin-am"><b>ให้หมุดตรงกับ Amap</b>
      <a class="btn" data-pingo="1" href="${esc(amapNear(bookZh, refs[0] || null))}" target="_blank" rel="noopener">1. เปิดหาใน Amap</a>
      <p class="mut">แตะที่นั้นใน Amap → แชร์ (分享) → คัดลอกลิงก์ (复制链接) แล้วกลับมาที่นี่</p>
      <div class="pin-in"><input class="fld" id="pin-url" placeholder="2. วางลิงก์ Amap ที่นี่" autocomplete="off" autocapitalize="off" enterkeyhint="done"><button class="btn" type="button" data-pinpaste="1">📋 วาง</button></div>
      <p class="mut" id="pin-msg" role="status"></p></div>` : ho ? `<div class="pin-am"><div class="pin-in"><input class="fld" id="pin-url" placeholder="วางลิงก์ Google Maps หรือพิกัดที่นี่" autocomplete="off" autocapitalize="off" enterkeyhint="done"><button class="btn" type="button" data-pinpaste="1">📋 วาง</button></div><p class="mut" id="pin-msg" role="status"></p></div>` : ""}
    <div class="pin-acts">${canPick ? `<button class="btn" type="button" data-pinmap="1">🗺️ แตะปักบนแผนที่เอง</button>` : ""}${!ho && (canPick || /^crowd/.test(kd)) ? (typeof ppCan === "function" && ppCan(p, city) ? `<label class="pin-sh"><input type="checkbox" id="pin-share"${ppShare() && (pinPublic(p.zh, p.clip) || /^crowd/.test(kd)) ? " checked" : ""}><span>แบ่งหมุด/ยืนยันให้คนอื่นใช้ต่อ (ส่งเมือง ชื่อที่ พิกัด และรหัสบัญชีเพื่อนับคน ไม่แสดงว่าใครปัก)</span></label>` : typeof ppOn === "function" && ppOn() && pinChain(p.zh) ? `<p class="mut" style="margin:0;font-size:15px">ร้านนี้มีหลายสาขา ใส่ชื่อสาขาในวงเล็บท้ายชื่อจีน แล้วจะแบ่งหมุดให้คนอื่นได้</p>` : "") : ""}${placeCountry(p) === "cn" ? "" : `<a class="btn" href="${esc(amapNear(p.zh, refs[0] || null))}" target="_blank" rel="noopener">🔎 ดูใน ${nav} ว่าอยู่ตรงไหน</a>`}${ho ? "" : `<button class="btn" type="button" data-pinform="1">✏️ แก้ชื่อ / วางพิกัด</button>`}</div>`);
  const put = (ll, msg, shared) => { if (ho) { const left = hoPinSet(di0, slot, pinRound(ll)); dl.close(); pinRedraw(); return toast(left ? `ปักแล้ว แต่ยังมี ${left} วันของเมืองอื่นที่ชื่อที่พักเดียวกันยังไม่ได้ปัก` : "ปักหมุดที่พักแล้ว ใช้กับทุกคืนที่พักที่นี่"); } if (!shared && typeof ppForget === "function") ppForget(p, city); p.ll = pinRound(ll); p.llMe = 1; delete p.llAuto; delete p.noPin; delete p.link; if (priv) p.llFor = stnKeyOf(p); save(); dl.close(); const y = window.scrollY; renderDays(); renderHero(); window.scrollTo(0, y); toast(msg || "ปักหมุดแล้ว"); };
  /* เลือก/ยืนยันสถานีของใบจอง: เก็บชื่อสถานี+ทางออกภาษาจีนไว้ใช้นำทางต่อ (ใบจองมักเป็นภาษาไทย) */
  const putStn = x => { p.ll = pinRound(x.ll); p.llAuto = [p.ll[0], p.ll[1], "stn2", x.name, stnKeyOf(p)]; delete p.noPin; delete p.llFor; dl.close(); pinRedraw(); toast("ปักหมุดแล้ว"); };
  PIN_DLG = { i, p, slot, put, putStn, city, kd, list: [] };
  const draw = (l, fail) => {
    const box = document.getElementById("pin-res"); if (!box || my !== PIN_SEQ) return; PIN_DLG.list = l;
    box.innerHTML = !l.length && kd ? "" : !l.length && priv ? `<p class="mut" style="margin:6px 2px;font-size:15px">อ่านจุดนัดจากใบจองไม่ออก ปักเองด้านล่างได้ (ชื่อในใบจองไม่ถูกส่งไปค้นออนไลน์)</p>` : l.length ? `<div class="sg-list">${l.map((x, n) => `<div class="sg-row"><div class="sg-b"><b>${esc(x.name)}</b>${x.zh && x.zh !== x.name ? `<span class="sg-z">${esc(x.zh)}</span>` : ""}<span class="sg-d">${esc([x.sub, x.d != null && pinCity(city) ? "ห่างใจกลางเมือง " + fmtKm(x.d) : ""].filter(Boolean).join(" · "))}</span></div><div class="acts"><a class="btn sm" href="${esc(markerUrl(x.ll, x.zh || p.zh))}" target="_blank" rel="noopener">ดูหมุด</a><button class="btn sm" type="button" data-pinuse="${n}">ใช้จุดนี้</button></div></div>`).join("")}</div>`
      : `<p class="mut" style="margin:6px 2px;font-size:15px">${fail ? "ค้นออนไลน์ไม่ได้ชั่วคราว ลองใหม่ หรือปักเองด้านล่าง" : "แผนที่ OpenStreetMap ยังไม่มีที่นี่ (ร้านเล็กหรือเพิ่งเปิดมักไม่มี) ปักเองด้านล่างได้"}</p>`;
  };
  if (priv) {   // ใบจอง: เลือกจากสถานีในแอปเท่านั้น
    const c0 = refs[0], tx = stnRaw(p) || p.zh, l = (stn ? stn.list.map(x => ({ ...x, c: "" })) : []).concat(...stnAlt(cur).map(c => stnFind(tx, c).list.map(x => ({ ...x, c })))).map(({ s, exit, c }) => ({ name: stnLabel(s, exit), zh: "", sub: [(c || (stnAlt(cur).length && city)) && CITIES[c || city] && "เมือง" + CITIES[c || city].th, s.e].filter(Boolean).join(" · "), ll: s.ll, d: c ? null : c0 ? km(c0, s.ll) : null }));
    draw(kd ? l.filter(x => km(x.ll, p.ll) > .05) : l); return;
  }
  const find = async go => {
    const an = { ll: refs[0] || null }, out = [], add = x => { if (!x || !x.ll || (refs.length && !refs.some(r => km(r, x.ll) <= WEB_FAR_KM)) || out.some(y => km(y.ll, x.ll) < .05)) return; out.push(Object.assign({}, x, { d: refs[0] ? km(refs[0], x.ll) : null })); };
    const loc = pinLocal(p.zh, city, pinCity(city) ? await pinData(city) : [], p.near); if (loc && !p.ll) add({ name: loc.at || p.name, zh: loc.at || p.zh, sub: loc.by === "area" ? "ย่านใกล้เคียง (โดยประมาณ)" : "", ll: loc.ll });
    /* v166: ตัวเลือกจากข้อมูลในแอป (ค้นในเครื่อง) เช่นร้านที่มีหลายสาขา หรือชื่อไทยที่ใกล้เคียง */
    if (!ho && typeof findPlaces === "function") { const l = await findPlaces(p.zh || p.name, an).catch(() => null); if (my !== PIN_SEQ) return; ((l && !l.word && l.list) || []).filter(x => x.ll && !(p.ll && km(x.ll, p.ll) < .05)).slice(0, 5).forEach(x => add({ name: String(x.disp || x.name).split(" · ")[0], zh: x.zh, en: x.en, sub: "", ll: x.ll })); }
    if (out.length) draw(out);
    /* ชื่อที่ดูไม่ออกว่าเป็นที่สาธารณะ = ไม่ส่งไปค้นเอง ต้องกดค้น · ชื่อส่วนตัว = ไม่ค้นออนไลน์เลย */
    if (!go && (ho || !pinPublic(p.zh, p.clip))) { const ok = pinSafe(p.zh); draw(out); const box = document.getElementById("pin-res"); if (box && my === PIN_SEQ) { if (!out.length) box.innerHTML = ""; box.insertAdjacentHTML("beforeend", ok ? `<div class="pin-acts"><button class="btn" type="button" data-pinfind="1">🔎 ค้นชื่อนี้ออนไลน์</button><p class="mut" style="margin:0;font-size:15px">กดแล้วแอปจะส่งชื่อนี้ไปค้นที่ OpenStreetMap</p></div>` : `<p class="mut" style="margin:6px 2px;font-size:15px">${ho && !/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(p.zh || "") ? placeCountry(p) === "cn" ? "ที่พักนี้ยังไม่มีชื่อจีน จึงค้นตำแหน่งให้ไม่ได้ ปักเองด้านล่างได้" : "ที่พักนี้ยังไม่มีชื่อภาษาท้องถิ่น จึงค้นตำแหน่งให้ไม่ได้ ปักเองด้านล่างได้" : "ชื่อนี้ดูเป็นข้อมูลส่วนตัว แอปไม่ส่งไปค้นออนไลน์ ปักเองด้านล่างได้"}</p>`); } return; }
    const words = [p.zh].concat(pinWords(p.zh, city, p.near).filter(w => w !== p.zh).slice(0, 1)); let fail = navigator.onLine === false;
    if (!fail) for (const w of words) { const [a, b] = await Promise.all([photonSearch(w, an, false), nominatimSearch(w, an, city, false)]); if (my !== PIN_SEQ) return; fail = !!(a.fail && b.fail); [...a, ...b].forEach(add); if (out.length >= 4) break; }
    draw(out.slice(0, 6), fail);
  };
  PIN_DLG.find = () => { document.getElementById("pin-res").innerHTML = `<p class="mut" style="margin:6px 2px">⏳ กำลังหาตัวเลือก…</p>`; find(true).catch(() => draw([], true)); };
  find(false).catch(() => draw([], true));
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-pinfind],[data-pin],[data-hpin],[data-pingo],[data-pinpaste],[data-pinuse],[data-pinok],[data-pinoff],[data-pinmap],[data-pinform]"); if (!b) return;
  if (b.dataset.pin !== undefined || b.dataset.hpin) {   // เปิดจากเมนู ⋯ = ปุ่มย้อนกลับพากลับไปเมนูนั้น
    if (b.closest("dialog.sheet") && LAST_SHEET >= 0) { const li = LAST_SHEET; DLG_NEXT = () => openSheet(li); }
    return b.dataset.hpin ? pinDialog(-1, b.dataset.hpin) : pinDialog(+b.dataset.pin);
  }
  const g = PIN_DLG, dl = $("#dlg"); if (!g || !document.getElementById("pin-res")) return;
  if (b.dataset.pinfind) return g.find && g.find();
  if (b.dataset.pingo) { g.went = 1; return; }
  if (b.dataset.pinpaste) {   // ปุ่มวาง: อ่านคลิปบอร์ดให้เลย (iPhone จะถาม "วาง" หนึ่งครั้ง) · อ่านไม่ได้ = ใช้ข้อความในช่อง
    const el = document.getElementById("pin-url"), v = el.value.trim(); if (v) return void pinPaste(v);
    const no = () => { document.getElementById("pin-msg") && (document.getElementById("pin-msg").textContent = tl("แตะค้างในช่องแล้วเลือก “วาง”")); el.focus(); };
    try { navigator.clipboard.readText().then(t => { if (!t.trim()) return no(); el.value = t; pinPaste(t); }, no); } catch (e) { no(); } return;
  }
  if (b.dataset.pinuse !== undefined) { const x = g.list[+b.dataset.pinuse]; if (!x) return; if (!g.slot && pinPriv(g.p)) return g.putStn(x); if (!g.slot) pinFillZh(g.p, S.days[cur], x.zh, x.en); return g.put(x.ll); }
  if (b.dataset.pinok && g.kd === "stn") return g.putStn({ ll: g.p.ll, name: g.p.llAuto[3] });
  const shBox = document.getElementById("pin-share"), shOk = shBox ? shBox.checked : (typeof ppShare !== "function" || ppShare());
  if (b.dataset.pinok) { const ll = g.p.ll.slice(); if (shBox && shBox.checked !== shBox.defaultChecked && typeof ppShareSet === "function") ppShareSet(shOk); if (!g.slot && !PIN_CJK.test(g.p.zh || "")) { const k = pinForeign(g.p.zh, g.city); if (k && km(k.ll, ll) < .003) pinFillZh(g.p, S.days[cur], k.zh, k.en); } const cr = /^crowd/.test(g.kd) && shOk; g.put(ll, "", cr); if (cr) ppSend("pp_put", g.p, g.city, ll).then(r => { if (r === "sent") toast("ยืนยันแล้ว ขอบคุณ คนถัดไปใช้หมุดนี้ได้เลย"); }); return; }
  if (b.dataset.pinform) return placeForm(g.i);
  if (b.dataset.pinoff && g.slot) { hoPinSet(cur, g.slot, null); dl.close(); pinRedraw(); return toast("เอาหมุดที่พักออกแล้ว"); }
  if (b.dataset.pinoff) { if (shBox && shBox.checked !== shBox.defaultChecked && typeof ppShareSet === "function") ppShareSet(shOk); if (/^crowd/.test(g.kd) && shOk) ppSend("pp_flag", g.p, g.city, g.p.ll); else if (typeof ppForget === "function") ppForget(g.p, g.city); delete g.p.ll; delete g.p.llAuto; delete g.p.llMe; g.p.noPin = 1; if (pinPriv(g.p)) g.p.llFor = stnKeyOf(g.p); save(); dl.close(); const y = window.scrollY; renderDays(); renderHero(); window.scrollTo(0, y); return toast("เอาหมุดออกแล้ว แอปจะไม่ปักให้เองอีก"); }
  const box = shBox, share = !!box && box.checked; if (box && box.checked !== box.defaultChecked && typeof ppShareSet === "function") ppShareSet(share);
  dl.close(); $("#pickbar").classList.remove("hide"); const mp = BM.get("day"); mp.el.scrollIntoView({ block: "center", behavior: "smooth" });
  if (g.p.ll && mp.map) mp.map.easeTo({ center: GEO.toWgs(g.p.ll, countryOfLL(g.p.ll)), zoom: Math.max(mp.map.getZoom(), 15) });
  pickCb = ll => {
    const z = mp.map ? mp.map.getZoom() : 0; pickCb = null; $("#pickbar").classList.add("hide");
    /* ซูมไกล แตะพลาดได้หลายร้อยเมตร = เก็บเป็นหมุดของตัวเอง ไม่แบ่งให้คนอื่น */
    const go = share && z >= PIN_SHARE_ZOOM;
    g.put(ll, share && !go ? "ปักแล้ว (ยังไม่แบ่งให้คนอื่น เพราะแผนที่ซูมไกลไป ซูมเข้าแล้วปักใหม่ได้)" : "", go);
    if (go) ppSend("pp_put", g.p, g.city, pinRound(ll)).then(r => { if (r) toast(r === "sent" ? "ปักแล้ว คนถัดไปที่เพิ่มที่นี่จะได้หมุดนี้เลย" : "ปักแล้ว จะแบ่งให้คนอื่นเมื่อต่อเซิร์ฟเวอร์ได้"); });
  };
});
document.addEventListener("input", e => { if (e.target && e.target.id === "pin-url" && /amap\.com\/\S{4}/.test(e.target.value) && (e.inputType || "") !== "insertText") pinPaste(e.target.value); });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target && e.target.id === "pin-url") { e.preventDefault(); pinPaste(e.target.value); } });
