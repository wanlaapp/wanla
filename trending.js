/* ===== ที่เที่ยวตามเทรนด์แบบอัปเดตกลางอากาศ (OTA) =====
   อ่าน data/trending.json (schema 1) แล้วซ้อนทับ SUGGEST: ติดป้าย ใหม่/ฮิต/ตามฤดูกาล, ปิดซ่อมชั่วคราว, ซ่อนจุดที่ปิดถาวร, เพิ่มจุดใหม่
   - applyTrending() เริ่มจากสแนปช็อตฐาน TR_BASE ทุกครั้ง → รันกี่รอบก็ได้ผลเดิม (idempotent)
   - เก็บสำรองใน localStorage (wanla_trending_v1) แยกจากข้อมูลทริป ใช้ออฟไลน์ได้ · ไฟล์เสีย/ผิดรูป = ไม่รับ แอปใช้ข้อมูลเดิมต่อ */
const TR_KEY = "wanla_trending_v1";
const TR_TAGS = ["see", "eat", "shop", "cafe", "stay", "go"];
const TR_BADGES = ["new", "hot", "seasonal"];
const TR_STATUS = ["open", "temp_closed", "coming_soon", "closed"];
const TR_LABEL = { new: "ใหม่", hot: "ฮิต", seasonal: "ตามฤดูกาล", temp_closed: "ปิดซ่อมชั่วคราว", coming_soon: "เร็วๆ นี้" };
const TR_BASE = (() => { const o = {}; for (const c of Object.keys(SUGGEST)) o[c] = SUGGEST[c].map(s => Object.assign({}, s)); return o; })();
let trBusy = false, trMsg = "", trLast = { added: 0, changed: 0, hidden: 0 }, trPayload = null, trMeta = null;

const trDateOK = s => { if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false; const d = new Date(s + "T00:00:00Z"); return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s; };
const trStrOK = (v, max) => typeof v === "string" && v.length > 0 && v.length <= max && !/[<>]/.test(v);
function trToday() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
const trOwn = (o, k) => o != null && Object.prototype.hasOwnProperty.call(o, k);
const TR_BAD_KEYS = ["__proto__", "constructor", "prototype", "toString", "valueOf", "hasOwnProperty"];
/* รับเฉพาะคีย์เมืองที่เป็น own property ของ CITIES/SUGGEST (กัน __proto__/constructor/toString ที่สืบทอดมา) */
function trKnownCity(c) { return typeof c === "string" && !TR_BAD_KEYS.includes(c) && ((typeof CITIES !== "undefined" && trOwn(CITIES, c)) || trOwn(SUGGEST, c)); }
function trIsJp(c) { return typeof CITIES !== "undefined" && trOwn(CITIES, c) && CITIES[c].country === "jp"; }

/* ตรวจไฟล์แบบเข้ม: คืน null = ผ่าน, ข้อความ = เหตุผลที่ไม่รับ */
function trValidate(p) {
  if (!p || typeof p !== "object" || Array.isArray(p)) return "ไม่ใช่ออบเจ็กต์";
  if (p.schema !== 1) return "schema ไม่ใช่ 1";
  if (typeof p.version !== "string" || !p.version || p.version.length > 32 || /[<>]/.test(p.version)) return "version ไม่ถูก";
  if (!trDateOK(p.updated_at)) return "updated_at ไม่ถูก";
  if (!p.places || typeof p.places !== "object" || Array.isArray(p.places)) return "places ไม่ถูก";
  if (p.hide !== undefined && !Array.isArray(p.hide)) return "hide ไม่ถูก";
  let n = 0;
  for (const c of Object.keys(p.places)) {
    if (!trKnownCity(c)) return "ไม่รู้จักเมือง " + c;
    if (!Array.isArray(p.places[c])) return "places." + c + " ไม่ใช่ลิสต์";
    const seen = new Set();
    for (const t of p.places[c]) {
      if (++n > 500) return "เกิน 500 รายการ";
      if (!t || typeof t !== "object" || Array.isArray(t)) return "รายการไม่ถูก";
      if (!trStrOK(t.zh, 80)) return "zh ไม่ถูก";
      if (seen.has(t.zh)) return "ซ้ำ " + c + "/" + t.zh; seen.add(t.zh);
      if (t.name !== undefined && !trStrOK(t.name, 120)) return "name ไม่ถูก: " + t.zh;
      if (t.en !== undefined && !trStrOK(t.en, 120)) return "en ไม่ถูก: " + t.zh;
      if (t.desc !== undefined && !trStrOK(t.desc, 600)) return "desc ไม่ถูก: " + t.zh;
      if (t.en_desc !== undefined && !trStrOK(t.en_desc, 800)) return "en_desc ไม่ถูก: " + t.zh;
      if (t.kw !== undefined && !trStrOK(t.kw, 300)) return "kw ไม่ถูก: " + t.zh;
      if (t.tag !== undefined && !TR_TAGS.includes(t.tag)) return "tag ไม่ถูก: " + t.zh;
      if (t.badge !== undefined && !TR_BADGES.includes(t.badge)) return "badge ไม่ถูก: " + t.zh;
      if (t.status !== undefined && !TR_STATUS.includes(t.status)) return "status ไม่ถูก: " + t.zh;
      if (t.far !== undefined && typeof t.far !== "boolean") return "far ไม่ถูก: " + t.zh;
      for (const k of ["valid_from", "valid_until", "verified_at"]) if (t[k] !== undefined && !trDateOK(t[k])) return k + " ไม่ถูก: " + t.zh;
      if (t.valid_from && t.valid_until && t.valid_from > t.valid_until) return "valid_from > valid_until: " + t.zh;
      if ("w" in t) {
        const w = t.w;
        if (!Array.isArray(w) || w.length !== 2 || !w.every(x => typeof x === "number" && isFinite(x))) return "w ไม่ถูก: " + t.zh;
        if (Math.abs(w[0]) > 180 || Math.abs(w[1]) > 90 || (w[0] === 0 && w[1] === 0)) return "w นอกช่วง: " + t.zh;
      }
    }
  }
  if (p.hide !== undefined) {
    if (!Array.isArray(p.hide) || p.hide.length > 200) return "hide ไม่ถูก";
    for (const h of p.hide) if (!h || typeof h !== "object" || Array.isArray(h) || !trKnownCity(h.city) || !trStrOK(h.zh, 80) || (h.reason !== undefined && !trStrOK(h.reason, 120))) return "hide ไม่ถูก";
  }
  return null;
}

/* ซ้อนข้อมูลทับฐานเดิมของ SUGGEST · คืนจำนวนที่เพิ่ม/แก้/ซ่อน */
function applyTrending(p, today) {
  today = today || trToday();
  const st = { added: 0, changed: 0, hidden: 0 };
  for (const c of Object.keys(SUGGEST)) if (!trOwn(TR_BASE, c)) delete SUGGEST[c];
  for (const c of Object.keys(TR_BASE)) { const a = SUGGEST[c] || (SUGGEST[c] = []); a.length = 0; TR_BASE[c].forEach(s => a.push(Object.assign({}, s))); }
  if (!p || typeof p !== "object" || Array.isArray(p)) return st;
  const enDesc = [];
  if (Array.isArray(p.hide)) for (const h of p.hide) {
    if (!h || typeof h !== "object" || Array.isArray(h) || typeof h.zh !== "string") continue;
    const a = trKnownCity(h.city) && trOwn(SUGGEST, h.city) ? SUGGEST[h.city] : null, i = a ? a.findIndex(s => s.zh === h.zh) : -1;
    if (i >= 0) { a.splice(i, 1); st.hidden++; }
  }
  if (p.places && typeof p.places === "object" && !Array.isArray(p.places)) for (const c of Object.keys(p.places)) for (const t of trKnownCity(c) && Array.isArray(p.places[c]) ? p.places[c] : []) {
    if (!t || typeof t !== "object" || Array.isArray(t) || typeof t.zh !== "string") continue;
    if (t.valid_until && t.valid_until < today) continue;   // หมดอายุ: ปล่อยตามฐานเดิม
    const a = trOwn(SUGGEST, c) ? SUGGEST[c] : (SUGGEST[c] = []);
    const i = a.findIndex(s => s.zh === t.zh);
    let status = t.status;
    if (t.valid_from && t.valid_from > today && (!status || status === "open")) status = "coming_soon";
    if (status === "closed") { if (i >= 0) { a.splice(i, 1); st.hidden++; } continue; }
    if (i < 0 && !(t.name && t.tag && t.desc)) continue;   // จุดใหม่ต้องมีข้อมูลครบ
    const f = {};
    for (const k of ["name", "tag", "desc", "kw", "far", "w", "badge", "valid_from", "valid_until", "verified_at"]) if (t[k] !== undefined) f[k] = t[k];
    if (i < 0 && t.en) f.en = t.en;   // en ของจุดเดิมห้ามทับ (check-season จับคู่ด้วย en)
    if (status && status !== "open") f.status = status;
    if (trIsJp(c)) f.c = "jp";
    if (i >= 0) {
      const before = JSON.stringify(a[i]);
      Object.assign(a[i], f);
      if (status === "open") delete a[i].status;
      if (JSON.stringify(a[i]) !== before) st.changed++;
    } else {
      const s = Object.assign({ zh: t.zh }, f);
      if (s.badge || s.status) a.unshift(s); else a.push(s);
      st.added++;
    }
    if (t.en_desc) enDesc.push([t.zh, t.en_desc]);
  }
  try { for (const [zh, d] of enDesc) { if (TR_BAD_KEYS.includes(zh)) continue; LANG_EN_ZH[zh] = [((trOwn(LANG_EN_ZH, zh) ? LANG_EN_ZH[zh] : [""]) || [""])[0] || "", d]; } } catch (e) { /* LANG_EN_ZH ยังไม่พร้อม: เติมอีกรอบหลังโหลดหน้า */ }
  return st;
}

/* ป้ายสถานะของจุดหนึ่ง (ใช้ใน placeform.js / search.js) */
function trBadgeKeys(s) {
  const k = [];
  if (s.status === "temp_closed" || s.status === "coming_soon") k.push(s.status);
  if (s.badge) k.push(s.badge);
  return k;
}
const trBadgesHTML = s => { const k = trBadgeKeys(s); return k.length ? `<span class="tr-badges">${k.map(x => `<span class="tr-b tr-${x}">${esc(TR_LABEL[x])}</span>`).join("")}</span>` : ""; };
const trBadgeText = s => trBadgeKeys(s).map(x => TR_LABEL[x]).join(" · ");
const trHasBadge = s => trBadgeKeys(s).length > 0;

/* ===== แคชในเครื่อง ===== */
function trLoadCache() {
  try {
    const raw = localStorage.getItem(TR_KEY); if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || trValidate(o.payload)) return null;
    return o;
  } catch (e) { return null; }
}
function trSaveCache(payload, checkedAt) { try { localStorage.setItem(TR_KEY, JSON.stringify({ payload, checked_at: checkedAt })); } catch (e) { /* เต็ม/ปิดใช้ localStorage */ } }
function trAdopt(o) { trPayload = o ? o.payload : null; trMeta = o ? { checked_at: o.checked_at } : null; trLast = applyTrending(trPayload); }

/* ===== ดึงไฟล์ ===== */
function trUrls() {
  const rel = "data/trending.json", cfg = globalThis.WANLA_CFG && globalThis.WANLA_CFG.trendingUrl;
  return typeof isNative !== "undefined" && isNative && cfg ? [cfg, rel] : [rel];
}
async function trFetch() {
  let err = "ดึงไม่ได้";
  for (const u of trUrls()) {
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tm = setTimeout(() => ac && ac.abort(), 8000);
    try {
      const r = await fetch(u, { cache: "no-store", signal: ac ? ac.signal : undefined });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const p = await r.json();
      const bad = trValidate(p);
      if (bad) throw new Error(bad);
      return p;
    } catch (e) { err = String(e && e.message || e); } finally { clearTimeout(tm); }
  }
  throw new Error(err);
}

/* ข้อความสถานะในการ์ดแท็บบัญชี */
function trStatusText() {
  if (trMsg) return trMsg;
  if (!trMeta) return "ยังไม่เคยอัปเดต (ใช้ข้อมูลในเครื่อง)";
  const d = new Date(trMeta.checked_at);
  const ds = String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
  return "อัปเดตล่าสุด " + ds + " · รุ่น " + trPayload.version;
}
function trPaint() {
  const s = document.getElementById("tr-status"), b = document.getElementById("tr-btn");
  if (s) s.textContent = trStatusText();
  if (b) { b.disabled = trBusy; b.setAttribute("aria-busy", trBusy ? "true" : "false"); b.textContent = trBusy ? "กำลังเช็ก..." : "🔄 เช็กที่เที่ยวใหม่ตอนนี้"; }
}

/* เช็กตอนนี้ (ปุ่มในแท็บบัญชี) หรือเช็กเงียบ (opts.silent) */
async function refreshTrending(opts) {
  opts = opts || {};
  if (trBusy) return "busy";
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    if (!opts.silent) { trMsg = "ไม่มีเน็ต · ใช้ข้อมูลในเครื่อง"; trPaint(); }
    return "offline";
  }
  trBusy = true; if (!opts.silent) { trMsg = ""; trPaint(); }
  try {
    const p = await trFetch();
    const prev = trLast, same = trPayload && JSON.stringify(trPayload) === JSON.stringify(p);
    const now = Date.now();
    trSaveCache(p, now);
    trAdopt({ payload: p, checked_at: now });
    const da = Math.max(0, trLast.added - prev.added), dc = Math.max(0, trLast.changed - prev.changed);
    if (!opts.silent) {
      trMsg = same || (!da && !dc) ? "เป็นข้อมูลล่าสุดแล้ว" : da && !dc ? "เพิ่ม " + da + " จุดใหม่แล้ว" : "อัปเดตข้อมูลแล้ว (เพิ่ม " + da + " · แก้ " + dc + ")";
    }
    if (document.getElementById("sg") && typeof renderSg === "function") renderSg();
    return same ? "same" : "updated";
  } catch (e) {
    if (!opts.silent) trMsg = "เช็กไม่สำเร็จ · ใช้ข้อมูลในเครื่อง";
    return "error";
  } finally { trBusy = false; trPaint(); }
}

/* ===== เริ่มทำงาน ===== */
try { trAdopt(trLoadCache()); } catch (e) { console.warn("trending", e); }
if (typeof document !== "undefined" && document.addEventListener) {
  // lang-en-*.js โหลดหลังไฟล์นี้ → เติมคำแปลอังกฤษของข้อมูลที่ติดมากับแคชอีกรอบหลังโหลดหน้า
  document.addEventListener("DOMContentLoaded", () => { try { if (trPayload) trLast = applyTrending(trPayload); } catch (e) { } });
  window.addEventListener("load", () => setTimeout(() => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    if (trMeta && Date.now() - trMeta.checked_at < 24 * 3600 * 1000) return;
    refreshTrending({ silent: true });
  }, 2500));
}
