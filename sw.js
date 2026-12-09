const CACHE = "cd-trip-v114";
const FILES = ["./","index.html","style.css","data.js","cities.js","config.js","datefield.js","accounts.js","trips.js","geo.js","countries.js","metro-chengdu.js","metro-beijing.js","metro-shanghai.js","metro-harbin.js","metro-chongqing.js","metro-guangzhou.js","metro-shenzhen.js","metro-xian.js","metro-hangzhou.js","basemap.js","metro-ui.js","phrases.js","phrase-audio.js","suggest.js","spots.js","japan.js","trending.js","season.js","season-ui.js","poi.js","place-img.js","nearby.js","search.js","placeform.js","world.js","flightmap.js","flights.js","platform.js","native.js","account-ui.js","timeline.js","holidays.js","legs.js","promos.js","subs.js","start.js","booking.js","members.js","calendar.js","lang-en.js","lang-en-1.js","lang-en-2.js","lang-en-3.js","lang-en-4.js","lang-en-5.js","lang-en-6.js","lang-en-7.js","lang-en-8.js","lang-en-9.js","lang-en-places.js","lang-en-extra.js","lang-en-jp.js","lang.js","acct.js","weather.js","app.js","onboarding.js","bookread.js","manifest.webmanifest","privacy.html","credits.html","privacy-en.html","credits-en.html","doc.css","icon.svg","icon-180.png","icon-192.png","icon-512.png","brand/Wanla-logo.png","brand/Wanla-logo-dark.png","fonts/kanit-400-thai.woff2","fonts/kanit-400-latin.woff2","fonts/kanit-500-thai.woff2","fonts/kanit-500-latin.woff2","fonts/kanit-600-thai.woff2","fonts/kanit-600-latin.woff2","vendor/maplibre-gl.js","vendor/maplibre-gl.css","vendor/pmtiles.js","empty-trip-light.png","empty-trip-dark.png"];
// เสียงอ่านประโยคจีน (audio/zh/*.mp3 จาก phrase-audio.js) เก็บไว้ใช้ออฟไลน์ด้วย
try { importScripts("phrase-audio.js"); } catch (e) { }
const AUDIO = typeof PHRASE_AUDIO !== "undefined" ? Object.values(PHRASE_AUDIO).map(f => "audio/zh/" + f) : [];
self.addEventListener("install", e => {
  // cache: "reload" = ข้ามแคช HTTP ของเบราว์เซอร์ ป้องกันการเก็บไฟล์รุ่นเก่าไว้ใต้ชื่อแคชใหม่
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.concat(AUDIO).map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  // เก็บแคชแผนที่ออฟไลน์ (cd-map-*) ไว้เสมอ ลบเฉพาะแคชแอปรุ่นเก่า
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && (!k.startsWith("cd-map-") || k === "cd-map-food-v1")).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.endsWith("/data/trending.json")) return;   // OTA ที่เที่ยวเทรนด์: ไม่เก็บแคช ให้ตัวแอปเช็กเอง
  if (url.pathname.endsWith(".pmtiles")) return;   // ไฟล์แผนที่จัดการในหน้าเว็บเอง (Range request)
  if (url.pathname.includes("/food/")) {   // ข้อมูลร้านอาหารต่อเมือง: เก็บแยกถาวร (ไม่ลบตอนอัปเดตแอป) ใช้ออฟไลน์ได้หลังโหลดครั้งแรก
    e.respondWith(caches.open("cd-map-food-v2").then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => {
      const net = fetch(req).then(r => { if (r.ok && r.status === 200) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; }).catch(() => hit);
      return hit || net;
    })
  );
});
