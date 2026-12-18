/* ตรวจชุมชนที่เที่ยวปักหมุด (v116): ตัด EXIF/GPS · ย่อรูป · กรองคำหยาบ · กติกาโพสต์ · ปิดแฟล็กแล้วแอปเดิมไม่เปลี่ยน
   รัน: node scripts/check-community.mjs  (ไม่ใช้เครือข่าย ไม่แตะ Supabase) */
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error("FAIL " + m); } else console.log("ok   " + m); };
const read = f => fs.readFileSync(path.join(root, f), "utf8");
const load = (files, ctx) => { vm.createContext(ctx); files.forEach(f => vm.runInContext(read(f) + "\n;", ctx, { filename: f })); return ctx; };
const names = "cmStripJpeg cmHasMeta cmFit cmBadWord cmValidate cmMergeCache cmPhotoPath cmPathOK CM_CATS CM_PHOTO_MAX CM_LONG_SIDE CM_CAP_MAX";
const core = load(["community-core.js"], {});
const X = vm.runInContext("({" + names.split(" ").join(",") + "})", core);

/* JPEG จำลอง: SOI · APP0 JFIF · APP1 Exif+GPS · APP13 · COM · DQT · SOF0 · SOS + ข้อมูลภาพ (มีไบต์ 0xFFE1 ปลอมอยู่ในข้อมูลภาพ ห้ามถูกตัด) · EOI */
const seg = (m, payload) => { const b = Buffer.from(payload); return Buffer.concat([Buffer.from([0xFF, m, (b.length + 2) >> 8, (b.length + 2) & 255]), b]); };
const scan = Buffer.from([0x11, 0x22, 0xFF, 0x00, 0xFF, 0xE1, 0x00, 0x04, 0x33, 0x44]);
const jpg = Buffer.concat([Buffer.from([0xFF, 0xD8]), seg(0xE0, "JFIF\0\x01\x01\0\0\x01\0\x01\0\0"), seg(0xE1, "Exif\0\0GPSLatitudeRef N 13.7563 GPSLongitude 100.5018 Make Apple Model iPhone"), seg(0xED, "Photoshop 3.0 IPTC John Doe"), seg(0xFE, "comment: taken at home"), seg(0xDB, new Uint8Array(65)), seg(0xC0, new Uint8Array(15)), Buffer.from([0xFF, 0xDA, 0x00, 0x04, 0x01, 0x02]), scan, Buffer.from([0xFF, 0xD9])]);
ok(X.cmHasMeta(new Uint8Array(jpg)), "ไฟล์ทดสอบมี EXIF/GPS จริงก่อนลบ");
const out = X.cmStripJpeg(new Uint8Array(jpg)), s = Buffer.from(out).toString("latin1");
ok(!/Exif|GPS|iPhone|Apple|Photoshop|John Doe|comment/.test(s), "ลบ EXIF GPS รุ่นกล้อง IPTC คอมเมนต์ออกหมด");
ok(!X.cmHasMeta(out), "ตรวจซ้ำหลังลบ: ไม่เหลือข้อมูลแฝง");
ok(out[0] === 0xFF && out[1] === 0xD8 && out[out.length - 2] === 0xFF && out[out.length - 1] === 0xD9, "ไฟล์ยังขึ้นต้น SOI ลงท้าย EOI");
ok(Buffer.from(out).includes(Buffer.from(scan)) && s.includes("JFIF"), "ข้อมูลภาพ (รวมไบต์ที่หน้าตาเหมือน marker) และ JFIF ยังอยู่ครบ");
let threw = false; try { X.cmStripJpeg(new Uint8Array([1, 2, 3, 4])); } catch (e) { threw = true; } ok(threw, "ไฟล์ที่ไม่ใช่ JPEG ถูกปฏิเสธ");

/* ย่อรูป */
const f1 = X.cmFit(4000, 3000), f2 = X.cmFit(3000, 4000), f3 = X.cmFit(800, 600);
ok(f1.w === 1080 && f1.h === 810 && f2.h === 1080 && f2.w === 810, "ด้านยาวสุดย่อเหลือ 1080px คงสัดส่วน");
ok(f3.w === 800 && f3.h === 600, "รูปเล็กกว่า 1080 ไม่ขยาย");

/* กรองคำหยาบ */
ok(!!X.cmBadWord("ไอ้เหี้ย") && !!X.cmBadWord("F u c k") && !!X.cmBadWord("Casino สล็อต") && !!X.cmBadWord("ร้านนี้ s.h.i.t"), "จับคำหยาบไทย/อังกฤษ รวมแบบแทรกช่องว่าง/จุด");
ok(!X.cmBadWord("ซอยกว้างแคบ มุมถ่ายรูปยามเย็น ร้านหม้อไฟอร่อยมาก") && !X.cmBadWord("หีบห่ออย่างดี ที่พักสะอาด"), "ข้อความปกติผ่าน (คำสั้นต้องเป็นทั้งคำ)");

/* กติกาโพสต์ */
const good = { place_name: "宽窄巷子", category: "photo", ll: [104.06, 30.67], caption: "ไปตอนเย็นแสงสวย", photos: 1, own: true };
ok(X.cmValidate(good) === "", "โพสต์ปกติผ่าน");
ok(X.cmValidate({ ...good, own: false }) !== "", "แนบรูปแต่ไม่ติ๊ก \"เป็นรูปที่ฉันถ่ายเอง\" ไม่ผ่าน");
ok(X.cmValidate({ ...good, photos: 0, own: false }) === "", "ไม่แนบรูปไม่ต้องติ๊ก");
ok(X.cmValidate({ ...good, photos: 3 }) !== "", "รูปเกิน 2 ไม่ผ่าน");
ok(X.cmValidate({ ...good, caption: "ก".repeat(501) }) !== "" && X.cmValidate({ ...good, caption: "ก".repeat(500) }) === "", "คำบรรยายเกิน 500 ไม่ผ่าน (500 พอดีผ่าน)");
ok(X.cmValidate({ ...good, ll: null }) !== "" && X.cmValidate({ ...good, category: "x" }) !== "" && X.cmValidate({ ...good, place_name: " " }) !== "", "ไม่มีตำแหน่ง/ประเภทผิด/ไม่มีชื่อ ไม่ผ่าน");
ok(X.cmValidate({ ...good, caption: "เหี้ยมาก" }) !== "", "มีคำหยาบไม่ผ่าน");
ok(X.cmValidate({ ...good, caption: "http://a.co http://b.co http://c.co" }) !== "", "สแปมลิงก์เกิน 2 ไม่ผ่าน");
ok(X.CM_CATS.map(c => c.k).join() === "photo,food,sight,stay,tip", "ประเภทตรงกับ SQL (photo,food,sight,stay,tip)");
const sql = read("supabase/community.sql"); ok(/category in \('photo','food','sight','stay','tip'\)/.test(sql), "ประเภทใน SQL ตรงกับแอป");

/* แคช / path รูป */
const m = X.cmMergeCache([{ id: "a", created_at: "2027-01-01" }, { id: "b", created_at: "2027-01-03" }], [{ id: "c", created_at: "2027-01-02" }, { id: "a", created_at: "2027-01-01", like_count: 5 }], 3);
ok(m.map(p => p.id).join() === "b,c,a" && m[2].like_count === 5, "แคชฟีด: รวมใหม่เข้าเก่า เรียงใหม่สุดก่อน อัปเดตซ้ำ");
ok(X.cmMergeCache([], Array.from({ length: 80 }, (_, i) => ({ id: "p" + i, created_at: "2027-01-" + String(i % 28 + 1).padStart(2, "0") })), 60).length === 60, "แคชจำกัด 60 โพสต์");
const uid = "11111111-2222-3333-4444-555555555555", pth = X.cmPhotoPath(uid, new Uint8Array(16).map((_, i) => i * 9));
ok(X.cmPathOK(uid, pth) && !X.cmPathOK(uid, "99999999-2222-3333-4444-555555555555/" + pth.split("/")[1]) && !X.cmPathOK(uid, uid + "/../x.jpg"), "path รูปอยู่ในโฟลเดอร์ของเจ้าของเท่านั้น (ใช้ตอนลบรูป)");

/* ปิดแฟล็ก: แอปเดิมไม่เปลี่ยน */
const calls = []; const ctx = { CFG: { communityOn: false }, cloudOn: () => true, ACCT: { id: uid, name: "x" }, document: { addEventListener() { calls.push("doc"); }, getElementById() { calls.push("get"); return null; }, createElement() { calls.push("create"); return {}; }, querySelector() { calls.push("qs"); return null; } }, window: { addEventListener() { calls.push("win"); } }, localStorage: { getItem: () => null, setItem() { calls.push("ls"); } }, sb() { calls.push("net"); }, acctToken: async () => "t" };
load(["community-core.js", "community.js"], ctx);
vm.runInContext("cmMount(); (typeof renderCommunity)", ctx);
const off = vm.runInContext("({on:cmFlag()})", ctx);
ok(off.on === false && !calls.includes("create") && !calls.includes("net") && !calls.includes("ls"), "แฟล็กปิด: ไม่สร้างแท็บ/หน้าชุมชน ไม่เรียกเครือข่าย ไม่เขียนข้อมูลในเครื่อง");
const idx = read("index.html"); ok(!/v-community|tab-community|data-v="community"/.test(idx), "index.html ไม่มีแท็บชุมชนติดมา (สร้างด้วย JS เมื่อเปิดแฟล็กเท่านั้น)");
const cfg = read("config.js"); ok(/communityOn:\s*(true|false)/.test(cfg), "config.js: communityOn เป็น boolean (feat/quest-2d ทดลองเปิด true · main ต้อง false · โค้ดข้างบนทดสอบกรณีปิดด้วย ctx จำลอง)");
const sw = read("sw.js"); ok(["community-core.js", "community.js", "terms.html"].every(f => sw.includes('"' + f + '"')), "sw.js FILES มีไฟล์ใหม่ครบ (ใช้ออฟไลน์ได้)");
ok(fs.existsSync(path.join(root, "terms.html")) && /ฉบับร่าง/.test(read("terms.html")), "terms.html มีอยู่ และระบุชัดว่าเป็นฉบับร่าง");
ok(/cmPurgeMine/.test(read("accounts.js")), "ลบบัญชีเรียก cmPurgeMine ก่อน (ลบไฟล์รูปใน Storage)");

// v119: ตารางถูกใจต้องไม่เปิดให้ผู้ใช้อ่านตรง (กัน user_id รั่ว) · ลบรูปก่อนลบโพสต์ · ลบบัญชีแบ่งหน้า
ok(!/create policy "cl read"/.test(sql) && /revoke all on public\.community_likes from authenticated/.test(sql), "SQL: ไม่มี policy อ่านตารางถูกใจ + ถอนสิทธิ์ authenticated");
ok(/function public\.cm_set_like/.test(sql) && /security definer/.test(sql.split("cm_set_like")[1] || ""), "SQL: มี RPC cm_set_like (security definer)");
ok(/community_feed with \(security_invoker = false\)/.test(sql) && /where not p\.hidden or p\.author_id = auth\.uid\(\)/.test(sql), "SQL: community_feed กรองโพสต์ที่ซ่อนเอง");
const cjs = read("community.js");
ok(!/rest\/v1\/community_likes/.test(cjs) && /rpc\/cm_set_like/.test(cjs), "community.js: กดถูกใจผ่าน RPC ไม่แตะตารางตรง");
ok(cjs.indexOf("await cmRemoveFiles((p.photos") > -1 && cjs.indexOf("await cmRemoveFiles((p.photos") < cjs.indexOf('community_posts?id=eq." + id, { method: "DELETE"'), "ลบโพสต์: ลบรูปสำเร็จก่อนค่อยลบแถวโพสต์");
ok(/offset=" \+ off/.test(cjs) && /object\/list\/community-photos/.test(cjs), "ลบบัญชี: แบ่งหน้าอ่านโพสต์ + ไล่ลบไฟล์ในโฟลเดอร์ของฉัน");

// v122: ลบบัญชีล้างรูป/โพสต์ได้แม้แฟล็กชุมชนปิด · ไม่มีตารางก็ไม่ error
const pm = (cjs.split("async function cmPurgeMine")[1] || "").split("\n}\n")[0];
ok(pm && !/cmFlag\(\)/.test(pm) && /cloudOn\(\)/.test(pm), "cmPurgeMine: ไม่ขึ้นกับแฟล็ก cmFlag (ลบบัญชีล้างรูปได้เสมอ)");
ok(/404/.test(pm) && /PGRST20/.test(pm) && /throw e/.test(pm), "cmPurgeMine: ไม่มีตาราง/ถัง = ข้ามได้ แต่ข้อผิดพลาดอื่นหยุดการลบบัญชี");

if (bad) { console.error(bad + " check(s) failed"); process.exit(1); }
console.log("community checks passed");
