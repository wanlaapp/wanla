/* รันชุดตรวจทั้งหมดในคำสั่งเดียว พิมพ์เฉพาะข้อที่ตก (ประหยัด token)
   node scripts/verify.mjs            syntax + check-*.mjs + build-www
   node scripts/verify.mjs --smoke    เพิ่ม smoke.mjs (ต้องมี playwright) */
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
const ls = d => readdirSync(d).filter(f => /\.m?js$/.test(f)).sort();
const jobs = [
  ...ls(".").map(f => ["syntax " + f, ["--check", f]]),
  ...ls("scripts").map(f => ["syntax scripts/" + f, ["--check", "scripts/" + f]]),
  ...ls("scripts").filter(f => f.startsWith("check-")).map(f => [f, ["scripts/" + f]]),
  ["build-www.mjs", ["scripts/build-www.mjs"]],
  ...(process.argv.includes("--smoke") ? [["smoke.mjs", ["scripts/smoke.mjs"]]] : []),
];
let bad = 0;
for (const [name, args] of jobs) {
  const r = spawnSync(process.execPath, args, { encoding: "utf8", timeout: 300000, maxBuffer: 1 << 26 });
  if (r.status === 0) continue;
  bad++;
  const out = (r.stdout + "\n" + r.stderr).split("\n").filter(l => l.trim());
  const hits = out.filter(l => /FAIL|ล้มเหลว|Error|✗/.test(l));
  console.log(`FAIL ${name}\n` + (hits.length ? hits : out).slice(-8).map(l => "  " + l.slice(0, 240)).join("\n"));
}
console.log(bad ? `ตก ${bad} จาก ${jobs.length} งาน` : `PASS ${jobs.length} งาน`);
process.exit(bad ? 1 : 0);
