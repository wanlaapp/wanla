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

// ===== เฉิงตูเชิงลึก (spots-cn-<เมือง>-deep.js, v130): key ไม่ซ้ำ · พิกัดในจีนและใกล้เมือง · เครดิตรูปครบ · ขนาดไฟล์ · มื้อ/กลุ่ม/ประเภทย่อยถูกต้อง =====
{
  vm.runInContext("globalThis.CN_DEEP = CN_DEEP; globalThis.CN_SUB = CN_SUB;", ctx);
  const LIC = /^(CC BY(-SA)? [1-4]\.\d|CC0|Public domain)$/; let nNew = 0, nLab = 0, nMeal = 0, nWalk = 0, nNight = 0, nImg = 0;
  ok(ctx.CN_DEEP.every(c => ctx.CN.includes(c)), "CN_DEEP ต้องเป็นเมืองในรายการ");
  for (const c of ctx.CN_DEEP) {
    const fn = `spots-cn-${c}-deep.js`; ok(sw.includes(`"${fn}"`), "sw.js แคช " + fn); ok(!html.includes(fn), fn + " ต้องไม่อยู่ใน index.html (โหลดตามเมือง)");
    const src = rd(fn), rows = []; vm.runInContext(src.replace(/^cnDeep\(/m, "globalThis.__dp("), Object.assign(ctx, { __dp: (_, r) => rows.push(...r) }) && ctx);
    const kb = fs.statSync(path.join(root, fn)).size / 1024; ok(kb < 90, c + " deep ไฟล์ใหญ่เกิน 90KB " + kb.toFixed(0)); ok(rows.length <= 700, c + " deep แถวเกิน 700 " + rows.length);
    const L0 = ctx.SUGGEST[c], have = new Set(L0.map(s => s.zh)), kz = new Set(), n0 = L0.length;
    for (const r of rows) {
      const [flag, tg, sub, zh, en, lng, lat, meal, g, hours, th, tr, f, a, l, pw] = r;
      ok(typeof zh === "string" && zh, c + " deep ชื่อว่าง"); ok(!kz.has(zh), c + " deep key ซ้ำในไฟล์ " + zh); kz.add(zh);
      ok(ctx.CN_SUB[sub], c + " deep ประเภทย่อยไม่รู้จัก " + sub + " " + zh); ok("echs".includes(tg), c + " deep ประเภทผิด " + zh);
      ok(meal === undefined || Number.isInteger(meal) && meal >= 0 && meal <= 7, c + " deep มื้อผิด " + zh); ok(!meal || tg === "e" || tg === "c" || flag === 1, c + " deep มื้อใช้กับร้านกิน/คาเฟ่เท่านั้น " + zh);
      ok(!g || g === "w" || g === "n", c + " deep กลุ่มผิด " + zh); ok(hours === undefined || typeof hours === "string" && hours.length <= 40, c + " deep เวลาเปิดผิด " + zh);
      ok(th === undefined || typeof th === "string", c + " deep ชื่อไทยผิดชนิด " + zh); if (flag === 1) ok(!th, c + " deep แถวเติมข้อมูลห้ามมีชื่อไทย " + zh);
      ok(f ? LIC.test(l || "") && !/[\s"<>]/.test(f) : !a && !l, c + " deep เครดิตรูปไม่ครบ " + zh);
      if (flag === 0) {
        ok(!have.has(zh), c + " deep ซ้ำของเดิม " + zh); ok(Number.isFinite(lng) && Number.isFinite(lat) && lng > 73 && lng < 135 && lat > 18 && lat < 54, c + " deep พิกัดนอกจีน " + zh);
        ok(km([lng, lat], ctx.CITIES[c].center) < 60, c + " deep พิกัดไกลเมือง " + zh); nNew++;
      } else { nLab++; ok(have.has(zh), c + " deep แถวเติมข้อมูลหาของเดิมไม่เจอ " + zh); }
      if (meal) nMeal++; if (g === "w") nWalk++; if (g === "n") nNight++; if (f && a) nImg++;
    }
    vm.runInContext(src, ctx); ok(ctx.SUGGEST[c].length === n0 + nNew, c + " deep จำนวนที่เพิ่มไม่ตรง");
    const z = new Set(); for (const s of ctx.SUGGEST[c]) { ok(!z.has(s.zh), c + " หลังรวม deep ชื่อซ้ำ " + s.zh); z.add(s.zh); }
    console.log(c, "deep ใหม่", nNew, "เติมของเดิม", nLab, "ระบุมื้อ", nMeal, "ถนน/ย่านเก่า", nWalk, "ตลาดกลางคืน/ถนนอาหาร", nNight, "รูปโชว์", nImg, kb.toFixed(0) + "KB");
  }
}
ok(total > 1100, "รวม " + total);
console.log(bad ? "BAD " + bad : "OK " + total); process.exit(bad ? 1 : 0);
