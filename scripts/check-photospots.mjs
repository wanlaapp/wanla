// ตรวจมุมถ่ายรูป (spots-cn-photo-*.js): ชื่อไม่ซ้ำในเมือง · พิกัดใกล้เมือง · เครดิตรูปครบ (ผู้ถ่าย+ใบอนุญาต+ไฟล์) · ลงทะเบียน sw.js
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), rd = f => fs.readFileSync(path.join(root, f), "utf8");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("FAIL", m); } };
const ctx = vm.createContext({ document: {}, window: {}, TAGI: { eat: "🍜", cafe: "☕", see: "⛩️", shop: "🛍️" } });
vm.runInContext(["cities.js", "suggest.js", "spots.js", "japan.js", "spots-more.js", "spots-cn.js"].map(rd).join("\n") + "\n;globalThis.SUGGEST = SUGGEST; globalThis.CITIES = CITIES; globalThis.CN = CN_SPOT_CITIES; globalThis.phCardHTML = phCardHTML; globalThis.phNameOk = phNameOk;", ctx);
ctx.esc = s => String(s);
const sw = rd("sw.js"), html = rd("index.html");
const km = (a, b) => { const r = Math.PI / 180, dx = (a[0] - b[0]) * r * Math.cos((a[1] + b[1]) / 2 * r), dy = (a[1] - b[1]) * r; return 6371 * Math.hypot(dx, dy); };
const LIC = /^(CC BY(-SA)? [1-4]\.\d|CC0|Public domain)$/;
ok(!/<script src="spots-cn-photo-/.test(html), "ไฟล์มุมถ่ายรูปต้องไม่อยู่ใน index.html (โหลดตามเมือง)");
let nNew = 0, nBadge = 0, nImg = 0, nHide = 0;
for (const c of ctx.CN) {
  ok(sw.includes(`"spots-cn-photo-${c}.js"`), "sw.js แคช photo " + c);
  vm.runInContext(rd(`spots-cn-${c}.js`), ctx); const before = new Set(ctx.SUGGEST[c].map(s => s.zh)); const n0 = ctx.SUGGEST[c].length;
  vm.runInContext(rd(`spots-cn-photo-${c}.js`), ctx);
  const L = ctx.SUGGEST[c], added = L.slice(n0), seen = new Set();
  for (const s of L) { ok(!seen.has(s.zh), c + " ชื่อซ้ำ " + s.zh); seen.add(s.zh); }
  for (const s of added) {
    nNew++; ok(!before.has(s.zh), c + " ซ้ำของเดิม " + s.zh);
    ok(Array.isArray(s.w) && Number.isFinite(s.w[0]) && Number.isFinite(s.w[1]) && km(s.w, ctx.CITIES[c].center) < 60, c + " พิกัดผิด/ไกลเมือง " + s.zh);
  }
  for (const s of L) if (s.pw) { if (!s.ps) nBadge++; }
  for (const s of L) if (s.ph) {
    const p = s.ph; ok(p.f && !/[\s"<>]/.test(p.f), c + " ชื่อไฟล์ผิด " + s.zh); ok(LIC.test(p.l), c + " ใบอนุญาต " + s.zh + " " + p.l);
    if (p.a) { nImg++; ok(ctx.phNameOk(p.a), c + " ผู้ถ่ายต้องเป็นชื่อ ไม่ใช่ URL/อีเมล/ข้อความยาว " + s.zh + " " + p.a); const h = ctx.phCardHTML(s); ok(h.includes(p.a) && h.includes(p.l) && h.includes("commons.wikimedia.org/wiki/File:"), c + " เครดิตไม่ครบ " + s.zh); ok(h.includes("width=480") && h.includes('loading="lazy"'), c + " รูปต้อง lazy/480 " + s.zh); }
    else { nHide++;  const h = ctx.phCardHTML(s); ok(!h.includes("<img") && h.includes("commons.wikimedia.org"), c + " ไม่มีผู้ถ่ายต้องไม่โชว์รูป " + s.zh); }
  }
  // ไฟล์ข้อมูล: key ซ้ำในไฟล์เดียวกัน · พิกัดเป็นตัวเลขในจีน · เครดิตครบ (มีไฟล์ต้องมีใบอนุญาต ไม่มีไฟล์ห้ามมีผู้ถ่ายลอย) · ขนาดไฟล์ไม่ทำให้ลิสต์ช้า
  const rows = []; vm.runInContext(rd(`spots-cn-photo-${c}.js`).replace(/^cnPhoto\(/m, "globalThis.__ph("), Object.assign(ctx, { __ph: (_, r) => rows.push(...r) }) && ctx);
  const kz = new Set(); for (const r of rows) {
    ok(!kz.has(r[1]), c + " key ซ้ำในไฟล์ " + r[1]); kz.add(r[1]);
    if (r[0] === 0) ok(r[3] > 73 && r[3] < 135 && r[4] > 18 && r[4] < 54, c + " พิกัดนอกจีน " + r[1]);
    ok(r[6] ? LIC.test(r[8]) : !r[7] && !r[8], c + " เครดิตไม่ครบ " + r[1]);
    ok(r[9] === undefined || typeof r[9] === "string", c + " ชื่อไทยผิดชนิด " + r[1]);
    if (r[0] === 1) ok(r[9] === undefined || !r[9], c + " แถวติดป้ายห้ามมีชื่อไทย " + r[1]);
  }
  const kb = fs.statSync(path.join(root, `spots-cn-photo-${c}.js`)).size / 1024; ok(kb < 40, c + " ไฟล์ใหญ่เกิน 40KB " + kb.toFixed(0)); ok(rows.length <= 200, c + " แถวเกิน 200 " + rows.length);
  console.log(c, "ใหม่", added.length);
}
console.log("ใหม่", nNew, "ป้ายของเดิม", nBadge, "รูปโชว์", nImg, "รูปซ่อน", nHide);
ok(nNew >= 500, "จุดใหม่น้อยเกิน " + nNew); ok(nImg >= 500, "รูปโชว์น้อยเกิน " + nImg);
console.log(bad ? "BAD " + bad : "OK"); process.exit(bad ? 1 : 0);
