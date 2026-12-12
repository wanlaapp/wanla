// ทดสอบพิกัด/นำทางหลายประเทศ (เฟส 1): จีนต้องให้ค่าเหมือนก่อนเพิ่มญี่ปุ่นทุกตัว · ประเทศอื่นไม่แปลงพิกัด · ลิงก์นำทางตามประเทศ
// ค่าอ้างอิงจีน = ผลของ geo.js ก่อนแก้ (commit fcc9e3d) ของจุดใจกลางเมืองจีน 9 เมือง (GCJ -> WGS และ WGS -> GCJ)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const load = (ctx, f) => vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
let bad = 0;
const eq = (a, b, what) => { if (JSON.stringify(a) !== JSON.stringify(b)) { console.error("ผิด:", what, "\n  ได้ ", JSON.stringify(a), "\n  ควรเป็น", JSON.stringify(b)); bad++; } };
const near = (a, b, what, tol = 1e-9) => { if (a.some((v, i) => Math.abs(v - b[i]) > tol)) { console.error("ผิด:", what, a, b); bad++; } };

const CN = [
  { p: [104.065225, 30.656818], w: [104.06271861965011, 30.659240717118028], g: [104.06773138034988, 30.654395282881975] },
  { p: [116.397, 39.909], w: [116.39075649395504, 39.90759660271189], g: [116.40324350604497, 39.91040339728811] },
  { p: [121.473, 31.232], w: [121.4684745283141, 31.23393962237588], g: [121.4775254716859, 31.23006037762412] },
  { p: [126.63, 45.76], w: [126.62405601295858, 45.75806750601623], g: [126.63594398704141, 45.761932493983764] },
  { p: [106.55, 29.56], w: [106.54627966253102, 29.562846571458063], g: [106.55372033746897, 29.557153428541934] },
  { p: [113.3, 23.12], w: [113.2946257524204, 23.122640248247933], g: [113.30537424757959, 23.11735975175207] },
  { p: [114.03, 22.54], w: [114.02493344141146, 22.542780184895907], g: [114.03506655858854, 22.53721981510409] },
  { p: [108.95, 34.26], w: [108.9453214860192, 34.261572542188894], g: [108.95467851398081, 34.2584274578111] },
  { p: [120.16, 30.25], w: [120.15532182702522, 30.252339744159183], g: [120.16467817297477, 30.247660255840817] },
];
const ctx = vm.createContext({ window: {}, localStorage: { getItem: () => null }, console });
vm.runInContext("var __c = 'chengdu'; const tripCity = () => __c;", ctx);   // tripCity จริงอยู่ใน trips.js (ต้องใช้บัญชี/หน้าเว็บ) จำลองแทน
for (const f of ["geo.js", "data.js", "cities.js", "countries.js"]) load(ctx, f);
vm.runInContext("this.T = { checklistKey, GEO, CITIES, COUNTRIES, NAV, countryOfLL, placeCountry, tripCountry, countryOfCity, countryCities, markerUrl, navUrl, allUrl, setCity: c => { __c = c; } }", ctx);
const T = ctx.T;

// 1) จีนเหมือนเดิมทุกจุด
CN.forEach(r => { near(T.GEO.gcj2wgs(r.p), r.w, "gcj2wgs " + r.p); near(T.GEO.wgs2gcj(r.p), r.g, "wgs2gcj " + r.p); near(T.GEO.toWgs(r.p, "cn"), r.w, "toWgs cn " + r.p); });
// 2) ญี่ปุ่น: ไม่แปลง (โตเกียว เซนได โอซาก้า) ทั้งแบบระบุประเทศและแบบกรอบหยาบ
[[139.7005, 35.6595], [140.8828, 38.2602], [135.5023, 34.6937]].forEach(p => {
  eq(T.GEO.gcj2wgs(p), p, "gcj2wgs ไม่แปลงนอกจีน " + p); eq(T.GEO.wgs2gcj(p), p, "wgs2gcj ไม่แปลงนอกจีน " + p);
  eq(T.GEO.toWgs(p, "jp"), p, "toWgs jp"); eq(T.GEO.fromWgs(p, "jp"), p, "fromWgs jp");
});
// 3) ประเทศของเมือง/พิกัด
eq(T.countryOfCity("chengdu"), "cn", "เฉิงตู = cn"); eq(T.countryOfCity("tokyo"), "jp", "โตเกียว = jp"); eq(T.countryOfCity("sendai"), "jp", "เซนได = jp");
eq(T.countryOfLL([139.7005, 35.6595]), "jp", "ชิบูย่า = jp"); eq(T.countryOfLL([141.06, 38.372]), "jp", "มัตสึชิมะ = jp (ในกรอบเซนได)");
eq(T.countryOfLL([104.065225, 30.656818]), "cn", "เทียนฝู่ = cn"); eq(T.countryOfLL([126.63, 45.76]), "cn", "ฮาร์บิน = cn");
eq(T.countryCities("jp"), ["tokyo", "sendai", "osaka", "kyoto", "sapporo", "fukuoka"], "เมืองญี่ปุ่น"); eq(T.countryCities("cn").length, 13, "เมืองจีน 13 เมือง (v129 เพิ่ม คุนหมิง ลี่เจียง จางเจียเจี้ย ซูโจว)");
// 4) ลิงก์นำทาง: จีน = Amap เหมือนฟังก์ชันเดิมใน data.js ทุกตัวอักษร · ญี่ปุ่น = Google Maps WGS-84 (lat,lng)
const A = { zh: "天府广场", ll: [104.065225, 30.656818] }, B = { zh: "宽窄巷子", ll: [104.053614, 30.664581] };
eq(T.NAV.route(A, B, "walk", "cn"), T.navUrl(A, B, "walk"), "route cn เดิน = navUrl เดิม");
eq(T.NAV.route(A, B, "bus", "cn"), T.navUrl(A, B, "bus"), "route cn bus");
eq(T.NAV.pin(A, "cn"), T.markerUrl(A.ll, A.zh), "pin cn = markerUrl เดิม");
eq(T.NAV.all([A, B], "cn"), T.allUrl([A, B]), "all cn = allUrl เดิม");
const S = { zh: "浅草寺", ll: [139.79664, 35.71456] }, K = { zh: "東京スカイツリー", ll: [139.81072, 35.71006] };
eq(T.NAV.pin(S, "jp"), "https://www.google.com/maps/search/?api=1&query=35.714560,139.796640", "pin jp (lat,lng)");
eq(T.NAV.route(S, K, "bus", "jp"), "https://www.google.com/maps/dir/?api=1&origin=35.714560,139.796640&destination=35.710060,139.810720&travelmode=transit", "route jp transit");
eq(T.NAV.route(null, K, "walk", "jp"), "https://www.google.com/maps/dir/?api=1&destination=35.710060,139.810720&travelmode=walking", "route jp ปลายทางอย่างเดียว");
eq(T.NAV.route(S, K, "car", "jp").endsWith("travelmode=driving"), true, "route jp driving");
if (T.NAV.all([S, K], "jp").includes("amap")) { console.error("ผิด: ญี่ปุ่นห้ามมี amap"); bad++; }
// 5) placeCountry/tripCountry ตามเมืองของวัน
T.setCity("tokyo"); eq(T.tripCountry(), "jp", "tripCountry โตเกียว"); eq(T.placeCountry({ zh: "x" }), "jp", "จุดไม่มีพิกัด ใช้ประเทศของวัน");
T.setCity("chengdu"); eq(T.tripCountry(), "cn", "tripCountry เฉิงตู"); eq(T.placeCountry(A), "cn", "placeCountry จีน");
// 6) สถานะเช็กลิสต์แยกตามประเทศ (จีน = S.checks เดิม)
eq(T.checklistKey("cn"), "checks", "เช็กลิสต์จีนใช้ S.checks เดิม"); eq(T.checklistKey("jp"), "checksJp", "เช็กลิสต์ญี่ปุ่นแยก");
{ const S = { checks: { 0: true } }; for (const c of ["cn", "jp"]) { const k = T.checklistKey(c); S[k] = S[k] || {}; } S[T.checklistKey("jp")][0] = false; S[T.checklistKey("jp")][3] = true;
  eq([S.checks[0], S.checks[3], S.checksJp[0], S.checksJp[3]], [true, undefined, false, true], "ติ๊กจีน/ญี่ปุ่นไม่ปนกัน ค่าเดิมของจีนไม่หาย"); }
// 7) เบอร์ฉุกเฉินญี่ปุ่น (Gemini ยืนยัน 2026-12-08): ต้องมีครบ ห้ามมีเบอร์แฟกซ์/ที่ไม่ได้ยืนยัน
{ const c2 = vm.createContext({ SUGGEST: {}, esc: x => String(x) }); vm.runInContext(fs.readFileSync(path.join(root, "japan.js"), "utf8") + "\n;this.H = jpEmergencyHTML();", c2); const H = c2.H;
  for (const n of ["110", "119", "118", "050-3816-2787", "090-4435-7812", "03-5789-2449", "090-1895-0987", "090-2585-3027", "0120-794-082", "006633-800-553", "+1-303-967-1096", "00531-11-3886"]) eq(H.includes(">" + n + "<"), true, "เบอร์ " + n);
  for (const n of ["03-5789-2428", "03-5789-2439", "092-739-9088", "#9110", "0570-550-142", "Amex", "American Express", "นาโกยา", "ซัปโปโร"]) eq(H.includes(n), false, "ต้องไม่มี " + n);
  eq(H.includes('href="tel:+13039671096"') && H.includes('href="tel:006633800553"') && H.includes('href="tel:0503816 2787"'.replace(" ", "")), true, "ลิงก์ tel: เป็นตัวเลขล้วน (คง + ของ Visa)"); eq(H.includes("2026-12-08"), true, "ติดวันที่ตรวจ"); }
if (bad) { console.error(bad + " ข้อผิด"); process.exit(1); }
console.log("พิกัดและนำทางหลายประเทศผ่านทั้งหมด (จีน " + CN.length + " จุดเหมือนเดิม)");
