/* ===== v164: ใบจองรถ/รถบัส → ปักจุดขึ้นรถให้เอง =====
   ใบจองมักบอกจุดขึ้นรถเป็น "ทางออก X สถานีรถไฟใต้ดิน ..." ทั้งไทย (ถอดเสียง) จีน และอังกฤษ → หาสถานีในข้อมูลรถไฟฟ้าของแอป
   ทำในเครื่องทั้งหมด ข้อความในใบจองไม่ถูกส่งออกไปค้นที่ไหน · ข้อมูลมีตำแหน่งสถานี ไม่มีตำแหน่งทางออก จึงบอกผู้ใช้ตรงๆ ว่าหมุดอยู่กลางสถานี */
/* พินอิน → เสียงแบบเดียวกับ thaiKey (search.js) เพื่อเทียบกับคำถอดเสียงไทยที่สะกดได้หลายแบบ */
const PY_INI = { zh: "จ", ch: "ฉ", sh: "ฉ", b: "พ", p: "พ", m: "ม", f: "ฟ", d: "ต", t: "ต", n: "น", l: "ล", g: "ก", k: "ก", h: "ฮ", j: "จ", q: "ฉ", x: "ฉ", r: "ล", z: "จ", c: "ฉ", s: "ฉ", y: "ย", w: "ว", "": "อ" };
const PY_FIN = { a: "_", ai: "_ย", ei: "เ_ย", ao: "เ_", ou: "อ_ว", an: "_น", en: "เ_ิน", ang: "_ง", eng: "เ_ิง", ong: "_ง", i: "_ิ", ia: "เ_ิย", ie: "เ_ิย", iao: "เ_ิยว", iu: "_ิว", ian: "เ_ิยน", in: "_ิน", iang: "เ_ิยง", ing: "_ิง", iong: "_ง", u: "_ุ", ua: "_ว", uo: "_ว", uai: "_วย", ui: "_ุย", uan: "_วน", un: "_ุน", uang: "_วง", ue: "เ_วิย", o: "อ_", e: "เ_อ", er: "เอล" };
const PY_RE = /(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(iang|iong|uang|ang|eng|ing|ong|ian|iao|uai|uan|ai|ei|ao|ou|an|en|er|in|un|ia|ie|iu|ua|ui|ue|uo|a|o|e|i|u)/y;
/* ส่วนพินอินของชื่ออังกฤษของสถานี ("Chunxi Road" → chunxi) */
const PY_WORDS = /\b(?:road|street|avenue|station|stop|bus|coach|passenger|transport|terminal|railway|train|square|plaza|bridge|park|north|south|east|west|middle|gate|university|college|hospital|airport|temple|international|center|centre|city|new|district|lake|river|hall|of|the|exhibition|sports|stadium|museum|high|tech|zone|metro|subway|alleys?|lanes?|monastery|garden|village|mountain|palace|market|tower|interchange|overpass|tomb|town|community|industrial|logistics|government|people|peoples)\b/gi;
function pyKeys(e, z) {
  const s = String(e || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, "").replace(PY_WORDS, " ").replace(/[^a-z]/g, ""); if (s.length < 4) return null;
  const r = pyTh(s); if (!r) return null;
  /* คำท้ายที่ชื่ออังกฤษแปลความหมาย (South Road) แต่คนไทยถอดเสียง (หนานลู่) */
  const tail = [...String(z || "").slice(r.n)].map(c => PY_TAIL[c]), long = tail.length && tail.every(Boolean) ? pyTh(tail.join("")) : null;
  return { py: s, th: r.k, th2: long ? r.k + long.k : "" };
}
const PY_TAIL = { 南: "nan", 北: "bei", 东: "dong", 西: "xi", 中: "zhong", 路: "lu", 街: "jie", 大: "da", 道: "dao", 寺: "si", 庙: "miao", 院: "yuan", 宫: "gong", 广: "guang", 场: "chang", 公: "gong", 园: "yuan", 桥: "qiao", 学: "xue", 门: "men", 山: "shan", 湖: "hu", 河: "he", 江: "jiang", 站: "zhan", 城: "cheng", 村: "cun", 镇: "zhen", 口: "kou", 坝: "ba" };
function pyTh(s) {
  let i = 0, k = "", syl = 0; while (i < s.length) {
    PY_RE.lastIndex = i; const m = PY_RE.exec(s); if (!m) return null; let ini = m[1] || "", fin = m[2]; i = PY_RE.lastIndex;
    /* xinan = xi-nan: พยัญชนะท้าย n/g ที่ตามด้วยสระเป็นของพยางค์ถัดไป */
    if (i < s.length && /[aeiou]/.test(s[i]) && /[ng]$/.test(fin) && PY_FIN[fin.slice(0, -1)] !== undefined) { fin = fin.slice(0, -1); i--; }
    let f = PY_FIN[fin]; if (f === undefined) return null;
    if (fin === "i" && /^(?:zh|ch|sh|r|z|c|s)$/.test(ini)) f = "_ิอ"; if (ini === "y" && fin[0] === "i") ini = ""; if (ini === "w" && fin === "u") ini = "";
    if (ini === "y" && fin === "an") f = "เ_ิยน", ini = "";
    k += f.replace("_", PY_INI[ini]); syl++;
  }
  return { k, n: syl };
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
/* ข้อความจุดขึ้นรถ → { list: สถานีที่ตรง (มากสุด 4), exit, hit: สถานีเดียวที่มั่นใจ หรือ null } */
function stnFind(text, city) {
  const t = String(text || ""), out = { list: [], exit: stnExit(t), hit: null }; if (!t || !STN_WORD.test(t)) return out;
  const ix = stnIndex(city); let l = [], full = /[一-龥]/.test(t);
  if (full) {   // จีน: ชื่อสถานีต้องตามด้วย 地铁/站/ทางออก หรือจบข้อความ (莲花南路店 ไม่ใช่สถานี 莲花)
    const n = trad2simp(t).toLowerCase().replace(/\s+/g, "");
    l = ix.map(x => { const z = trad2simp(x.z).toLowerCase(); let at = n.indexOf(z), ok = false; while (at >= 0 && !ok) { ok = /站$/.test(z) || /^(?:$|地铁|轻轨|站|[(（,，;；·|]|[a-z]?\d{0,2}号?(?:出站|出入|出)?口)/.test(n.slice(at + z.length)); at = n.indexOf(z, at + 1); } return { s: x, q: ok ? z.length : 0 }; }).filter(x => x.q >= 2);
    const top = Math.max(0, ...l.map(x => x.q)); l = l.filter(x => x.q === top);
  }
  if (!l.length && /[ก-ฮ]/.test(t)) {   // ไทย: เทียบเสียงทั้งช่วงข้อความ ไม่ใช่แค่บางส่วนของชื่อที่ยาวกว่า
    full = false; const seg = t.replace(/ทางออก(?:ที่|หมายเลข)?\s*[A-Za-z0-9]{0,3}(?![A-Za-z])/g, " ").split(/[|,，、()（）\/·–—\-\s]+/)
      .map(x => thaiKey(x.replace(/สถานีรถไฟ(?:ใต้ดิน|ฟ้า)?|รถไฟ(?:ใต้ดิน|ฟ้า)|สถานีขนส่ง(?:ผู้โดยสาร)?|สถานีรถ(?:บัส|โดยสาร|ประจำทาง)|สถานี|เมโทร|^ถนน/g, ""))).filter(x => x.length >= 4);
    l = ix.map(x => ({ s: x, q: x.k && x.k.th.length >= 4 ? Math.max(0, ...seg.map(q => Math.max(stnNear(x.k.th, q), x.k.th2 ? stnNear(x.k.th2, q) : 0))) : 0 })).filter(x => x.q > 0);
  }
  if (!l.length && /[a-z]{4}/i.test(t)) { const raw = t.toLowerCase().replace(/[^a-z]/g, ""); l = ix.map(s => ({ s, q: s.e.toLowerCase().replace(/\b(?:metro |subway )?station\b/g, "").replace(/[^a-z]/g, "") })).filter(x => x.q.length >= 7 && raw.includes(x.q)).map(x => ({ s: x.s, q: x.q.length })); full = full || l.length > 0; }
  if (!l.length && /[a-z]{4}/i.test(t)) { const n = t.toLowerCase().replace(PY_WORDS, " ").replace(/[^a-z]/g, ""); l = ix.filter(s => s.k && s.k.py.length >= 5 && n.includes(s.k.py)).map(s => ({ s, q: s.k.py.length })); }
  if (!l.length) return out;
  const sure = full || l.some(x => Number.isInteger(x.q)) || l.some(x => x.q > 7);   // สะกดเพี้ยนในชื่อสั้น = แค่ตัวเลือก ไม่ปักเอง
  const top = Math.max(...l.map(x => x.q)); let best = l.filter(x => x.q >= top - .5).map(x => x.s);
  out.list = [...best, ...l.map(x => x.s).filter(s => !best.includes(s))].slice(0, 4);
  /* ชื่อพ้องกัน เช่น 茶店子 กับ 茶店子客运站 (ห่างกัน 2 กม.): ใบจองบอกว่าสถานีขนส่ง = เลือกอันนั้น ไม่บอก = ไม่เดา ให้ผู้ใช้เลือก */
  if (best.length > 1) { const b = best.filter(s => s.bus === STN_BUS.test(t)); if (STN_BUS.test(t) && b.length) best = b; }
  if (!sure) return out;
  if (full || best.length > 1) { const ok = best.every(s => km(s.ll, best[0].ll) < .4); out.hit = ok ? best[0] : null; } else out.hit = best[0];
  /* ใบจองไม่ได้เขียนคำว่าขนส่ง แต่มีสถานีขนส่งชื่อเดียวกันอยู่ไกลออกไป = ยังไม่แน่ */
  if (out.hit && !full) { const tw = ix.filter(s => s !== out.hit && s.k && out.hit.k && s.k.py === out.hit.k.py && km(s.ll, out.hit.ll) > .4); if (tw.length) { tw.forEach(s => { if (!out.list.includes(s)) out.list.push(s); }); if (!(STN_BUS.test(t) && out.hit.bus)) out.hit = null; } }
  return out;
}
/* คะแนนความเหมือนของเสียง: ตรงทั้งชื่อ = ความยาว · เพี้ยน 1–2 เสียงในชื่อยาว = หักคะแนน · ไม่พอ = 0 (เคยเทียบแค่บางช่วง 宽窄巷子 เลยไปโดน 沈阳路) */
function stnNear(k, q0) {
  let best = 0;
  for (const q of [q0, q0.replace(/ลุ$/, "")]) {   // "ชุนซีลู่" = Chunxi + ถนน
    if (q === k) { best = Math.max(best, k.length + 1); continue; }
    const lim = k.length >= 12 ? 2 : k.length >= 7 ? 1 : 0; if (!lim || Math.abs(q.length - k.length) > lim) continue;
    let row = [...Array(q.length + 1).keys()]; for (let i = 1; i <= k.length; i++) { const n = [i]; for (let j = 1; j <= q.length; j++) n[j] = Math.min(n[j - 1] + 1, row[j] + 1, row[j - 1] + (k[i - 1] === q[j - 1] ? 0 : 1)); row = n; }
    const d = row[q.length]; if (d <= lim) best = Math.max(best, k.length + 1 - d * 2.5);
  }
  return best;
}
const stnLabel = (s, exit) => s.z + "地铁站" + (exit ? exit + "口" : "");
/* การ์ดจากใบจอง (รถ รถไฟ ตั๋ว) ที่ยังไม่มีหมุด หรือจุดขึ้นรถบนใบเพิ่งเปลี่ยน */
const stnWant = p => !!p && !!p.rsvPart && !!p.rsv && (p.kind || "stop") === "stop" && !p.noPin && !!p.zh && p.zh !== p.pub && (!p.ll || !!pinKind(p) && p.llAuto[4] !== undefined && p.llAuto[4] !== p.zh);
/* ปักจุดขึ้นรถในเครื่องทันที → จำนวนที่ปัก */
async function stnRun(tid) {
  const l = []; S.days.forEach((d, di) => d.points.forEach(p => { if (stnWant(p)) l.push({ p, city: dayCity(di) }); })); if (!l.length) return 0;
  const foods = {}; for (const c of new Set(l.map(x => x.city))) if (pinCity(c)) foods[c] = await pinData(c);
  return pinWhenIdle(() => {
    const t = pinTrip(); if (!t || t.id !== tid) return 0; let n = 0, ch = 0;
    S.days.forEach((d, di) => d.points.forEach(p => {
      if (!stnWant(p)) return; const r = stnPin(p, dayCity(di), foods[dayCity(di)]);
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
    if (it && (it.type === "transfer" || it.type === "rail")) [it.title, it.note].forEach(tx => String(tx || "").split(/(?=ทางออก|\bexit\b)/i).forEach(x => { if (!/^ทางออก|^exit\b/i.test(x) && !/[A-Za-z0-9]口|出口/.test(x)) return; const h = stnFind(x.slice(0, 80), city); if (h.hit || h.list.length) hits.push(h); }));
    if (hits.length && hits.every(h => h.hit && h.hit === hits[0].hit)) return { ll: pinRound(hits[0].hit.ll), by: "stn", at: stnLabel(hits[0].hit, hits[0].exit) };
    if (hits.length) return null;
  }
  /* สถานีรถไฟความเร็วสูง: "成都东" / "เฉิงตูตะวันออก" / "Chengdu East" → 成都东站 */
  const c = CITIES[city] || {}, t = String(p.zh || ""), dir = c.th && (t.includes(c.th) || (c.en || (typeof CITY_EN !== "undefined" && CITY_EN[city]) || "-").toLowerCase().split(" ").every(w => t.toLowerCase().includes(w))) && ((/ตะวันออก|\beast|dong\b/i.test(t) && "东") || (/ตะวันตก|\bwest|xi\b/i.test(t) && "西") || (/ใต้|\bsouth|nan\b/i.test(t) && "南") || (/เหนือ|\bnorth|bei\b/i.test(t) && "北"));
  let zh = dir && !/ใต้ดิน/.test(t) ? c.zh + dir + "站" : /[一-龥぀-ヿ]/.test(t) ? t : ""; if (!zh) return null;
  if (rz && !dir) zh = rz;
  const l = pinLocal(zh, city, food); return l ? { ll: l.ll, by: l.by === "known" ? "name" : l.by, at: l.at } : null;
}
