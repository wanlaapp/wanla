// ตรวจข้อมูลจีนเพิ่ม (spots-cn-*.js): ชื่อจีนไม่ซ้ำในเมือง (รวมของเดิม) · พิกัดอยู่ใกล้เมือง · ลงทะเบียนใน sw.js/index.html · ไม่มีชื่อว่าง
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), rd = f => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("FAIL", m); } };
const ctx = vm.createContext({ document: {}, window: {}, TAGI: { eat: "🍜", cafe: "☕", see: "⛩️", shop: "🛍️" } });
vm.runInContext(["cities.js", "suggest.js", "spots.js", "japan.js", "spots-more.js"].map(rd).join("\n") + "\n;globalThis.SUGGEST = SUGGEST; globalThis.CITIES = CITIES;", ctx);
const before = {}; for (const c of Object.keys(ctx.SUGGEST)) before[c] = new Set(ctx.SUGGEST[c].map(s => s.zh));
vm.runInContext(rd("spots-cn.js") + "\n;globalThis.CN = CN_SPOT_CITIES;", ctx);
const sw = rd("sw.js"), html = rd("index.html"); let total = 0;
ok(html.includes('<script src="spots-cn.js">') && sw.includes('"spots-cn.js"'), "spots-cn.js ลงทะเบียน");
ok(!/<script src="spots-cn-/.test(html), "ไฟล์รายเมืองต้องไม่อยู่ใน index.html (โหลดตามเมือง)");
const km = (a, b) => { const r = Math.PI / 180, dx = (a[0] - b[0]) * r * Math.cos((a[1] + b[1]) / 2 * r), dy = (a[1] - b[1]) * r; return 6371 * Math.hypot(dx, dy); };
for (const c of ctx.CN) {
  ok(sw.includes(`"spots-cn-${c}.js"`), "sw.js แคช " + c); ok(!!ctx.CITIES[c], "มีเมือง " + c);
  const n0 = ctx.SUGGEST[c].length; vm.runInContext(rd(`spots-cn-${c}.js`), ctx);
  const L = ctx.SUGGEST[c].slice(n0), z = new Set(); total += L.length;
  for (const s of L) {
    ok(s.zh && s.name, c + " ชื่อว่าง"); ok(!before[c].has(s.zh), c + " ซ้ำของเดิม " + s.zh); ok(!z.has(s.zh), c + " ซ้ำในชุด " + s.zh); z.add(s.zh);
    ok(Array.isArray(s.w) && km(s.w, ctx.CITIES[c].center) < (s.day ? 100 : 60), c + " พิกัดไกลเมือง " + s.zh);
    ok(s.day ? s.day > 0 && s.day <= 85 : true, c + " day " + s.zh);
  }
  console.log(c, L.length);
}
ok(total > 1100, "รวม " + total);
console.log(bad ? "BAD " + bad : "OK " + total); process.exit(bad ? 1 : 0);
