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
const thaiSame = (raw, cls) => raw.length === cls.length && [...cls].every((c, i) => !TH_CLS[c] || TH_CLS[c].includes(raw[i]));
const PY_WORDS = /\b(?:road|street|avenue|station|stop|bus|coach|passenger|transport|terminal|railway|train|square|plaza|bridge|park|north|south|east|west|middle|gate|university|college|hospital|airport|temple|international|center|centre|city|new|district|lake|river|hall|of|the|exhibition|sports|stadium|museum|high|tech|zone|metro|subway|alleys?|lanes?|monastery|garden|village|mountain|palace|market|tower|interchange|overpass|tomb|town|community|industrial|logistics|government|people|peoples)\b/gi;
function pyKeys(e, z) {
  const s = String(e || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(PY_WORDS, " ").replace(/[^a-z]/g, ""); if (s.length < 4) return null;
  const r = pyTh(s); if (!r) return null;
  /* คำท้ายที่ชื่ออังกฤษแปลความหมาย (South Road) แต่คนไทยถอดเสียง (หนานลู่) */
  const rest = String(z || "").slice(r.n), tail = [...rest].map(c => PY_TAIL[c]), long = tail.length && tail.every(Boolean) ? pyTh(tail.join("")) : null;
  return { py: s, th: r.k, c: r.c, th2: long ? r.k + long.k : "", c2: long ? r.c + long.c : "", tail: rest };
}
const PY_TAIL = { 南: "nan", 北: "bei", 东: "dong", 西: "xi", 中: "zhong", 路: "lu", 街: "jie", 大: "da", 道: "dao", 寺: "si", 庙: "miao", 院: "yuan", 宫: "gong", 广: "guang", 场: "chang", 公: "gong", 园: "yuan", 桥: "qiao", 学: "xue", 门: "men", 山: "shan", 湖: "hu", 河: "he", 江: "jiang", 站: "zhan", 城: "cheng", 村: "cun", 镇: "zhen", 口: "kou", 坝: "ba" };
function pyTh(s) {
  let i = 0, k = "", cl = "", syl = 0; while (i < s.length) {
    PY_RE.lastIndex = i; const m = PY_RE.exec(s); if (!m) return null; let ini = m[1] || "", fin = m[2]; i = PY_RE.lastIndex;
    /* xinan = xi-nan: พยัญชนะท้าย n/g ที่ตามด้วยสระเป็นของพยางค์ถัดไป */
    if (i < s.length && /[aeiou]/.test(s[i]) && /[ng]$/.test(fin) && PY_FIN[fin.slice(0, -1)] !== undefined) { fin = fin.slice(0, -1); i--; }
    let f = PY_FIN[fin]; if (f === undefined) return null;
    if (fin === "i" && /^(?:zh|ch|sh|r|z|c|s)$/.test(ini)) f = "_ิอ"; if (ini === "y" && fin[0] === "i") ini = ""; if (ini === "w" && fin === "u") ini = "";
    if (ini === "y" && fin === "an") f = "เ_ิยน", ini = "";
    k += f.replace("_", PY_INI[ini]); cl += f.replace("_", PY_CLS[ini] || PY_INI[ini]); syl++;
  }
  return { k, c: cl, n: syl };
}
const STN_IX = {};
function stnIndex(city) {
  if (STN_IX[city]) return STN_IX[city];
  const m = typeof METRO_DATA !== "undefined" && METRO_DATA[city], co = pinCity(city) ? countryOfCity(city) : "cn";
  return STN_IX[city] = m && m.stations ? Object.values(m.stations).filter(s => s && s.z && s.p).map(s => ({ z: s.z, e: s.e || "", ll: GEO.fromWgs(s.p, co), k: pyKeys(s.e, s.z), bus: /客运|汽车|bus|coach|passenger/i.test(s.z + " " + s.e) })) : [];
}
const STN_WORD = /ทางออก|สถานี|รถไฟใต้ดิน|รถไฟฟ้า|เอ็มอาร์ที|地铁|站|出口|[A-Za-z0-9]口|metro|subway|station|\bexit\b/i, STN_BUS = /ขนส่ง|รถบัส|รถโดยสาร|客运|汽车站|bus|coach|passenger/i;
function stnExit(t) {
  const m = /ทางออก(?:ที่|หมายเลข)?\s*([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)(?![A-Za-z])/.exec(t) || /\bexit\s*(?:no\.?\s*)?([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)(?![A-Za-z])/i.exec(t) || /([A-Za-z]\d{0,2}|\d{1,2}[A-Za-z]?)\s*(?:号)?(?:出站口|出入口|出口|口)/.exec(t);
  return m ? m[1].toUpperCase() : "";
}
/* ชื่ออังกฤษ → ชุดคำสำหรับเทียบ "ทั้งชื่อ" (North/South/Temple ห้ามตัดทิ้ง: Wuhou Temple ≠ Wuhou Avenue) */
const STN_FILL = /^(?:depart|departs|departing|departure|boarding|assemble|assembly|collection|metro|subway|mrt|station|stop|line|line\d+|\d+|of|at|the|near|in|from|to|transfer|pick|up|pickup|meet|meeting|point|china|city)$/;
function stnTokens(t, city) {
  const cen = String((typeof CITY_EN !== "undefined" && CITY_EN[city]) || "").toLowerCase().replace(/[^a-z]/g, "");
  return [...new Set(String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").replace(/\bexit\s*(?:no\.?\s*)?[a-z]?\d{0,2}[a-z]?\b/g, " ")
    .replace(/ทางออก(?:ที่|หมายเลข)?\s*[a-z0-9]{0,3}(?![a-z])/g, " ").replace(/สถานีขนส่ง|สถานีรถ(?:บัส|โดยสาร)/g, " busterm ").replace(/\b(?:(?:long[- ]distance )?(?:bus|coach)(?: passenger)?(?: transport)? (?:terminal|station)(?: station)?|passenger (?:transport )?(?:terminal|station))\b/g, " busterm ").replace(/\b(?:railway|train) station\b/g, " railstn ")
    .replace(/\brd\b/g, "road").replace(/\bave\b/g, "avenue").replace(/\bsq\b/g, "square").split(/[^a-z0-9]+/).filter(w => w && !STN_FILL.test(w) && w !== cen))].sort();
}
/* ชื่ออังกฤษที่คนใช้กันจริง แต่ในข้อมูลสถานีสะกดอีกแบบ */
const STN_ALIAS = { "宽窄巷子": ["Kuanzhai Alley", "Kuanzhai Alleys", "Kuanzhai Xiangzi", "Wide and Narrow Alley"], "春熙路": ["Chunxi Lu", "Chunxilu"], "天府广场": ["Tianfu Guangchang"] };
/* แบ่งเป็นช่วง: จุดขึ้นรถหลายจุดในข้อความเดียว ต้องไม่เอาสถานีหนึ่งไปจับกับทางออกของอีกสถานี */
const STN_SPLIT = /[\/／|;；\n，,、→➜()（）]|->|\s(?:และ|หรือ|or|and|then)\s/i;
function stnChunk(t, city) {   // → [{ s, sure }] ทุกสถานีที่พบในช่วงนี้
  const ix = stnIndex(city), out = [], add = (s, sure, how) => { if (!out.some(x => x.s === s)) out.push({ s, sure, how }); };
  if (/[一-龥]/.test(t)) {   // จีน: ชื่อต้องตามด้วย 地铁/站/ทางออก หรือจบข้อความ (莲花南路店 ไม่ใช่สถานี 莲花) · ชื่อยาวชนะชื่อสั้นที่ซ้อนอยู่
    const n = trad2simp(t).toLowerCase().replace(/\s+/g, ""), used = [];
    ix.map(x => ({ x, z: trad2simp(x.z).toLowerCase() })).sort((a, b) => b.z.length - a.z.length).forEach(({ x, z }) => { for (let at = n.indexOf(z); at >= 0; at = n.indexOf(z, at + 1)) { const end = at + z.length; if (used.some(u => at < u[1] && end > u[0])) continue; if (!(/站$/.test(z) || /^(?:$|地铁|轻轨|站|[a-z]?\d{0,2}号?(?:出站|出入|出)?口|上车|下车|集合)/.test(n.slice(end)))) continue; used.push([at, end]);
      /* ตัวอักษรข้างหน้าเป็นส่วนของชื่ออื่นที่แอปไม่รู้จัก (某某新桥站 ≠ 新桥) = แค่ตัวเลือก */
      const pre = n.slice(0, at), okPre = /(?:^|[^一-龥]|[线線在到从至近于乘坐和与及区市省路街])$|地铁$|轻轨$|车站$/.test(pre) || pre.endsWith(trad2simp((CITIES[city] || {}).zh || "~")); if (!okPre) out.miss = true; add(x, okPre, "zh"); } });
    let left = n; used.sort((a, b) => b[0] - a[0]).forEach(([a, e]) => { left = left.slice(0, a) + "|" + left.slice(e).replace(/^(?:地铁|轻轨)?站?(?:[a-z]?\d{0,2}号?(?:出站|出入|出)?口)?/, ""); });
    if (/[一-龥](?:地铁|轻轨)?站|[a-z0-9]号?(?:出站|出入|出)?口/.test(left)) out.miss = true;   // พูดถึงสถานี/ทางออกที่แอปไม่รู้จัก
    return out;
  }
  if (/[ก-ฮ]/.test(t)) {   // ไทย: เทียบเสียงทั้งช่วง ไม่ใช่แค่บางส่วนของชื่อที่ยาวกว่า
    t.replace(/ทางออก(?:ที่|หมายเลข)?\s*[A-Za-z0-9]{0,3}(?![A-Za-z])/g, " ").split(/[·–—\-\s]+/).forEach(w => {
      const w0 = w.replace(/สถานีรถไฟ(?:ใต้ดิน|ฟ้า)?|รถไฟ(?:ใต้ดิน|ฟ้า)|สถานีขนส่ง(?:ผู้โดยสาร)?|สถานีรถ(?:บัส|โดยสาร|ประจำทาง)|สถานี|เมโทร|^ถนน/g, ""), q = thaiKey(w0), raw = thaiRaw(w0), said = w0 !== w; if (q.length < 4) { if (said && q.length) out.miss = true; return; }
      /* แน่ใจ = เสียงตรงทั้งชื่อ และชื่อที่ไม่ได้พูดถึงมีแค่ 路/街/站 (เฉาหยางลู่ ≠ 朝阳公园) · สะกดเพี้ยน = แค่ตัวเลือก */
      const full = x => (x.k.th === q && thaiSame(raw, x.k.c) && (/^(?:|路|街|站|地铁站)$/.test(x.k.tail) || x.bus)) || (!!x.k.th2 && x.k.th2 === q && thaiSame(raw, x.k.c2));
      const l = ix.filter(x => x.k && x.k.th.length >= 4), sure = l.filter(full); if (sure.length) { sure.forEach(x => add(x, true, "th")); return; }
      const near = l.map(x => ({ s: x, q: Math.max(stnNear(x.k.th, q), x.k.th2 ? stnNear(x.k.th2, q) : 0) })).filter(x => x.q > 0), top = Math.max(0, ...near.map(x => x.q));
      near.filter(x => x.q === top).slice(0, 4).forEach(x => add(x.s, false, "th")); if (said && !near.length) out.miss = true;
    });
    if (out.length) return out;
  }
  if (/[a-z]{4}/i.test(t)) {   // อังกฤษ: ต้องตรงทั้งชื่อ · ตรงแค่บางส่วน = แค่ตัวเลือก
    const k = stnTokens(t, city), key = k.join(" "); if (!k.length) return out;
    ix.forEach(x => { if (x.tk === undefined) x.tk = stnTokens(x.e, city).join(" "); if (x.tk && (x.tk === key || (STN_ALIAS[x.z] || []).some(a => stnTokens(a, city).join(" ") === key))) add(x, true, "en"); });
    if (!out.length) { const core = k.filter(w => w.length >= 5 && !/^(?:busterm|railstn|north|south|east|west|road|street|avenue|square|bridge|temple|university|airport|station)$/.test(w)); if (core.length) ix.filter(x => core.every(w => x.tk.split(" ").includes(w))).slice(0, 4).forEach(x => add(x, false, "en")); }
  }
  return out;
}
/* ข้อความจุดขึ้นรถ → { list: ตัวเลือก [{ s, exit }] (มากสุด 5), hit: สถานีเดียวที่มั่นใจ หรือ null, exit } */
function stnFind(text, city) {
  const t = String(text || ""), out = { list: [], exit: "", hit: null }; if (!t || !STN_WORD.test(t)) return out;
  /* หลังลูกศร = ปลายทาง ไม่ใช่จุดขึ้นรถ */
  const seg = t.split(/[→➜]|->|=>/).filter(x => x.trim()), parts = seg.flatMap((g, gi) => g.split(STN_SPLIT).map(x => x && x.trim()).filter(Boolean).map(x => {
    const l = stnChunk(x, city), y = x.replace(/ขนส่ง|รับ-?ส่ง/g, ""), exit = stnExit(x);
    /* ช่วงที่พูดถึงสถานี/ทางออกแต่แอปไม่รู้จัก (ไม่ใช่แค่ "ทางออก A" เปล่าๆ) = ยังไม่รู้ว่าขึ้นที่ไหน ห้ามเอาสถานีอื่นในข้อความมาแทน */
    const bare = !x.replace(/ทางออก(?:ที่|หมายเลข)?\s*[A-Za-z0-9]{0,3}|\bexit\s*(?:no\.?\s*)?[A-Za-z]?\d{0,2}[A-Za-z]?\b|[A-Za-z0-9]{0,3}号?(?:出站|出入|出)?口/gi, "").replace(/\b(?:metro|subway|station|line|at|the|near|of|pick|up|meet|meeting|point|gate)\b|地铁|集合|上车|จุดนัด|จุดรับ|ขึ้นรถ|รถไฟใต้ดิน|[\d\s:：.\-–น]/gi, "");
    return { l, exit, miss: !!l.miss || (!l.length && STN_WORD.test(x) && !bare), near: /ใกล้|แถว|\bnear\b|\b(?:min(?:s|utes?)?|m|km|walk)\s+from\b|附近|旁/i.test(y), on: /ขึ้นรถ|ขึ้นที่|จุดรับ|จุดนัด|จุดขึ้น|^\s*รับ|上车|集合|接|pick.?up|board|meet/i.test(y), off: gi > 0 || /ลงรถ|ลงที่|จุดลง|ส่ง|จุดคืน|ปลายทาง|下车|送|还车|到达|终点|drop|destination|return/i.test(y) };
  }));
  /* "โรงแรม (ใกล้สถานี X)" / "ไม่ใช่สถานี X" = จุดขึ้นรถไม่ใช่สถานีนั้น */
  const miss = parts.some(p => p.miss && !p.off) || /ไม่ใช่|不在|不是|\bnot\b/i.test(t) || (parts.some(p => p.near && p.l.length) && !parts.some(p => !p.near && !p.off && p.l.length));
  let f = parts.filter(p => !p.off).flatMap(p => p.l.map(x => Object.assign({ exit: p.exit, on: p.on, many: p.l.length > 1 }, x)));
  if (!f.length) return out;
  if (f.some(x => x.on) && f.some(x => !x.on)) f = f.filter(x => x.on);
  const seen = []; f.forEach(x => { const y = seen.find(z => z.s === x.s || (z.s.z === x.s.z && km(z.s.ll, x.s.ll) < .4)); if (!y) seen.push(x); else { if (!y.exit) y.exit = x.exit; y.sure = y.sure || x.sure; } });
  const exits = [...new Set(parts.map(p => p.exit).filter(Boolean))], only = exits.length === 1 ? exits[0] : "";
  const twin = (a, b) => a !== b && km(a.ll, b.ll) > .4 && (!!a.k && !!b.k && a.k.py === b.k.py);   // ชื่อพ้อง 茶店子 / 茶店子客运站 (ห่างกัน 2 กม.)
  const bare = x => String(x.tk || "").split(" ").filter(w => !/^(?:busterm|railstn)$/.test(w)).join(" "), ix = stnIndex(city);
  let pick = null;
  const zh = seen.filter(x => x.how === "zh"), rest = seen.filter(x => x.how !== "zh");
  if (zh.length) { if (zh.length === 1 && rest.every(x => twin(x.s, zh[0].s) || !x.sure)) pick = zh[0]; }   // มีชื่อจีนกำกับ = ยึดชื่อจีน เว้นแต่ข้อความส่วนอื่นพูดถึงสถานีอื่นด้วย
  else if (seen.every(x => x.sure)) {
    /* ใบจองบอกว่าสถานีขนส่ง = อันที่เป็นสถานีขนส่ง · ไม่บอกแต่มีชื่อพ้อง หรือบอกแต่สถานีที่เจอไม่ใช่สถานีขนส่ง = ไม่เดา ให้ผู้ใช้เลือก */
    const tw = ix.filter(s => !seen.some(x => x.s === s) && seen.some(x => x.how === "en" ? x.s.tk !== s.tk && bare(x.s) === bare(s) && km(x.s.ll, s.ll) > .4 : twin(x.s, s)));
    tw.forEach(s => seen.push({ s, sure: true, exit: "", how: "tw" }));
    const same = seen.every(x => x === seen[0] || twin(x.s, seen[0].s) || bare(x.s) === bare(seen[0].s) && !!bare(x.s)), bus = seen.filter(x => x.s.bus);
    if (STN_BUS.test(t)) { if (same && bus.length === 1) pick = bus[0]; } else if (seen.length === 1) pick = seen[0];
  }
  /* ทางออก: ผูกกับสถานีในช่วงข้อความเดียวกัน · ทั้งข้อความมีทางออกเดียวและพูดถึงที่เดียว (รวมชื่อพ้อง) = ของที่นั่น */
  const fam = seen.every(x => x === seen[0] || twin(x.s, seen[0].s) || x.how === "tw");
  seen.forEach(x => { if (fam || x === pick && seen.filter(y => y.sure && y !== x && !twin(y.s, x.s)).length === 0) x.exit = x.exit || only; else if (x.many) x.exit = ""; });
  if (miss) pick = null;
  if (pick) { out.hit = pick.s; out.exit = pick.exit || ""; seen.sort((a, b) => (b === pick) - (a === pick)); }
  out.list = seen.slice(0, 5).map(x => ({ s: x.s, exit: x.exit || "" }));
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
const stnOld = p => { const f = pinKind(p) ? p.llAuto[4] : p.llFor; return f !== undefined && f !== p.zh; };
const stnWant = p => stnCard(p) && (stnOld(p) || (!p.ll && !p.noPin));
/* ปักจุดขึ้นรถในเครื่องทันที → จำนวนที่ปัก */
async function stnRun(tid) {
  let mark = 0; S.days.forEach(d => d.points.forEach(p => { if (stnCard(p) && (p.ll || p.noPin) && !pinKind(p) && p.llFor === undefined) { p.llFor = p.zh; mark++; } })); if (mark) save();   // หมุดที่ปักไว้ก่อนหน้านี้: จำจุดขึ้นรถปัจจุบันไว้เทียบ
  const l = []; S.days.forEach((d, di) => d.points.forEach(p => { if (stnWant(p)) l.push({ p, city: dayCity(di) }); })); if (!l.length) return 0;
  const foods = {}; for (const c of new Set(l.map(x => x.city))) if (pinCity(c)) foods[c] = await pinData(c);
  return pinWhenIdle(() => {
    const t = pinTrip(); if (!t || t.id !== tid) return 0; let n = 0, ch = 0;
    S.days.forEach((d, di) => d.points.forEach(p => {
      if (!stnWant(p)) return; const r = stnPin(p, dayCity(di), foods[dayCity(di)]);
      delete p.noPin; delete p.llFor;
      if (r) { p.ll = r.ll.slice(); p.llAuto = [r.ll[0], r.ll[1], r.by, r.at || "", p.zh]; n++; } else if (p.ll) { delete p.ll; delete p.llAuto; ch++; }   // จุดขึ้นรถเปลี่ยนแล้วหาที่ใหม่ไม่เจอ = เอาหมุดเก่าออก ไม่ให้พาไปผิดที่
    }));
    if (n || ch) pinRedraw(); return n;
  });
}
/* การ์ดจากใบจองที่ยังไม่มีหมุด → หมุด (ในเครื่องเท่านั้น) */
function stnPin(p, city, food) {
  /* ตั๋วรถไฟ "北京南站" = สถานีรถไฟ ไม่ใช่สถานีใต้ดินชื่อเดียวกัน: ให้ค้นด้วยชื่อสถานีรถไฟ */
  const rail = /^🚆/.test(p.name || "") && /^[一-龥]{2,8}$/.test(p.zh || ""), rz = rail ? p.zh.replace(/站$/, "") + "站" : "";
  const r = stnFind(rz || p.zh, city); if (r.hit) return { ll: pinRound(r.hit.ll), by: "stn", at: rz || stnLabel(r.hit, r.exit) };
  if (r.list.length) return null;
  /* ช่องจุดรับเป็นแค่ชื่อเมือง แต่ชื่อแพ็กเกจ/โน้ตในใบจองบอกทางออกสถานีไว้ (อ่านจากใบในเครื่อง) · เจอหลายสถานี = ไม่เดา */
  if (p.rsvPart === "a") {
    const it = rsvLoad().find(x => rpIds(p).includes(x.id)), hits = [];
    if (it && (it.type === "transfer" || it.type === "rail")) [it.title, it.note].forEach(tx => String(tx || "").split(/(?=ทางออก|\bexit\b)/i).forEach(x => { if (!/^ทางออก|^exit\b/i.test(x) && !/[A-Za-z0-9]口|出口/.test(x)) return; const h = stnFind(x.slice(0, 80), city); if (h.list.length) hits.push(h); }));
    if (hits.length && hits.every(h => h.hit && h.hit === hits[0].hit)) return { ll: pinRound(hits[0].hit.ll), by: "stn", at: stnLabel(hits[0].hit, hits[0].exit) };
    if (hits.length) return null;
  }
  /* สถานีรถไฟความเร็วสูง: "成都东" / "เฉิงตูตะวันออก" / "Chengdu East" → 成都东站 */
  const c = CITIES[city] || {}, t = String(p.zh || ""), dir = c.th && (t.includes(c.th) || (c.en || (typeof CITY_EN !== "undefined" && CITY_EN[city]) || "-").toLowerCase().split(" ").every(w => t.toLowerCase().includes(w))) && ((/ตะวันออก|\beast|dong\b/i.test(t) && "东") || (/ตะวันตก|\bwest|xi\b/i.test(t) && "西") || (/ใต้|\bsouth|nan\b/i.test(t) && "南") || (/เหนือ|\bnorth|bei\b/i.test(t) && "北"));
  let zh = dir && !/ใต้ดิน/.test(t) ? c.zh + dir + "站" : /[一-龥぀-ヿ]/.test(t) ? t : ""; if (!zh) return null;
  if (rz && !dir) zh = rz;
  const l = pinLocal(zh, city, food); return l ? { ll: l.ll, by: l.by === "known" ? "name" : l.by, at: l.at } : null;
}
