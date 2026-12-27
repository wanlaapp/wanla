/* ===== v164: ปักหมุดให้เองจากชื่อสถานที่ (ผลอ่านคลิป/รีวิว และสถานที่ที่เพิ่มด้วยชื่ออย่างเดียว) =====
   AI ส่งมาแค่ชื่อ ไม่มีพิกัด · แอปหาให้เป็นลำดับ
   1) ในเครื่อง: ที่เที่ยวแนะนำ → ที่เที่ยว OSM → ร้าน OSM → สถานีรถไฟฟ้า (ชื่อต้องตรงกันทั้งชื่อ)
   2) ในเครื่อง แบบย่าน: ชื่อหลักของที่นั้น (成都大学夜市 → 成都大学) หรือร้านที่วงเล็บสาขาเป็นชื่อนั้น = "โดยประมาณ"
   3) ออนไลน์: Photon + Nominatim (OpenStreetMap) รับเฉพาะชื่อตรงกันทั้งชื่อและอยู่ไม่ไกลจากเมืองของวันนั้น
   หาไม่เจอหรือเจอหลายที่ห่างกัน = ไม่เดา ให้ผู้ใช้แตะเลือกเอง
   p.llAuto = [lng, lat, "name"|"area", ชื่อย่าน] ใช้ได้เฉพาะเมื่อตรงกับ p.ll (ใครแก้หมุดเอง ป้ายนี้หมดผลทันที) · p.noPin = ผู้ใช้เอาหมุดออกเอง ไม่ปักซ้ำ */
const PIN_R = 1.2, PIN_FAR = 40, PIN_MISS_KEY = "cd-pin-miss-v1", PIN_MISS_MS = 7 * 864e5, PIN_RUN_MAX = 15;
/* ชื่อทั่วไปที่ซ้ำกันได้ทุกย่าน ใช้ระบุตำแหน่งไม่ได้ */
const PIN_GENERIC = /^(?:博物馆|博物院|美术馆|科技馆|图书馆|体育馆|体育场|体育中心|动物园|植物园|火车站|高铁站|地铁站|客运站|汽车站|步行街|商业街|美食街|小吃街|美食城|美食广场|购物中心|购物广场|商场|市场|夜市|早市|超市|便利店|古镇|古城|老街|大街|大剧院|剧院|中心广场|文化广场|市民广场|市民中心|市中心|公园|广场|大学|医院|酒店|宾馆|民宿|餐厅|饭店|火锅|火锅店|咖啡|咖啡馆|咖啡店|奶茶店|观景台|停车场|游客中心|入口|出口|旗舰店|总店|分店)$/;
const PIN_TAIL = /(?:夜市|早市|美食街|小吃街|美食城|美食广场|步行街|商业街|商圈|购物中心|购物广场|商场|广场|附近|周边|旁边|对面|门口|站|店)$/;
const PIN_IX = {}, PIN_STATE = new Map();   // PIN_STATE: เมือง|ชื่อ → "run" (กำลังหา)
let PIN_BUSY = false, PIN_T = 0;

const pinKey = (city, zh) => (city || "") + "|" + zh;
const pinCity = c => typeof CITIES !== "undefined" && CITIES[c] ? c : "";
/* ชื่อเดียวกันเขียนมี/ไม่มีชื่อเมืองนำหน้า (成都博物馆 = 博物馆 ใช้ไม่ได้ เพราะเหลือแต่ชื่อทั่วไป) */
function pinNames(zh, city) {
  const n = normName(zh), out = [], c = pinCity(city) ? normName(CITIES[city].zh) : ""; if (!n) return out;
  if (!PIN_GENERIC.test(n)) out.push(n);
  [c + "市", c].forEach(k => { if (c && n.startsWith(k)) { const r = n.slice(k.length); if (r.length >= 3 && !PIN_GENERIC.test(r) && !out.includes(r)) out.push(r); } });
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
    ix = PIN_IX[city] = { poi: new Map(), st: new Map(), food: null, br: new Map() };
    ((typeof POI !== "undefined" && POI[city]) || []).forEach(r => put(ix.poi, r[2], GEO.fromWgs([r[0], r[1]], co)));
    const mt = typeof METRO_DATA !== "undefined" && METRO_DATA[city]; if (mt && mt.stations) Object.values(mt.stations).forEach(s => { if (s && s.z && s.p) put(ix.st, s.z, GEO.fromWgs(s.p, co)); });
  }
  if (!ix.food && Array.isArray(food) && food.length) {
    ix.food = new Map();
    food.forEach(r => { const ll = GEO.fromWgs([r[0] / 1e5, r[1] / 1e5], co), b = pinBranch(r[2]); put(ix.food, r[2], ll); if (b) put(ix.br, b, ll); });
  }
  return ix;
}
/* คำที่บอกย่านของที่นี้: สาขาในวงเล็บ · จุดใกล้เคียงที่ AI เห็นในคลิป · ชื่อเต็ม · ชื่อที่ตัดคำท้ายอย่าง 夜市 */
function pinWords(zh, city, near) {
  const bare = String(zh || "").replace(/[(（][^()（）]*[)）]\s*$/, "").trim(), out = [], add = w => { w = String(w || "").trim(); if (w && !out.includes(w) && pinNames(w, city).length && normName(w) !== normName((CITIES[city] || {}).zh)) out.push(w); };
  add(pinBranch(zh)); String(near || "").split(/[,，、;；|/]/).slice(0, 3).forEach(add); add(bare);
  let b = bare; for (let i = 0; i < 2; i++) { const c = b.replace(PIN_TAIL, ""); if (c === b || normName(c).length < 3) break; add(b = c); }
  return out;
}
const pinRound = ll => [+(+ll[0]).toFixed(6), +(+ll[1]).toFixed(6)];   // เท่ากับที่ช่องพิกัดในฟอร์มแสดง บันทึกฟอร์มโดยไม่แตะหมุดแล้วป้ายไม่หลุด
/* หาในเครื่อง → { ll, by, at } หรือ null · by: "known" = ที่เที่ยวในแอป (แม่นเท่ากับเพิ่มจากแอปเอง) */
function pinLocal(zh, city, food, near) {
  if (!zh || !pinCity(city)) return null;
  const ix = pinIndex(city, food), sg = SUGGEST[city] || [], get = (m, z) => { for (const n of pinNames(z, city)) { const l = m && m.get(n); if (l) return l; } return null; };
  const known = z => { const ns = pinNames(z, city), s = sg.find(x => x.zh === z) || sg.find(x => pinNames(x.zh, city).some(n => ns.includes(n))); return s ? suggestLL(s) : null; };
  const out = (ll, by, at) => ll ? { ll: pinRound(ll), by, at: at || "" } : null;
  const exact = out(known(zh), "known") || out(pinOne(get(ix.poi, zh)), "name") || out(pinOne(get(ix.food, zh)), "name") || (/站$/.test(zh) ? out(pinOne(get(ix.st, zh.replace(/(?:地铁)?站$/, ""))), "name") : null);
  if (exact) return exact;
  for (const w of pinWords(zh, city, near)) {
    const ns = pinNames(w, city), pre = m => { const l = []; m.forEach((v, k) => { if (ns.some(n => n.length >= 3 && k.startsWith(n))) l.push(...v); }); return l; };
    const ll = (w !== zh && (known(w) || pinOne(get(ix.poi, w)))) || pinOne(get(ix.st, w.replace(/(?:地铁)?站$/, ""))) || pinOne(get(ix.br, w)) || pinOne(pre(ix.poi)) || pinOne(pre(ix.br));
    if (ll) return out(ll, "area", w);
  }
  return null;
}
/* หาออนไลน์ → { ll, by, at } / null (หาแล้วไม่มี) / { fail: true } (เน็ตหรือบริการล่ม ค่อยลองใหม่) */
async function pinWeb(zh, city, refs, near) {
  if (!refs.length) return null;
  const an = { ll: refs[0] }, close = x => x.ll && refs.some(r => km(r, x.ll) <= PIN_FAR); let fail = false;
  const ask = async (q, pick) => {
    for (const src of [() => photonSearch(q, an, false), () => nominatimSearch(q, an, city, false)]) {
      const l = await src(); if (l.fail) { fail = true; continue; }
      const r = pick(l.filter(close)); if (r) return r;
    }
    return null;
  };
  const same = q => { const ns = pinNames(q, city); return x => [x.zh, x.name].some(z => pinNames(z, city).some(n => ns.includes(n))); };
  const me = normName(zh), branch = x => me.length >= 4 && [x.zh, x.name].some(z => normName(z).startsWith(me) && (/店/.test(z) || pinBranch(z)));
  const full = await ask(zh, l => { const s = l.filter(same(zh)); return pinOne((s.length ? s : l.filter(branch)).map(x => x.ll)); });
  if (full) return { ll: pinRound(full), by: "name", at: "" };
  for (const w of pinWords(zh, city, near).filter(w => w !== zh).slice(0, 2)) {
    const ll = await ask(w, l => pinOne(l.filter(same(w)).map(x => x.ll)));
    if (ll) return { ll: pinRound(ll), by: "area", at: w };
  }
  return fail ? { fail: true } : null;
}

/* ---------- ปักให้สถานที่ในแผนที่ยังไม่มีหมุด ---------- */
/* เฉพาะสถานที่ชื่อจีน/ญี่ปุ่น/เกาหลีที่ผู้ใช้เพิ่มเอง · การ์ดจากใบจองไม่ค้นเอง (ชื่อในใบจองไม่ส่งออกนอกเครื่องโดยไม่ได้สั่ง) */
const pinPriv = p => !!(p.rsv || p.bkId || p.pub || p.pk);
const pinWant = p => !!p && (p.kind || "stop") === "stop" && !p.ll && !p.noPin && !pinPriv(p) && /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]{2}/.test(p.zh || "");
const pinTrip = () => { const t = typeof hasTrips === "function" && hasTrips() ? activeTrip() : null; return t && !(t.shared && t.shared.role === "viewer") ? t : null; };
/* จุดเทียบว่าอยู่แถวนี้จริง: ใจกลางเมืองของวัน + จุดที่มีหมุดแล้วของวันนั้น */
function pinRefs(day, city) {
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
    if (!pinWant(p)) return; const city = dayCity(di), k = pinKey(city, p.zh);
    if (!m.has(k)) m.set(k, { k, zh: p.zh, city, near: p.near || "", refs: pinRefs(d, city) });
  }));
  return [...m.values()];
}
const pinSet = (p, r) => { p.ll = r.ll.slice(); if (r.by === "known") delete p.llAuto; else p.llAuto = [r.ll[0], r.ll[1], r.by].concat(r.at ? [r.at] : []); };
/* ใส่หมุด: ทริปต้องยังเป็นอันเดิม และสถานที่ต้องยังไม่มีหมุด (ระหว่างค้น ผู้ใช้อาจปักเองหรือลบไปแล้ว) */
function pinApply(tid, found) {
  const t = pinTrip(); if (!t || t.id !== tid) return 0;
  let n = 0; S.days.forEach((d, di) => d.points.forEach(p => { const r = pinWant(p) && found.get(pinKey(dayCity(di), p.zh)); if (r) { pinSet(p, r); n++; } }));
  if (!n) return 0;
  save();
  if (view === "days") { const y = window.scrollY, typed = uiTyped(); renderDays(); typed(); window.scrollTo(0, y); } else if (typeof daysStale !== "undefined") daysStale = true;
  if (typeof renderHero === "function") renderHero();
  return n;
}
const pinWhenIdle = fn => new Promise(res => { const go = () => res(fn()); if (uiBusy()) uiIdle("pin", go); else go(); });
function pinKick() { clearTimeout(PIN_T); PIN_T = setTimeout(pinRun, 600); }
async function pinRun() {
  const t = pinTrip(); if (PIN_BUSY || !t) return;
  let list = pinTodo(); if (!list.length) return;
  PIN_BUSY = true; let done = 0, rough = 0;
  try {
    const foods = {}; await Promise.all([...new Set(list.map(x => x.city))].filter(pinCity).map(async c => { foods[c] = await Promise.race([loadFood(c), new Promise(r => setTimeout(() => r([]), 4000))]); }));
    const found = new Map(); list.forEach(x => { const r = pinLocal(x.zh, x.city, foods[x.city], x.near); if (r) found.set(x.k, r); });
    if (found.size) { done += await pinWhenIdle(() => pinApply(t.id, found)); found.forEach(r => { if (r.by === "area") rough++; }); }
    const miss = pinMiss(), now = Date.now();
    list = list.filter(x => !found.has(x.k) && x.refs.length && !(now - miss[x.k] < PIN_MISS_MS)).slice(0, PIN_RUN_MAX);
    if (list.length && navigator.onLine !== false) {
      list.forEach(x => PIN_STATE.set(x.k, "run")); pinPaint();
      for (const x of list) {
        const cur = pinTrip(); if (!cur || cur.id !== t.id) break;
        const r = await pinWeb(x.zh, x.city, x.refs, x.near).catch(() => ({ fail: true }));
        PIN_STATE.delete(x.k); if (r && r.fail) { PIN_STATE.clear(); break; }   // เน็ตล่ม: หยุดทั้งชุด รอบหน้าค่อยลองใหม่
        if (r) { done += await pinWhenIdle(() => pinApply(t.id, new Map([[x.k, r]]))); if (r.by === "area") rough++; } else pinMissAdd(x.k);
        pinPaint();
      }
    }
  } catch (e) { console.warn("autopin", e); }
  PIN_BUSY = false; PIN_STATE.clear(); pinPaint();
  if (done) toast(rough ? tl(`ปักหมุดให้แล้ว ${done} ที่ (โดยประมาณ ${rough} ที่)`) : tl(`ปักหมุดให้แล้ว ${done} ที่`));
}
window.addEventListener("online", () => pinKick());

/* ---------- บนการ์ด ---------- */
const pinMissText = k => PIN_STATE.has(k) ? "⏳ กำลังหาตำแหน่งให้…" : "⚠ ยังไม่มีตำแหน่ง จึงไม่ขึ้นแผนที่ · แตะเพื่อปักหมุด";
const pinPaint = () => document.querySelectorAll("[data-pink]").forEach(e => { const s = pinMissText(e.dataset.pink); if (e.dataset.pint !== s) { e.dataset.pint = s; e.textContent = tl(s); } });
function pinNoteHTML(p, i, open) {
  const kd = pinKind(p); if (p.ll && !kd) return "";
  if (!p.ll) { const k = pinKey(dayCity(cur), p.zh), s = pinMissText(k); return `<button type="button" class="pt-note noll pin-note" data-pin="${i}" data-pink="${esc(k)}" data-pint="${esc(s)}">${s}</button>`; }
  if (kd === "area") return `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 <span>หมุดโดยประมาณ แถว</span> ${esc(p.llAuto[3] || p.zh)} · <span>แตะเพื่อตรวจ</span></button>`;
  return open ? `<button type="button" class="pt-note pin-note" data-pin="${i}">📍 <span>แอปปักให้จากชื่อ</span> · <span>แตะเพื่อตรวจ</span></button>` : "";
}
/* หน้าต่างหมุด: ยืนยัน / เลือกจากผลค้น / แตะแผนที่ / วางพิกัด / เอาออก */
let PIN_SEQ = 0, PIN_DLG = null;
function pinDialog(i) {
  const day = S.days[cur], p = day && day.points[i]; if (!p) return;
  if (pinPriv(p)) return placeForm(i);
  const kd = pinKind(p), city = dayCity(cur), refs = pinRefs(day, city), my = ++PIN_SEQ, nav = navName(placeCountry(p)), dl = $("#dlg");
  const canPick = !!BM.get("day") && !!document.getElementById("v-days").querySelector(".bmap");
  dlg(`<h3 style="margin-top:0">📍 ตำแหน่งบนแผนที่</h3><p style="margin:0 0 10px;font-size:15px"><b>${esc(String(p.name).split(" · ")[0])}</b>${p.zh !== String(p.name).split(" · ")[0] ? ` <span class="mut">${esc(p.zh)}</span>` : ""}</p>
    ${kd ? `<p class="mut" style="margin:0 0 8px;font-size:15px">${kd === "area" ? (near => near === p.zh ? `<span>ปักตามสถานีหรือร้านที่มีชื่อนี้ อาจห่างจากที่จริงได้ราว 1 กม.</span>` : `<span>ไม่เจอชื่อนี้ในแผนที่ จึงปักไว้แถว</span> ${esc(near)} <span>อาจห่างจากที่จริงได้ราว 1 กม.</span>`)(p.llAuto[3] || p.zh) : "ปักจากชื่อที่ตรงกันในแผนที่ OpenStreetMap"} <span>ระหว่างนี้ปุ่ม “พาไปเลย” ยังค้นจากชื่อ ไม่ใช้หมุดนี้</span></p>
    <div class="pin-acts two"><button class="btn primary" type="button" data-pinok="1" style="--c:var(--accent)">✓ หมุดถูกแล้ว</button><a class="btn" href="${esc(markerUrl(p.ll, p.zh))}" target="_blank" rel="noopener">ดูหมุดใน ${nav}</a><button class="btn" type="button" data-pinoff="1">เอาหมุดออก</button></div>` : ""}
    <div id="pin-res" role="status"><p class="mut" style="margin:6px 2px">⏳ กำลังหาตัวเลือก…</p></div>
    <div class="pin-acts">${canPick ? `<button class="btn" type="button" data-pinmap="1">🗺️ แตะปักบนแผนที่เอง</button>` : ""}<a class="btn" href="${esc(amapNear(p.zh, refs[0] || null))}" target="_blank" rel="noopener">🔎 ดูใน ${nav} ว่าอยู่ตรงไหน</a><button class="btn" type="button" data-pinform="1">✏️ แก้ชื่อ / วางพิกัด</button></div>`);
  const put = ll => { p.ll = pinRound(ll); delete p.llAuto; delete p.noPin; delete p.link; save(); dl.close(); const y = window.scrollY; renderDays(); renderHero(); window.scrollTo(0, y); toast("ปักหมุดแล้ว"); };
  PIN_DLG = { i, p, put, list: [] };
  const draw = (l, fail) => {
    const box = document.getElementById("pin-res"); if (!box || my !== PIN_SEQ) return; PIN_DLG.list = l;
    box.innerHTML = !l.length && kd ? "" : l.length ? `<div class="sg-list">${l.map((x, n) => `<div class="sg-row"><div class="sg-b"><b>${esc(x.name)}</b>${x.zh && x.zh !== x.name ? `<span class="sg-z">${esc(x.zh)}</span>` : ""}<span class="sg-d">${esc([x.sub, x.d != null && pinCity(city) ? "ห่างใจกลางเมือง " + fmtKm(x.d) : ""].filter(Boolean).join(" · "))}</span></div><div class="acts"><a class="btn sm" href="${esc(markerUrl(x.ll, x.zh || p.zh))}" target="_blank" rel="noopener">ดูหมุด</a><button class="btn sm" type="button" data-pinuse="${n}">ใช้จุดนี้</button></div></div>`).join("")}</div>`
      : `<p class="mut" style="margin:6px 2px;font-size:15px">${fail ? "ค้นออนไลน์ไม่ได้ชั่วคราว ลองใหม่ หรือปักเองด้านล่าง" : "แผนที่ OpenStreetMap ยังไม่มีที่นี่ (ร้านเล็กหรือเพิ่งเปิดมักไม่มี) ปักเองด้านล่างได้"}</p>`;
  };
  (async () => {
    const an = { ll: refs[0] || null }, out = [], add = x => { if (!x || !x.ll || (refs.length && !refs.some(r => km(r, x.ll) <= WEB_FAR_KM)) || out.some(y => km(y.ll, x.ll) < .05)) return; out.push(Object.assign({}, x, { d: refs[0] ? km(refs[0], x.ll) : null })); };
    const loc = pinLocal(p.zh, city, pinCity(city) ? await loadFood(city) : [], p.near); if (loc && !p.ll) add({ name: loc.at || p.name, zh: loc.at || p.zh, sub: loc.by === "area" ? "ย่านใกล้เคียง (โดยประมาณ)" : "", ll: loc.ll });
    if (out.length) draw(out);
    const words = [p.zh].concat(pinWords(p.zh, city, p.near).filter(w => w !== p.zh).slice(0, 1)); let fail = navigator.onLine === false;
    if (!fail) for (const w of words) { const [a, b] = await Promise.all([photonSearch(w, an, false), nominatimSearch(w, an, city, false)]); if (my !== PIN_SEQ) return; fail = !!(a.fail && b.fail); [...a, ...b].forEach(add); if (out.length >= 4) break; }
    draw(out.slice(0, 6), fail);
  })().catch(() => draw([], true));
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-pin],[data-pinuse],[data-pinok],[data-pinoff],[data-pinmap],[data-pinform]"); if (!b) return;
  if (b.dataset.pin !== undefined) return pinDialog(+b.dataset.pin);
  const g = PIN_DLG, dl = $("#dlg"); if (!g || !document.getElementById("pin-res")) return;
  if (b.dataset.pinuse !== undefined) { const x = g.list[+b.dataset.pinuse]; return x && g.put(x.ll); }
  if (b.dataset.pinok) return g.put(g.p.ll);
  if (b.dataset.pinform) return placeForm(g.i);
  if (b.dataset.pinoff) { delete g.p.ll; delete g.p.llAuto; g.p.noPin = 1; save(); dl.close(); const y = window.scrollY; renderDays(); renderHero(); window.scrollTo(0, y); return toast("เอาหมุดออกแล้ว แอปจะไม่ปักให้เองอีก"); }
  dl.close(); $("#pickbar").classList.remove("hide"); BM.get("day").el.scrollIntoView({ block: "center", behavior: "smooth" });
  pickCb = ll => { pickCb = null; $("#pickbar").classList.add("hide"); g.put(ll); };
});
