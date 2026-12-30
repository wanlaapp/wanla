/* ตรวจ "ประกันการเดินทาง" (insurance.js): แกน (ตรวจฟอร์ม เบอร์โทร ช่วงคุ้มครอง รูป) + เก็บ/แก้/ลบ + ความเป็นส่วนตัว (ไม่หลุดไปส่วนแชร์)
   + ไฟล์ที่ต้องมี (sw.js/index.html) + คำแปล EN ครบ · ใช้: node scripts/check-insurance.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0, n = 0; const ok = (name, c) => { n++; if (!c) { fail++; console.log("FAIL " + name); } };
const read = f => fs.readFileSync(path.join(root, f), "utf8");
const src = read("insurance.js");

/* sandbox: ไม่มี document → โหลดแค่ส่วนแกน */
const store = {}; let quotaFull = false;
const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { if (quotaFull) throw new Error("QuotaExceededError"); store[k] = String(v); }, removeItem: k => { delete store[k]; } };
const sb = { console, Math, JSON, Object, Array, String, Number, isFinite, Set, Date, localStorage: ls, acctKey: k => k + ":u:me", activeTrip: () => ({ id: "t1", start: "2027-01-10" }), S: { days: [1, 2, 3, 4, 5] } };
sb.globalThis = sb; vm.createContext(sb); vm.runInContext(src, sb);
const C = sb.INSCORE; ok("มี INSCORE", !!C); if (!C) process.exit(1);
ok("มี insDropTrip (ให้ dropTrip เรียก)", typeof sb.insDropTrip === "function");

/* 1) ตรวจฟอร์ม */
ok("ไม่กรอกบริษัท/เลขกรมธรรม์ = บันทึกไม่ได้", C.validate({}).includes("need") && C.validate({ phone: "1669" }).includes("need"));
ok("กรอกบริษัทอย่างเดียวก็บันทึกได้", C.validate({ company: "ABC" }).length === 0 && C.validate({ policy: "P-1" }).length === 0);
ok("เบอร์โทรแปลก = ผิด", C.validate({ company: "a", phone: "abc" }).includes("phone") && C.validate({ company: "a", phone: "12;34" }).includes("phone") && C.validate({ company: "a", phone: "+66 2 123-4567" }).length === 0);
ok("วันที่ไม่จริง/เรียงผิด = ผิด", C.validate({ company: "a", start: "2027-02-30" }).includes("start") && C.validate({ company: "a", start: "2027-01-10", end: "2027-01-01" }).includes("order") && C.validate({ company: "a", start: "2027-01-01", end: "2027-01-10" }).length === 0);
const big = C.clean({ company: "x".repeat(500), plan: "y".repeat(500), policy: "z".repeat(500), note: "n".repeat(5000), evil: "<img>", phone: "+66<script>1" });
ok("clean: ตัดความยาว ตัดฟิลด์แปลก ตัดอักขระในเบอร์", big.company.length === 80 && big.plan.length === 80 && big.policy.length === 60 && big.note.length === 1000 && !("evil" in big) && /^[0-9+()\-. ]*$/.test(big.phone));
ok("clean: ข้อมูลพัง/ชนิดผิดไม่พัง", C.isEmpty(C.clean(null)) && C.isEmpty(C.clean([1, 2])) && C.isEmpty(C.clean("x")) && C.clean({ company: 5 }).company === "5");

/* 2) เบอร์โทร tel: ปลอดภัย */
const T = C.telHref;
ok("tel: เฉพาะเลข กับ + นำหน้า", T("+66 (2) 123-4567") === "tel:+6621234567" && T("1669") === "tel:1669" && T("0 2 123 4567") === "tel:021234567");
ok("tel: ไม่รับ javascript:/ต่อสาย/ตัวคั่น", T("javascript:alert(1)") === "" && T("123,456") === "" && T("123;ext=1") === "" && T("12#3") === "" && T("*123") === "" && T("") === "" && T("12") === "" && T("1+2345") === "");
ok("tel: ยาวเกินไม่รับ", T("1".repeat(25)) === "");

/* 3) ความคุ้มครองเทียบวันทริป (ทริป 10–14 ม.ค. 2027) */
const cv = (s, e) => C.coverage({ company: "a", start: s, end: e }, "2027-01-10", 5);
ok("ครอบคลุมทั้งทริป", cv("2027-01-01", "2027-01-31") === "full" && cv("2027-01-10", "2027-01-14") === "full");
ok("ครอบคลุมไม่ครบ (ขอบเขต)", cv("2027-01-11", "2027-01-31") === "partial" && cv("2027-01-01", "2027-01-13") === "partial");
ok("ไม่ตรงทริปเลย", cv("2027-02-01", "2027-02-10") === "none" && cv("2026-12-01", "2027-01-09") === "none");
ok("ใส่ด้านเดียว: เริ่มก่อนทริป = คุ้มครองต่อเนื่อง", cv("2027-01-01", "") === "full" && cv("", "2027-01-20") === "full" && cv("", "2027-01-12") === "partial");
ok("ไม่ใส่วัน / ทริปไม่มีวัน", C.coverage({ company: "a" }, "2027-01-10", 5) === "nodates" && C.coverage({ start: "2027-01-01" }, "", 5) === "notrip" && C.coverage({ start: "2027-01-01" }, "2027-01-10", 0) === "notrip");
ok("addDays ข้ามเดือน/ปี", C.addDays("2026-12-31", 1) === "2027-01-01" && C.addDays("2027-02-28", 1) === "2027-03-01");

/* 4) รูป: เฉพาะ JPEG data URL ขนาดไม่เกิน */
const jpg = "data:image/jpeg;base64," + "A".repeat(1000);
ok("รูป: JPEG ผ่าน", C.okPhoto(jpg));
ok("รูป: PNG/SVG/สคริปต์/ใหญ่เกิน ไม่ผ่าน", !C.okPhoto("data:image/png;base64,AAAA") && !C.okPhoto("data:image/svg+xml;base64,AAAA") && !C.okPhoto("javascript:alert(1)") && !C.okPhoto("data:image/jpeg;base64," + "A".repeat(C.PHOTO_MAX)) && !C.okPhoto("data:image/jpeg;base64,<script>") && !C.okPhoto(null));

/* 5) เก็บ/แก้/ลบ (ผูกทริปและบัญชี แยกจากข้อมูลทริป) */
const rec = { company: "ประกันทดสอบ", plan: "แผน A", policy: "TEST-0001", phone: "+66 2 000 0000", start: "2027-01-01", end: "2027-01-31", note: "โน้ตทดสอบ" };
ok("ยังไม่มี = ว่าง", C.isEmpty(C.getRec("t1")) && C.getPhoto("t1") === "");
ok("เพิ่ม: เก็บได้และอ่านกลับตรง", C.setRec("t1", rec) === true && JSON.stringify(C.getRec("t1")) === JSON.stringify(C.clean(rec)));
ok("เก็บในคีย์ cd-ins-v1:u:me แยกจากทริป", Object.keys(store).join() === "cd-ins-v1:u:me" && !("cd-trips-v1" in store));
ok("แก้ไข: ค่าใหม่ทับ", C.setRec("t1", { ...rec, policy: "TEST-0002" }) && C.getRec("t1").policy === "TEST-0002" && C.getRec("t1").company === "ประกันทดสอบ");
ok("ทริปอื่นไม่เห็นของทริปนี้", C.isEmpty(C.getRec("t2")));
ok("แนบรูป: เก็บได้", C.setPhoto("t1", jpg) === true && C.getPhoto("t1") === jpg && "cd-ins-photo-v1:u:me" in store);
ok("แนบรูปที่ไม่ใช่ JPEG: ปฏิเสธ ไม่ทับของเดิม", C.setPhoto("t1", "data:image/png;base64,AAAA") === false && C.getPhoto("t1") === jpg);
quotaFull = true;
ok("พื้นที่เต็ม: setRec/setPhoto คืน false ไม่โยน error และของเดิมยังอยู่", C.setRec("t1", { ...rec, company: "ใหม่" }) === false && C.setPhoto("t1", jpg + "B") === false && C.getRec("t1").company === "ประกันทดสอบ" && C.getPhoto("t1") === jpg);
quotaFull = false;
store["cd-ins-v1:u:me"] = "{broken"; ok("ข้อมูลในเครื่องพัง: ไม่พัง อ่านเป็นว่าง", C.isEmpty(C.getRec("t1")));
store["cd-ins-v1:u:me"] = JSON.stringify({ t1: { ...rec, evil: "x", company: 5 }, t2: [] }); ok("อ่านกลับแล้ว clean ฟิลด์แปลก", !("evil" in C.getRec("t1")) && C.isEmpty(C.getRec("t2")));
C.setRec("t1", rec); C.setPhoto("t1", jpg); C.setRec("t9", rec);
ok("ลบทริป: insDropTrip ลบข้อมูล+รูปของทริปนั้น คืน true", sb.insDropTrip("t1") === true && C.isEmpty(C.getRec("t1")) && C.getPhoto("t1") === "");
ok("ลบทริป: ทริปอื่นยังอยู่ ลบซ้ำ/ไม่มีก็ไม่พัง", !C.isEmpty(C.getRec("t9")) && sb.insDropTrip("t1") === true && sb.insDropTrip("zzz") === true);
ok("บันทึกว่างเปล่า = ลบรายการ", C.setRec("t9", {}) === true && !("t9" in JSON.parse(store["cd-ins-v1:u:me"])));
ok("ดูของบัญชีอื่นไม่ได้", (store["cd-ins-v1:u:other"] = JSON.stringify({ t1: rec }), C.isEmpty(C.getRec("t1"))));

/* 6) ส่วนตัว: ไฟล์นี้ไม่ส่งข้อมูลออก ไม่ log ไม่เขียนลงข้อมูลทริป */
const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
ok("ไม่มี fetch/XHR/sendBeacon/WebSocket/EventSource/import", !/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts)\b/.test(code) && !/\bimport\s*\(/.test(code));
ok("ไม่มี console.* (ห้าม log ข้อมูลประกัน)", !/\bconsole\s*\./.test(code));
ok("ไม่เขียนลงข้อมูลทริป (S/ALL/save/Supabase/ACCT)", !/\b(ALL|ACCT|CFG|supabase)\b/.test(code) && !/\bS\s*\.\s*\w+\s*=[^=]/.test(code) && !/\bsave\s*\(/.test(code) && !/\bnavigator\s*\.\s*share\b/.test(code));
ok("อ่าน S แค่จำนวนวัน (S.days.length) เท่านั้น", (code.match(/\bS\b\s*\./g) || []).length <= 3 && /S\.days\.length/.test(code));
ok("คีย์เก็บ: อยู่ใต้บัญชี (acctKey) ไม่ใช่คีย์ทริป", /KEY = "cd-ins-v1"/.test(src) && /acctKey\(k\)/.test(src) && !/cd-trips-v1/.test(src));
ok("localStorage: ใช้เฉพาะคีย์ของตัวเองผ่าน loadMap/saveMap", (code.match(/localStorage\./g) || []).length <= 5);
ok("ไม่ใช้ innerHTML กับข้อความผู้ใช้โดยไม่ escape (ทุกค่า rec./d./sub ผ่าน escH)", !/\+\s*rec\.(company|plan|policy|phone|note)\s*\+/.test(src) && !/\+\s*d\.(company|plan|policy|phone|note|start|end)\s*\+/.test(src));
ok("tel: สร้างจาก telHref เท่านั้น", !/href="tel:/.test(src) && (src.match(/telHref\(/g) || []).length >= 3);
ok("รูป: ย่อผ่าน Canvas เป็น JPEG (ล้าง EXIF) และตรวจ okPhoto ก่อนเก็บ", /canvas/.test(src) && /toDataURL\("image\/jpeg"/.test(src) && /drawImage/.test(src) && /okPhoto\(d\)/.test(src));
ok("Back/Esc: ดัก popstate (capture) + Escape + ปิดทีละชั้น", /addEventListener\("popstate"[\s\S]{0,700}true\);/.test(src) && /key === "Escape"/.test(src) && /function goBack/.test(src) && /stopImmediatePropagation/.test(src));
ok("safe-area ทุกด้าน", /env\(safe-area-inset-top\)/.test(src) && /env\(safe-area-inset-bottom\)/.test(src) && /env\(safe-area-inset-left\)/.test(src) && /env\(safe-area-inset-right\)/.test(src));

/* 7) ไม่หลุดไปส่วนสาธารณะ (คอมมูนิตี้/เกม 2D) · v171: ทริปร่วมแชร์ประกันได้เมื่อเจ้าของเปิดไว้ (ค่าเริ่มต้นเปิด) พร้อมคัดกรองข้อมูล */
const leakRe = /cd-ins|INSCORE|insDropTrip|G\.Ins\b|\bIns\.open|insurance|ประกัน/i;
["quest2d.js", "quest2d-net.js", "community.js", "community-core.js", "supabase/quest-checkins.sql"].forEach(f => { if (fs.existsSync(path.join(root, f))) ok(f + ": ไม่อ้างถึงข้อมูลประกัน", !leakRe.test(read(f))); });
const sc = read("shared-core.js"), sj = read("shared.js");
ok("ทริปร่วม: มีหมวด ins และตัวกรอง stInsClean (คัดรูป JPEG/ขนาด)", /"ins"/.test((sc.match(/ST_CAT_FIELD[\s\S]{0,600}/) || [""])[0]) && /function stInsClean/.test(sc) && /insApplyTrip/.test(sj));
C.setRec("tTrim", rec); C.setPhoto("tTrim", jpg);
ok("photoTrim: รับข้อมูลที่ตัดรูปเพราะเกินขนาดแล้วไม่ลบรูปในเครื่อง · รับ null แล้วล้างทั้งคู่", C.fromSync("tTrim", { company: "Co", policy: "POL2", photoTrim: 1 }) === true && C.getPhoto("tTrim") === jpg && C.getRec("tTrim").policy === "POL2" && C.fromSync("tTrim", null) === true && C.isEmpty(C.getRec("tTrim")) && C.getPhoto("tTrim") === "");
ok("ที่เก็บทริป (trips.js/app.js/accounts.js) ไม่เก็บคีย์ประกันแยกใน localStorage ผิดที่", !/cd-ins-photo|INSCORE/.test(read("trips.js")) && !/INSCORE|insurance/i.test(read("app.js")) && /insDropTrip\(id\)/.test(read("trips.js")));
ok("ลบบัญชี: ลบคีย์ประกันในเครื่องด้วย", /cd-ins-v1:u:/.test(read("accounts.js")) && /cd-ins-photo-v1:u:/.test(read("accounts.js")));
ok("ไฟล์ที่ synced ขึ้นบัญชี (accounts.js) ไม่ส่งคีย์ประกันแยกจากทริป", !/(sb\(|fetch)[^\n]*cd-ins/.test(read("accounts.js")));

/* 8) ไฟล์และแคช */
const sw = read("sw.js"), ix = read("index.html");
ok("sw.js FILES มี insurance.js และ CACHE cd-trip-vNN", /"insurance\.js"/.test(sw) && /CACHE\s*=\s*"cd-trip-v\d+"/.test(sw));
ok("index.html โหลด insurance.js (หลัง lang)", ix.indexOf("insurance.js") > ix.indexOf("lang-en-extra.js") && ix.indexOf("insurance.js") > ix.indexOf("lang.js"));
ok("flags: japanOn = false", /japanOn:\s*false/.test(read("config.js")));

/* 9) คำแปล EN: ทุกข้อความไทยใน tx("…")/ตาราง COV/ERR มีใน lang-en*.js และคำแปลเดิมไม่ถูกแก้ */
const enAll = fs.readdirSync(root).filter(f => /^lang-en.*\.js$/.test(f)).map(read).join("\n");
const keys = new Set(); for (const m of src.matchAll(/"([^"\n]*[\u0E00-\u0E7F][^"\n]*)"/g)) keys.add(m[1]);
const monthOnly = k => /^[ก-๙]{1,3}\.[ก-๙]\.$|^[ก-๙]\.[ก-๙]\.$|^(การจอง|กระเป๋า)$/.test(k) || k.includes("); for"), miss = [...keys].filter(k => !monthOnly(k) && !(enAll.includes(JSON.stringify(k) + ":") ));
ok("คำแปล EN ครบทุกข้อความ" + (miss.length ? " ขาด: " + miss.join(" | ") : ""), miss.length === 0);
const extra = read("lang-en-extra.js"), tailKeys = [...extra.slice(extra.lastIndexOf("⚔️ กำลังโจมตี…")).matchAll(/^\s*("(?:[^"\\]|\\.)*"):/gm)].map(m => m[1]);
ok("คีย์ EN ใหม่ของประกัน (" + tailKeys.length + ") ไม่ซ้ำกับคีย์เดิมทั้งหมด (ไม่ทับคำแปลเดิม)", tailKeys.length >= 40 && tailKeys.every(k => enAll.split(k + ":").length === 2));
ok("lang-en-extra: คีย์ประกันเพิ่มท้ายไฟล์เท่านั้น", extra.lastIndexOf("ประกันการเดินทาง") > extra.lastIndexOf("⚔️ กำลังโจมตี…"));

// คอนทราสต์โหมดมืด: ปุ่มโทรฉุกเฉินใช้แดงเข้ม + ปุ่มหลักใช้ตัวอักษรเข้มแบบเดียวกับแอป
ok("คอนทราสต์: ปุ่มโทรฉุกเฉินพื้นแดงเข้ม (danger-bg) ตัวอักษรขาว ทุกธีม (ไม่ใช้ --danger ที่สว่างในโหมดมืด)", /\.ins-call\{[^}]*background:var\(--danger-bg,#B8261D\)[^}]*color:var\(--danger-on,#fff\)/.test(src) && !/\.ins-call\{[^}]*background:var\(--danger\)/.test(src));
const css = read("style.css");
ok("คอนทราสต์: ปุ่มหลักส้ม (.ins-btn.pri / .ins-ecall) ใช้ตัวแปร --accent-on และโหมดมืดเป็น #1E1712 ทั้ง data-theme=dark และตามระบบ", /\.ins-btn\.pri\{[^}]*color:var\(--accent-on\)/.test(src) && /\.ins-ecall\{[^}]*color:var\(--accent-on\)/.test(src) && /prefers-color-scheme:dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{[^}]*--accent-on:#1E1712/.test(css) && /:root\[data-theme="dark"\]\s*\{[^}]*--accent-on:#1E1712/.test(css));
console.log(fail ? fail + " ล้มเหลว จาก " + n + " ข้อ" : "check-insurance ผ่านทั้งหมด " + n + " ข้อ"); process.exit(fail ? 1 : 0);
