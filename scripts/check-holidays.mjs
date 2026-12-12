/* ตรวจวันหยุด/คนแน่นหลายประเทศ: ป้ายของจีนต้องเหมือนเดิมทุกตัวอักษร (ค่าอ้างอิงจับจาก holidays.js ก่อนทำ HOLIDAYS) + ญี่ปุ่น 2026-2027: 18/17 วัน, 3 ชนิดพิเศษ, ช่วงคนแน่น, ไม่มีข้อมูลนอกช่วง
   ใช้: node scripts/check-holidays.mjs */
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let tc = "cn", view = {};
const sb = { esc: x => x, tripISO: () => "", parseISO: s => new Date(s), S: { days: [{ city: "chengdu" }, { city: "tokyo" }] }, ALL: {}, cityOf: () => "chengdu", activeTrip: () => ({}),
  CITIES: { chengdu: { country: "cn" }, tokyo: { country: "jp" } }, countryOfCity: k => ({ chengdu: "cn", tokyo: "jp", sendai: "jp" }[k] || "cn"), tripCountry: () => tc, TH_MON: [], save() {} };
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root, "holidays.js"), "utf8") + "\n;globalThis.__x={skyUrl,HOLIDAYS,crowdOf,cnCrowd,holView,crowdsOn,holViewForDay,holCellCls,holHasYear,holCovered,recommendCities,CITY_SEASON,iso2n,n2iso};", sb);
const X = sb.__x; let fail = 0;
const ok = (n, c) => { if (!c) { fail++; console.log("FAIL " + n); } };
const EXP = {"2027-02-04":{"lv":2,"kind":"pre","txt":"🇨🇳 วันก่อนตรุษจีน (春节) คนเริ่มเดินทางกลับบ้าน สถานีรถไฟและสนามบินแน่น"},"2027-02-05":{"lv":3,"kind":"hol","txt":"🇨🇳 ตรุษจีน (春节) · คนล้นสุดๆ ตั๋วและห้องพักแพงมาก คิวที่เที่ยวยาว"},"2027-02-14":{"lv":2,"kind":"post","txt":"🇨🇳 วันหลังตรุษจีน (春节) คนเดินทางกลับ สถานีรถไฟและสนามบินแน่น"},"2027-02-15":null,"2027-05-01":{"lv":3,"kind":"hol","txt":"🇨🇳 วันแรงงาน (劳动节) · คนล้นสุดๆ ตั๋วและห้องพักแพงมาก คิวที่เที่ยวยาว"},"2027-05-08":{"lv":0,"kind":"work","txt":"🇨🇳 วันทำงานชดเชย (คนจีนต้องไปทำงาน) ที่เที่ยวโล่งกว่าปกติ"},"2027-09-26":{"lv":0,"kind":"work","txt":"🇨🇳 วันทำงานชดเชย (คนจีนต้องไปทำงาน) ที่เที่ยวโล่งกว่าปกติ"},"2027-10-01":{"lv":3,"kind":"hol","txt":"🇨🇳 วันชาติจีน (国庆节) · คนล้นสุดๆ ตั๋วและห้องพักแพงมาก คิวที่เที่ยวยาว"},"2027-10-08":{"lv":2,"kind":"post","txt":"🇨🇳 วันหลังวันชาติจีน (国庆节) คนเดินทางกลับ สถานีรถไฟและสนามบินแน่น"},"2027-10-09":{"lv":0,"kind":"work","txt":"🇨🇳 วันทำงานชดเชย (คนจีนต้องไปทำงาน) ที่เที่ยวโล่งกว่าปกติ"},"2027-06-09":{"lv":1,"kind":"hol","txt":"🇨🇳 วันไหว้บะจ่าง (端午节) · วันหยุดสั้น คนเยอะเฉพาะที่เที่ยวในเมือง"},"2027-03-01":null};
for (const [d, e] of Object.entries(EXP)) { const g = X.cnCrowd(d), strip = g && JSON.stringify({ lv: g.lv, kind: g.kind, txt: g.txt }); ok("cn " + d, strip === (e && JSON.stringify({ lv: e.lv, kind: e.kind, txt: e.txt }))); }
/* ญี่ปุ่น: วันที่อ้างอิงจาก 内閣府 syukujitsu.csv (Nova รวบรวม, Gemini เทียบทีละวัน) ใส่ซ้ำตรงนี้แบบแยกเพื่อกันแก้พลาด */
const JP26 = "01-01 01-12 02-11 02-23 03-20 04-29 05-03 05-04 05-05 05-06 07-20 08-11 09-21 09-22 09-23 10-12 11-03 11-23".split(" ").map(d => "2026-" + d);
const JP27 = "01-01 01-11 02-11 02-23 03-21 03-22 04-29 05-03 05-04 05-05 07-19 08-11 09-20 09-23 10-11 11-03 11-23".split(" ").map(d => "2027-" + d);
const jh = X.HOLIDAYS.jp, offY = y => jh.hols.filter(h => h.a.startsWith(y)).map(h => h.a);
ok("jp 2026 = 18 official days", offY("2026").length === 18 && JSON.stringify(offY("2026")) === JSON.stringify(JP26));
ok("jp 2027 = 17 official days", offY("2027").length === 17 && JSON.stringify(offY("2027")) === JSON.stringify(JP27));
const typ = d => (jh.hols.find(h => h.a === d) || {}).t;
ok("jp 2026-05-06 is 振替休日", typ("2026-05-06") === "sub" && /振替休日/.test(jh.hols.find(h => h.a === "2026-05-06").n));
ok("jp 2026-09-22 is 国民の休日", typ("2026-09-22") === "natl" && /国民の休日/.test(jh.hols.find(h => h.a === "2026-09-22").n));
ok("jp 2027-03-22 is 振替休日", typ("2027-03-22") === "sub");
ok("jp only 3 special days", jh.hols.filter(h => h.t !== "std").length === 3);
const J = d => X.crowdOf("jp", d);
ok("jp Golden Week 2026: 4/29 official+peak, 4/30 & 5/1 nothing, 5/2 peak only, 5/6 both, 5/7 none", J("2026-04-29").kind === "hol" && /ช่วงคนแน่น/.test(J("2026-04-29").txt) && J("2026-04-30") === null && J("2026-05-01") === null && J("2026-05-02").kind === "peak" && J("2026-05-06").kind === "hol" && J("2026-05-07") === null);
ok("jp Golden Week 2027: 4/29, 4/30 none, 5/1-5/5, 5/6 none", J("2027-04-29").lv === 3 && J("2027-04-30") === null && J("2027-05-01").kind === "peak" && J("2027-05-05").lv === 3 && J("2027-05-06") === null);
ok("jp Obon 8/13-16 both years is peak, not official", ["2026", "2027"].every(y => ["13", "14", "15", "16"].every(d => { const c = J(y + "-08-" + d); return c && c.kind === "peak" && /ไม่ใช่วันหยุดราชการ/.test(c.txt); }) && J(y + "-08-12") === null && J(y + "-08-17") === null));
ok("jp New Year 12/29-1/3 (peak; only 1/1 official)", J("2026-12-29").kind === "peak" && J("2026-12-31").kind === "peak" && J("2027-01-01").kind === "hol" && J("2027-01-02").kind === "peak" && J("2027-01-03").kind === "peak" && J("2027-01-04") === null && J("2026-01-02").kind === "peak");
ok("jp Silver Week 2026 9/19-9/23 yes, 2027 none", ["19", "20", "21", "22", "23"].every(d => J("2026-09-" + d) && J("2026-09-" + d).lv >= 2) && J("2026-09-19").kind === "peak" && J("2026-09-18") === null && J("2027-09-21") === null && J("2027-09-22") === null && J("2027-09-19") === null);
ok("jp official-only day text marks วันหยุดราชการ", /วันหยุดราชการ/.test(J("2026-11-03").txt) && !/ช่วงคนแน่น/.test(J("2026-11-03").txt));
ok("jp no data outside 2026-2027 (no guessing)", J("2025-05-05") === null && J("2028-01-01") === null && J("2028-05-03") === null && !X.holHasYear("jp", 2028) && !X.holHasYear("jp", 2025) && X.holHasYear("jp", 2026) && X.holHasYear("jp", 2027) && !X.holCovered("jp", "2028-01-01"));
ok("jp has no work-swap days and cn untouched by jp data", jh.work.length === 0 && X.cnCrowd("2026-05-03") === null);
ok("jp peaks never overlap-merge into cn view", X.holCellCls("2027-08-13").length === 0);
ok("default view = trip country (cn)", JSON.stringify(X.holView()) === '["cn"]');
tc = "jp"; ok("default view follows trip (jp)", JSON.stringify(X.holView()) === '["jp"]');
tc = "cn"; sb.ALL.holView = { mode: "cmp", a: "cn", b: "jp" }; ok("compare view", JSON.stringify(X.holView()) === '["cn","jp"]');
sb.ALL.holView = { mode: "cmp", a: "cn", b: "cn" }; ok("compare same country falls back to trip", JSON.stringify(X.holView()) === '["cn"]');
sb.ALL.holView = { mode: "one", one: "jp" }; ok("one view", JSON.stringify(X.holView()) === '["jp"]');
sb.ALL.holView = {}; ok("auto day view uses the day's own country", JSON.stringify(X.holViewForDay(1)) === '["jp"]' && JSON.stringify(X.holViewForDay(0)) === '["cn"]');
sb.ALL.holView = { mode: "one", one: "jp" }; ok("day card: China day still has cn when jp selected", JSON.stringify(X.holViewForDay(0)) === '["cn","jp"]' && JSON.stringify(X.holViewForDay(1)) === '["jp"]' && X.crowdsOn("2027-02-05", X.holViewForDay(0)).some(c => c.c === "cn") && /ตรุษจีน/.test(X.crowdsOn("2027-02-05", X.holViewForDay(0))[0].txt));
sb.ALL.holView = { mode: "one", one: "cn" }; ok("day card: Japan day also shows jp when cn selected", JSON.stringify(X.holViewForDay(1)) === '["jp","cn"]' && JSON.stringify(X.holViewForDay(0)) === '["cn"]');
sb.ALL.holView = { mode: "cmp", a: "cn", b: "jp" }; ok("day card compare keeps both, no duplicates", JSON.stringify(X.holViewForDay(0)) === '["cn","jp"]' && JSON.stringify(X.holViewForDay(1)) === '["cn","jp"]');
sb.ALL.holView = { mode: "one", one: "jp" }; ok("calendar view unaffected (only jp)", JSON.stringify(X.holView()) === '["jp"]');
sb.ALL.holView = { mode: "cmp", a: "cn", b: "jp" }; ok("cell classes in compare mode", X.holCellCls("2027-10-02").join() === "cn");
/* v100: recommendCities — จีนต้องได้ผลเดิม (คำนวณซ้ำตามสูตรเดิมด้วย cnCrowd) · ญี่ปุ่นได้เฉพาะโตเกียว/เซนได */
{
  const old = (a, b) => { const n0 = X.iso2n(a), n1 = X.iso2n(b), days = n1 - n0 + 1; return Object.keys(X.CITY_SEASON).filter(k => k !== "tokyo" && k !== "sendai").map(k => { let sum = 0, crowd = 0, hol = 0; for (let n = n0; n <= n1; n++) { const iso = X.n2iso(n), c = X.cnCrowd(iso); sum += X.CITY_SEASON[k].s[+iso.slice(5, 7) - 1]; if (c && c.lv >= 2) crowd++; if (c && c.kind === "hol") hol++; } return { k, score: sum / days - crowd / days * 1.2, crowd, hol }; }).sort((x, y) => y.score - x.score); };
  for (const [a, b] of [["2027-02-03", "2027-02-12"], ["2026-10-01", "2026-10-08"], ["2027-05-01", "2027-05-05"], ["2026-12-05", "2026-12-12"]]) {
    const n = X.recommendCities(a, b).map(c => ({ k: c.k, score: c.score, crowd: c.crowd, hol: c.hol })), n2 = X.recommendCities(a, b, "cn").map(c => ({ k: c.k, score: c.score, crowd: c.crowd, hol: c.hol }));
    ok("recommend cn same as before " + a, JSON.stringify(n) === JSON.stringify(old(a, b)) && JSON.stringify(n2) === JSON.stringify(n) && n.length === 9);
  }
  const J = X.recommendCities("2026-04-29", "2026-05-06", "jp");
  ok("recommend jp lists only Japan cities", J.map(c => c.k).sort().join() === "sendai,tokyo");
  ok("recommend jp Golden Week has crowd and holidays", J.every(c => c.crowd > 0 && c.hol > 0 && c.nodata === 0));
  const J2 = X.recommendCities("2028-01-05", "2028-01-09", "jp");
  ok("recommend jp outside coverage: no guess, nodata counted", J2.every(c => c.nodata === 5 && c.crowd === 0 && c.hol === 0));
  ok("recommend jp season April > August", X.recommendCities("2027-04-10", "2027-04-12", "jp")[0].score > X.recommendCities("2027-08-10", "2027-08-12", "jp")[0].score);
}
/* v129: ลิงก์ Skyscanner (ประกอบ URL เท่านั้น ไม่ดึงข้อมูล) */
ok("sky th url", X.skyUrl("BKK", "TYOA", "2027-04-29", "2027-05-06", "th") === "https://www.skyscanner.co.th/transport/flights/bkk/tyoa/270429/270506/");
ok("sky en url", X.skyUrl("cnx", "kix", "2026-12-30", "2027-01-03", "en") === "https://www.skyscanner.net/transport/flights/cnx/kix/261230/270103/");
ok("sky rejects bad input", X.skyUrl("BKK", "", "2027-04-29", "2027-05-06", "th") === "" && X.skyUrl("BKK", "NRT", "x", "2027-05-06", "th") === "" && X.skyUrl("B/K", "NRT", "2027-04-29", "2027-05-06", "th") === "");
console.log(fail ? fail + " ข้อไม่ผ่าน" : "วันหยุดหลายประเทศผ่านทั้งหมด (ป้ายจีนเหมือนเดิม)"); process.exit(fail ? 1 : 0);
