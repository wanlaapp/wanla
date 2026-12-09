/* ตรวจ data/trending.json ด้วยตัวตรวจชุดเดียวกับในแอป (trending.js) + กฎที่ห้ามพลาด
   ใช้: node scripts/check-trending.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0; const ok = (n, c) => { if (!c) { fail++; console.log("FAIL " + n); } };
const read = f => fs.readFileSync(path.join(root, f), "utf8");
const sb = { console, JSON, Date, Math, Set, Object, Array, String, Number, isFinite, Error, window: {}, localStorage: { getItem: () => null, setItem() {} }, document: {}, navigator: { onLine: true } };
sb.globalThis = sb; vm.createContext(sb);
const run = s => vm.runInContext(s, sb);
// สภาพแวดล้อมจำลอง: โหลด suggest/spots/japan/cities จริง แล้วค่อยโหลด trending.js
for (const f of ["cities.js", "suggest.js", "spots.js", "japan.js"]) { try { run(read(f).replace(/^(const|let) /gm, "var ")); } catch (e) { console.log("โหลด " + f + " ไม่ได้: " + e.message); fail++; } }
run("var LANG_EN_ZH = {};");
run(read("trending.js").replace(/^(const|let) /gm, "var ").replace(/^try \{ trAdopt[^\n]*\n/m, ""));
const raw = read("data/trending.json"); let p;
try { p = JSON.parse(raw); } catch (e) { console.log("FAIL trending.json ไม่ใช่ JSON: " + e.message); process.exit(1); }
sb.__p = p; const bad = run("trValidate(__p)"); ok("validator: " + bad, bad === null);
ok("ไม่มี w: null", !/"w"\s*:\s*null/.test(raw));
ok("ไม่มีแท็ก HTML", !/[<>]/.test(raw));
// เมืองญี่ปุ่นต้องบังคับ c:"jp" และ en เดิมห้ามเปลี่ยน
const enMap = () => run("(() => { const m = {}; for (const c of Object.keys(SUGGEST)) for (const s of SUGGEST[c]) m[c + '|' + s.zh] = s.en || ''; return JSON.stringify(m); })()");
const enBefore = JSON.parse(enMap());
const st = run("applyTrending(__p, '2026-12-09')");
const enAfter = JSON.parse(enMap());
ok("en ของจุดเดิมไม่เปลี่ยน (กัน check-season 119/119 พัง)", Object.keys(enBefore).every(k => !(k in enAfter) || enAfter[k] === enBefore[k]));
ok("รันซ้ำได้ผลเดิม (idempotent)", run("JSON.stringify(SUGGEST)") === (run("applyTrending(__p, '2026-12-09')"), run("JSON.stringify(SUGGEST)")));
run("applyTrending(null)"); ok("ล้างแล้วกลับฐานเดิม", run("JSON.stringify(SUGGEST)") === run("JSON.stringify(TR_BASE)"));
// ไฟล์เสียต้องถูกปฏิเสธ
const rej = (n, o) => { sb.__o = o; ok("ปฏิเสธ: " + n, run("trValidate(__o)") !== null); };
rej("schema ผิด", { ...p, schema: 2 }); rej("เมืองไม่รู้จัก", { ...p, places: { xx: [] } });
rej("มีแท็ก HTML", { ...p, places: { tokyo: [{ zh: "<b>x</b>" }] } });
rej("w เป็น null", { ...p, places: { tokyo: [{ zh: "x", w: null }] } });
rej("วันที่ผิด", { ...p, places: { tokyo: [{ zh: "x", valid_until: "2026-13-40" }] } });
rej("badge ผิด", { ...p, places: { tokyo: [{ zh: "x", badge: "zzz" }] } });
// คีย์พิเศษของ prototype ต้องถูกปฏิเสธสะอาด ไม่ throw และไม่ทำให้ Object.prototype / SUGGEST เสีย
{
  const snap = run("JSON.stringify(SUGGEST)"), protoKeys = Object.getOwnPropertyNames(Object.prototype).sort().join(",");
  const base = '"schema":1,"version":"bad","updated_at":"2026-12-09"', item = '[{"zh":"x","name":"x","tag":"see","desc":"x"}]';
  for (const k of ["__proto__", "constructor", "toString", "prototype"]) {
    const cases = { ["places." + k]: `{${base},"places":{"${k}":${item}}}`, ["hide." + k]: `{${base},"places":{},"hide":[{"city":"${k}","zh":"x"}]}` };
    for (const [n, js] of Object.entries(cases)) {
      let r, threw = false, ap = null;
      sb.__o = JSON.parse(js);
      try { r = run("trValidate(__o)"); } catch (e) { threw = true; }
      ok("validator ไม่ throw: " + n, !threw); ok("ปฏิเสธ: " + n, !threw && r !== null);
      try { run("applyTrending(__o, '2026-12-09')"); } catch (e) { ap = e; } ok("applyTrending ไม่พัง: " + n + (ap ? " " + ap.message : ""), !ap);
      ok("SUGGEST ไม่เสีย: " + n, run("JSON.stringify(SUGGEST)") === snap || (run("applyTrending(null)"), run("JSON.stringify(SUGGEST)") === snap));
      ok("Object.prototype ไม่เสีย: " + n, Object.getOwnPropertyNames(Object.prototype).sort().join(",") === protoKeys && run("({}).zh === undefined && ({}).x === undefined && Object.getOwnPropertyNames(Object.prototype).join(',')").length > 0);
    }
  }
  run("applyTrending(null)");
}
// payload ผิดรูปที่ส่งตรงเข้า trValidate และ applyTrending ต้องไม่ throw และไม่ทำให้ SUGGEST เพี้ยนจากฐาน
{
  // เคสออบเจ็กต์สร้างจาก payload ที่ถูกต้องแล้วทับเฉพาะ hide/places เพื่อให้ผ่านด่าน schema/version/updated_at และไปถึงด่าน hide/places จริง
  const V = o => Object.assign({}, p, o);
  const bads = [["hide:[null]", V({ places: {}, hide: [null] })], ["hide:'bad'", V({ places: {}, hide: "bad" })], ["places:null", V({ places: null })], ["places:[]", V({ places: [] })],
    ["tokyo:[null,'bad',[]]", V({ places: { tokyo: [null, "bad", []] } })], ["hide:['bad',[],1]", V({ places: {}, hide: ["bad", [], 1] })], ["string", "bad"], ["number", 123], ["array", []], ["null", null]];
  for (const [n, o] of bads) {
    sb.__o = o; let r, t1 = false, t2 = false;
    try { r = run("trValidate(__o)"); } catch (e) { t1 = true; }
    ok("trValidate ไม่ throw: " + n, !t1); ok("trValidate ปฏิเสธ: " + n, !t1 && r !== null);
    try { run("applyTrending(__o, '2026-12-09')"); } catch (e) { t2 = true; console.log(n + ": " + e.message); }
    ok("applyTrending ไม่ throw: " + n, !t2);
    ok("SUGGEST เท่าฐาน TR_BASE: " + n, run("JSON.stringify(SUGGEST)") === run("JSON.stringify(TR_BASE)"));
  }
}
run("applyTrending(__p, '2026-12-09')");   // ซ้อนทับจริงก่อนตรวจ c:'jp'
for (const c of Object.keys(p.places)) {
  const jp = run(`trIsJp(${JSON.stringify(c)})`);
  for (const t of p.places[c]) { if (jp) { sb.__c = c; sb.__z = t.zh; ok("jp ถูกบังคับ c:jp " + t.zh, run("(SUGGEST[__c].find(s => s.zh === __z) || {}).c === 'jp'")); } }
}
console.log(fail ? fail + " ข้อไม่ผ่าน" : "trending.json ผ่านทั้งหมด (" + Object.values(p.places).reduce((a, b) => a + b.length, 0) + " รายการ · เพิ่ม " + st.added + " แก้ " + st.changed + " ซ่อน " + st.hidden + ")"); process.exit(fail ? 1 : 0);
