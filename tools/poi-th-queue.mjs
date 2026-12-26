// พิมพ์คิวที่เที่ยวจีนที่ยังไม่มีชื่อไทย (คะแนนสูงก่อน) รูปแบบ เมือง|ชื่อจีน|อังกฤษ|ประเภท
// ใช้: node tools/poi-th-queue.mjs [จำนวน=100] [คะแนนต่ำสุด=4]
import { readFileSync, readdirSync } from "node:fs";
const rd = f => readFileSync(f, "utf8"), [n = 100, min = 4] = process.argv.slice(2).map(Number);
const POI = new Function(["poi.js", "poi-extra.js", "poi-th.js"].map(rd).join("\n") + "\nreturn POI")();
const JP = ["tokyo", "sendai", "osaka", "kyoto", "sapporo", "fukuoka"], HK = [114.03, 22.49, 114.4, 22.56];   // เขตนิวเทร์ริทอรีส์ของฮ่องกงที่ติดมาในกรอบเซินเจิ้น
const TH = /[\u0E00-\u0E7F]/, spots = new Set();   // ชื่อจีนที่ชุดคัดมือมีชื่อไทยแล้ว (แถวเดียวกันมีตัวไทย) = ไม่ต้องแปลซ้ำ
for (const f of readdirSync(".").filter(f => /^(spots|suggest).*\.js$/.test(f)))
  for (const l of rd(f).split(/\n|\],\[|\},\{/)) if (TH.test(l)) for (const m of l.matchAll(/"([^"]*[\u3400-\u9fff][^"]*)"/g)) spots.add(m[1]);
const q = Object.keys(POI).filter(c => !JP.includes(c)).flatMap(c => POI[c]
  .filter(r => !r[4] && r[6] >= min && /[\u3400-\u9fff]/.test(r[2]) && !spots.has(r[2]) && !(c === "shenzhen" && /[門龍廟葉鏡書觀寺岭嶺]/.test(r[2]) && r[0] > HK[0] && r[1] < HK[3]))
  .map(r => ({ s: r[6], l: [c, r[2], r[3] || r[7] || "", r[5]].join("|") }))).sort((a, b) => b.s - a.s);
q.slice(0, n).forEach(x => console.log(x.l));
console.error(`เหลือ ${q.length} แห่ง (คะแนน ≥ ${min})`);
