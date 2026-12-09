// ตรวจ interests-core.js ด้วยข้อมูลจริงของแอป (SUGGEST · POI จาก OpenStreetMap · food/*.json · spot-extras)
// ใช้: node scripts/check-interests.mjs   (CI เรียกผ่าน check-spot-extras.mjs)
import fs from "node:fs";
import vm from "node:vm";
import { root, rd } from "./sx-lib.mjs";
let bad = 0; const ok = (c, m) => { if (!c) { console.error("✗ " + m); bad++; } else console.log("✓ " + m); };
const ctx = vm.createContext({ document: { addEventListener() { } }, window: {}, console });
const load = f => vm.runInContext(rd(f) + "\n", ctx, { filename: f });
vm.runInContext(rd("interests-core.js") + "\n;globalThis.__i = { INT_CATS, INT_IDS, intClean, intCats, intHits, INT_BOOST, intBoost, intWantsFood };", ctx);
vm.runInContext(rd("suggest.js") + "\n;globalThis.__s = SUGGEST;", ctx);
vm.runInContext(rd("poi.js") + "\n;globalThis.__p = POI;", ctx);
let jp = null; try { vm.runInContext(rd("japan.js") + "\n;globalThis.__j = typeof SUGGEST !== 'undefined' ? SUGGEST : null;", ctx); jp = ctx.__j; } catch (e) { /* japan.js ใช้ตัวแปรอื่นของแอป: ข้ามได้ */ }
const I = ctx.__i, SUG = ctx.__s, POI = ctx.__p;
const KIND_OF = r => r[5];
const sx = vm.createContext({ document: { addEventListener() { } }, esc: x => x, xhsUrl: x => x });
vm.runInContext(rd("spot-extras.js") + "\n;globalThis.__x = SX_DATA;", sx);
const SX = sx.__x;
const hasAngle = zh => { const e = SX[zh]; return !!(e && e.angle); };

// 1) ทุกหมวดต้องมีของจริงรองรับในข้อมูลแอป (ไม่ใส่หมวดที่ไม่มีข้อมูล)
const cnt = Object.fromEntries(I.INT_IDS.map(i => [i, 0]));
let total = 0;
for (const c of Object.keys(SUG)) for (const s of SUG[c]) { total++; I.intCats({ tag: s.tag, zh: s.zh, angle: hasAngle(s.zh) }).forEach(k => cnt[k]++); }
for (const c of Object.keys(POI)) for (const r of POI[c]) { total++; I.intCats({ tag: "see", kind: KIND_OF(r), zh: r[2], angle: hasAngle(r[2]) }).forEach(k => cnt[k]++); }
let foodRows = 0;
for (const f of fs.readdirSync(root + "/food").filter(x => x.endsWith(".json"))) for (const r of JSON.parse(fs.readFileSync(root + "/food/" + f, "utf8"))) { foodRows++; total++; I.intCats({ ft: r[4], cu: r[5] || "", zh: r[2] }).forEach(k => cnt[k]++); }
console.log("จำนวนสถานที่จริงต่อหมวด:", JSON.stringify(cnt), "· จากทั้งหมด", total, "(ร้านอาหาร", foodRows + ")");
for (const c of I.INT_CATS) ok(cnt[c.id] >= 5, `หมวด ${c.ico} ${c.th}: มีสถานที่จริงรองรับ ${cnt[c.id]} แห่ง (ต้อง ≥ 5)`);

// 2) กติกาจัดหมวด (ตัวอย่างจริง + กรณีขอบ)
const cats = it => I.intCats(it).sort().join("+");
ok(cats({ ft: "c", cu: "coffee_shop", zh: "X" }) === "cafe", "ร้านจาก food ชนิด c = คาเฟ่ (ไม่เป็นร้านอาหารซ้ำ)");
ok(cats({ ft: "r", cu: "hotpot", zh: "红景地火锅" }) === "eat+hotpot", "ร้านหม้อไฟ = ร้านอาหาร + หม้อไฟ·หมาล่า");
ok(cats({ ft: "f", cu: "burger", zh: "德克士" }) === "", "ฟาสต์ฟู้ดไม่เข้าหมวดไหน (ไม่เดา)");
ok(cats({ tag: "see", kind: "museum", zh: "成都博物馆" }) === "museum" && cats({ kind: "zoo", tag: "see", zh: "成都大熊猫繁育研究基地" }) === "family", "kind ของ OSM → หมวด (museum / zoo)");
ok(cats({ tag: "see", zh: "成都大熊猫繁育研究基地" }) === "family", "ที่เที่ยวแนะนำไม่มี kind: อ่านจากชื่อจีน (熊猫 = สวนสัตว์·สวนสนุก)");
ok(cats({ tag: "see", zh: "不认识的地方" }) === "", "ไม่รู้จักหมวด = ไม่ได้หมวด (ไม่เดา)");
ok(cats({ tag: "see", zh: "不认识的地方", angle: true }) === "photo", "มีมุมถ่ายรูปใน spot-extras = 📸");
ok(I.intClean(["cafe", "cafe", "xx", 3, null, "photo"]).join() === "cafe,photo" && I.intClean("cafe").length === 0 && I.intClean(undefined).length === 0, "intClean: ตัดซ้ำ/ค่าแปลก/ไม่ใช่อาร์เรย์");
const it = { ft: "c", cu: "coffee_shop", zh: "X" };
ok(I.intBoost(it, ["cafe"], true) === I.INT_BOOST && I.intBoost(it, ["cafe"], false) === 0 && I.intBoost(it, [], true) === 0 && I.intBoost(it, ["shop"], true) === 0, "คะแนนเพิ่มเฉพาะสมาชิกที่เลือกหมวดนั้น (ไม่ใช่สมาชิก/ไม่ได้เลือก/ไม่ตรง = 0)");
ok(I.intWantsFood(["cafe"]) && I.intWantsFood(["hotpot", "shop"]) && !I.intWantsFood(["shop", "temple"]), "ดึงร้านอาหารจาก food/*.json เฉพาะเมื่อเลือกหมวดกิน/คาเฟ่");

// 3) ผูกในโค้ดแอป: เฉพาะสมาชิก + ไม่แตะที่เก็บคลาวด์นอกจาก auth metadata (ไม่ใช้ SQL/ตาราง)
const ui = rd("interests.js"), nb = rd("nearby.js"), ac = rd("accounts.js");
ok(/intActive\s*=\s*\(\)\s*=>[^\n]*subActive/.test(ui) && /intNow\s*=\s*\(\)\s*=>\s*intActive\(\)\s*\?\s*intLoad\(\)\s*:\s*\[\]/.test(ui), "ความสนใจมีผลเฉพาะสมาชิก (subActive)");
ok(/\/auth\/v1\/user/.test(ui) && !/\/rest\/v1|\.from\(|rpc\(/.test(ui), "ผูกบัญชีผ่าน auth user_metadata เท่านั้น (ไม่มี REST/SQL ตาราง)");
ok(/ints\s*=\s*typeof intNow/.test(nb) && /intNow\(\)/.test(nb), "หน้าที่เที่ยวใกล้ๆ ใช้ intNow() (ไม่ใช่สมาชิก = เรียงเหมือนเดิม)");
ok(/cd-int-v1:u:/.test(ac), "ลบบัญชี: ลบความสนใจของบัญชีนั้นด้วย");
if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
console.log("interests checks passed");
