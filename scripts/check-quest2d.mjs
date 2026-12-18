/* ตรวจ "ลุยเมือง 2D" (quest2d.js): ส่วนแกน (วางด่านไม่ซ้อน เส้นทาง ความคืบหน้า XP) + กติกาความปลอดภัย + ไฟล์ที่ต้องเชื่อม
   ใช้: node scripts/check-quest2d.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0, n = 0; const ok = (name, c) => { n++; if (!c) { fail++; console.log("FAIL " + name); } };
const read = f => fs.readFileSync(path.join(root, f), "utf8");
const src = process.env.Q2D_FILE ? fs.readFileSync(process.env.Q2D_FILE, "utf8") : read("quest2d.js");
const sb = { console, Math, JSON, Object, Array, String, Number, isFinite, Set, Date }; sb.globalThis = sb; vm.createContext(sb);
vm.runInContext(src, sb);
const C = sb.Q2DCORE; ok("มี Q2DCORE", !!C);
if (!C) process.exit(1);

// 1) layout: ไม่ซ้อน ไม่หลุดกรอบ ไม่ชนจุดเริ่ม ทำซ้ำได้
const R = C.rng("seed-1"); const sizes = [[320, 240], [343, 300], [359, 420], [375, 360], [360, 200], [500, 400]];
let worst = 1e9, outside = 0, spawnHit = 0, total = 0;
for (let t = 0; t < 300; t++) {
  const [w, h] = sizes[t % sizes.length], cnt = 1 + Math.floor(R() * 30), mode = t % 5;
  const pts = Array.from({ length: cnt }, (_, i) => ({ ll: mode === 0 ? [104.06, 30.65] : mode === 1 ? [104.06 + i * 1e-7, 30.65] : mode === 2 ? [104 + R() * .002, 30.6 + R() * .002] : mode === 3 ? [104 + (i % 2) * 0.1, 30.6] : [104 + R() * .3, 30.5 + R() * .3] }));
  const L = C.layout(pts, w, h), L2 = C.layout(pts, w, h); total++;
  if (JSON.stringify(L) !== JSON.stringify(L2)) ok("layout ต้องทำซ้ำได้", false);
  if (L.pins.length !== cnt) ok("จำนวนหมุดต้องเท่าด่าน " + t, false);
  L.pins.forEach(p => { if (!(p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h) || !isFinite(p.x + p.y)) outside++; if (Math.hypot(p.x - L.spawn.x, p.y - L.spawn.y) < L.d - .6) spawnHit++; });
  for (let i = 0; i < cnt; i++) for (let j = i + 1; j < cnt; j++) worst = Math.min(worst, Math.hypot(L.pins[i].x - L.pins[j].x, L.pins[i].y - L.pins[j].y) - L.d);
}
ok("หมุดไม่ซ้อนกัน (ห่างไม่ต่ำกว่า d) · แย่สุด " + worst.toFixed(2), worst > -.6);
ok("หมุดอยู่ในกรอบเสมอ", outside === 0); ok("หมุดไม่ชนจุดเริ่มต้น", spawnHit === 0);
ok("ไม่มีด่านก็ไม่พัง", C.layout([], 360, 300).pins.length === 0);
// ลำดับเหนือ-ใต้ไม่สลับเมื่อมีที่พอ (หมุดเหนือกว่าอยู่บนกว่า)
const lo = C.layout([{ ll: [104, 30.9] }, { ll: [104, 30.1] }], 360, 400); ok("เหนืออยู่บน", lo.pins[0].y < lo.pins[1].y);

// 2) route
let rbad = 0; const R2 = C.rng("r");
for (let i = 0; i < 400; i++) { const a = { x: R2() * 300, y: R2() * 300 }, b = i % 7 === 0 ? { x: a.x, y: R2() * 300 } : i % 11 === 0 ? { x: a.x, y: a.y } : { x: R2() * 300, y: R2() * 300 }; const r = C.route(a, b);
  if (r[0].x !== a.x || r[0].y !== a.y) rbad++;
  const e = r[r.length - 1]; if (Math.abs(e.x - b.x) > .5 || Math.abs(e.y - b.y) > .5) rbad++;
  for (let k = 1; k < r.length; k++) { const dx = Math.abs(r[k].x - r[k - 1].x), dy = Math.abs(r[k].y - r[k - 1].y); if (dx > .01 && dy > .01) rbad++; if (dx < .01 && dy < .01) rbad++; } }
ok("เส้นทางตั้งฉาก ไม่มีช่วงศูนย์ ถึงปลายทาง", rbad === 0);

// 3) ความคืบหน้า / XP
const st = C.emptyStore(), keys = ["a", "b", "c"];
let r1 = C.checkin(st, "a", "d1", keys, 1); ok("เช็กอินแรกได้ 100 XP", r1.added === 100 && r1.bonus === 0 && !r1.dayDone);
r1 = C.checkin(st, "a", "d1", keys, 2); ok("เช็กซ้ำไม่ได้ XP เพิ่ม", r1.added === 0 && r1.dup && C.xpOf(st) === 100);
C.checkin(st, "b", "d1", keys, 3); r1 = C.checkin(st, "c", "d1", keys, 4);
ok("ครบวันได้โบนัส 50 หนึ่งครั้ง", r1.bonus === 50 && r1.dayDone && C.xpOf(st) === 350);
C.resetDay(st, "d1", keys); ok("ล้างวันแล้ว XP ของวันนั้นหาย", C.xpOf(st) === 0);
C.checkin(st, "a", "d1", keys, 1); C.checkin(st, "b", "d1", keys, 1); C.checkin(st, "c", "d1", keys, 1); ok("ครบวันอีกรอบได้โบนัสอีก (หลังล้าง)", C.xpOf(st) === 350);
ok("ด่านว่างไม่ได้โบนัส", C.checkin(C.emptyStore(), "x", "d", [], 1).bonus === 0);
ok("เลเวล", C.levelOf(0).lv === 1 && C.levelOf(299).lv === 1 && C.levelOf(300).lv === 2 && C.levelOf(650).into === 50);
ok("ชื่อเลเวลไม่พังเมื่อสูงมาก", typeof C.titleOf(999) === "string" && typeof C.titleOf(0) === "string");
const bad = C.sane(JSON.parse('{"done":{"a":1,"b":"x","__proto__":5,"c":null},"bonus":[1],"zz":1}'));
ok("sane ตัดค่าขยะ", Object.keys(bad.done).join() === "a" && Object.keys(bad.bonus).length === 0 && ({}).polluted === undefined);
ok("sane รับ null/ข้อความ", Object.keys(C.sane(null).done).length === 0 && Object.keys(C.sane("x").done).length === 0);
ok("คีย์ด่านแยกตามทริป/วัน", C.stopKey("t1", { id: "d1" }, { zh: "春熙路" }) !== C.stopKey("t2", { id: "d1" }, { zh: "春熙路" }) && C.stopKey("t", { id: "d1" }, { zh: "a" }) !== C.stopKey("t", { id: "d2" }, { zh: "a" }));
ok("isStop: ข้ามที่พัก/สนามบิน/ไม่มีพิกัด", C.isStop({ ll: [1, 2] }) && C.isStop({ kind: "stop", ll: [1, 2] }) && !C.isStop({ kind: "hotel", ll: [1, 2] }) && !C.isStop({ kind: "air", ll: [1, 2] }) && !C.isStop({ ll: [NaN, 2] }) && !C.isStop({}) && !C.isStop(null));
ok("escape HTML", C.esc('<img src=x onerror="a">&\'') === "&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;" && C.esc(null) === "");
ok("มินิภารกิจมีทุกประเภท", ["see", "eat", "shop", "cafe", undefined].every(t => C.missionOf({ tag: t }).length > 3));

// 4) กติกาความปลอดภัยของซอร์ส
const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
ok("ไม่เรียกเครือข่าย", !/\b(fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts)\b|https?:\/\//.test(code));
ok("ไม่เขียน S.done / ไม่แก้จุดในทริป", !/\bS\.done\b/.test(code) && !/\.points\s*(\.\s*(push|splice|pop|shift|unshift|sort|reverse)|=[^=])/.test(code) && !/\bS\.[a-z]+\s*=[^=]/.test(code) && !/((?<![.\w])(save|persist|saveS)\(|localStorage\.setItem\(\s*["']cd-)/.test(code));
ok("ไม่แตะ gate / แฟลก", !/gated\(|sharedTripsOn|communityOn|japanOn/.test(code));
ok("ไม่ใช้ eval/Function", !/\beval\s*\(|new Function/.test(code));
ok("เก็บความคืบหน้าในเครื่องคีย์เฉพาะ", /localStorage\.setItem\(KEY,/.test(code) && /"wanla-quest2d-v1"/.test(code));
ok("ค่าจากทริป (ชื่อ) ผ่าน esc ก่อนลง innerHTML", /esc\(p\.name \|\| p\.zh\)/.test(code) && /esc\(d\.short\)/.test(code));
// innerHTML ทุกจุดต้องไม่ต่อค่าดิบ: ตัวแปรที่ต่อใน innerHTML ต้องมี esc( อยู่ในนิพจน์เดียวกัน (ตรวจหยาบ ด้วยรายการที่รู้)
ok("ไม่มี p.name/p.zh ดิบใน HTML", !/\+\s*p\.(name|zh)\b/.test(code) && !/\+\s*d\.short\b/.test(code));

// 5) ไฟล์ที่ต้องเชื่อม
const sw = read("sw.js"), idx = read("index.html"), cfg = read("config.js");
ok("quest2d.js อยู่ใน FILES ของ sw.js", /FILES = \[[^\]]*"quest2d\.js"/.test(sw));
ok("CACHE ยังเป็น cd-trip-v129 (ห้าม bump)", /CACHE = "cd-trip-v129"/.test(sw));
ok("index.html โหลด quest2d.js หลัง app.js", idx.indexOf("quest2d.js") > idx.indexOf('src="app.js"') && idx.indexOf("quest2d.js") > 0);
ok("แฟลกยัง false", /sharedTripsOn:\s*false/.test(cfg) && /communityOn:\s*false/.test(cfg) && /japanOn:\s*false/.test(cfg));
// 6) EN: ทุกข้อความไทยที่ส่งผ่าน tx(...) และตารางมินิภารกิจ/ชื่อเลเวล ต้องมีคำแปล
const en = fs.readdirSync(root).filter(f => /^lang-en.*\.js$/.test(f)).map(read).join("\n");
const has = k => en.includes(JSON.stringify(k) + ":");
const need = new Set([...code.matchAll(/\btx\("([^"]+)"\)/g)].map(m => m[1]));
for (const m of code.matchAll(/(?:MISSION|TAGNAME)\s*=\s*\{([^}]*)\}/g)) for (const v of m[1].matchAll(/:\s*"([^"]+)"/g)) need.add(v[1]);
const tt = code.match(/TITLES = \[([^\]]*)\]/); if (tt) for (const v of tt[1].matchAll(/"([^"]+)"/g)) need.add(v[1]);
need.add("เดินสำรวจรอบๆ จุดนี้สักรอบ"); need.add("จุดแวะ");
const miss = [...need].filter(k => /[\u0E00-\u0E7F]/.test(k) && !has(k)); ok("ข้อความ UI มีคำแปลอังกฤษครบ (ขาด: " + miss.join(" | ") + ")", miss.length === 0);
ok("ไม่แก้ค่า en เดิม: คีย์ใหม่อยู่ท้าย lang-en-extra.js", read("lang-en-extra.js").lastIndexOf('"ตำนานแห่งเมือง"') > read("lang-en-extra.js").lastIndexOf('"ไม่ถูกต้อง (เลือกจังหวะใหม่)"'));
// 7) แก้ผลตรวจจอ (Gemini): 5 จุด
ok("1) mount() เรียก css() ให้ปุ่มทางเข้ามีสไตล์", /function mount\(\)\s*\{[\s\S]*?css\(\);[\s\S]*?insertAdjacentElement/.test(code));
ok("2) สีปุ่มฐานใช้ :where (specificity ต่ำ) และปุ่มที่เลือก/เช็กอินเป็น #fff", /:where\(#q2d\) button\{[^}]*color:inherit/.test(code) && !/#q2d button\{[^}]*color:inherit/.test(code.replace(/:where\(#q2d\) button/g, "")) && /\.q2-days button\.on\{[^}]*color:#fff/.test(code) && /\.q2-act button\.go\{[^}]*color:#fff/.test(code));
const iL = code.indexOf('id="q2-live"'); const stageHtml = iL > code.indexOf('class="q2-stage"') && iL < code.indexOf('id="q2-card"') ? "id=\"q2-live\"" : "";
ok("3) แถบข้อความ q2-live อยู่ในกรอบ stage และเป็น pill มีพื้นหลัง", /id="q2-live"/.test(stageHtml) && (code.match(/id="q2-live"/g) || []).length === 1 && /\.q2-live\{[^}]*border-radius:\d+px[^}]*background:var\(--surface\)/.test(code) && !/\.q2-live\{[^}]*top:56px/.test(code));
ok("4) ข้อความลอยบน canvas ถูก clamp ขอบ X", /measureText\(f\.t\)/.test(code) && /Math\.min\(Q\.w - hw/.test(code) && /strokeText\(f\.t, fx,/.test(code));
ok("5) setDay ล้างข้อความค้าง และวัน 0 ด่านปิดปุ่มเดิน/แจ้งว่ายังไม่มีด่าน", /function setDay[\s\S]*?clearTimeout\(say\.t\)[\s\S]*?#q2-live[\s\S]*?textContent = ""/.test(code) && /if \(!Q\.stops\.length\) \{ say\(tx\("ยังไม่มีด่านให้ลุย"\)\)/.test(code) && /nx\.setAttribute\("aria-disabled", "true"\)/.test(code));
// 8) โหมดผจญภัย 3D (Canvas 2D + โปรเจกชันเอง ไม่ใช้ WebGL)
ok("3D: โปรเจกชันเปอร์สเปกทีฟเอง pr(x,y,h) ใช้ yaw/pitch ของกล้อง และไม่ใช้ WebGL/Three/รูป", /function pr\(x, y, h\)/.test(code) && /CAM\.yaw/.test(code) && /CAM\.pitch/.test(code) && !/webgl|three\.js|THREE\./i.test(code) && /getContext\("2d"\)/.test(code) && !/new Image\b|\bImage\(/.test(code));
ok("3D: เรียงลำดับความลึก (painter) + เงา + สีหน้าด้านหน้า/ข้าง/หลังคา", /list\.sort\(function \(a, b\) \{ return b\[0\] - a\[0\]/.test(code) && /function box\(/.test(code) && /function roof\(/.test(code) && /ellipse\(cg\.x|ellipse\(g\.x/.test(code));
ok("3D: หมุนกล้องด้วยนิ้วลาก (onDrag yaw/pitch) และปุ่ม camL/camR ใน stage", /function onDrag/.test(code) && /CAM\.yawT \+= \(e\.clientX - d\.lx\)/.test(code) && /a === "camL"/.test(code) && /a === "camR"/.test(code) && /data-q2="camL"/.test(code) && /data-q2="camR"/.test(code) && /Math\.max\(\.6, Math\.min\(1\.25/.test(code) && /function camFit/.test(code));
ok("3D: ฉากมีภูเขา/แม่น้ำ+สะพาน/ซุ้มประตู/แผงตลาด/โคมไฟ/วัด/บ้าน/ต้นไม้/ไผ่", ["house","temple","archP","archB","stall","lamp","bridge","tree","pine","bamboo","mount"].every(k => new RegExp("\\b" + k + ": function").test(code)) && /Q\.bridgeX\.push/.test(code));
ok("3D: โหมดมืดมีโคมเรืองแสง ดาว หิ่งห้อย", /lampGlow\(/.test(code) && /sc\.stars/.test(code) && /sc\.flies/.test(code) && /FD \? /.test(code));
ok("3D: นักสำรวจมีหมวก/เป้/กล้อง/ผ้าพันคอปลิว/เงา และหันตามทิศเดิน (c.hd)", /function addChar/.test(code) && /"#B98B52"/.test(code) && /"#3F7D6B"/.test(code) && /"#2B2B2B"/.test(code) && /"#E24A31"/.test(code) && /Math\.sin\(t \/ 130/.test(code) && /c\.hd\b/.test(code) && /turnTo\(c, Math\.atan2/.test(code));
ok("3D: ท่าก้าวขา/แกว่งแขน + กระโดดตอนเช็กอิน (Q.jump) + ฝุ่น/รอยเท้าจำกัดจำนวน", /Q\.jump = \.7/.test(code) && /Q\.prints\.length < 40/.test(code) && /Q\.dust\.length < 24/.test(code) && /c\.ph/.test(code) && /Math\.sin\(/.test(code));
ok("3D: เดินได้ครบ: แตะหมุด / ปุ่มด่านถัดไป / D-pad 4 ทิศ (สัมพันธ์กับกล้อง) / คีย์บอร์ด", /Q\.spins/.test(code) && /function onCanvasUp/.test(code) && /walkTo\(/.test(code) && /ArrowUp: "u"/.test(code) && /wx = rx \* CT\.cy \+ rz \* CT\.sy/.test(code) && /เดินลุยด่านถัดไป/.test(code));
ok("3D: เมฆ/หิ่งห้อย/คลื่น/กล้องเคารพ reduced-motion (STILL) และไม่ขอเครือข่าย", /STILL = reduced\(\)/.test(code) && /STILL \?/.test(code) && /CAM\.fresh/.test(code) && !/fetch\(|XMLHttpRequest|https?:\/\//.test(code));
ok("3D: ธงเป้าหมาย/แสงลำแสงตามหมวด + ธงปักเมื่อเช็กอิน + ไอคอนตามหมวด", /function iconOf/.test(code) && /function drawPinOverlay/.test(code) && /if \(cur && !done\)/.test(code) && /function drawIcon/.test(code));
// 9) พรีเมียม + การ์ดเช็กอินแชร์โซเชียล
const a0 = src.indexOf("===== การ์ดเช็กอินแชร์โซเชียล"), a1 = src.indexOf("===== จบส่วนการ์ดแชร์"), cardSrc = a0 > 0 && a1 > a0 ? src.slice(a0, a1).replace(/\/\/.*$/gm, "") : "";
ok("การ์ด: มีส่วนโค้ดการ์ดแยกชัดเจน", cardSrc.length > 2000);
ok("การ์ด: ขนาดแนวตั้ง 1080x1920 วาดบน Canvas + ออกเป็น PNG", /CARD_W = 1080, CARD_H = 1920/.test(code) && /toBlob\(function \(b\)[\s\S]*"image\/png"/.test(cardSrc) && /createElement\("canvas"\)/.test(cardSrc) && /drawImage\(scn,/.test(cardSrc));
ok("การ์ด: ภาพฉาก 3D ถ่ายที่ความละเอียด 3 เท่า และไม่ติดปุ่ม/ข้อความลอย/ตราประทับสด", /var k = 3,/.test(cardSrc) && /Q\.snap = true; Q\.stamp = null; Q\.parts = \[\]; Q\.floats = \[\]/.test(cardSrc) && /finally \{ CX = sx; DPR = sd;/.test(cardSrc) && /if \(!Q\.snap\)/.test(code));
ok("การ์ด: แชร์ด้วย navigator.share พร้อมไฟล์ (canShare) + fallback ดาวน์โหลด wanla-checkin.png", /navigator\.share && navigator\.canShare && navigator\.canShare\(\{ files: \[f\] \}\)/.test(cardSrc) && /navigator\.share\(\{ files: \[f\]/.test(cardSrc) && /a\.download = "wanla-checkin\.png"/.test(cardSrc) && /AbortError/.test(cardSrc) && /else \{ downloadCard\(\)/.test(cardSrc));
ok("การ์ด: พรีวิวเปิด/ปิดได้ (ปุ่ม share/shareClose + Esc ปิดพรีวิวก่อนปิดเกม + revoke blob)", /data-q2="share"/.test(code) && /id="q2-share" hidden/.test(code) && /a === "shareClose"/.test(code) && /if \(shw && !shw\.hidden\) closeCard\(\); else close\(\)/.test(code) && /URL\.revokeObjectURL\(Q\.cardUrl\)/.test(cardSrc) && /closeCard\(\); Q\.open = false/.test(code));
ok("การ์ด: วันไม่มีด่านปิดปุ่มการ์ดและแจ้งแทนการสร้างภาพเปล่า", /setAttribute\("aria-disabled", tot \? "false" : "true"\)/.test(code) && /if \(!Q\.stops\.length\) \{ say\(tx\("ยังไม่มีด่านให้ลุย"\)\); return; \}\s*var cv;/.test(cardSrc));
ok("การ์ด: ไม่แตะข้อมูลส่วนตัว (ชื่อทริป/ผู้ใช้/เที่ยวบิน/โรงแรม/ติดต่อ/ที่เก็บ/ตำแหน่ง/เครือข่าย)", !/\bS\.(name|title|owner|user|email|pax|pnr|flights?|hotels?|bookings?)\b|tripName|activeTrip\(|localStorage|sessionStorage|navigator\.(userAgent|geolocation)|location\.|document\.cookie|fetch\(|XMLHttpRequest|@[a-z]+\./i.test(cardSrc));
ok("การ์ด: ข้อมูลบนการ์ดจำกัดเฉพาะด่าน/เมือง/วันที่/ความคืบหน้า/XP/ยศ", /return \{ no: i \+ 1, name: String\(p\.name \|\| p\.zh \|\| ""\), city: city, date: String\(d && d\.short \|\| ""\), done: isDone\(i\), dn: doneCount\(\), tot: Q\.stops\.length, xp: xp, rank: rankText\(\), lv: lv\.lv \}/.test(cardSrc));
ok("พรีเมียม: ท้องฟ้ามีดวงอาทิตย์/พระจันทร์ + หมอกระยะไกล + ขอบมืด + เงาตกพื้น", /createRadialGradient\(sx0, sy0/.test(code) && /rgba\(214,234,244/.test(code) && /createRadialGradient\(W \/ 2, H \* \.55/.test(code) && /หมอกระยะไกล|var fg = CX\.createLinearGradient/.test(code));
ok("พรีเมียม: ปุ่มรีเซ็ตมุมกล้อง + ป้ายยศตาม XP (ไอคอน+ชื่อยศ)", /data-q2="camO"/.test(code) && /a === "camO"\) \{ CAM\.yawT = \.45; CAM\.pitchT = \.95; \}/.test(code) && /RANKI = \[/.test(code) && /function drawRank/.test(code) && /titleOf\(lv\)/.test(code));
ok("พรีเมียม: ตราประทับ CHECKED IN + วงคลื่น + ประกายดาว 4 แฉก (reduced-motion ไม่เด้ง) หลังเช็กอิน", /function drawStamp/.test(code) && /"CHECKED IN"/.test(code) && /function star4/.test(code) && /Q\.stamp = \{ x: pin\.bx, y: pin\.by, age: 0/.test(code) && /var sc = STILL \? 1 :/.test(code) && /Q\.stamp\.age > 2\.4/.test(code));
// การ์ด: ทดสอบรันจริงด้วย Canvas ปลอมที่บันทึกคำสั่งวาด
{
  const mk = () => { const log = [], texts = []; let w = 0; const c = new Proxy({}, { get(_, k) { if (k === "log") return log; if (k === "texts") return texts; if (k === "measureText") return t => ({ width: String(t).length * 20 }); if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} }); if (k === "fillText") return t => { texts.push(String(t)); log.push("fillText"); }; return () => { log.push(String(k)); }; }, set() { return true; } }); return c; };
  const scn = { width: 1074, height: 1020 };
  const I = { no: 3, name: "ทดสอบสถานที่ชื่อยาวมากมากมากมากมากมากมากมากมากมากมากมากมากมากมากมากมากมากมาก", city: "เฉิงตู", date: "1 ม.ค.", done: true, dn: 3, tot: 7, xp: 300, rank: "🧭 นักสำรวจ", lv: 2 };
  let e1 = null, c1 = mk(), c2 = mk(); try { C.paintCard(c1, I, scn); C.paintCard(c2, { ...I, done: false, name: "สั้น" }, scn); } catch (e) { e1 = e; }
  ok("การ์ด: paintCard รันจริงไม่พัง (" + (e1 && e1.message) + ")", !e1);
  if (!e1) {
    ok("การ์ด: วาดภาพฉากลงการ์ดและมีตราประทับ CHECKED IN / Wanla / ชื่อด่าน", c1.log.includes("drawImage") && c1.texts.includes("CHECKED IN") && c1.texts.includes("Wanla") && c1.texts.some(t => t.includes("ทดสอบ")) && c1.texts.some(t => t.includes("3/7")));
    ok("การ์ด: ด่านที่ยังไม่เช็กอินใช้ป้าย EXPLORING ไม่ใช่ CHECKED IN", c2.texts.includes("EXPLORING") && !c2.texts.includes("CHECKED IN"));
    ok("การ์ด: ข้อความบนการ์ดไม่มีข้อมูลส่วนตัว", ![...c1.texts, ...c2.texts].some(t => /@|\+\d{6,}|\b\d{9,}\b|passport|พาสปอร์ต|flight|เที่ยวบิน|PNR/i.test(t)));
  }
}
console.log(fail ? `quest2d: FAIL ${fail}/${n}` : `quest2d: ผ่าน ${n} ข้อ`); process.exit(fail ? 1 : 0);
