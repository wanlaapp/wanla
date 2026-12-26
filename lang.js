/* ===== ภาษาของแอป: ไทย / English =====
   โค้ดทั้งแอปเขียนข้อความเป็นภาษาไทย เมื่อเลือก English ตัวแปลนี้แปลข้อความที่ขึ้นบนหน้าจอ (ข้อความ + placeholder/title/aria-label)
   ด้วยพจนานุกรมใน lang-en*.js ทันทีที่ข้อความถูกสร้าง ข้อความที่ไม่มีในพจนานุกรมจะแสดงเป็นภาษาไทยตามเดิม (ไม่พัง)
   - ภาษาไทย: ตัวแปลไม่ทำงานเลย (ไม่มีผลต่อความเร็ว)
   - เปลี่ยนภาษา = บันทึกค่าแล้วโหลดหน้าใหม่ (วาดหน้าด้วยภาษาใหม่ตั้งแต่ต้น ไม่ต้องจำข้อความเดิมไว้กู้คืน)
   รูปแบบพจนานุกรม (LANG_EN):  "ข้อความไทย": "English"
     {n} = ตัวเลข (ใช้ใน key และ value ตามลำดับ หรือ {1} {2} ระบุลำดับเอง)   {*} = ข้อความอะไรก็ได้ (ใช้ใน key เท่านั้น)
   LANG_EN_FRAG = ชิ้นคำสั้นๆ (เดือน วันในสัปดาห์ หน่วย) ใช้เมื่อทั้งข้อความประกอบจากชิ้นคำเหล่านี้ได้ครบ
   LANG_EN_ZH = { "中文名": ["English name", "English description"] } ชื่อและคำอธิบายของสถานที่ในแอป (จับคู่กับข้อความไทยผ่านข้อมูล SUGGEST)
   ดูข้อความไทยที่ยังไม่ได้แปลบนหน้าจอ: i18nMiss() ในคอนโซล */
const LANG_KEY = "cd-lang-v1";
const LANGS = { th: "ไทย", en: "English" };
const langChosen = () => { try { return !!localStorage.getItem(LANG_KEY); } catch (e) { return true; } };
let LANG = "th";
try { const v = localStorage.getItem(LANG_KEY); if (v && LANGS[v]) LANG = v; } catch (e) { }
function setLang(l) {
  if (!LANGS[l]) return;
  const same = l === LANG;
  try { localStorage.setItem(LANG_KEY, l); } catch (e) { }
  if (!same) { try { sessionStorage.setItem("cd-lang-back", "1"); } catch (e) { } window.__cdReloading = true; location.reload(); }
}

const LT = (function () {
  const TH = /[฀-๿]/, NUM = /\d+(?:[.,:]\d+)*/g;
  const dict = typeof LANG_EN !== "undefined" ? LANG_EN : {}, frag = typeof LANG_EN_FRAG !== "undefined" ? LANG_EN_FRAG : {};
  const exact = new Map(), pats = [], cache = new Map(), miss = new Map(); let dirty = false;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function add(k, v) {
    let strict = false; if (k[0] === "!") { strict = true; k = k.slice(1); }   // "!" นำหน้า = ใช้เมื่อข้อความที่แทรกแปลได้ครบเท่านั้น (กันไทยปนอังกฤษ)
    if (k.includes("{*}")) { pats.push([new RegExp("^" + k.split(/(\{\*\}|\{n\})/).map(p => p === "{*}" ? "(.+?)" : p === "{n}" ? "(\\d+(?:[.,:]\\d+)*)" : esc(p)).join("") + "$"), v, k.length, strict]); dirty = true; }
    else exact.set(k, v);
  }
  const fill = (tpl, caps) => { let i = 0; return tpl.replace(/\{(\d+|n)\}/g, (m, x) => x === "n" ? (caps[i++] ?? "") : (caps[+x - 1] ?? "")); };
  const fragKeys = Object.keys(frag).sort((a, b) => b.length - a.length);
  /* ข้อความทั้งก้อนประกอบจากชิ้นคำได้ครบไหม (ไม่ครบ = ไม่แปล เพื่อไม่ให้ไทยปนอังกฤษครึ่งๆ) */
  function cover(t) {
    let i = 0, out = "", prev = false;
    while (i < t.length) {
      if (!TH.test(t[i])) { out += t[i]; i++; prev = false; continue; }
      let hit = null; for (const k of fragKeys) if (t.startsWith(k, i)) { hit = k; break; }
      if (!hit) return null;
      out += (prev ? " " : "") + frag[hit]; i += hit.length; prev = true;
    }
    return out;
  }
  function one(t) {
    if (cache.has(t)) return cache.get(t);
    let out = exact.get(t);
    const caps = [], k = t.replace(NUM, m => { caps.push(m); return "{n}"; });
    if (out == null && exact.has(k)) out = fill(exact.get(k), caps);
    if (dirty) { pats.sort((a, b) => b[2] - a[2]); dirty = false; }   // รูปแบบที่เจาะจงกว่า (ยาวกว่า) ลองก่อน
    if (out == null) for (const [re, tpl, , strict] of pats) {
      const m = re.exec(t); if (!m) continue;
      const caps = m.slice(1).map(x => TH.test(x) ? tr(x) : x);
      if (strict && caps.some(x => TH.test(x))) continue;
      out = fill(tpl, caps); break;
    }
    if (out == null && t.includes(" · ")) {
      const parts = t.split(" · "), r = parts.map(p => { const x = tr(p); return x !== p && /^[a-z]/.test(x) ? x[0].toUpperCase() + x.slice(1) : x; });   // v127: ตัวพิมพ์เล็กใหญ่ให้เหมือนกันทุกส่วน (Hotpot · Mala)
      if (r.some((x, i) => x !== parts[i])) out = r.join(" · ");
    }
    if (out == null && t.includes(" / ")) {   // v115: ชื่อหลายชื่อคั่นด้วย " / " เช่น ชื่อสนามบินในแถบสนามบินขามา (แปลทุกชิ้นได้ครบเท่านั้น)
      const parts = t.split(" / "), r = parts.map(p => tr(p));
      if (r.every((x, i) => x !== parts[i] || !TH.test(parts[i]))) out = r.join(" / ");
    }
    if (out == null && t.includes(", ")) {   // รายการคั่นด้วยจุลภาค เช่น "อาหารจีน, หม้อไฟ"
      const parts = t.split(", "), r = parts.map(p => tr(p));
      if (r.every((x, i) => x !== parts[i] || !TH.test(parts[i]))) out = r.join(", ");
    }
    if (out == null) {   // นำหน้าด้วยอีโมจิ/สัญลักษณ์ (เช่น "🛍️ ถนนชุนซีลู่") แปลส่วนที่เหลือ
      const m = /^([^\u0E00-\u0E7F\w\s"'(\[]{1,6}\s+)([\s\S]+)$/u.exec(t);
      if (m && TH.test(m[2])) { const r = tr(m[2]); if (r !== m[2]) out = m[1] + r; }
    }
    if (out == null) out = cover(t);
    if (out == null) { miss.set(k, (miss.get(k) || 0) + 1); out = t; }
    if (cache.size > 6000) cache.clear();
    cache.set(t, out);
    return out;
  }
  function tr(s) {
    if (!s || !TH.test(s)) return s;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    return m[1] + one(m[2]) + m[3];
  }
  /* สถานที่ในแอป: ชื่อ/คำอธิบายไทย → อังกฤษ โดยดูจากข้อมูล SUGGEST (ชื่อจีนเป็นตัวจับคู่) */
  function addPlaces() {
    const zhMap = typeof LANG_EN_ZH !== "undefined" ? LANG_EN_ZH : {};
    try {
      for (const c of Object.keys(typeof SUGGEST !== "undefined" ? SUGGEST : {})) for (const s of SUGGEST[c]) {
        const z = zhMap[s.zh], name = (z && z[0]) || s.en;
        if (s.name && name) { exact.set(s.name, name); exact.set(String(s.name).replace(/\s*\(.*$/, ""), name); }
        if (s.desc && z && z[1]) exact.set(s.desc, z[1]);
      }
      for (const d of (typeof SAMPLE_DAYS !== "undefined" ? SAMPLE_DAYS : [])) [d.start, d.end, ...(d.points || []), ...(d.after || [])].forEach(p => {
        const z = p && zhMap[p.zh]; if (z && p.name && z[0]) exact.set(p.name, z[0]); if (z && p.desc && z[1]) exact.set(p.desc, z[1]);
      });
    } catch (e) { }
  }
  for (const k of Object.keys(dict)) add(k, dict[k]);
  addPlaces();
  return { tr, miss: () => [...miss].sort((a, b) => b[1] - a[1]).map(x => x[0]), clearMiss: () => miss.clear(), size: () => exact.size + pats.length };
})();
const tl = s => LANG === "th" ? s : LT.tr(s);
const i18nMiss = () => LT.miss();

/* ----- ตัวแปลข้อความบนหน้าจอ (ทำงานเฉพาะเมื่อไม่ใช่ภาษาไทย) ----- */
(function () {
  document.documentElement.lang = LANG;
  if (LANG === "th") return;
  const ATTRS = ["placeholder", "title", "aria-label", "alt", "label"], TH = /[฀-๿]/;
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
  const skip = el => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) if (SKIP[e.tagName] || (e.dataset && e.dataset.notr !== undefined)) return true; return false; };
  function text(n) {
    const v = n.nodeValue;
    if (v === "ที่พัก" && n.parentElement && n.parentElement.classList.contains("stat")) { n.nodeValue = "hotels"; return; }   // ป้ายสถิติ "2 ที่พัก" (คำเดียวกับป้ายประเภทที่พัก แต่ต้องเป็นพหูพจน์)
    if (v && TH.test(v) && !skip(n.parentElement)) { const o = LT.tr(v); if (o !== v) n.nodeValue = o; } }
  const DOCS = { "privacy.html": "privacy-en.html", "credits.html": "credits-en.html" };   // หน้านโยบายและเครดิตฉบับภาษาอังกฤษ
  function attrs(el) { if (el.nodeType !== 1 || (skip(el) && !(el.tagName === "TEXTAREA" && !skip(el.parentElement)))) return;   /* v119: placeholder ของ textarea ต้องแปลด้วย (ข้อความข้างในยังไม่แปล) */
    if (el.tagName === "A") { const h = el.getAttribute("href"); if (h && DOCS[h]) el.setAttribute("href", DOCS[h]); } for (const a of ATTRS) { const v = el.getAttribute(a); if (v && TH.test(v)) { const o = LT.tr(v); if (o !== v) el.setAttribute(a, o); } } }
  function walk(root) {
    if (root.nodeType === 3) return text(root);
    if (root.nodeType !== 1) return;
    if (skip(root)) { if (root.tagName === "TEXTAREA") attrs(root); return; }   // ช่องข้อความที่เป็นลูกตรงของหน้าต่าง: คำใบ้ในช่องยังต้องแปล
    attrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) text(n); else attrs(n); }
  }
  walk(document.body); document.title = LT.tr(document.title);
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === "childList") m.addedNodes.forEach(walk);
      else if (m.type === "characterData") text(m.target);
      else attrs(m.target);
    }
  }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
})();

/* ----- ตัวเลือกภาษา: หน้าบัญชี + หน้าเลือกภาษาตอนเปิดแอปครั้งแรก ----- */
const langCardHTML = () => `<div class="section-title">ภาษา / Language</div><div class="card"><div class="panel"><div class="seg" id="lang-seg" role="group" aria-label="Language">${Object.keys(LANGS).map(k => `<button type="button" data-notr data-lang="${k}" class="${k === LANG ? "on" : ""}" aria-pressed="${k === LANG}">${LANGS[k]}</button>`).join("")}</div><p class="mut" style="margin:0;font-size:15px">${LANG === "en" ? "Menus, buttons and messages are shown in English. Place descriptions and some details are still being translated and may appear in Thai." : "เมนู ปุ่ม และข้อความในแอป · Menus, buttons and messages"}</p></div></div>`;
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-lang]"); if (b && b.closest("#lang-seg")) setLang(b.dataset.lang); });

function langFirstRun(next) {
  if (langChosen() || document.getElementById("lang-pick")) return next();
  const guess = /^th\b/i.test(navigator.language || "th") ? "th" : "en";
  const el = document.createElement("div");
  el.id = "lang-pick"; el.className = "lp"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Choose language");
  el.innerHTML = `<img class="lp-logo" src="icon-512.png" alt="Wanla"><h1 data-notr>Wanla · 玩啦</h1><p data-notr>เลือกภาษา · Choose your language</p>
    <div class="lp-btns">${["th", "en"].map(k => `<button type="button" data-notr data-pick="${k}" class="btn ${k === "th" ? "primary" : ""}" style="--c:var(--accent)">${k === "th" ? "ภาษาไทย" : "English"}</button>`).join("")}</div>
    <p class="mut" data-notr style="font-size:15px;margin:0">เปลี่ยนได้ภายหลังที่แท็บบัญชี · You can change this later in the Account tab</p>`;
  document.body.appendChild(el); document.body.classList.add("ob-open");
  el.addEventListener("click", e => {
    const b = e.target.closest("[data-pick]"); if (!b) return;
    try { localStorage.setItem(LANG_KEY, b.dataset.pick); } catch (err) { }
    if (b.dataset.pick !== LANG) { window.__cdReloading = true; return location.reload(); }   // เปลี่ยนเป็น English: โหลดใหม่ แล้วหน้าสอนใช้งานจะขึ้นเป็นภาษาอังกฤษ
    el.remove(); document.body.classList.remove("ob-open"); next();
  });
}

/* เปลี่ยนภาษาแล้วโหลดใหม่: กลับมาที่แท็บบัญชีเดิม */
addEventListener("load", () => { try { if (sessionStorage.getItem("cd-lang-back")) { sessionStorage.removeItem("cd-lang-back"); if (typeof show === "function") show("acct"); } } catch (e) { } });