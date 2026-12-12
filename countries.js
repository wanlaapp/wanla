/* ===== ประเทศ → ระบบพิกัด · แอปนำทาง · ภาษาวลี · เขตเวลา (เฟส 1 หลายประเทศ) =====
   จีน (cn): พิกัดในทริปเป็น GCJ-02 · นำทางด้วย Amap (ลิงก์เหมือนเดิมทุกอย่าง)
   ประเทศอื่น (jp ...): พิกัดเป็น WGS-84 ตรงๆ ไม่แปลง · นำทางด้วยลิงก์ Google Maps (ไม่ต้องใช้คีย์)
   ประเทศของสถานที่ = ประเทศของเมืองที่พิกัดตกอยู่ในกรอบ (CITIES) · ไม่อยู่ในเมืองไหน = ประเทศของเมืองของวันที่เปิดอยู่ */
const COUNTRIES = {
  cn: { th: "จีน", en: "China", datum: "gcj02", nav: "amap", navName: "Amap", utc: 8, tz: "Asia/Shanghai", phrase: "zh", cur: "CNY", curSym: "¥" },
  jp: { th: "ญี่ปุ่น", en: "Japan", datum: "wgs84", nav: "google", navName: "Google Maps", utc: 9, tz: "Asia/Tokyo", phrase: "ja", cur: "JPY", curSym: "¥" }
};
const countryOfCity = k => ((typeof CITIES !== "undefined" && CITIES[k]) || {}).country || "cn";
/* ประเทศของพิกัด: กรอบเมืองก่อน แล้วค่อยกรอบหยาบ (ญี่ปุ่นฝั่งตะวันออก) ไม่เข้าเงื่อนไข = จีน (ค่าเดิมของแอป) */
function countryOfLL(ll) {
  if (!ll) return null;
  for (const k in CITIES) if (inBBox(ll, CITIES[k].bbox)) return countryOfCity(k);
  return ll[0] >= 131.9 && ll[1] < 45 && ll[1] > 24 && ll[0] < 146 ? "jp" : "cn";
}
const tripCountry = () => countryOfCity(tripCity());
/* แฟล็ก japanOn (config.js): false = ซ่อนญี่ปุ่นจากทุกตัวเลือก (ข้อมูลไม่ถูกลบ) · ทริปญี่ปุ่นเดิมที่เปิดอยู่ยังเห็นข้อมูลญี่ปุ่นตามปกติ */
const japanOn = () => !!(window.WANLA_CFG && window.WANLA_CFG.japanOn);
function jpActive() { try { return tripCities(activeTrip()).some(c => countryOfCity(c.city) === "jp") || (S.days || []).some(d => d && countryOfCity(d.city) === "jp" && d.city !== "chengdu" && CITIES[d.city]); } catch (e) { return false; } }
const countryShown = c => c !== "jp" || japanOn() || jpActive();
const cityShown = k => countryShown(countryOfCity(k));
const countryNew = c => c !== "jp" || japanOn();   // ทริปใหม่: เลือกญี่ปุ่นได้เมื่อเปิดแฟล็กเท่านั้น
/* สถานะติ๊กเช็กลิสต์แยกตามชุดของประเทศ (คนละรายการ): จีน = S.checks (ค่าเดิม ข้อมูลเก่าไม่หาย) · ประเทศอื่น = S.checksJp */
const checklistKey = c => c === "cn" ? "checks" : "checksJp";
const placeCountry = p => (p && p.ll && countryOfLL(p.ll)) || tripCountry();
const countryCities = c => Object.keys(CITIES).filter(k => countryOfCity(k) === c);
const navName = c => (COUNTRIES[c] || COUNTRIES.cn).navName;

/* ลิงก์นำทาง: ทุกจุดในแอปเรียกผ่านที่นี่ · จีน = ลิงก์ Amap เหมือนเดิม (data.js) · ประเทศอื่น = Google Maps WGS-84
   mode: "walk" | "bus" (ขนส่งสาธารณะ) | "car" */
const G_MODE = { walk: "walking", bus: "transit", car: "driving" };
const gll = ll => ll[1].toFixed(6) + "," + ll[0].toFixed(6);
const NAV = {
  pin: (p, c) => c === "cn" || !COUNTRIES[c] || COUNTRIES[c].nav === "amap"
    ? (p.link || (p.ll ? markerUrl(p.ll, p.zh) : "https://uri.amap.com/search?keyword=" + enc(p.zh) + "&callnative=1"))
    : p.ll ? "https://www.google.com/maps/search/?api=1&query=" + gll(p.ll) : "https://www.google.com/maps/search/?api=1&query=" + enc(p.zh),
  /* a = จุดเริ่ม (ไม่ใส่ = ตำแหน่งปัจจุบัน) · b = ปลายทาง */
  route: (a, b, mode, c) => {
    if (!COUNTRIES[c] || COUNTRIES[c].nav === "amap") return a && a.ll
      ? `https://uri.amap.com/navigation?from=${a.ll[0]},${a.ll[1]},${enc(a.zh)}&to=${b.ll[0]},${b.ll[1]},${enc(b.zh)}&mode=${mode}&policy=1&coordinate=gaode&callnative=1`
      : b.ll ? `https://uri.amap.com/navigation?to=${b.ll[0]},${b.ll[1]},${enc(b.zh)}&mode=${mode}&policy=1&coordinate=gaode&callnative=1` : NAV.pin(b, c);
    const dest = b.ll ? gll(b.ll) : enc(b.zh);
    return "https://www.google.com/maps/dir/?api=1" + (a && a.ll ? "&origin=" + gll(a.ll) : "") + "&destination=" + dest + "&travelmode=" + (G_MODE[mode] || "transit");
  },
  /* ทั้งวัน: Amap = หลายหมุด · Google = เส้นทางผ่านจุดต่างๆ (waypoints สูงสุด 9 จุดตามข้อกำหนดของ Google) */
  all: (pts, c) => {
    if (!COUNTRIES[c] || COUNTRIES[c].nav === "amap") return "https://uri.amap.com/marker?markers=" + pts.map(p => `${p.ll[0]},${p.ll[1]},${enc(p.zh)}`).join("|") + "&coordinate=gaode&callnative=1";
    const q = pts.slice(0, 11);
    if (q.length < 2) return NAV.pin(q[0], c);
    const mid = q.slice(1, -1).map(p => gll(p.ll)).join("|");
    return "https://www.google.com/maps/dir/?api=1&origin=" + gll(q[0].ll) + "&destination=" + gll(q[q.length - 1].ll) + (mid ? "&waypoints=" + enc(mid) : "") + "&travelmode=walking";
  },
  /* ค้นของกินใกล้จุดนี้ */
  near: (kw, ll, c) => !COUNTRIES[c] || COUNTRIES[c].nav === "amap"
    ? `https://uri.amap.com/search?keyword=${enc(kw)}${ll ? `&center=${ll[0]},${ll[1]}` : ""}&view=map&coordinate=gaode&callnative=1`
    : "https://www.google.com/maps/search/" + enc(kw) + (ll ? `/@${gll(ll)},16z` : "")
};
