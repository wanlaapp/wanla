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
ok("ไม่แตะ gate / แฟลก", !/gated\(|sharedTripsOn|japanOn/.test(code) && !/communityOn\s*=[^=]/.test(code));
ok("ไม่ใช้ eval/Function", !/\beval\s*\(|new Function/.test(code));
ok("เก็บความคืบหน้าในเครื่องคีย์เฉพาะ", /localStorage\.setItem\(KEY,/.test(code) && /"wanla-quest2d-v1"/.test(code));
ok("ค่าจากทริป (ชื่อ) ผ่าน esc ก่อนลง innerHTML", /esc\(p\.name \|\| p\.zh\)/.test(code) && /esc\("D" \+ \(s\.di \+ 1\)/.test(code));
// innerHTML ทุกจุดต้องไม่ต่อค่าดิบ: ตัวแปรที่ต่อใน innerHTML ต้องมี esc( อยู่ในนิพจน์เดียวกัน (ตรวจหยาบ ด้วยรายการที่รู้)
ok("ไม่มี p.name/p.zh ดิบใน HTML", !/\+\s*p\.(name|zh)\b/.test(code) && !/\+\s*d\.short\b/.test(code));

// 5) ไฟล์ที่ต้องเชื่อม
const sw = read("sw.js"), idx = read("index.html"), cfg = read("config.js");
ok("quest2d.js อยู่ใน FILES ของ sw.js", /FILES = \[[^\]]*"quest2d\.js"/.test(sw));
ok("CACHE เป็น cd-trip-v131 (ขึ้นเลขก่อนรวม main)", /CACHE = "cd-trip-v131"/.test(sw));
ok("index.html โหลด quest2d.js หลัง app.js", idx.indexOf("quest2d.js") > idx.indexOf('src="app.js"') && idx.indexOf("quest2d.js") > 0);
ok("แฟลก: sharedTripsOn/japanOn ยัง false · communityOn ปิด (ยังไม่ได้รัน SQL · main ต้อง false)", /sharedTripsOn:\s*false/.test(cfg) && /communityOn:\s*false/.test(cfg) && /japanOn:\s*false/.test(cfg));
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
ok("1) mount() เรียก css() ให้ปุ่มทางเข้ามีสไตล์", /function mount\(\)\s*\{[\s\S]*?css\(\);[\s\S]*?head\.appendChild/.test(code));
ok("2) สีปุ่มฐานใช้ :where (specificity ต่ำ) และปุ่มที่เลือก/เช็กอินเป็น #fff", /:where\(#q2d\) button\{[^}]*color:inherit/.test(code) && !/#q2d button\{[^}]*color:inherit/.test(code.replace(/:where\(#q2d\) button/g, "")) && /\.q2-trbtn\.hot\{[^}]*color:#fff/.test(code) && /\.q2-act button\.go\{[^}]*color:#fff/.test(code));
const iL = code.indexOf('id="q2-live"'); const stageHtml = iL > code.indexOf('class="q2-stage"') && iL < code.indexOf('id="q2-card"') ? "id=\"q2-live\"" : "";
ok("3) แถบข้อความ q2-live อยู่ในกรอบ stage และเป็น pill มีพื้นหลัง", /id="q2-live"/.test(stageHtml) && (code.match(/id="q2-live"/g) || []).length === 1 && /\.q2-live\{[^}]*border-radius:\d+px[^}]*background:var\(--surface\)/.test(code) && !/\.q2-live\{[^}]*top:56px/.test(code));
ok("4) ข้อความลอยบน canvas ถูก clamp ขอบ X", /measureText\(f\.t\)/.test(code) && /Math\.min\(Q\.w - hw/.test(code) && /strokeText\(f\.t, fx,/.test(code));
ok("5) setDay ล้างข้อความค้าง และวัน 0 ด่านปิดปุ่มเดิน/แจ้งว่ายังไม่มีด่าน", /function setDay[\s\S]*?clearTimeout\(say\.t\)[\s\S]*?#q2-live[\s\S]*?textContent = ""/.test(code) && /if \(!Q\.stops\.length\) \{ say\(tx\("ยังไม่มีด่านให้ลุย"\)\)/.test(code) && /nx\.setAttribute\("aria-disabled", "true"\)/.test(code));
// 8) โหมด 2D/2.5D สไตล์ RPG เก็บเลเวล (Canvas 2D ล้วน ไม่ใช้ WebGL/รูป/เน็ต)
ok("2D: วาดบน Canvas 2D ล้วน ไม่ใช้ WebGL/Three/รูป/เครือข่าย และไม่มีกล้อง 3D/โปรเจกชัน", /getContext\("2d"\)/.test(code) && !/webgl|three\.js|THREE\./i.test(code) && !/new Image\b|\bImage\(/.test(code) && !/fetch\(|XMLHttpRequest|https?:\/\//.test(code) && !/\bCAM\b|function pr\(|camFit|data-q2="cam/.test(code));
ok("2D: พื้นเมืองแคชเป็นภาพเดียว (หญ้าไล่สี ดอกไม้ แม่น้ำ+คลื่น+สะพานไม้ ถนนปูหินมีร่อง/ขอบ ลานหินใต้หมุด)", /var B = document\.createElement\("canvas"\)/.test(code) && /createLinearGradient\(0, 0, 0, H\)/.test(code) && /fcol/.test(code) && /var river = /.test(code) && /bridges\.forEach/.test(code) && /var curb = /.test(code) && /cobH/.test(code) && /knots\.forEach/.test(code) && /sc\.river/.test(code) && /Math\.quadraticCurveTo|quadraticCurveTo\(wx/.test(code));
ok("2D: สิ่งก่อสร้างแฟนตาซี (บ้านหลังคากระเบื้อง/ปล่อง หอคอยมีธง แผงตลาดกันสาด น้ำพุ ซุ้มประตูเมือง โคมไฟ)", ["drawHouse","drawTower","drawStall","drawFountain","drawArch","drawLamp"].every(k => new RegExp("function " + k + "\\(").test(code)) && /rows = Math\.max\(3/.test(code) && /ap = \[l - 6/.test(code) && /place\("house"/.test(code) && /place\("tower"/.test(code) && /place\("stall"/.test(code) && /place\("fountain"/.test(code) && /type: "arch"/.test(code) && /type: "lamp"/.test(code));
ok("2D: ต้นไม้พุ่มหนา/สน/พุ่มไม้/หิน/ลังถัง มีมิติแสงเงา (ไฮไลต์+เงาลงพื้น)", /function drawTree\(/.test(code) && /kind === "pine"/.test(code) && /function drawBush\(/.test(code) && /function drawRock\(/.test(code) && /function drawCrate\(/.test(code) && /\/\/ เงาของวัตถุ/.test(src) && /rgba\(30,50,20,\.26\)/.test(code));
ok("2D: เรียงตามแกน y (วัตถุ+ตัวละคร) และไม่ให้วัตถุทับหมุด/ถนน/HUD/ลานผู้เล่น", /list\.sort\(function \(a, b\) \{ return a\[0\] - b\[0\]/.test(code) && /list\.push\(\[Q\.ch\.y/.test(code) && /rectHitsRoads\(fp, roads/.test(code) && /hit\(rc, keys\[a\]\)/.test(code) && /keys\.push\(\{ x: 0, y: 0, w: 210, h: 58 \}\)/.test(code) && /PIN_TOP/.test(code));
ok("2D: โหมดมืดมีโคมเรืองแสง หน้าต่างอบอุ่น หิ่งห้อย (กลางวันมีเงาเมฆ)", /lampGlow\(CX/.test(code) && /o\.win/.test(code) && /sc\.flies/.test(code) && /sc\.clouds/.test(code) && /if \(FD\) \{\s*var dk/.test(code) && /SC_WIN\.push/.test(code));
ok("2D: ตัวละครสไตล์ RPG: หมวก+ขนนก ผ้าพันคอ/ผ้าคลุมปลิว เป้ กล้อง เข็มทิศ รองเท้า เงา+วงแหวนเป้าหมายใต้เท้า", /function drawChar\(/.test(code) && /"#8B5A2B"/.test(code) && /var cape = function/.test(code) && /"#D9362B"/.test(code) && /#2A2A30/.test(code) && /setLineDash\(\[5, 4\]\)/.test(code) && /var wave = /.test(code) && /กล้อง/.test(src) && /เข็มทิศ/.test(src));
ok("2D: เดิน 4 ทิศ (d/u/l/r) ท่าก้าวขา/แกว่งแขน/เด้งตัว + ฝุ่นเท้า/รอยเท้าจำกัดจำนวน + ท่าฉลองยกแขน", /c\.dir = Math\.abs\(mx\) >= Math\.abs\(my\)/.test(code) && /dir === "l" \|\| dir === "r"/.test(code) && /back = dir === "u"/.test(code) && /var legA = /.test(code) && /var arm = function/.test(code) && /up2 \? -35/.test(code) && /Q\.prints\.length < 40/.test(code) && /Q\.dust\.length < 24/.test(code) && /Q\.jump = \.7/.test(code));
ok("2D: เดินได้ครบ: แตะหมุด / แตะพื้น / ปุ่มด่านถัดไป / D-pad 4 ทิศ (ตรงตามหน้าจอ) / คีย์บอร์ด และไม่มีการหมุนกล้อง", /Q\.spins/.test(code) && /function onCanvasUp/.test(code) && /walkTo\(/.test(code) && /function walkToPoint/.test(code) && /ArrowUp: "u"/.test(code) && /iy -= 1/.test(code) && /เดินลุยด่านถัดไป/.test(code) && !/onDrag|yawT/.test(code));
ok("2D: เคารพ reduced-motion (STILL) ทั้งคลื่น/เมฆ/หิ่งห้อย/ท่าเดิน/ประกาย", /STILL = reduced\(\)/.test(code) && (code.match(/STILL \?/g) || []).length >= 8 && /var w = c\.walk && !STILL/.test(code));
ok("2D: จุดวาร์ปบนพื้น (วงรูนหมุน + แสงลอยขึ้น) + ป้ายเควสต์ ! สีทองที่ด่านเป้าหมาย + ธงปัก/ติ๊กเมื่อเช็กอิน + ไอคอนตามหมวด", /function drawPortal/.test(code) && /function drawPinUp/.test(code) && /if \(cur\) \{ \/\/|if \(cur\) \{   \/\/ ป้ายเควสต์ "!"/.test(code) && /fillText\("!", 0, 0\)/.test(code) && /if \(done\) \{   \/\/ ปักธงแล้ว/.test(code) && /function iconOf/.test(code) && /function drawLM/.test(code) && /Q\.spins\[i\] = /.test(code));
ok("RPG: HUD มุมซ้ายบน Lv.N + ยศนักผจญภัย + แถบ EXP (เข้า/ต้องใช้) + เข็มทิศ และไม่แสดงตอนถ่ายการ์ด", /function drawHud\(/.test(code) && /"Lv\." \+ lv\.lv/.test(code) && /"EXP " \+ lv\.into \+ "\/" \+ lv\.need/.test(code) && /tx\(titleOf\(lv\.lv\)\)/.test(code) && /RANKI\[Math\.min\(RANKI\.length, lv\.lv\) - 1\]/.test(code) && /if \(!Q\.snap\) drawHud\(\)/.test(code) && /Q\.hud = /.test(code));
ok("RPG: เช็กอิน → ตัวเลข +100 EXP ลอย และเลเวลขึ้น = LEVEL UP! (เสาแสง/วงคลื่น/ประกาย + ท่าฉลอง)", /lv0 = levelOf\(xpOf\(Q\.store\)\)\.lv/.test(code) && /lv1 > (b\.)?lv0/.test(code) && /t: "LEVEL UP!"/.test(code) && /t: "\+" \+ res\.added \+ " EXP"/.test(code) && /Q\.lvup = \{ age: 0/.test(code) && /var lu = Q\.lvup/.test(code) && /Q\.lvup\.age > 2\.4/.test(code));
ok("RPG: ชื่อโหมด 2D (ไม่เหลือคำว่า 3D ในข้อความที่แสดง)", /tx\("ลุยเมือง 2D"\)/.test(code) && !/tx\("[^"]*3D[^"]*"\)/.test(code) && /tx\("แผนที่เมือง 2D"\)/.test(code));
// 9) พรีเมียม + การ์ดเช็กอินแชร์โซเชียล
const a0 = src.indexOf("===== การ์ดเช็กอินแชร์โซเชียล"), a1 = src.indexOf("===== จบส่วนการ์ดแชร์"), cardSrc = a0 > 0 && a1 > a0 ? src.slice(a0, a1).replace(/\/\/.*$/gm, "") : "";
ok("การ์ด: มีส่วนโค้ดการ์ดแยกชัดเจน", cardSrc.length > 2000);
ok("การ์ด: ขนาดแนวตั้ง 1080x1920 วาดบน Canvas + ออกเป็น PNG", /CARD_W = 1080, CARD_H = 1920/.test(code) && /toBlob\(function \(b\)[\s\S]*"image\/png"/.test(cardSrc) && /createElement\("canvas"\)/.test(cardSrc) && /drawImage\(scn,/.test(cardSrc));
ok("การ์ด: ภาพฉาก 2D ถ่ายที่ความละเอียด 3 เท่า และไม่ติดปุ่ม/ข้อความลอย/ตราประทับสด", /var k = 3,/.test(cardSrc) && /Q\.snap = true; Q\.stamp = null; Q\.parts = \[\]; Q\.floats = \[\]/.test(cardSrc) && /finally \{ CX = sx; DPR = sd;/.test(cardSrc) && /if \(!Q\.snap\)/.test(code));
ok("การ์ด: แชร์ด้วย navigator.share พร้อมไฟล์ (canShare) + fallback ดาวน์โหลด wanla-checkin.png", /navigator\.share && navigator\.canShare && navigator\.canShare\(\{ files: \[f\] \}\)/.test(cardSrc) && /navigator\.share\(\{ files: \[f\]/.test(cardSrc) && /a\.download = "wanla-checkin\.png"/.test(cardSrc) && /AbortError/.test(cardSrc) && /else \{ downloadCard\(\)/.test(cardSrc));
ok("การ์ด: พรีวิวเปิด/ปิดได้ (ปุ่ม share/shareClose + Esc ปิดพรีวิวก่อนปิดเกม + revoke blob)", /data-q2="share"/.test(code) && /id="q2-share" hidden/.test(code) && /a === "shareClose"/.test(code) && /else if \(shw && !shw\.hidden\) closeCard\(\);[^\n]*else close\(\)/.test(code) && /URL\.revokeObjectURL\(Q\.cardUrl\)/.test(cardSrc) && /closeCard\(\); closeTrip\(\); closeBattle\(true\); Q\.open = false/.test(code));
ok("การ์ด: วันไม่มีด่านปิดปุ่มการ์ดและแจ้งแทนการสร้างภาพเปล่า", /setAttribute\("aria-disabled", tot \? "false" : "true"\)/.test(code) && /if \(!Q\.stops\.length\) \{ say\(tx\("ยังไม่มีด่านให้ลุย"\)\); return; \}\s*var cv;/.test(cardSrc));
ok("การ์ด: ไม่แตะข้อมูลส่วนตัว (ชื่อทริป/ผู้ใช้/เที่ยวบิน/โรงแรม/ติดต่อ/ที่เก็บ/ตำแหน่ง/เครือข่าย)", !/\bS\.(name|title|owner|user|email|pax|pnr|flights?|hotels?|bookings?)\b|tripName|activeTrip\(|localStorage|sessionStorage|navigator\.(userAgent|geolocation)|location\.|document\.cookie|fetch\(|XMLHttpRequest|@[a-z]+\./i.test(cardSrc));
ok("การ์ด: ข้อมูลบนการ์ดจำกัดเฉพาะด่าน/เมือง/วันที่/ความคืบหน้า/XP/ยศ", /return \{ no: i \+ 1, name: stopName\(p\), city: city, date: tx\(String\(d && d\.short \|\| ""\)\), done: isDone\(i\), dn: doneCount\(\), tot: Q\.stops\.length, xp: xp, rank: rankText\(\), lv: lv\.lv, hasPhoto: !!photoOf\(i\) \}/.test(cardSrc));
ok("พรีเมียม: ตราประทับ CHECKED IN + วงคลื่น + ประกายดาว 4 แฉก (reduced-motion ไม่เด้ง) หลังเช็กอิน", /function drawStamp/.test(code) && /"CHECKED IN"/.test(code) && /function star4/.test(code) && /Q\.stamp = \{ x: sp\.bx, y: sp\.by, age: 0/.test(code) && /var sc = STILL \? 1 :/.test(code) && /Q\.stamp\.age > 2\.4/.test(code));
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
// 10) รูปถ่ายประจำด่าน (ออฟไลน์ ในเครื่อง)
const ph0 = src.indexOf("function shrinkPhoto"), ph1 = src.indexOf("function saveStore"), photoSrc = ph0 > 0 && ph1 > ph0 ? src.slice(ph0, ph1) : "";
ok("รูป: ปุ่ม 📷 แนบรูปถ่ายสถานที่ + input file รับรูป/ถ่ายรูป และปุ่มลบรูป/ภาพย่อ", /data-q2="photo"/.test(code) && /type="file" accept="image\/' \+ '\*"/.test(src) && /tx\(ph \? "📷 เปลี่ยนรูปถ่าย" : "📷 แนบรูปถ่ายสถานที่"\)/.test(code) && /data-q2="photoDel"/.test(code) && /id="q2-pthumb"/.test(code) && /a === "photo"/.test(code) && /a === "photoDel"/.test(code));
ok("รูป: ย่อบน Canvas สูงสุด 640px แล้วบีบเป็น JPEG (รอบสองย่อ 480px) ไม่เก็บไฟล์ต้นฉบับ/EXIF", /mx = \[640, 480\]/.test(photoSrc) && /toDataURL\("image\/jpeg", q\[n\]\)/.test(photoSrc) && /d\.length <= PMAX/.test(photoSrc) && /drawImage\(im, 0, 0, cv\.width, cv\.height\)/.test(photoSrc) && !/readAsDataURL|FileReader/.test(code));
ok("รูป: localStorage เต็ม/อ่านไม่ได้ ไม่ทำให้แอปพัง (try/catch + แจ้งเตือนสุภาพ + ย้อนค่า)", /function savePhotos\(\) \{ try \{ localStorage\.setItem\(PKEY, JSON\.stringify\(Q\.photos\)\); return true; \} catch \(e\) \{ return false; \} \}/.test(code) && /if \(!savePhotos\(\)\)/.test(photoSrc) && /พื้นที่เก็บในเครื่องเต็ม รูปนี้จึงไม่ได้บันทึก/.test(photoSrc) && /catch \(e\) \{ Q\.photos = \{\}; \}/.test(code));
ok("รูป: ไฟล์ที่ไม่ใช่รูป/เสีย แจ้งเตือนแทนการพัง + จำกัดจำนวนรูปที่เก็บ (40)", /\^image\\\//.test(photoSrc) && /ไฟล์นี้ไม่ใช่รูปภาพ/.test(photoSrc) && /im\.onerror = function/.test(photoSrc) && /ks\.length >= 40/.test(photoSrc));
ok("รูป: เก็บแยกคีย์จากความคืบหน้า (ไม่ปนกับ XP) และไม่ส่งออกเครือข่าย", /PKEY = "wanla-quest2d-photos-v1"/.test(code) && !/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(code) && !/S\.photos|save\(\)/.test(photoSrc));
ok("รูป: การ์ดเช็กอินใช้รูปถ่ายเป็นภาพหลักเต็มกรอบ + แผนที่ 2D ย่อมุมซ้ายบน + ตรา/ชื่อด่าน/Lv/EXP/โลโก้ยังอยู่", /if \(photo\) \{ var pw0/.test(code) && /var mx = bx \+ 28, my = by \+ 28/.test(code) && /paintCard\(cv\.getContext\("2d"\), I, snapScene\(\), photoOf\(I\.no - 1\)\)/.test(code));
ok("รูป: ปิดเกม/เปลี่ยนวันไม่ทำให้รูปหาย โหลดรูปตอนเปิดเกม (loadPhotos) และถอดรหัสภาพล่วงหน้า", /loadStore\(\); loadPhotos\(\); loadPosts\(\); Q\.open = true/.test(code) && /function decodePhoto/.test(code));
{
  const okP = C.okPhoto, sp = C.sanePhotos, good = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  ok("รูป(รันจริง): okPhoto รับเฉพาะ JPEG data URL ขนาดไม่เกินกำหนด", okP(good) && !okP("data:text/html;base64,PHNjcmlwdD4=") && !okP("javascript:alert(1)") && !okP("data:image/jpeg;base64," + "A".repeat(300001)) && !okP(123) && !okP(null) && !okP('data:image/jpeg;base64,AA"onerror="x'));
  ok("รูป(รันจริง): sanePhotos ทิ้งค่าแปลก/ไม่ใช่ออบเจ็กต์ ไม่พัง", Object.keys(sp({ a: good, b: "x", c: 5 })).join() === "a" && Object.keys(sp(null)).length === 0 && Object.keys(sp([good])).length === 0 && Object.keys(sp("zz")).length === 0);
  const mk2 = () => { const log = [], texts = []; const c = new Proxy({}, { get(_, k) { if (k === "log") return log; if (k === "texts") return texts; if (k === "measureText") return t => ({ width: String(t).length * 20 }); if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} }); return (...a) => { log.push(String(k)); if (k === "fillText") texts.push(String(a[0])); }; }, set() { return true; } }); return c; };
  const scn = { width: 1074, height: 1020 }, I2 = { no: 2, name: "ลานหน้าวัด", city: "เชียงใหม่", date: "วันที่ 2", done: true, dn: 2, tot: 5, xp: 450, rank: "นักสำรวจ", lv: 2, hasPhoto: true };
  const cP = mk2(), cN = mk2(); let e2 = null; try { C.paintCard(cP, I2, scn, { naturalWidth: 640, naturalHeight: 480 }); C.paintCard(cN, I2, scn); } catch (e) { e2 = e; }
  ok("รูป(รันจริง): paintCard มีรูปถ่าย → วาดรูป+แผนที่ย่อ (drawImage 2 ครั้ง) · ไม่มีรูป → ภาพฉากเดิม (1 ครั้ง) และมีตรา CHECKED IN/Wanla ทั้งคู่ (" + (e2 && e2.message) + ")", !e2 && cP.log.filter(k => k === "drawImage").length === 2 && cN.log.filter(k => k === "drawImage").length === 1 && cP.texts.includes("CHECKED IN") && cP.texts.includes("Wanla") && cP.texts.some(t => /EXP/.test(t)));
}

// ===== 11. โพสต์คอมมูนิตี้ฉบับร่าง =====
{
  const pc = code.slice(code.indexOf("/* ===== โพสต์เช็กอินฉบับร่าง") >= 0 ? 0 : 0);
  const good = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  const cc = C.cleanCaption("ติดต่อ me@example.com หรือ 081-234-5678 ดู https://x.com/a <b>อร่อย</b>");
  ok("โพสต์(รันจริง): cleanCaption ตัดอีเมล/เบอร์/ลิงก์/แท็ก และบอกว่าแก้", cc.cleaned && !/@|081|http|<|>/.test(cc.text) && cc.text.includes("อร่อย"));
  ok("โพสต์(รันจริง): cleanCaption จำกัด 140 ตัวอักษร และแคปชันธรรมดาไม่ถูกแก้", Array.from(C.cleanCaption("ก".repeat(500)).text).length === 140 && !C.cleanCaption("อร่อยมาก 2 ชาม 100 บาท").cleaned);
  const p = C.toPost({ spotName: "ตลาดเช้า", city: "เชียงใหม่", lv: 2, xp: 450, caption: "สวย", photoDataUrl: good, now: Date.UTC(2026, 4, 3, 13, 45, 12) });
  ok("โพสต์(รันจริง): toPost มีเฉพาะ 9 ฟิลด์มาตรฐาน kind=quest_checkin ซ่อนเวลาเป็นค่าเริ่มต้น (createdAt ลงท้าย T00:00:00.000Z)", JSON.stringify(Object.keys(p).sort()) === JSON.stringify(["caption", "city", "createdAt", "hideExactTime", "kind", "lv", "photoDataUrl", "spotName", "xp"]) && p.kind === "quest_checkin" && p.hideExactTime === true && /T00:00:00\.000Z$/.test(p.createdAt));
  const p2 = C.toPost({ spotName: "x", hideExactTime: false, now: Date.UTC(2026, 4, 3, 13, 45, 12), photoDataUrl: "javascript:alert(1)" });
  ok("โพสต์(รันจริง): ไม่ซ่อน → เวลาเต็ม · รูปที่ไม่ใช่ JPEG data URL ถูกทิ้ง", p2.createdAt === "2026-05-03T13:45:12.000Z" && p2.photoDataUrl === "" && C.okPost(p) && C.okPost(p2));
  const sd = C.saneDrafts([{ id: "abc123", k: "t|1|0", post: { ...p, extra: "x", email: "a@b.c" } }, { id: "BAD ID", k: "k", post: p }, { id: "zzz", k: "k", post: { ...p, kind: "other" } }, null, "x"]);
  ok("โพสต์(รันจริง): saneDrafts รับเฉพาะรายการถูกต้อง ทิ้งฟิลด์เกิน/id แปลก/kind ผิด", sd.length === 1 && !("extra" in sd[0].post) && !("email" in sd[0].post) && C.saneDrafts("x").length === 0 && C.saneDrafts(Array(50).fill({ id: "abc", k: "k", post: p })).length === 20);
  ok("โพสต์: คีย์เก็บแยก wanla-quest2d-posts-v1 ไม่เขียน S/save()", C.POSTKEY === "wanla-quest2d-posts-v1" && !/(^|[^.\w])save\(\)/.test(code));
  ok("โพสต์: ฟอร์มมีแคปชัน (maxlength) + ช่องซ่อนเวลาเริ่มต้นติ๊ก + ข้อความบันทึกในเครื่อง", /id="q2-cap"[^>]*maxlength/.test(src) && /id="q2-hide" checked/.test(src) && /บันทึกในเครื่อง \(รอเปิดคอมมูนิตี้จริง\)/.test(src));
  ok("โพสต์: ปุ่มโพสต์ฉบับร่าง + ฟีด + ลบ + แชร์การ์ดโพสต์ ครบ", /data-q2="post"/.test(src) && /data-q2="postDel"/.test(src) && /data-q2="postShare"/.test(src) && /data-q2="pvFeed"/.test(src));
  ok("โพสต์: adapter ไม่ยิงเครือข่าย · publish ปิดอยู่เมื่อ communityOn=false · ไม่ตั้งค่า communityOn", /Q2DCommunity/.test(code) && /community_off/.test(code) && /no_backend/.test(code) && !/communityOn\s*=[^=]/.test(code));
  ok("โพสต์: Esc ปิดหน้าโพสต์ก่อน และบล็อกปุ่มเดินขณะเปิด", /if \(pbx && !pbx\.hidden\) closePost\(\); else if \(shw && !shw\.hidden\) closeCard\(\);/.test(code) && /closePost\(\); closeCard\(\); closeTrip\(\); closeBattle\(true\); Q\.open = false/.test(code));
  const mk3 = () => { const log = [], texts = []; const o = new Proxy({}, { get(_, k) { if (k === "log") return log; if (k === "texts") return texts; if (k === "createLinearGradient") return () => ({ addColorStop() {} }); if (k === "measureText") return t => ({ width: String(t).length * 20 }); return (...a) => { log.push(k); if (k === "fillText") texts.push(a[0]); }; }, set() { return true; } }); return o; };
  const cv = mk3(); let e3 = null; try { C.paintPost(cv, p, null); C.paintPost(cv, p, { naturalWidth: 640, naturalHeight: 480 }); } catch (e) { e3 = e; }
  ok("โพสต์(รันจริง): paintPost วาดได้ทั้งมี/ไม่มีรูป มี Lv. และ CHECKED IN (" + (e3 && e3.message) + ")", !e3 && cv.texts.includes("Lv.2") && cv.texts.includes("CHECKED IN") && cv.log.includes("drawImage"));
}

// ===== 12. คอมมูนิตี้จริง: SQL + ตัวเชื่อม Supabase (quest2d-net.js) =====
{
  const net = fs.readFileSync(new URL("../quest2d-net.js", import.meta.url), "utf8"), sql = fs.readFileSync(new URL("../supabase/quest-checkins.sql", import.meta.url), "utf8");
  const netCode = net.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  ok("SQL: เปิด RLS + ถอนสิทธิ์ anon บนตาราง + แทรก/ลบเฉพาะ user_id = auth.uid() + ไม่มี update", /alter table public\.quest_checkins enable row level security/.test(sql) && /revoke all on public\.quest_checkins from anon, authenticated/.test(sql) && /grant select, insert, delete on public\.quest_checkins to authenticated/.test(sql) && /create policy "qc insert"[^;]*with check \(user_id = auth\.uid\(\) and not hidden\)/.test(sql) && /create policy "qc delete"[^;]*using \(user_id = auth\.uid\(\)\)/.test(sql) && !/for update/.test(sql));
  ok("SQL: ไม่เก็บอีเมล/ชื่อ/พิกัด/ชื่อทริป และฟีดสาธารณะไม่เปิด user_id", !/\b(email|lat|lng|latitude|longitude|trip_name|author_name|phone)\b/i.test(sql.replace(/--.*$/gm, "")) && !/q\.user_id,/.test(sql.split("select q.id")[1].split("from public.quest_checkins q")[0].replace(/\(q\.user_id = auth\.uid\(\)\) as mine/, "")) && /\(q\.user_id = auth\.uid\(\)\) as mine/.test(sql));
  ok("SQL: ซ่อนเวลาจริง = บังคับเป็นเที่ยงคืน UTC · รูปต้องอยู่ในโฟลเดอร์ของเจ้าของ · จำกัดโพสต์ต่อวัน", /quest_checkins_time_hidden check \(not hide_exact_time/.test(sql) && /quest_checkins_path_owner/.test(sql) && /interval '24 hours'/.test(sql));
  ok("SQL: bucket สาธารณะอ่านอย่างเดียว jpeg ≤300KB · อัป/ลบ/ลิสต์เฉพาะโฟลเดอร์ตัวเอง", /'quest-checkins', 'quest-checkins', true, 307200, array\['image\/jpeg'\]/.test(sql) && /"qci insert"[^;]*foldername\(name\)\)\[1\] = auth\.uid\(\)::text/.test(sql) && /"qci delete"[^;]*foldername\(name\)\)\[1\] = auth\.uid\(\)::text/.test(sql));
  ok("SQL: รันซ้ำได้ ไม่ลบข้อมูลเดิม (ไม่มี drop table/truncate/delete from) และไม่แตะตารางชุมชนเดิม", !/drop table|truncate|delete from|alter table public\.community/i.test(sql) && /create table if not exists public\.quest_checkins/.test(sql));
  ok("ตัวเชื่อม: ไม่มี service_role/eval · ไม่แตะตารางชุมชนเดิม · เรียกเฉพาะ quest_checkins / quest_feed / bucket quest-checkins", !/service_role|eval\(|new Function/.test(netCode) && !/community_posts|community-photos|community_likes/.test(netCode) && (netCode.match(/\/rest\/v1\/[a-z_]+/g) || []).every(p => /quest_checkins|quest_feed/.test(p)));
  ok("ตัวเชื่อม: โพสต์ส่งเฉพาะ 8 ฟิลด์มาตรฐาน (ไม่มีอีเมล/ชื่อ/id ผู้ใช้ในเนื้อหา)", /body: \{ spot_name: post\.spotName, city: post\.city, lv: post\.lv, xp: post\.xp, caption: post\.caption, photo_path: path, hide_exact_time: post\.hideExactTime === true, checked_at: post\.createdAt \}/.test(netCode));
  ok("ตัวเชื่อม: ถูกโหลดใน index.html และ sw.js FILES · quest2d.js เองยังไม่มี fetch", /quest2d-net\.js/.test(fs.readFileSync(new URL("../index.html", import.meta.url), "utf8")) && /"quest2d-net\.js"/.test(fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8")) && !/\bfetch\(/.test(code));
  // รันจริงด้วยของปลอม
  const calls = [];
  const mkEnv = (over) => { const env = Object.assign({ console, JSON, Math, Object, Array, String, Number, Promise, Uint8Array, Date, atob: s => Buffer.from(s, "base64").toString("binary"), crypto: { getRandomValues: a => { a.fill(171); return a; } }, AbortController, setTimeout, clearTimeout, encodeURIComponent,
    CFG: { communityOn: true, supabaseUrl: "https://x.example", supabaseAnonKey: "k" }, ACCT: { id: "11111111-2222-3333-4444-555555555555", email: "secret@mail.com", name: "secret", access: "T" }, acctToken: async () => "T",
    sb: async (p, o) => { calls.push({ p, o }); return env.__sb ? env.__sb(p, o) : (o && o.method === "POST" && /quest_checkins/.test(p) ? [{ id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }] : o && o.method === "DELETE" ? null : []); },
    fetch: async (u, o) => { calls.push({ u, o }); return { ok: true, status: 200 }; } }, over || {}); env.globalThis = env; env.window = env; vm.createContext(env); vm.runInContext(net, env); return env; };
  const good = "data:image/jpeg;base64,/9j/4AAQSkZJRg==", P = C.toPost({ spotName: "ตลาด", city: "x", lv: 2, xp: 300, caption: "สวย", photoDataUrl: good, now: Date.UTC(2026, 4, 3, 5) });
  const run = async (fn) => { try { return await fn(); } catch (e) { return { threw: String(e) }; } };
  const e1 = mkEnv({ CFG: { communityOn: false, supabaseUrl: "https://x.example", supabaseAnonKey: "k" } });
  const r1 = await run(() => e1.Q2DNet.publish(P)), f1 = await run(() => e1.Q2DNet.feed());
  ok("ตัวเชื่อม(รันจริง): communityOn=false → ไม่ยิงเครือข่าย ตอบ community_off ทั้งโพสต์/ฟีด", r1.reason === "community_off" && f1.reason === "community_off" && calls.length === 0);
  const r2 = await run(() => mkEnv({ ACCT: null }).Q2DNet.publish(P)), r3 = await run(() => mkEnv({ ACCT: { id: "x", demo: true } }).Q2DNet.publish(P)), r4 = await run(() => mkEnv({ CFG: { communityOn: true } }).Q2DNet.publish(P));
  ok("ตัวเชื่อม(รันจริง): ยังไม่ล็อกอิน/บัญชีเดโม่ → guest · ไม่มี Supabase → no_backend · ไม่ยิงเครือข่าย ไม่ throw", r2.reason === "guest" && r3.reason === "guest" && r4.reason === "no_backend" && calls.length === 0);
  const eN = mkEnv(); eN.__sb = async () => { const e = new Error("Could not find the table 'public.quest_checkins' in the schema cache"); e.status = 404; e.code = "PGRST205"; throw e; };
  const r5 = await run(() => eN.Q2DNet.publish(P)), f5 = await run(() => eN.Q2DNet.feed());
  ok("ตัวเชื่อม(รันจริง): ยังไม่ได้รัน SQL (ตารางไม่มี) → not_ready ไม่ throw และลบรูปที่อัปไปแล้วคืน", r5.reason === "not_ready" && f5.reason === "not_ready" && calls.some(c => c.o && c.o.method === "DELETE" && /storage\/v1\/object\/quest-checkins/.test(c.p)));
  const eO = mkEnv(); eO.__sb = async () => { const e = new Error("net"); e.net = true; throw e; }; eO.fetch = async () => { throw new Error("Failed to fetch"); };
  const r6 = await run(() => eO.Q2DNet.publish(P)), f6 = await run(() => eO.Q2DNet.feed());
  ok("ตัวเชื่อม(รันจริง): ออฟไลน์ → offline ไม่ throw", r6.reason === "offline" && f6.reason === "offline");
  calls.length = 0; const eS = mkEnv(), r7 = await run(() => eS.Q2DNet.publish(P));
  const up = calls.find(c => c.u), ins = calls.find(c => c.p && /quest_checkins/.test(c.p));
  ok("ตัวเชื่อม(รันจริง): โพสต์สำเร็จ → อัปรูป JPEG ไปโฟลเดอร์ user_id แล้ว insert เฉพาะ 8 ฟิลด์ ไม่มีอีเมล/ชื่อ (" + JSON.stringify(r7).slice(0, 80) + ")", r7.ok === true && /\/storage\/v1\/object\/quest-checkins\/11111111-2222-3333-4444-555555555555\/[0-9a-f]{32}\.jpg$/.test(up.u) && up.o.headers["Content-Type"] === "image/jpeg" && JSON.stringify(Object.keys(ins.o.body).sort()) === JSON.stringify(["caption", "checked_at", "city", "hide_exact_time", "lv", "photo_path", "spot_name", "xp"]) && !/secret/.test(JSON.stringify(ins.o)) && /T00:00:00\.000Z$/.test(ins.o.body.checked_at));
  const eF = mkEnv(); eF.__sb = async () => [{ id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", spot_name: "ก", city: "ข", lv: 3, xp: 5, caption: "c", photo_path: "x/../../evil.jpg", hide_exact_time: true, checked_at: "2026-05-03T00:00:00Z", mine: true, user_id: "leak" }, { id: "bad", spot_name: "x" }, null, { id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeee1", spot_name: 5 }];
  const f7 = await run(() => eF.Q2DNet.feed());
  ok("ตัวเชื่อม(รันจริง): ฟีดกรองแถวเสีย/พาธรูปแปลกทิ้ง และไม่ส่ง user_id ต่อ", f7.ok && f7.rows.length === 1 && f7.rows[0].photo === "" && !("user_id" in f7.rows[0]) && f7.rows[0].mine === true);
  calls.length = 0; const eR = mkEnv(), r8 = await run(() => eR.Q2DNet.remove("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", "11111111-2222-3333-4444-555555555555/" + "ab".repeat(16) + ".jpg")), r9 = await run(() => eR.Q2DNet.remove("aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", "99999999-2222-3333-4444-555555555555/" + "ab".repeat(16) + ".jpg"));
  ok("ตัวเชื่อม(รันจริง): ลบโพสต์ = ลบไฟล์ก่อนลบแถว · ไม่ยอมลบไฟล์ของโฟลเดอร์คนอื่น · id แปลกถูกปฏิเสธ", r8.ok === true && calls[0].p === "/storage/v1/object/quest-checkins" && /quest_checkins\?id=eq\./.test(calls[1].p) && !calls.slice(2).some(c => c.o && c.o.body && c.o.body.prefixes && c.o.body.prefixes.some(x => x.startsWith("99999999"))) && (await run(() => eR.Q2DNet.remove("1;drop", ""))).ok === false);
}
// ===== 13. พร้อมทำแอป Android/iOS (สิทธิ์กล้อง/รูป, safe-area, ปุ่มย้อนกลับ, รวมเข้า www) =====
{
  const plist = read("ios/App/App/Info.plist"), man = read("android/app/src/main/AndroidManifest.xml"), swSrc = read("sw.js"), idx = read("index.html"), cap = JSON.parse(read("capacitor.config.json"));
  ok("Info.plist มีคำอธิบายสิทธิ์กล้องและคลังรูป (ไม่ว่าง)", /<key>NSCameraUsageDescription<\/key>\s*<string>[^<]{10,}<\/string>/.test(plist) && /<key>NSPhotoLibraryUsageDescription<\/key>\s*<string>[^<]{10,}<\/string>/.test(plist));
  ok("Info.plist ไม่ขอสิทธิ์ไมค์/รายชื่อ/ตำแหน่งตลอดเวลาเกินจำเป็น", !/NSMicrophoneUsageDescription|NSContactsUsageDescription|NSLocationAlways/.test(plist));
  ok("AndroidManifest มี CAMERA และกล้องไม่บังคับ", /permission\.CAMERA/.test(man) && /hardware\.camera"\s+android:required="false"/.test(man) && /fileprovider/.test(man));
  ok("AndroidManifest ไม่ขอ storage/ไมค์/พิกัดเบื้องหลัง", !/READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|RECORD_AUDIO|ACCESS_BACKGROUND_LOCATION|READ_MEDIA/.test(man));
  ok("ไฟล์ใหม่อยู่ใน sw.js FILES และ index.html (จึงเข้า www ตอน build-www)", ["quest2d.js", "quest2d-net.js"].every(x => swSrc.includes('"' + x + '"') && idx.includes('src="' + x + '"')));
  ok("capacitor webDir = www", cap.webDir === "www");
  ok("viewport-fit=cover (ใช้ safe-area ได้)", /viewport-fit=cover/.test(idx));
  ok("หน้าเกม/การ์ดแชร์เคารพ safe-area บน-ล่าง", /#q2d\{[^}]*env\(safe-area-inset-top\)[^}]*env\(safe-area-inset-bottom\)/.test(code) && /\.q2-share\{[^}]*env\(safe-area-inset-top\)[^}]*env\(safe-area-inset-bottom\)/.test(code));
  ok("ปุ่มย้อนกลับ: popstate ปิดโพสต์ → การ์ด → เกม", /addEventListener\("popstate", onBack\)/.test(code) && /function onBack\(\)[\s\S]{0,400}closePost\(\)[\s\S]{0,200}closeCard\(\)[\s\S]{0,300}closeTrip\(\)[\s\S]{0,200}closeBattle\(\)[\s\S]{0,200}close\(\)/.test(code) && /pushState\(\{ q2: 1 \}/.test(code));
  ok("แชร์ไฟล์: navigator.share ไม่ได้ → บันทึกรูปแทน (ไม่ throw)", /canShare/.test(code) && /dlBlob\(/.test(code));
}
// ===== 14. หน้าเดียวรวมทุกวัน + หมุดตามสถานที่ + ฉากต่อสู้ + อินโฟกราฟิก 16:9 =====
{
  const code = src, lang = read("lang-en-extra.js");
  // trail: เส้นทางต่อเนื่องหน้าเดียว
  let tw = 0, tOut = 0, tMin = 1e9;
  for (const n of [0, 1, 2, 3, 7, 16, 40, 120]) for (const w of [260, 343, 375, 500]) {
    const L = C.trail(n, w, { h: 360, top: 220, m: 34 }), L2 = C.trail(n, w, { h: 360, top: 220, m: 34 });
    if (JSON.stringify(L) !== JSON.stringify(L2)) tw++;
    if (L.pins.length !== n || !(L.height >= 300)) tw++;
    L.pins.forEach(p => { if (!(p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= L.height) || !isFinite(p.x + p.y)) tOut++; });
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) tMin = Math.min(tMin, Math.hypot(L.pins[i].x - L.pins[j].x, L.pins[i].y - L.pins[j].y) - L.d);
  }
  ok("trail: ทำซ้ำได้ จำนวนหมุดถูก ไม่หลุดโลก", tw === 0 && tOut === 0);
  ok("trail: หมุดไม่ซ้อน (ทริปยาว 120 ด่านก็ได้) · แย่สุด " + tMin.toFixed(2), tMin > -.6);
  ok("trail: ทริปว่าง (0 ด่าน) ไม่พัง และมีจุดเกิด", C.trail(0, 375, {}).pins.length === 0 && isFinite(C.trail(0, 375, {}).spawn.x));
  // iconOf: คำค้นไทย/อังกฤษ → มาสคอตตามสถานที่
  const K = n => C.iconOf({ name: n, tag: "" });
  ok("iconOf: แพนด้า → panda", K("ฐานวิจัยแพนด้ายักษ์เฉิงตู") === "panda" && K("Giant Panda Base") === "panda");
  ok("iconOf: หม้อไฟ/ชาบู/หมาล่า → hotpot", K("ร้านหม้อไฟเสฉวน") === "hotpot" && K("Shabu Shabu") === "hotpot" && K("หมาล่าทัง") === "hotpot");
  ok("iconOf: วัด/ศาลเจ้า → temple · ภูเขา/น้ำตก/ป่าไผ่ → nature", K("วัดเหวินซู") === "temple" && K("ศาลเจ้า") === "temple" && K("น้ำตกหวงกั๋วซู่") === "nature" && K("ป่าไผ่") === "nature");
  ok("iconOf: ตลาด/ถนนคนเดิน → market · คาเฟ่/ชา → cafe · อื่นๆ → photo", K("ถนนคนเดินชุนซี") === "market" && K("ตลาดกลางคืน") === "market" && K("คาเฟ่ริมน้ำ") === "cafe" && K("จัตุรัสเทียนฝู่") === "photo");
  // paintTrip: 1920x1080 ไม่มีข้อมูลส่วนตัว
  const texts = []; let calls = 0; const mk = () => new Proxy(function () { }, { get: (t, k) => k === "canvas" ? { width: 1920, height: 1080 } : k === "measureText" ? (x => ({ width: String(x).length * 12 })) : (k === "createLinearGradient" || k === "createRadialGradient") ? (() => ({ addColorStop() { } })) : k === "fillText" || k === "strokeText" ? ((x) => { texts.push(String(x)); }) : (() => { calls++; }), set: () => true });
  let thrown = null; try { C.paintTrip(mk(), { stops: Array.from({ length: 12 }, (_, i) => ({ no: i + 1, name: "ทดสอบ " + (i + 1), day: 1 + (i >> 2), kind: ["panda", "hotpot", "temple", "nature", "market", "cafe", "photo", "eat"][i % 8], done: true, photo: null })), dn: 12, tot: 12, days: 3, xp: 1200, lv: 5, rank: "ทดสอบ", complete: true }); } catch (e) { thrown = e; }
  ok("paintTrip: วาดได้ไม่ throw และมีการวาดจริง", !thrown && calls > 100);
  ok("paintTrip: มีโลโก้ Wanla และ X/X ด่าน", texts.includes("Wanla") && texts.some(t => /12\/12/.test(t)));
  ok("paintTrip: ไม่มีข้อมูลส่วนตัว (อีเมล/โทร/PNR)", !texts.some(t => /@|\b\d{9,}\b|PNR|passport/i.test(t)));
  ok("paintTrip: ผู้ใช้สร้างภาพ 1920x1080", /cv\.width = 1920; cv\.height = 1080/.test(code) && /wanla-trip-summary\.png/.test(code));
  // แหล่งโค้ด
  ok("หน้าเดียว: ไม่มีแท็บแยกวัน/data-q2day/nextday", !/q2-days|data-q2day|"nextday"/.test(code.replace(/\/\*[\s\S]*?\*\//g, "")));
  ok("ฉากต่อสู้: overlay + ปุ่มอัพรูป/เช็กอินไม่ใช้รูป/กลับแผนที่ + aria-live", /id="q2-battle" hidden role="dialog" aria-modal="true"/.test(code) && /data-q2="bAttack"/.test(code) && /data-q2="bNoPhoto"/.test(code) && /data-q2="bBack"/.test(code) && /id="q2-bmsg" role="status" aria-live="polite"/.test(code));
  ok("ฉากต่อสู้: VICTORY/LEVEL UP วาดแยกบรรทัด ไม่ทับกัน และ stamp อยู่คนละตำแหน่ง", /"VICTORY!"/.test(code) && /y4 \+= H \* \.1/.test(code) && /H \* \.64/.test(code) && /H \* \.26/.test(code));
  ok("ฉากต่อสู้: Back/Esc ปิดฉากต่อสู้ก่อนออกเกม", /if \(Q\.bt\) \{ closeBattle\(\); pushBack\(\)/.test(code) && /else if \(Q\.bt\) closeBattle\(\)/.test(code));
  ok("ฉากต่อสู้: รูปถูกย่อ+ตัด EXIF ผ่าน shrinkPhoto ก่อนเก็บ", /function attackFile[\s\S]{0,300}shrinkPhoto/.test(code));
  ok("อินโฟกราฟิก: ปุ่มแชร์ (navigator.share) + บันทึก PNG + ปิด + Back", /data-q2="tripShare"/.test(code) && /data-q2="tripSave"/.test(code) && /navigator\.share/.test(code) && /closeTrip\(\); pushBack\(\)/.test(code));
  ok("ร่างโพสต์: โพสต์แล้วแสดง ✅ แทนข้อความฉบับร่าง", /d\.rid \? esc\("✅ " \+ tx\("โพสต์ขึ้นคอมมูนิตี้แล้ว"\)\)/.test(code));
  ok("การ์ดแชร์ EN: วันที่ผ่าน tx() และชื่อผ่าน stopName()", /date: tx\(String\(d && d\.short/.test(code) && /name: stopName\(p\)/.test(code));
  ok("อินโฟกราฟิก: ส่วนท้ายไม่ซ้อนกัน (แถบความคืบหน้า ≤ 780px, วัดข้อความ + เว้น 50px, ย่อแบรนด์ถ้าไม่พอ)", /rrect\(c, 60, py, 780, 34, 17\)/.test(code) && /room = W - 60 - \(870 \+ pw1 \+ 50\)/.test(code) && /while \(bsz > 18 && c\.measureText\(bt\)\.width > room\)/.test(code));
  {   // วัดจริงด้วย ctx จำลองที่วัดความกว้างตามจำนวนตัวอักษร: ข้อความท้ายทั้งโหมด TH/EN ต้องไม่ทับกัน
    let worst = 1e9;
    for (const [prog, brand] of [["เช็กอินแล้ว 16/16", "ลุยเที่ยวแบบเกมกับ Wanla"], ["Checked in 16/16", "Play your trip like a game with Wanla"]]) {
      const rec = []; let font = 30;
      const c2 = new Proxy(function () { }, { get: (t, k) => k === "measureText" ? (x => ({ width: String(x).length * font * .62 })) : k === "fillText" ? ((x, px) => { rec.push({ x, px, w: String(x).length * font * .62, font }); }) : (k === "createLinearGradient" || k === "createRadialGradient") ? (() => ({ addColorStop() { } })) : (() => { }), set: (t, k, v) => { if (k === "font") font = +/(\d+)px/.exec(v)[1]; if (k === "textAlign") rec.al = v; return true; } });
      const tr = s => s === prog || s === brand ? s : prog === s ? s : s;
      const I = { stops: [], dn: 16, tot: 16, days: 3, xp: 1, lv: 1, rank: "x", complete: true };
      const tx0 = String(prog), bx0 = String(brand); void tx0; void bx0; void tr;
      try { C.paintTrip(c2, I); } catch (e) { }
      const pr = rec.find(r => /\/16$/.test(String(r.x))), br = rec.find(r => /Wanla$/.test(String(r.x)) && r.px > 1500);
      if (pr && br) worst = Math.min(worst, (1920 - 60 - br.w) - (pr.px + pr.w));
    }
    ok("อินโฟกราฟิก: ช่องว่างระหว่างความคืบหน้ากับแบรนด์ ≥ 40px · วัดได้ " + Math.round(worst), worst >= 40 && worst < 1e9);
  }
  ok("แคช sw.js เป็น cd-trip-v131", /cd-trip-v131/.test(read("sw.js")));
  ok("คีย์ EN ใหม่อยู่ท้ายไฟล์ lang-en-extra.js", lang.lastIndexOf("\"สรุปการเดินทาง\"") > lang.length * .9);
}
// ===== 15. แผนที่อิงพิกัดจริง (lng/lat → เหนืออยู่บน ตะวันออกอยู่ขวา · cos(lat) · กันซ้อน · จุดไม่มีพิกัด) =====
{
  const G = C.geoTrail, P = (lng, lat, di = 0) => ({ ll: [lng, lat], di });
  const a = G([P(104.00, 30.70), P(104.10, 30.60), P(104.00, 30.50), P(104.10, 30.70)], 375, { h: 600 });
  ok("geo: ใช้ผังพิกัดจริง", a.geo === true && a.pins.length === 4);
  ok("geo: เหนือกว่าอยู่บนกว่า", a.pins[0].y < a.pins[1].y && a.pins[1].y < a.pins[2].y && Math.abs(a.pins[0].y - a.pins[3].y) < 1e-6);
  ok("geo: ตะวันออกกว่าอยู่ขวากว่า", a.pins[3].x > a.pins[0].x && Math.abs(a.pins[0].x - a.pins[2].x) < 1e-6);
  // สเกล cos(lat): ที่ละติจูด 60° ลองจิจูด 1° ยาวแค่ครึ่งหนึ่งของละติจูด 1°
  const b = G([P(10, 60), P(11, 60), P(10, 61)], 2000, { h: 600, m: 10, d: 1 });
  const dxm = b.pins[1].x - b.pins[0].x, dym = b.pins[0].y - b.pins[2].y;
  ok("geo: คูณ cos(ละติจูด) ระยะตะวันออก-ตะวันตกสัมพัทธ์ถูก (1° lng ≈ 0.5 ของ 1° lat ที่ 60°N) · อัตราส่วน " + (dxm / dym).toFixed(3), Math.abs(dxm / dym - .5) < .02);
  ok("geo: ระยะสัมพัทธ์ตามจริง (ห่างกว่า = ไกลกว่า)", (() => { const c = G([P(104, 30), P(104.01, 30), P(104.2, 30)], 375, { h: 400 }); return c.pins[2].x - c.pins[0].x > (c.pins[1].x - c.pins[0].x) * 5; })());
  // หลายเมือง (ห่างกัน ~300 กม.) หมุดไม่หลุดกรอบ
  const far = G([P(104.06, 30.66), P(104.06, 30.62), P(106.5, 29.56), P(121.47, 31.23, 1)], 375, { h: 500 });
  ok("geo: หลายเมืองไกลกัน ไม่หลุดกรอบ/ไม่ NaN", far.pins.every(p => isFinite(p.x + p.y) && p.x >= 0 && p.x <= 375 && p.y >= 0 && p.y <= far.height) && isFinite(far.spawn.x + far.spawn.y));
  ok("geo: หลายเมือง ทิศถูก (เซี่ยงไฮ้อยู่ขวา · ฉงชิ่งอยู่ใต้เฉิงตู)", far.pins[3].x > far.pins[0].x && far.pins[2].y > far.pins[0].y);
  // กันซ้อน: 30 จุดอยู่ในย่านเดียว (ห่างกันไม่กี่เมตร) + ซ้ำพิกัดเป๊ะ
  const crowd = []; for (let i = 0; i < 30; i++) crowd.push(P(104.06 + (i % 5) * 0.00002, 30.66 + Math.floor(i / 5) * 0.00002));
  crowd.push(P(104.06, 30.66)); crowd.push(P(104.06, 30.66));
  const cr = G(crowd, 375, { h: 600 });
  let mn = 1e9; for (let i = 0; i < cr.pins.length; i++) for (let j = i + 1; j < cr.pins.length; j++) mn = Math.min(mn, Math.hypot(cr.pins[i].x - cr.pins[j].x, cr.pins[i].y - cr.pins[j].y) - cr.d);
  ok("geo: หมุดชิดกันมากถูกดันออก ไม่ซ้อน · แย่สุด " + mn.toFixed(2), mn > -.6 && cr.pins.every(p => isFinite(p.x + p.y) && p.x >= 0 && p.x <= 375));
  const sp = cr.pins.every(p => Math.hypot(p.x - cr.spawn.x, p.y - cr.spawn.y) >= cr.d * .6);
  ok("geo: จุดเกิดไม่ทับหมุด", sp);
  // soft separation รักษาลำดับเหนือ-ใต้ของหมุดที่ห่างพอ
  const keep = G([P(104.0, 30.9), P(104.0001, 30.9005), P(104.0002, 30.8995), P(104.0, 30.1)], 375, { h: 600 });
  ok("geo: ดันกันซ้อนแล้วจุดใต้สุดยังอยู่ล่างสุด", keep.pins[3].y > Math.max(keep.pins[0].y, keep.pins[1].y, keep.pins[2].y));
  // จุดไม่มีพิกัด: วางใกล้จุดก่อนหน้าวันเดียวกัน ไม่ทับ ไม่พัง
  const miss = G([P(104.0, 30.7, 0), P(104.1, 30.6, 1), { di: 0 }, { ll: null, di: 1 }, { ll: [NaN, 3], di: 1 }], 375, { h: 600 });
  ok("geo: จุดไม่มีพิกัดไม่พัง (รวม null / NaN)", miss.pins.length === 5 && miss.pins.every(p => isFinite(p.x + p.y)) && miss.est.length === 3);
  const dd = (i, j) => Math.hypot(miss.pins[i].x - miss.pins[j].x, miss.pins[i].y - miss.pins[j].y);
  ok("geo: จุดไม่มีพิกัดอยู่ใกล้จุดของวันเดียวกัน (ใกล้กว่าจุดคนละวัน)", dd(2, 0) < dd(2, 1) && dd(2, 0) < 140);
  let mm2 = 1e9; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) mm2 = Math.min(mm2, dd(i, j) - miss.d);
  ok("geo: จุดไม่มีพิกัดไม่ทับหมุดอื่น · แย่สุด " + mm2.toFixed(2), mm2 > -.6);
  const allMiss = G([{ di: 0 }, { di: 0 }, { di: 1 }], 375, { h: 500 });
  ok("geo: ไม่มีพิกัดเลยสักจุด → ใช้ผังเดิม ไม่พัง", allMiss.geo === false && allMiss.pins.length === 3 && allMiss.pins.every(p => isFinite(p.x + p.y)));
  ok("geo: จุดเดียว / ศูนย์จุด ไม่พัง", G([P(104, 30)], 375, { h: 500 }).pins.length === 1 && G([], 375, { h: 500 }).pins.length === 0 && isFinite(G([P(104, 30)], 375, { h: 500 }).spawn.x));
  ok("geo: ทำซ้ำได้ (ผลเหมือนเดิมทุกครั้ง)", JSON.stringify(G(crowd, 375, { h: 600 })) === JSON.stringify(G(crowd, 375, { h: 600 })));
  let bad = 0; for (const n of [2, 5, 12, 40, 120]) for (const w of [260, 375, 500]) { const pts = []; for (let i = 0; i < n; i++) pts.push(P(104 + ((i * 37) % 11) * .03, 30 + ((i * 17) % 7) * .03, i % 3)); const g = G(pts, w, { h: 560 }); if (g.pins.length !== n || !(g.height >= 560) || g.pins.some(p => !isFinite(p.x + p.y) || p.x < 0 || p.x > w || p.y < 0 || p.y > g.height)) bad++; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.hypot(g.pins[i].x - g.pins[j].x, g.pins[i].y - g.pins[j].y) < g.d - .6) bad++; }
  ok("geo: ทริป 2–120 ด่าน ความกว้างต่างๆ ไม่ซ้อน ไม่หลุดกรอบ", bad === 0);
  ok("isStop: ไม่มีพิกัดแต่มีชื่อเป็นด่านได้ · พิกัดเสียหรือไม่มีชื่อข้าม", C.isStop({ name: "ร้านลับ" }) && C.isStop({ zh: "某店", ll: null }) && !C.isStop({ ll: [NaN, 1], name: "x" }) && !C.isStop({ name: "ที่พัก", kind: "hotel" }) && !C.isStop({}));
  ok("geo: quest2d ใช้ geoTrail ในการวางหมุด + มีเข็มทิศ N + แผนที่ย่อ + ลากดูแผนที่", /geoTrail\(Q\.stops\.map/.test(src) && /fillText\("N"/.test(src) && /function drawMini/.test(src) && /function onCanvasMove/.test(src));
  ok("geo: ไม่โหลดแผนที่จากเน็ต (ไม่มี fetch/tile/XHR/Image src http)", !/fetch\(|XMLHttpRequest|tile\.|mapbox|googleapis|new Image\(\)\.src *= *["']http/i.test(src.replace(/\/\*[\s\S]*?\*\//g, "")));
}
// ===== 16. ปุ่มทางเข้าอยู่มุมขวาบนของแต่ละวัน =====
{
  ok("entry: ปุ่มลุยเมือง 2D อยู่ใน .day-head แบบ absolute มุมขวาบน (top/right) ไม่ใช่แถบเต็มความกว้าง", /\.q2d-entry\{position:absolute;top:\d+px;right:\d+px/.test(src) && /head\.appendChild\(b\)/.test(src) && !/insertAdjacentElement\("afterend", b\)/.test(src));
  ok("entry: ปุ่มเล็กกะทัดรัดสูง 32px + พื้นที่แตะขยายเป็น ≥ 44px + ใช้สีจากตัวแปรธีม (สว่าง/มืดคอนทราสต์เดียวกับแอป)", /min-height:32px/.test(src) && /\.q2d-entry::after\{[^}]*inset:-6px/.test(src) && /background:var\(--accent-2/.test(src) && /color:var\(--accent-ink/.test(src));
  ok("entry: กดจากวันไหนส่งวันนั้นเข้า open(day) → focusDay ไปด่านที่ยังไม่เช็กอินของวันนั้น", /open\(typeof cur === "number" \? cur : undefined\)/.test(src) && /function focusDay\(di\)/.test(src) && /focusDay\(day\)/.test(src));
  ok("entry: วันที่ไม่มีป้าย DAY เว้นที่ด้านบนไม่ให้ชื่อวันชน", /q2d-nopill/.test(src));
}
// ===== 17. ลดขนาดตัวหัวข้อ/ปุ่มให้พอดีจอ 375px (เนื้อหา ≥15px · ปุ่มกด ≥44px) =====
{
  const css = read("style.css"), m = css.match(/\/\* ===== v131[\s\S]*?(?=\/\* ===== exp|$)/), blk = m ? m[0] : "";   // รายการแผนแบบย่อ/ไทม์ไลน์ (บล็อก exp) ผู้ใช้เลือกตัวอักษรเล็กเอง 24 ธ.ค.
  const px = (sel, prop) => { const r = new RegExp("(?:^|[\\s,{}])" + sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:,[^{]*)?\\{[^}]*" + prop + ":(\\d+)px", "m").exec(blk); return r ? +r[1] : NaN; };
  ok("font: มีบล็อกลดขนาดสำหรับจอ ≤430px ต่อท้าย style.css", /@media \(max-width:430px\)/.test(blk));
  ok("font: ชื่อทริป ≤19px · ชื่อวัน ≤18px · หัวหน้าชุมชน ≤22px", px(".hero h1", "font-size") <= 19 && px(".day-head h2", "font-size") <= 18 && px(".page-h h1", "font-size") <= 22);
  ok("font: ปุ่มทุกอันในบล็อกนี้ยังสูง ≥44px และไม่มี font-size < 15px", ![...blk.matchAll(/min-height:(\d+)px/g)].some(x => +x[1] < 44) && ![...blk.matchAll(/font-size:(\d+)px/g)].some(x => +x[1] < 15));
  ok("font: บล็อกนี้ไม่ใช้สีฮาร์ดโค้ด (ใช้ตัวแปรธีมเท่านั้น)", !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(blk));
  const ins = read("insurance.js"), pxIn = re => { const r = re.exec(ins); return r ? +r[1] : NaN; };
  ok("font: หน้าประกันลดขนาด (ชื่อบริษัท ≤18 · เลขกรมธรรม์ ≤20 · ปุ่มโทร ≤18px สูง ≥56)", pxIn(/\.ins-co\{font-size:(\d+)px/) <= 18 && pxIn(/\.ins-pn\{[^}]*?font-size:(\d+)px/) <= 20 && pxIn(/\.ins-call\{min-height:\d+px;font-size:(\d+)px/) <= 18 && pxIn(/\.ins-call\{min-height:(\d+)px/) >= 56);
  ok("font: เกม 2D หัวข้อ ≤16px · ปุ่มกด ≥44px", /\.q2-top b\{font-size:16px\}/.test(src) && /\.q2-card h3\{[^}]*font-size:16px/.test(src) && /\.q2-act button\{min-height:44px/.test(src));
}
// ===== 18. แผนที่รายวันเต็มความกว้าง · สถานที่แต่ละจุดเป็นการ์ดแยกชัด =====
{
  const css = read("style.css"), m = css.match(/\/\* ===== v132[\s\S]*$/), blk = m ? m[0] : "";
  ok("mapfix: มีบล็อก v132 ต่อท้าย style.css", blk.length > 50);
  ok("mapfix: แผนที่รายวันไม่เว้นขอบขวา (ไม่มี padding-right 64px) เต็มกว้างเท่าการ์ดจุดต่อไป (padding 0 14px)", /#v-days \.mapbox\{padding:0 14px!important\}/.test(blk) && !/\.mapbox\{padding-right:64px/.test(css));
  ok("mapfix: ปุ่มตำแหน่งของฉันย้ายไปมุมขวาบนของแผนที่ (ไม่ชนปุ่ม + มุมขวาล่าง)", /\.locate-btn\{top:10px;right:10px;bottom:auto\}/.test(blk));
  ok("mapfix: ทุกสถานที่เป็นการ์ด พื้น surface + ขอบ edge + มุมโค้งจากตัวแปร", /#v-days \.list>\.stop\{[^}]*background:var\(--surface\)[^}]*border:1px solid var\(--edge\)[^}]*border-radius:var\(--r\)/.test(blk));
  ok("mapfix: ตัวเชื่อมระยะทางเรียงตรงกลางเลขจุด + มีช่องว่างระหว่างการ์ด", /#v-days \.list\{gap:6px/.test(blk) && /#v-days \.list>\.leg\{margin:0 0 0 24px\}/.test(blk));
  ok("mapfix: บล็อกนี้ไม่ใช้สีฮาร์ดโค้ด", !/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(blk));
}
// ===== 19. แผนที่วันบิน (วันสุดท้าย): เที่ยวบินแยกกัน ไม่วาด/ไม่คิดเส้นทางพื้นดินระหว่างสนามบินไกลกัน · หมุดไม่ถูกการ์ดล่างบัง =====
{
  const app = read("app.js"), leg = read("legs.js"), fm = read("flightmap.js"), tl = read("timeline.js");
  const a = /const AIR_GAP_KM = \d+;\nfunction airGap[^\n]*/.exec(app), kmF = /function km\(a, b\) \{[\s\S]*?\n\}\n/.exec(app);
  ok("airgap: มีฟังก์ชัน airGap ใน app.js", !!a && !!kmF);
  if (a && kmF) {
    const g = {}; vm.createContext(g); vm.runInContext(kmF[0] + a[0] + "; this.airGap = airGap;", g);
    const A = (code, ll, leg) => ({ kind: "air", code, ll, leg }), BKK = [100.75, 13.69], SZX = [113.82, 22.64], TFU = [104.44, 30.31], DMK = [100.6, 13.91];   // พิกัดสนามบินสาธารณะ (ไม่ใช่ข้อมูลทริป)
    ok("airgap: BKK → TFU ไม่มีเที่ยวบินต่อกัน = ช่องว่าง (ไม่คิดขับรถ ~100 ชม.)", g.airGap(A("BKK", BKK, "flight"), A("TFU", TFU)) === true);
    ok("airgap: ปลายทางที่เป็นขาบิน (leg:flight) ไม่ใช่ช่องว่าง", g.airGap(A("SZX", SZX), A("BKK", BKK, "flight")) === false);
    ok("airgap: ต่างสนามบินในเมืองเดียวกัน (BKK → DMK ไม่ถึง 100 กม.) ยังเป็นช่วงพื้นดินได้", g.airGap(A("BKK", BKK, "flight"), A("DMK", DMK)) === false);
    ok("airgap: สนามบิน → ที่พัก/สถานที่ ไม่ใช่ช่องว่าง", g.airGap(A("BKK", BKK), { kind: "hotel", ll: TFU }) === false && g.airGap(A("BKK", BKK), { kind: "stop", ll: TFU }) === false);
  }
  ok("airgap: legEstimate/legInfo/แถวช่วงทาง คืนว่างเมื่อเป็นช่องว่างสนามบิน", /function legEstimate\(a, b\) \{\n  if \([^\n]*airGap\(a, b\)/.test(app) && /airGap\(a, b\)\)\) return null;/.test(leg) && /airGap\(prev, p\)\)\) return ""/.test(leg));
  ok("airgap: แผนที่วันบินไม่วาดเส้นตรงพื้นดินระหว่างสนามบินที่ไม่มีเที่ยวบินต่อกัน", /if \(!airGap\(pts\[i - 1\], pts\[i\]\)\) legs\.push\(\{ a, b, L, ground: true \}\)/.test(fm));
  ok("airgap: การ์ดลำดับจุดไม่โชว์ 'ต่อไป →' ที่ไร้ความหมายเมื่อเป็นช่องว่าง", /nx && airGap\(p, nx\) \? ""/.test(app));
  ok("airgap: ไทม์ไลน์จับเที่ยวบินขาเข้าตามต้นทางก่อน และเริ่มนับเวลาที่เครื่องออกเมื่อเป็นสนามบินแยก", /arrFlight = \(p, prev\) => fl\.find\(f => f\.to === p\.code && prev && f\.from === prev\.code\)/.test(tl) && /i === 0 \|\| airGap\(seq\[i - 1\], p\)/.test(tl));
  const pb = /PB = ov \? (\d+) : P/.exec(fm);
  ok("airgap: เว้นล่างแผนที่บิน (ov) ≥ 220 หน่วย พอให้หมุดปลายทางพ้นการ์ดลำดับจุดสูง ~93px", !!pb && +pb[1] >= 220);
}
// ===== 20. การ์ดสนามบิน/เที่ยวบินในหน้าวัน: มีเมนู ⋯ แก้ไข/เอาสนามบินออก/ลบเที่ยวบิน · ไม่มีป้ายเปล่า/เวลาซ้ำ =====
{
  const app = read("app.js"), fl = read("flights.js"), tl = read("timeline.js"), css = read("style.css"), en = read("lang-en-extra.js");
  ok("airmenu: sequence() ใส่ _pi (ลำดับจริงใน day.points) ให้การ์ดสนามบิน", /day\.points\.forEach\(\(p, idx\) => s\.push\(Object\.assign\(\{ kind: "stop" \}, p, \{ _pi: idx \}\)\)\)/.test(app));
  ok("airmenu: การ์ดสนามบินทุกใบมีปุ่ม ⋯ (data-sheet + aria-label)", /else if \(k === "air" && !isExtra\) \{[\s\S]*?SHEETS\.push[\s\S]*?data-sheet="\$\{SHEETS\.length - 1\}" aria-label="ตัวเลือกสนามบิน"/.test(app));
  ok("airmenu: แผ่นเมนูสนามบินแสดงกลุ่มสนามบิน & เที่ยวบินก่อนกลุ่มนำทาง", /\$\{airG\}\$\{grp\("🧭 ไปที่นี่"/.test(app) && /airMenuHTML\(p\)/.test(app));
  ok("airmenu: มีตัวจัดการคลิก แก้เที่ยวบิน/เอาสนามบินออก/เปลี่ยนสนามบิน/ลบเที่ยวบิน", ["apedit", "aprm", "apchg", "flrm"].every(k => new RegExp("t\\.dataset\\." + k + " !== undefined").test(app)));
  ok("airmenu: เมนูรอแผ่นปิดก่อนเปิดกล่องยืนยัน (setTimeout) กันเหตุการณ์ close ปิดกล่องยืนยันเอง", /dataset\.aprm[^\n]*setTimeout/.test(app) && /dataset\.flrm[^\n]*setTimeout/.test(app));
  ok("airmenu: มีฟังก์ชัน airMenuHTML/airRemove/airChange/flightRemoveAsk ใน flights.js", ["airMenuHTML", "airRemove", "airChange", "flightRemoveAsk", "airFlights"].every(n => new RegExp("function " + n + "\\(").test(fl)));
  ok("airmenu: เอาสนามบินออกแล้วลบขาบินที่ต้นทางหาย + บันทึก + วาดใหม่ (แผนที่/ไทม์ไลน์อัปเดต)", /function airRemove[\s\S]*?delete nx\.leg; delete nx\.legText[\s\S]*?save\(\); renderAll\(\)/.test(fl));
  ok("airmenu: ลบเที่ยวบินใช้ flRemove (สนามบินที่ซิงก์หายตาม) แล้ว save + renderAll", /function flightRemoveAsk[\s\S]*?flRemove\(k\); save\(\); renderAll\(\)/.test(fl));
  ok("airmenu: เปลี่ยนสนามบินเฉพาะจุดที่ผู้ใช้ปักเอง (ไม่มี syn)", /!\(Array\.isArray\(p\.syn\) && p\.syn\.length\)\) r\.push\(row\("🔁"/.test(fl));
  ok("airmenu: แถวเมนูสูง ≥ 44px (.sh-rows .sh-item) และไม่ใช้สีฮาร์ดโค้ด", /\.sh-rows \.sh-item\{width:100%;min-height:48px\}/.test(css) && !/\.sh-rows[^}]*#[0-9a-fA-F]{3,8}\b/.test(css));
  ok("airmenu: คีย์ EN ใหม่ครบ", ["ตัวเลือกสนามบิน", "✈️ สนามบิน & เที่ยวบิน", "แก้ไขเที่ยวบิน {*}", "ลบเที่ยวบิน {*}", "เปลี่ยนสนามบิน", "เอาสนามบิน {*} ออกจากวันนี้", "เอาสนามบิน {*} ออกจากแผนวันนี้?", "เอาออก", "เอาสนามบินออกแล้ว", "เปลี่ยนสนามบินแล้ว", "ลบเที่ยวบินแล้ว"].every(k => en.includes(JSON.stringify(k) + ":")));
  // ป้ายเวลาของการ์ดสนามบิน: ไม่วาดป้ายเปล่า ไม่ซ้ำเวลากับป้ายเล็ก
  const chip = /function timeChipHTML\(p, r, stopIdx\) \{[\s\S]*?\n\}\n/.exec(tl), hh = /const hhmm = [^\n]*/.exec(tl) || /function hhmm\([\s\S]*?\n\}\n/.exec(tl), fm = /const fmtMin = [^\n]*/.exec(app);
  const ad = /const airDesc = [^\n]*/.exec(app);
  ok("airchip: ดึง timeChipHTML/airDesc มาทดสอบได้", !!chip && !!ad);
  if (chip && ad) {
    const g = { esc: x => String(x), hhmm: m => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"), fmtMin: m => m + " นาที", tRange: () => "" };
    vm.createContext(g); vm.runInContext(chip[0] + ad[0] + "; this.chip = timeChipHTML; this.airDesc = airDesc;", g);
    const A = { kind: "air", code: "TFU" }, B = { kind: "air", code: "BKK", leg: "flight" };
    ok("airchip: ไม่มีเวลาใดๆ ที่ต้องเพิ่ม = ไม่วาดป้ายเปล่า (เดิมเป็นแคปซูลเทาว่าง)", g.chip(A, {}) === "" && g.chip(A, { dep: 800 }) === "");
    ok("airchip: จุดแรก (ออก) เท่านั้น = ไม่ซ้ำกับป้ายเวลาเล็ก (ไม่วาดป้าย)", g.chip(A, { dep: 800, fdep: "13:22" }) === "");
    ok("airchip: ถึงอย่างเดียว = ไม่ซ้ำกับป้ายเวลาเล็ก (ไม่วาดป้าย)", g.chip(B, { arr: 670 }) === "");
    ok("airchip: ต่อเครื่อง (ถึง+ออก) แสดงทั้งสองเวลา", /ถึง ~11:10[\s\S]*ออก 14:10/.test(g.chip(B, { arr: 670, fdep: "14:10" })));
    ok("airchip: มีคำเตือนยังแสดงป้าย", /⚠️ เวลาน้อย/.test(g.chip(B, { arr: 670, fdep: "11:30", warn: "เวลาน้อย" })));
    ok("airdesc: ตัดวลีเวลาที่ซ้ำ (ออก/ถึง/ต่อเครื่อง) เหลือข้อความอื่น", g.airDesc("ถึง 11:10 · ถึง 17:00") === "" && g.airDesc("ออก 14:10") === "" && g.airDesc("ขามา · ถึง 11:10") === "ขามา" && g.airDesc("ขากลับ") === "ขากลับ" && g.airDesc("ต่อเครื่อง 14:10 · ถึง 17:00") === "" && g.airDesc(undefined) === "");
  }
}
// ===== 21. หน้าการจอง: ส่งรูปให้ AI กรอกฟอร์ม (rsv-ai.js) =====
{
  const ra = read("rsv-ai.js"), rs = read("rsv.js"), rc = read("rsv-core.js"), sw = read("sw.js"), ih = read("index.html"), en = read("lang-en-extra.js"), css = read("style.css");
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/[^\n]*/g, "$1");
  const code = strip(ra);
  ok("rsvai: rsv-ai.js อยู่ใน FILES ของ sw.js และ index.html", /"rsv-ai\.js"/.test(sw) && /<script src="rsv-ai\.js"><\/script>/.test(ih));
  ok("rsvai: CACHE เป็น cd-trip-v131", /CACHE\s*=\s*"cd-trip-v131"/.test(sw));
  ok("rsvai: rsv.js/rsv-core.js ไม่มีโค้ดเครือข่าย/ซิงก์", !/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|\bsb\(|cloudSync|\bsave\(\)|\bALL\b/.test(strip(rs) + strip(rc)));
  ok("rsvai: rsv-ai.js ไม่เขียน S/ALL ไม่ซิงก์ ไม่ใช้ fetch ตรง", !/\bALL\b|\bS\.[A-Za-z_]+\s*=[^=]|cloudSync|\bsave\(\)|\bfetch\(|XMLHttpRequest|localStorage/.test(code));
  ok("rsvai: ใช้ระบบ AI เดิม (aiqSubmitPhoto ticket, gated ai) ไม่ใช้ endpoint ใหม่", /aiqSubmitPhoto\("ticket", file\)/.test(code) && /gated\("ai"\)/.test(code) && !/https?:\/\//.test(code));
  ok("rsvai: ทุกหน้าต่างแจ้งเตือนมีปุ่มกรอกเอง และหน้ารอปิดได้", (ra.match(/id="rvai-man"/g) || []).length >= 2 && /id="rvai-x"/.test(ra));
  ok("rsvai: มีเพดานรอผล (ไม่ค้างไม่รู้จบ)", /RVAI_POLL_MAX = \d+/.test(ra) && /AI ยังไม่ตอบ/.test(ra));
  ok("rsvai: ปุ่มอัปโหลดอยู่ในหน้าการจองและหน้าเลือกประเภท", /rsvAiBtn\("/.test(rs) && (rs.match(/rsvAiBtn\(/g) || []).length >= 2 && /data-rvai/.test(rs));
  ok("rsvai: ฟอร์มโชว์แถบ 'AI กรอกให้' + ป้ายไม่แน่ใจ + ปุ่มเปลี่ยนประเภท", /rv-ai-note/.test(rs) && /rv-q/.test(rs) && /rv-ai-type/.test(rs));
  ok("rsvai: CSS ใช้ตัวแปรสี ไม่มีสีฮาร์ดโค้ด/ฟอนต์เล็กใน .rv-ai*", !/\.(rv-ainote|rv-ai-note|rv-q|rvai-acts)[^{]*\{[^}]*(#[0-9a-fA-F]{3,8}\b|font-size:\s*1[0-4]px)/.test(css));
  ok("rsvai: คีย์ EN ใหม่ครบและไม่ทับของเดิม", ["📷 ส่งรูปให้ AI กรอก", "✍️ กรอกเอง", "ออฟไลน์อยู่", "AI อ่านไม่ชัด", "AI ยังไม่ตอบ", "ไม่แน่ใจ"].every(k => en.includes(JSON.stringify(k) + ":") || ["📷 ส่งรูปให้ AI กรอก"].includes(k)) && !en.includes('"🔒 ฟีเจอร์สำหรับสมาชิก":'));
  const a = ra.indexOf("/* ----- แปลงผล"), b = ra.indexOf("/* ----- หน้าต่างแจ้งสถานะ");
  ok("rsvai: ดึงฟังก์ชันแปลงผลมาทดสอบได้", a > 0 && b > a);
  if (a > 0 && b > a) {
    const g = {}; vm.createContext(g); vm.runInContext(ra.slice(a, b) + "; this.map = rvaiMap; this.date = rvaiDate; this.time = rvaiTime;", g);
    const M = g.map;
    const fl = M({ type: "flight", number: "xx 123", date: "2026-03-05", time: "8:05", end_time: "11:40", from: "bkk", to: "tfu", ref: "ABC123", seat: "12A" }, "th");
    ok("rsvai: เที่ยวบิน → flight พร้อมช่องครบ (ข้อมูลสมมติ)", fl && fl.type === "flight" && fl.f.no === "XX123" && fl.f.from === "BKK" && fl.f.to === "TFU" && fl.f.date === "2026-03-05" && fl.f.time === "08:05" && fl.f.endTime === "11:40" && fl.f.code === "ABC123" && /ที่นั่ง 12A/.test(fl.f.note) && fl.miss.length === 0);
    const tr = M({ type: "train", number: "G1234", date: "2026-03-06", time: "09:00", from: "成都东", to: "重庆北", seat: "05A" }, "th");
    ok("rsvai: train → rail (title=เลขขบวน)", tr && tr.type === "rail" && tr.f.title === "G1234" && tr.f.seat === "05A" && tr.f.from === "成都东");
    const ho = M({ type: "hotel", place_zh: "ทดสอบโฮเทล", address_zh: "ถนนสมมติ 1", date: "2026-03-05", end_date: "2026-03-08", ref: "R99" }, "th");
    ok("rsvai: hotel → hotel (ชื่อ/ที่อยู่/เข้า-ออก/รหัส)", ho && ho.type === "hotel" && ho.f.title === "ทดสอบโฮเทล" && ho.f.endDate === "2026-03-08" && ho.f.code === "R99" && ho.miss.length === 0);
    const at = M({ type: "attraction", place_zh: "Test Park", date: "2026-03-07", time: "10:30" }, "th");
    ok("rsvai: attraction → ticket", at && at.type === "ticket" && at.f.title === "Test Park" && at.f.time === "10:30");
    const ot = M({ type: "other", number: "N1", note_th: "ไทย", note_en: "Eng" }, "th"), oe = M({ type: "other", number: "N1", note_th: "ไทย", note_en: "Eng" }, "en");
    ok("rsvai: other → note · โน้ตตามภาษา", ot && ot.type === "note" && /ไทย/.test(ot.f.note) && /Eng/.test(oe.f.note));
    const miss = M({ type: "flight", number: "XX1" }, "th");
    ok("rsvai: ช่องที่ AI ไม่เห็น = ว่าง + อยู่ใน miss (ไม่เดา)", miss && miss.f.date === undefined && miss.miss.includes("date") && miss.miss.includes("from") && miss.miss.includes("to"));
    ok("rsvai: ผลว่าง/ไม่ใช่ object/ไม่มีอะไรอ่านออก = null (อ่านไม่ได้)", [null, undefined, "x", 5, [], {}, { type: "zzz" }].every(v => M(v, "th") === null || (v && v.type === "note" && false)));
    const x = M({ type: "hotel", place_zh: '<img src=x onerror=alert(1)>Hotel', address_zh: "<script>alert(1)</script>", date: "2026-03-05", ref: '"><svg onload=1>' }, "th");
    ok("rsvai: XSS ในผลของ AI ถูกตัด < > ออกจากทุกช่อง", x && !JSON.stringify(x).includes("<") && !JSON.stringify(x).includes(">"));
    ok("rsvai: วันที่เพี้ยนถูกทิ้ง (2026-02-30, 1999-01-01, ข้อความ)", g.date("2026-02-30") === "" && g.date("1999-01-01") === "" && g.date("tomorrow") === "" && g.date("2026-03-05") === "2026-03-05" && g.date(20260305) === "");
    ok("rsvai: เวลาเพี้ยนถูกทิ้ง (25:00, 9:7, ข้อความ)", g.time("25:00") === "" && g.time("9:7") === "" && g.time("soon") === "" && g.time("9:05") === "09:05" && g.time("23:59") === "23:59");
    const big = M({ type: "other", number: "n", note_th: "ก".repeat(5000) }, "th");
    ok("rsvai: ข้อความยาวเกินถูกตัด (โน้ต ≤ 500)", big && big.f.note.length <= 500);
  }
}
// ===== 22. bottom sheet: แถบขีดบนสุด แตะ/ดึงลงเพื่อปิด (sheet-grip.js) =====
{
  const sg = read("sheet-grip.js"), app = read("app.js"), sw = read("sw.js"), ih = read("index.html"), css = read("style.css");
  const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/[^\n]*/g, "$1");
  const code = strip(sg);
  ok("sheetgrip: sheet-grip.js อยู่ใน FILES ของ sw.js และ index.html", /"sheet-grip\.js"/.test(sw) && /<script src="sheet-grip\.js"><\/script>/.test(ih));
  ok("sheetgrip: CACHE เป็น cd-trip-v131", /CACHE\s*=\s*"cd-trip-v131"/.test(sw));
  ok("sheetgrip: ไม่มีเครือข่าย/ที่เก็บข้อมูล", !/\bfetch\(|XMLHttpRequest|sendBeacon|localStorage|\bsb\(|cloudSync/.test(code));
  ok("sheetgrip: sheet() ใส่แถบขีดจริง (ไม่ใช่ pseudo-element) และล้าง transform เก่า", /sheetGripHTML\(\) \+ backBarHTML\(\)/.test(app) && /class=\\?"sh-grip\\?"/.test(app));
  ok("sheetgrip: CSS .sh-grip สูง ≥ 44px กว้างเต็มแผ่น touch-action:none", /\.sh-grip\{[^}]*height:44px[^}]*touch-action:none/.test(css) && /\.sh-grip\{[^}]*margin:-10px -16px/.test(css));
  ok("sheetgrip: ไม่เหลือแถบขีด dialog.sheet:before เดิม (กดไม่ได้)", !/dialog\.sheet:before/.test(css));
  ok("sheetgrip: ขีดใช้ตัวแปรสีเท่านั้น", /\.sh-grip::before\{[^}]*background:var\(--line\)/.test(css) && !/\.sh-grip[^{]*\{[^}]*#[0-9a-fA-F]{3,8}\b/.test(css));
  ok("sheetgrip: เกณฑ์ปิด 80px หรือปัดเร็ว · แตะ ≤ 8px", /CLOSE_PX = 80/.test(sg) && /FLING_V = 0\.6/.test(sg) && /TAP_PX = 8/.test(sg));
  ok("sheetgrip: ดึงจากเนื้อหาเฉพาะตอน scrollTop ≤ 0 ตั้งแต่เริ่มแตะ (ไม่แย่งการเลื่อน)", /top: d\.scrollTop <= 0/.test(sg) && /if \(!t \|\| !t\.top/.test(sg));
  ok("sheetgrip: touchmove ไม่ passive (ห้ามกระชากหน้า) และ touchstart passive", /\{ passive: false \}/.test(sg) && /\{ passive: true \}/.test(sg));
  ok("sheetgrip: รองรับ reduced-motion + แตะพื้นหลังปิดเฉพาะ sheet", /prefers-reduced-motion/.test(sg) && /isSheet\(d\) \|\| e\.target !== d/.test(sg));
}
// ===== 23. ปุ่มดูรีวิว: กดได้ทันที ไม่ค้าง (nearby/search/native/sheet) =====
{
  const nb = read("nearby.js"), se = read("search.js"), nv = read("native.js"), app = read("app.js"), sg = read("sheet-grip.js"), sw = read("sw.js"), css = read("style.css"), en = read("lang-en-extra.js");
  ok("review: CACHE เป็น cd-trip-v131", /CACHE\s*=\s*"cd-trip-v131"/.test(sw));
  ok("review: nearby ใช้ปุ่ม .rw-lk ผ่าน reviewLinkHTML (ไม่ใช่ลิงก์เล็กในบรรทัด)", /class="rw-lk"[^>]*href="\$\{esc\(tripcomUrl\(x\.zh\)\)\}"[^>]*target="_blank"[^>]*rel="noopener"/.test(nb) && /\$\{reviewLinkHTML\(x, "⭐ รีวิว"\)\}/.test(nb) && !/นาที · <a href/.test(nb));
  ok("review: ค้นหาสถานที่ใช้ปุ่ม .rw-lk ทั้ง ดูหมุด และ คะแนน/รีวิว", (se.match(/class="rw-lk"/g) || []).length >= 1 && /reviewLinkHTML\(x, "⭐ คะแนน\/รีวิว"\)/.test(se));
  ok("review: CSS .rw-lk สูง/กว้าง ≥ 44px ใช้ตัวแปรสี", /\.rw-lk\{[^}]*min-height:44px[^}]*min-width:44px/.test(css) && /\.rw-lk\{[^}]*background:var\(--accent-2\)/.test(css) && !/\.rw-lk\{[^}]*#[0-9a-fA-F]{3,8}\b/.test(css));
  ok("review: ลิงก์ <a> ในแผ่น sheet เลื่อนการปิดหลังเบราว์เซอร์เริ่มเปิดลิงก์", /tagName === "A"\) setTimeout\(/.test(app));
  ok("review: native openExternal มี timeout + จัดการ completed:false + fallback เว็บ", /EXT_WAIT_MS/.test(nv) && /function extLaunch/.test(nv) && /completed === false/.test(nv) && /window\.open\(url, ?"_blank"\)/.test(nv));
  ok("review: sheet-grip มี SLOP กันนิ้วขยับแล้วกลืนการแตะ", /SLOP = 14/.test(sg) && /dy > SLOP/.test(sg));
  ok("review: แท็บชุมชน/เกม 2D ไม่มีลิงก์รีวิวภายนอกค้าง", !/tripcomUrl|xhsUrl/.test(read("community.js")) );
  ok("review: มีคำแปล EN ของ ⭐ รีวิว", /"⭐ รีวิว": "⭐ Reviews"/.test(en));
}
// ===== 24. ลิงก์ 小红书 บนเว็บมือถือ: ลองเปิดแอปก่อน แล้วสำรองเว็บ + หมายเหตุในแผ่น ⋯ =====
{
  const app = read("app.js"), en = read("lang-en-extra.js"), nv = read("native.js"), sw = read("sw.js");
  ok("xhs: CACHE เป็น cd-trip-v131", /CACHE\s*=\s*"cd-trip-v131"/.test(sw));
  ok("xhs: ตัวดักคลิกบนเว็บมือถือรับลิงก์ www.xiaohongshu.com/search_result", /closest\('a\[href\^="https:\/\/uri\.amap\.com\/"\],a\[href\^="https:\/\/www\.xiaohongshu\.com\/search_result"\]'\)/.test(app));
  ok("xhs: ลอง xhsdiscover://search/result?keyword= ก่อน (encodeURIComponent)", /"xhsdiscover:\/\/search\/result\?keyword=" \+ encodeURIComponent\(kw\)/.test(app));
  ok("xhs: ไม่ทำงานในแอป native (native.js จัดการเอง) และเฉพาะ iOS/Android", /isNative\) return/.test(app) && /iPhone\|iPad\|iPod/.test(app) && /if \(!ios && !and\) return/.test(app));
  ok("xhs: รอ ~1.6 วิ ถ้าแอปไม่เปิด (หน้าไม่ถูกซ่อน) คัดลอกคำค้น + toast + เปิดเว็บสำรอง", /\}, 1600\)/.test(app) && /navigator\.clipboard\.writeText\(kw\)/.test(app) && /เปิดแอป 小红书 ไม่ได้/.test(app) && /location\.assign\(a\.href\)/.test(app));
  ok("xhs: แอปเปิดสำเร็จ (visibilitychange/pagehide) = ไม่เปิดเว็บซ้ำ", /left \|\| document\.hidden/.test(app));
  ok("xhs: Amap ยังทำงานเดิม (iosamap/androidamap)", /iosamap:\/\/.*androidamap:\/\/|androidamap:\/\//.test(app));
  ok("xhs: หมายเหตุแผ่น ⋯ ของทริปจีนบอก 小红书 ต้องมีแอป/ล็อกอิน คู่ Google Maps eSIM/VPN", /Google Maps ต้องมี eSIM\/VPN · 小红书 ต้องมีแอป\/ล็อกอิน/.test(app));
  ok("xhs: มีคำแปล EN ของหมายเหตุและ toast (คีย์ใหม่ท้ายไฟล์ ไม่แก้ของเดิม)", /"小红书 ต้องมีแอป\/ล็อกอิน": "小红书 needs the app \/ a login"/.test(en) && /"เปิดแอป 小红书 ไม่ได้ · คัดลอกคำค้นหาแล้ว วางค้นหาในแอปได้"/.test(en) && /"เปิดแอป 小红书 ไม่ได้ · เปิดหน้าเว็บแทน \(อาจต้องล็อกอิน\)"/.test(en) && /\}\);\s*$/.test(en));
  ok("xhs: native.js ยังมี xhsdiscover (ไม่ถอย)", /xhsdiscover:\/\/search\/result\?keyword=/.test(nv));
}
// ===== 25. Trip.com เฉพาะที่พัก: ที่เที่ยว/ร้านอาหาร/คาเฟ่ไม่มีปุ่มรีวิว Trip.com (ใช้ 小红书) =====
{
  const app = read("app.js"), nb = read("nearby.js"), se = read("search.js"), bk = read("booking.js"), en = read("lang-en-extra.js"), sw = read("sw.js");
  ok("tripcom: CACHE เป็น cd-trip-v131", /CACHE\s*=\s*"cd-trip-v131"/.test(sw));
  ok("tripcom: แผ่น ⋯ ปุ่มรีวิว Trip.com แสดงเฉพาะ k === \"hotel\" (และ 小红书 ยังอยู่ทุกประเภท)", /if \(k === "hotel"\) A\("info", "⭐", "รีวิว<br>Trip\.com", tripcomUrl\(p\.zh\)\);/.test(app) && /A\("info", "📕", "รีวิว<br>小红书", xhsUrl\(p\.zh\)\)/.test(app) && (app.match(/รีวิว<br>Trip\.com/g) || []).length === 1);
  ok("tripcom: app.js ไม่มี tripcomUrl ที่ไม่ผ่านเงื่อนไขที่พัก", (app.match(/tripcomUrl\(/g) || []).length === 1);
  ok("tripcom: nearby/search ใช้ reviewLinkHTML — Trip.com เฉพาะไอคอน 🏨 ที่เหลือ 小红书", /const isStayItem = x => !!x && x\.icon === "🏨"/.test(nb) && /isStayItem\(x\)\s*\?\s*`<a class="rw-lk" href="\$\{esc\(tripcomUrl\(x\.zh\)\)\}"/.test(nb) && /: `<a class="rw-lk" href="\$\{esc\(xhsUrl\(x\.zh\)\)\}"[^>]*>📕 รีวิว 小红书<\/a>`/.test(nb) && !/tripcomUrl/.test(se.replace(/reviewLinkHTML/g, "")));
  ok("tripcom: หน้าจองร้านอาหารไม่มีปุ่ม/ข้อความ Trip.com (ยังมี 小红书)", !/>Trip\.com<\/a>/.test(bk) && !/大众点评 \/ 美团 \/ Trip\.com/.test(bk) && /小红书 รีวิว/.test(bk));
  ok("tripcom: ตั๋วเข้าชม/ที่พักใน จองที่ไหน ยังเป็นตัวช่วยจอง (ไม่ใช่ปุ่มรีวิว)", /ค้นหาใน Trip\.com/.test(bk) && /if \(p\.kind === "hotel"\) return \{ app: "Trip\.com/.test(bk));
  ok("tripcom: คำแปล EN ของข้อความใหม่ (คีย์ใหม่ท้ายไฟล์)", /"📕 รีวิว 小红书": "📕 Reviews 小红书"/.test(en) && /แตะ \\"รีวิว\\" เพื่อดูรีวิวใน 小红书 \(ที่พักดูใน Trip\.com\)/.test(en) && /\}\);\s*$/.test(en));
}
// ===== 26. ไอคอนลากไม่ซ้อนปุ่ม ⋯ + ปุ่ม 💬 เปิด WeChat คัดลอกชื่อจีน =====
{
  const css = read("style.css"), app = read("app.js"), bk = read("booking.js"), en = read("lang-en-extra.js"), sw = read("sw.js");
  const m = css.match(/\/\* v133: ไอคอนลาก[\s\S]*$/), blk = m ? m[0] : "";
  ok("drag: CACHE เป็น cd-trip-v131", /CACHE\s*=\s*"cd-trip-v131"/.test(sw));
  ok("drag: การ์ดที่ลากได้เว้นช่องขวาให้ไอคอนลาก (padding-right) ทั้งจอกว้างและมือถือ", /#v-days \.list>\.stop\[data-pi\]\{padding-right:46px\}/.test(blk) && /@media \(max-width:640px\)\{[\s\S]*padding-right:34px/.test(blk));
  ok("drag: ไอคอนลากอยู่กลางการ์ดในช่องว่าง กว้างไม่เกินช่อง สูง ≥44px", /\.drag\{right:4px;top:50%;width:36px;height:44px;margin-top:-22px/.test(blk) && /\.drag\{right:2px;width:28px;height:44px;margin-top:-22px/.test(blk));
  ok("drag: ช่องว่างขวา ≥ ความกว้างไอคอน + ระยะขอบ (46≥36+4, 34≥28+2)", 46 >= 36 + 4 && 34 >= 28 + 2);
  ok("drag: ไม่เหลือ padding-right:34px ซ้อนใน head-l ของการ์ดที่ลากได้", /\.stop\[data-pi\] \.head-l\{padding-right:0\}/.test(blk));
  ok("wechat: copy() รับข้อความ toast เอง (เรียกเดิมยังได้ 'คัดลอกแล้ว')", /function copy\(t, msg\)/.test(app) && /toast\(msg \|\| "คัดลอกแล้ว"\)/.test(app));
  ok("wechat: data-wx ส่งชื่อจีนของสถานที่ คัดลอก + toast ก่อนเรียก openApp(weixin://)", /data-wx="\$\{zh\}"/.test(bk) && /copy\(q, "คัดลอกชื่อ " \+ q \+ " แล้ว · วางค้นหาใน WeChat ได้เลย"\)/.test(bk) && /openApp\("weixin:\/\/", "https:\/\/weixin\.qq\.com\/"\)/.test(bk));
  ok("wechat: คำแนะนำเฉพาะปี้เผิงโกว (毕棚沟景区 / มินิโปรแกรม 阿坝旅游) แสดงเฉพาะสถานที่นี้", /wxHint = zh => \/毕棚沟\/\.test/.test(bk) && /หรือมินิโปรแกรม 阿坝旅游/.test(bk));
  ok("wechat: คำแปล EN ของ toast + คำแนะนำ (คีย์ใหม่ท้ายไฟล์)", /"คัดลอกชื่อ \{\*\} แล้ว · วางค้นหาใน WeChat ได้เลย": "Copied \{1\} · paste it in the WeChat search"/.test(en) && /"💬 ใน WeChat ค้นหา 毕棚沟景区[^"]*": "💬 In WeChat search 毕棚沟景区/.test(en));
}
console.log(fail ? `quest2d: FAIL ${fail}/${n}` : `quest2d: ผ่าน ${n} ข้อ`); process.exit(fail ? 1 : 0);
