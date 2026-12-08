/* ตรวจวันหยุด/คนแน่นหลายประเทศ: ป้ายของจีนต้องเหมือนเดิมทุกตัวอักษร (ค่าอ้างอิงจับจาก holidays.js ก่อนทำ HOLIDAYS) + โครงของญี่ปุ่นยังว่าง (ห้ามใส่จากความจำ)
   ใช้: node scripts/check-holidays.mjs */
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let tc = "cn", view = {};
const sb = { esc: x => x, tripISO: () => "", parseISO: s => new Date(s), S: { days: [{ city: "chengdu" }, { city: "tokyo" }] }, ALL: {}, cityOf: () => "chengdu", activeTrip: () => ({}),
  CITIES: { chengdu: { country: "cn" }, tokyo: { country: "jp" } }, countryOfCity: k => ({ chengdu: "cn", tokyo: "jp" }[k] || "cn"), tripCountry: () => tc, TH_MON: [], save() {} };
vm.createContext(sb);
vm.runInContext(fs.readFileSync(path.join(root, "holidays.js"), "utf8") + "\n;globalThis.__x={HOLIDAYS,crowdOf,cnCrowd,holView,crowdsOn,holViewForDay,holCellCls};", sb);
const X = sb.__x; let fail = 0;
const ok = (n, c) => { if (!c) { fail++; console.log("FAIL " + n); } };
const EXP = {"2027-02-04":{"lv":2,"kind":"pre","txt":"🇨🇳 วันก่อนตรุษจีน (春节) คนเริ่มเดินทางกลับบ้าน สถานีรถไฟและสนามบินแน่น"},"2027-02-05":{"lv":3,"kind":"hol","txt":"🇨🇳 ตรุษจีน (春节) · คนล้นสุดๆ ตั๋วและห้องพักแพงมาก คิวที่เที่ยวยาว"},"2027-02-14":{"lv":2,"kind":"post","txt":"🇨🇳 วันหลังตรุษจีน (春节) คนเดินทางกลับ สถานีรถไฟและสนามบินแน่น"},"2027-02-15":null,"2027-05-01":{"lv":3,"kind":"hol","txt":"🇨🇳 วันแรงงาน (劳动节) · คนล้นสุดๆ ตั๋วและห้องพักแพงมาก คิวที่เที่ยวยาว"},"2027-05-08":{"lv":0,"kind":"work","txt":"🇨🇳 วันทำงานชดเชย (คนจีนต้องไปทำงาน) ที่เที่ยวโล่งกว่าปกติ"},"2027-09-26":{"lv":0,"kind":"work","txt":"🇨🇳 วันทำงานชดเชย (คนจีนต้องไปทำงาน) ที่เที่ยวโล่งกว่าปกติ"},"2027-10-01":{"lv":3,"kind":"hol","txt":"🇨🇳 วันชาติจีน (国庆节) · คนล้นสุดๆ ตั๋วและห้องพักแพงมาก คิวที่เที่ยวยาว"},"2027-10-08":{"lv":2,"kind":"post","txt":"🇨🇳 วันหลังวันชาติจีน (国庆节) คนเดินทางกลับ สถานีรถไฟและสนามบินแน่น"},"2027-10-09":{"lv":0,"kind":"work","txt":"🇨🇳 วันทำงานชดเชย (คนจีนต้องไปทำงาน) ที่เที่ยวโล่งกว่าปกติ"},"2027-06-09":{"lv":1,"kind":"hol","txt":"🇨🇳 วันไหว้บะจ่าง (端午节) · วันหยุดสั้น คนเยอะเฉพาะที่เที่ยวในเมือง"},"2027-03-01":null};
for (const [d, e] of Object.entries(EXP)) { const g = X.cnCrowd(d), strip = g && JSON.stringify({ lv: g.lv, kind: g.kind, txt: g.txt }); ok("cn " + d, strip === (e && JSON.stringify({ lv: e.lv, kind: e.kind, txt: e.txt }))); }
ok("jp registry exists and is empty (no data from memory)", X.HOLIDAYS.jp && X.HOLIDAYS.jp.hols.length === 0 && X.crowdOf("jp", "2027-05-03") === null);
ok("default view = trip country (cn)", JSON.stringify(X.holView()) === '["cn"]');
tc = "jp"; ok("default view follows trip (jp)", JSON.stringify(X.holView()) === '["jp"]');
tc = "cn"; sb.ALL.holView = { mode: "cmp", a: "cn", b: "jp" }; ok("compare view", JSON.stringify(X.holView()) === '["cn","jp"]');
sb.ALL.holView = { mode: "cmp", a: "cn", b: "cn" }; ok("compare same country falls back to trip", JSON.stringify(X.holView()) === '["cn"]');
sb.ALL.holView = { mode: "one", one: "jp" }; ok("one view", JSON.stringify(X.holView()) === '["jp"]');
sb.ALL.holView = {}; ok("auto day view uses the day's own country", JSON.stringify(X.holViewForDay(1)) === '["jp"]' && JSON.stringify(X.holViewForDay(0)) === '["cn"]');
sb.ALL.holView = { mode: "cmp", a: "cn", b: "jp" }; ok("cell classes in compare mode", X.holCellCls("2027-10-02").join() === "cn");
console.log(fail ? fail + " ข้อไม่ผ่าน" : "วันหยุดหลายประเทศผ่านทั้งหมด (ป้ายจีนเหมือนเดิม)"); process.exit(fail ? 1 : 0);
