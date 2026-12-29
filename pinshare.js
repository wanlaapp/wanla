/* ===== v164: หมุดกลาง — คนแรกปักที่ใหม่ครั้งเดียว คนถัดไปที่เพิ่มที่เดียวกันได้หมุดเลย =====
   เซิร์ฟเวอร์: supabase/place-pins.sql (ยังไม่รัน = ฟังก์ชันไม่มี แอปข้ามไปเองทั้งรอบ)
   ส่งขึ้น: เฉพาะหมุดที่ผู้ใช้แตะปักเองบนแผนที่ในแอป และการกดยืนยันหมุดกลาง · ส่งแค่ เมือง ชื่อท้องถิ่น พิกัด
   ไม่ส่ง: หมุดจากลิงก์/พิกัดที่วาง (เงื่อนไขของ Amap ห้ามเก็บข้อมูล) · การ์ดจากใบจอง · ชื่อที่มีภาษาไทยหรือเบอร์โทรปน · ชื่อแบรนด์ที่ไม่ระบุสาขา */
const PP_ASK_MS = 6e5, PP_OUT_KEY = "cd-pin-out-v1", PP_SHARE_KEY = "cd-pin-share", PP_ASKED = new Map();
let PP_OFF = false;
const ppOn = () => !!CFG.placePinsOn && !PP_OFF && cloudOn() && typeof ACCT !== "undefined" && !!ACCT && !ACCT.demo;
/* กุญแจจับคู่ชื่อ: ตัดช่องว่าง/วงเล็บ/ตัวเต็ม-ตัวย่อ และชื่อเมืองนำหน้า · "" = ชื่อกว้างไปหรือเป็นแบรนด์หลายสาขา ใช้ร่วมกันไม่ได้ */
function ppKey(city, zh) { if (!pinCity(city) || !pinSafe(zh) || pinWide(zh)) return ""; const n = pinNames(zh, city), k = n[n.length - 1] || ""; return k.length >= 2 && k.length <= 60 ? k : ""; }
const ppCan = (p, city) => ppOn() && !pinPriv(p) && !!ppKey(city, p.zh);
const ppShare = () => { try { return localStorage.getItem(PP_SHARE_KEY) !== "0"; } catch (e) { return true; } };
const ppShareSet = on => { try { localStorage.setItem(PP_SHARE_KEY, on ? "1" : "0"); } catch (e) { } };
async function ppRpc(fn, body) {
  try { return await sb("/rest/v1/rpc/" + fn, { method: "POST", token: await acctToken(), body }); }
  catch (e) { if (e && (e.status === 404 || /PGRST202|42883/.test(e.code || ""))) PP_OFF = true; throw e; }   // ยังไม่ได้รัน SQL = ปิดฟีเจอร์รอบนี้
}
/* หาหมุดกลางของหลายที่ → Map(k → { ll, by, at }) · by: "known" = ตัวเองเคยปัก · "crowd2" = 2 คนขึ้นไปตรงกัน · "crowd" = คนเดียว ยังไม่มีคนยืนยัน (หรือร้านที่ไม่บอกสาขา: หลายคนปักตรงกันก็อาจเป็นคนละสาขากับที่เราจะไป) */
async function ppFind(items) {
  const out = new Map(); if (!ppOn() || navigator.onLine === false) return out;
  const now = Date.now(), by = {};
  items.forEach(x => { const key = ppKey(x.city, x.zh); if (!key || now - (PP_ASKED.get(x.k) || 0) < PP_ASK_MS) return; (by[x.city] = by[x.city] || []).push({ k: x.k, key, multi: pinShopTag(x.tag) && !pinBranch(x.zh) }); });
  for (const city of Object.keys(by)) {
    const c = GEO.fromWgs(CITIES[city].center, countryOfCity(city)), l = by[city].slice(0, 60);
    try {
      const rows = await Promise.race([ppRpc("pp_find", { p_city: city, p_keys: [...new Set(l.map(x => x.key))], p_lng: c[0], p_lat: c[1] }), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 5000))]);
      l.forEach(x => {
        PP_ASKED.set(x.k, now); const r = (Array.isArray(rows) ? rows : []).find(q => q && q.key === x.key), ll = r && [+r.lng, +r.lat]; if (!r || !ll.every(isFinite) || km(ll, c) > WEB_FAR_KM) return;
        out.set(x.k, { ll: pinRound(ll), by: r.mine ? "known" : +r.n >= 2 && !x.multi ? "crowd2" : "crowd", at: r.mine ? "" : Math.max(1, +r.n || 1) });
      });
    } catch (e) { if (PP_OFF) break; }
  }
  return out;
}
/* ส่งขึ้น (เน็ตไม่มี = เก็บไว้ส่งรอบหน้า ไม่เกิน 30 รายการ) */
const ppQueue = () => { try { const l = JSON.parse(localStorage.getItem(acctKey(PP_OUT_KEY)) || "[]"); return Array.isArray(l) ? l.filter(x => x && x.fn && x.body) : []; } catch (e) { return []; } };
const ppQueueSet = l => { try { if (l.length) localStorage.setItem(acctKey(PP_OUT_KEY), JSON.stringify(l.slice(-30))); else localStorage.removeItem(acctKey(PP_OUT_KEY)); return true; } catch (e) { return false; } };
let PP_SENDING = false, PP_NO = "", PP_PROM = null, PP_SEQ = 0;   // PP_NO: รายการล่าสุดที่เซิร์ฟเวอร์ไม่รับ
function ppFlush() {
  if (PP_SENDING && PP_PROM) return PP_PROM;
  if (PP_SENDING || !ppOn() || navigator.onLine === false) return Promise.resolve();
  PP_SENDING = true;
  PP_PROM = (async () => {
    try {
      for (let l = ppQueue(); l.length; l = ppQueue()) {
        const x = l[0];
        try { await ppRpc(x.fn, x.body); }
        catch (e) { if (!e || e.net || PP_OFF || !e.status || e.status === 401 || e.status === 408 || e.status === 429 || e.status >= 500 || /too_many/.test(e.message || "")) break; PP_NO = x.body.p_city + "|" + x.body.p_key; }
        // v170: ลบเฉพาะรายการที่ส่งเสร็จตาม id ไม่ใช้ slice(1) กันทิ้งรายการใหม่ที่เข้ามาแทนตำแหน่ง 0 ระหว่างรอ RPC · หยุดถ้าบันทึกคิวไม่สำเร็จกันวนไม่จบ
        if (!ppQueueSet(ppQueue().filter(q => x.id ? q.id !== x.id : JSON.stringify(q) !== JSON.stringify(x)))) break;
      }
    } finally { PP_SENDING = false; PP_PROM = null; }
  })();
  return PP_PROM;
}
/* ที่ที่เครื่องนี้เคยแบ่งหมุดไว้: ย้ายไปใช้หมุดแบบอื่น (ลิงก์ Amap/พิกัด/เอาออก) = ถอนหมุดเดิมที่แบ่งไว้ ไม่ให้คนอื่นได้หมุดเก่าที่ผิด */
const PP_MINE_KEY = "cd-pin-mine-v1", ppMine = () => { try { const l = JSON.parse(localStorage.getItem(acctKey(PP_MINE_KEY)) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
const ppMineSet = (k, on) => { const l = ppMine().filter(x => x !== k); if (on) l.push(k); try { localStorage.setItem(acctKey(PP_MINE_KEY), JSON.stringify(l.slice(-500))); } catch (e) { } };
const ppForget = (p, city) => { if (ppMine().includes(city + "|" + ppKey(city, p.zh))) ppSend("pp_drop", p, city); };
/* → "sent" ส่งถึงแล้ว · "later" เก็บไว้ส่งเมื่อต่อได้/วันถัดไป (เกินโควตา) · "" ไม่ได้แบ่ง (ยังไม่เปิดบนเซิร์ฟเวอร์/ไม่รับ/ชื่อใช้ร่วมไม่ได้) */
async function ppSend(fn, p, city, ll) {
  if (!ppCan(p, city)) return "";
  const key = ppKey(city, p.zh), body = { p_city: city, p_key: key }; if (fn === "pp_put") body.p_zh = String(p.zh).slice(0, 80); if (ll) { body.p_lng = ll[0]; body.p_lat = ll[1]; }
  const qid = Date.now().toString(36) + "-" + (++PP_SEQ).toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  ppMineSet(city + "|" + key, fn === "pp_put");
  const l = ppQueue().filter(x => !(x.body.p_city === city && x.body.p_key === key)); l.push({ id: qid, fn, body }); ppQueueSet(l); PP_NO = ""; PP_ASKED.delete(pinKey(city, p.zh)); await ppFlush(); return PP_OFF || PP_NO === city + "|" + key ? "" : ppQueue().some(x => x.body.p_city === city && x.body.p_key === key) ? "later" : "sent";
}
