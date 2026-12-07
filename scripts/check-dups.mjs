// กันชื่อ const/let/function ซ้ำข้ามไฟล์ (สคริปต์ทุกไฟล์ใช้ขอบเขตเดียวกัน) · ซ้ำแล้วทั้งไฟล์จะไม่ทำงาน แต่ node --check จับไม่ได้
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const files = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]).filter(f => !f.startsWith("vendor/"));
const seen = new Map(); let bad = 0;
for (const f of files) {
  for (const line of fs.readFileSync(path.join(root, f), "utf8").split("\n")) {
    const m = line.match(/^(const|let|function|async function|class)\s+([A-Za-z_$][\w$]*)/);
    const names = m ? [m[2]] : [];
    const multi = line.match(/^(?:const|let)\s+(.*)/);   // const A = 1, B = 2;
    if (multi && !m) continue;
    if (multi) for (const x of multi[1].matchAll(/(?:^|,\s*)([A-Z][A-Z0-9_]{2,})\s*=/g)) if (x[1] !== m[2]) names.push(x[1]);
    for (const n of names) { if (seen.has(n) && seen.get(n) !== f) { console.error(`ซ้ำ: ${n} ใน ${seen.get(n)} และ ${f}`); bad++; } else seen.set(n, f); }
  }
}
if (bad) process.exit(1);
console.log("ไม่มีชื่อซ้ำข้ามไฟล์ (" + files.length + " ไฟล์)");
