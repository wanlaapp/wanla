// รายชื่อทุกที่ในแอปพร้อมหมุดปัจจุบัน (WGS-84) สำหรับ tools/audit_pins.py · อ่านจากไฟล์ข้อมูลของแอปตรงๆ ไม่ต้องเปิดเบราว์เซอร์
// ใช้: node tools/list-places.mjs > places-all.json
import fs from "fs"; import vm from "vm"; import path from "path"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), rd = f => fs.readFileSync(path.join(root, f), "utf8");
const ctx = vm.createContext({ document: {}, window: {}, console, TAGI: {} });
const run = f => vm.runInContext(rd(f), ctx, { filename: f }), has = f => fs.existsSync(path.join(root, f));
["cities.js", "geo.js", "suggest.js", "spots.js", "japan.js", "spots-more.js", "spots-cn.js", "poi.js", "poi-extra.js", "poi-th.js"].forEach(run);
const G = n => vm.runInContext(n, ctx);
for (const c of G("CN_SPOT_CITIES")) for (const f of [`spots-cn-${c}.js`, `spots-cn-${c}-deep.js`, `spots-cn-${c}-trips.js`, `spots-cn-${c}-nearby.js`, `spots-cn-photo-${c}.js`]) if (has(f)) run(f);
const S = G("SUGGEST"), P = G("POI"), jp = new Set(["tokyo", "sendai", "osaka", "kyoto", "sapporo", "fukuoka"]), GEO = G("GEO");
const back = ll => { let w = ll; for (let i = 0; i < 4; i++) { const g = GEO.wgs2gcj(w); w = [w[0] + ll[0] - g[0], w[1] + ll[1] - g[1]]; } return w; }, r6 = a => a.map(x => +x.toFixed(6));
const out = [];
for (const c in S) for (const s of S[c]) { const w = s.w || (s.ll ? (jp.has(c) ? s.ll : back(s.ll)) : null); if (s.zh && w) out.push(["s", c, s.zh, s.en || "", ...r6(w), s.tag || ""]); }
for (const c in P) for (const q of P[c]) if (q[2]) out.push(["p", c, q[2], q[3] || "", q[0], q[1], q[5] || ""]);
process.stdout.write(JSON.stringify({ jp: [...jp], centers: Object.fromEntries(Object.keys(S).map(c => [c, (G("CITIES")[c] || {}).center])), places: out }));
