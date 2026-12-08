/* เมืองที่รองรับแผนที่ถนนออฟไลน์ (bbox = [ตะวันตก, ใต้, ตะวันออก, เหนือ] แบบ WGS-84)
   bundled = ไฟล์แผนที่ติดมากับแอปจริง (เมืองอื่นโหลดผ่านเน็ต/กดดาวน์โหลดเก็บไว้ได้ ไม่ให้แอปใหญ่เกิน)
   country = รหัสประเทศ (ดู countries.js) · hasMetro = มีข้อมูลรถไฟฟ้าในแอป · remote = ชื่อที่เก็บแผนที่ใน MAPS_REMOTE (ไม่ใส่ = เว็บของแอป)
   เมืองญี่ปุ่น: แผนที่ตัวแปร B (z14 มีอาคาร) จาก docs/japan-phase0.md · ไฟล์เดียวต่อเมืองครอบทั้งเขตที่เที่ยว (โตเกียว รวมไมฮามะ · เซนได รวมมัตสึชิมะ) */
/* ที่เก็บไฟล์แผนที่ของประเทศอื่น (ตั้งค่าได้): window.WANLA_CFG.mapsJp (config.js) หรือ localStorage "cd-maps-jp" · ไม่ตั้ง = ว่าง (ใช้แผนที่ออนไลน์) · รอบทดลอง tools/serve_trial.py ใส่ "maps/" ให้ใน config.js ที่เสิร์ฟเท่านั้น (โฟลเดอร์ข้างหน้าเว็บ
   (ตอนทดลองคือเซิร์ฟเวอร์ในเครื่อง tools/serve_trial.py · ไม่ใช่ GitHub Pages · ต้องรองรับ HTTP Range + CORS) */
const MAPS_REMOTE = {   // อ่านตอนใช้ (config.js โหลดหลัง cities.js) · ว่าง = ยังไม่มีที่เก็บ -> ใช้แผนที่ออนไลน์แทน ไม่มีปุ่มดาวน์โหลด
  get jp() { try { const u = (window.WANLA_CFG && window.WANLA_CFG.mapsJp) || localStorage.getItem("cd-maps-jp"); if (u) return String(u).replace(/\/?$/, "/"); } catch (e) { } return ""; }
};
const mapReady = ci => !!ci && (!ci.remote || !!MAPS_REMOTE[ci.remote]);   // มีไฟล์แผนที่ออฟไลน์ให้ใช้หรือไม่
const offlineCityNames = () => Object.values(CITIES).filter(mapReady).map(c => c.th).join(" ");
const CITIES = {
  chengdu:   { th: "เฉิงตู",    zh: "成都",   center: [104.06, 30.66],  zoom: 11.6, bbox: [103.80, 30.50, 104.30, 30.85], file: "chengdu.pmtiles",   mb: 17, bundled: true },
  beijing:   { th: "ปักกิ่ง",   zh: "北京",   center: [116.397, 39.909], zoom: 11,   bbox: [116.10, 39.75, 116.70, 40.10], file: "beijing.pmtiles",   mb: 25, bundled: true },
  shanghai:  { th: "เซี่ยงไฮ้", zh: "上海",   center: [121.473, 31.232], zoom: 11,   bbox: [121.20, 30.95, 121.85, 31.42], file: "shanghai.pmtiles",  mb: 28, bundled: true },
  harbin:    { th: "ฮาร์บิน",   zh: "哈尔滨", center: [126.63, 45.76],  zoom: 11.6, bbox: [126.20, 45.58, 126.85, 45.90], file: "harbin.pmtiles",    mb: 9,  bundled: true },
  chongqing: { th: "ฉงชิ่ง",    zh: "重庆",   center: [106.55, 29.56],  zoom: 11.5, bbox: [106.35, 29.35, 106.75, 29.75], file: "chongqing.pmtiles", mb: 12 },
  guangzhou: { th: "กว่างโจว",  zh: "广州",   center: [113.30, 23.12],  zoom: 11.3, bbox: [113.15, 22.95, 113.50, 23.25], file: "guangzhou.pmtiles", mb: 16 },
  shenzhen:  { th: "เซินเจิ้น", zh: "深圳",   center: [114.03, 22.54],  zoom: 11.2, bbox: [113.78, 22.47, 114.25, 22.65], file: "shenzhen.pmtiles",  mb: 19 },
  xian:      { th: "ซีอาน",     zh: "西安",   center: [108.95, 34.26],  zoom: 11.3, bbox: [108.80, 34.15, 109.30, 34.42], file: "xian.pmtiles",      mb: 18 },
  hangzhou:  { th: "หางโจว",    zh: "杭州",   center: [120.16, 30.25],  zoom: 11.6, bbox: [120.03, 30.13, 120.30, 30.35], file: "hangzhou.pmtiles",  mb: 12 },
  tokyo:     { country: "jp", th: "โตเกียว", zh: "東京", en: "Tokyo",  center: [139.7671, 35.6812], zoom: 11.2, bbox: [139.64, 35.58, 139.92, 35.77], file: "tokyo-disney.pmtiles",      mb: 14, remote: "jp", hasMetro: false },
  sendai:    { country: "jp", th: "เซนได",   zh: "仙台", en: "Sendai", center: [140.8719, 38.2682], zoom: 11.4, bbox: [140.78, 38.18, 141.10, 38.40], file: "sendai-matsushima.pmtiles", mb: 7,  remote: "jp", hasMetro: false }
};
Object.values(CITIES).forEach(c => { c.country = c.country || "cn"; if (c.hasMetro === undefined) c.hasMetro = true; });
const inBBox = (ll, b) => !!ll && ll[0] > b[0] && ll[0] < b[2] && ll[1] > b[1] && ll[1] < b[3];
const cityNames = () => Object.values(CITIES).map(c => c.th).join(" ");
const metroCityNames = () => Object.values(CITIES).filter(c => c.hasMetro).map(c => c.th).join(" ");
