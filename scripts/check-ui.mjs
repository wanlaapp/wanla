/* ตรวจ regression หน้าจอแอปหลัก (ย้ายมาจาก check-quest2d.mjs §§17–26 ตอนถอดเกม 2D) + ไอคอนคนบนแผนที่รายวัน (§27)
   ใช้: node scripts/check-ui.mjs */
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0, n = 0; const ok = (name, c) => { n++; if (!c) { fail++; console.log("FAIL " + name); } };
const read = f => fs.readFileSync(path.join(root, f), "utf8").replace(/var\(--[fh]\d+,(\d+px)\)/g, "$1");   // สเกลมือถือ (var(--f15,15px)): ตรวจที่ค่าฐาน
// ตัวแปลงผล AI ใน rsv-ai.js ใช้ตัวแยกสนามบิน/ขาบินร่วมกับ members.js + ตารางสนามบินใน flights.js
const AI_DEPS = (() => { const f = read("flights.js"), m = read("members.js"); return f.slice(0, f.indexOf("/* ---------- การ์ดไฟลต์")) + "\n" + m.slice(m.indexOf("/* ----- แปลงผล ticket"), m.indexOf("/* v142: ส่งรูปตั๋ว/ใบจองเป็นคิว")) + "\nfunction parseISO(s) { const [y, m, d] = String(s).split(\"-\").map(Number); return new Date(y, (m || 1) - 1, d || 1); }\nfunction isoOf(d) { return d.getFullYear() + \"-\" + String(d.getMonth() + 1).padStart(2, \"0\") + \"-\" + String(d.getDate()).padStart(2, \"0\"); }\n"; })();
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
  ok("airmenu: ลบเที่ยวบินใช้ flRemove (สนามบินที่ซิงก์หายตาม) แล้ว save + renderAll", /function flightRemoveAsk[\s\S]*?flRemove\(i\); save\(\); renderAll\(\)/.test(fl));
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
  ok("rsvai: CACHE เป็น cd-trip-vNN", /CACHE\s*=\s*"cd-trip-v\d+"/.test(sw));
  ok("rsvai: rsv.js/rsv-core.js ไม่มีโค้ดเครือข่าย/ซิงก์", !/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|\bsb\(|cloudSync|\bsave\(\)|\bALL\b/.test(strip(rs) + strip(rc)));
  ok("rsvai: rsv-ai.js ไม่เขียน S/ALL ไม่ซิงก์ ไม่ใช้ fetch ตรง", !/\bALL\b|\bS\.[A-Za-z_]+\s*=[^=]|cloudSync|\bsave\(\)|\bfetch\(|XMLHttpRequest|localStorage/.test(code));
  ok("rsvai: ใช้ระบบ AI เดิม (aiqSubmitPhoto ticket, gated ai) ไม่ใช้ endpoint ใหม่", /aiqRunPhotos\(files/.test(code) && /aiqSubmitPhoto\("ticket", files\[i\]\)/.test(read("members.js")) && /gated\("ai"\)/.test(code) && !/https?:\/\//.test(code));
  ok("rsvai: ทุกหน้าต่างแจ้งเตือนมีปุ่มกรอกเอง และหน้ารอปิดได้", (ra.match(/id="rvai-man"/g) || []).length >= 2 && /id="rvai-x"/.test(ra));
  ok("rsvai: มีเพดานรอผล (ไม่ค้างไม่รู้จบ)", /AIQ_WAIT_MS = \d+/.test(read("members.js")) && /AI ยังไม่ตอบ/.test(ra));
  ok("rsvai: ปุ่มอัปโหลดอยู่ในหน้าการจองและหน้าเลือกประเภท", /rsvAiBtn\("/.test(rs) && (rs.match(/rsvAiBtn\(/g) || []).length >= 2 && /data-rvai/.test(rs));
  ok("rsvai: ฟอร์มโชว์แถบ 'AI กรอกให้' + ป้ายไม่แน่ใจ + ปุ่มเปลี่ยนประเภท", /rv-ai-note/.test(rs) && /rv-q/.test(rs) && /rv-ai-type/.test(rs));
  ok("rsvai: CSS ใช้ตัวแปรสี ไม่มีสีฮาร์ดโค้ด/ฟอนต์เล็กใน .rv-ai*", !/\.(rv-ainote|rv-ai-note|rv-q|rvai-acts)[^{]*\{[^}]*(#[0-9a-fA-F]{3,8}\b|font-size:\s*1[0-4]px)/.test(css));
  ok("rsvai: คีย์ EN ใหม่ครบและไม่ทับของเดิม", ["📷 ส่งรูปให้ AI กรอก", "✍️ กรอกเอง", "ออฟไลน์อยู่", "AI อ่านไม่ชัด", "AI ยังไม่ตอบ", "ไม่แน่ใจ"].every(k => en.includes(JSON.stringify(k) + ":") || ["📷 ส่งรูปให้ AI กรอก"].includes(k)) && !en.includes('"🔒 ฟีเจอร์สำหรับสมาชิก":'));
  const a = ra.indexOf("/* ----- แปลงผล"), b = ra.indexOf("/* ----- หน้าต่างแจ้งสถานะ");
  ok("rsvai: ดึงฟังก์ชันแปลงผลมาทดสอบได้", a > 0 && b > a);
  if (a > 0 && b > a) {
    const g = {}; vm.createContext(g); vm.runInContext(AI_DEPS + ra.slice(a, b) + "; this.map = rvaiMap; this.date = rvaiDate; this.time = rvaiTime;", g);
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
  ok("sheetgrip: CACHE เป็น cd-trip-vNN", /CACHE\s*=\s*"cd-trip-v\d+"/.test(sw));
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
  ok("review: CACHE เป็น cd-trip-vNN", /CACHE\s*=\s*"cd-trip-v\d+"/.test(sw));
  ok("review: nearby ใช้ปุ่ม .rw-lk ผ่าน reviewLinkHTML (ไม่ใช่ลิงก์เล็กในบรรทัด)", /class="rw-lk"[^>]*href="\$\{esc\(tripcomUrl\(x\.zh\)\)\}"[^>]*target="_blank"[^>]*rel="noopener"/.test(nb) && /\$\{reviewLinkHTML\(x, "⭐ รีวิว"\)\}/.test(nb) && !/นาที · <a href/.test(nb));
  ok("review: ค้นหาสถานที่ใช้ปุ่ม .rw-lk ทั้ง ดูหมุด และ คะแนน/รีวิว", (se.match(/class="rw-lk"/g) || []).length >= 1 && /reviewLinkHTML\(x, "⭐ คะแนน\/รีวิว"\)/.test(se));
  ok("review: CSS .rw-lk สูง/กว้าง ≥ 44px ใช้ตัวแปรสี", /\.rw-lk\{[^}]*min-height:44px[^}]*min-width:44px/.test(css) && /\.rw-lk\{[^}]*background:var\(--accent-2\)/.test(css) && !/\.rw-lk\{[^}]*#[0-9a-fA-F]{3,8}\b/.test(css));
  ok("review: ลิงก์ <a> ในแผ่น sheet เลื่อนการปิดหลังเบราว์เซอร์เริ่มเปิดลิงก์", /tagName === "A"\) setTimeout\(/.test(app));
  ok("review: native openExternal มี timeout + จัดการ completed:false + fallback เว็บ", /EXT_WAIT_MS/.test(nv) && /function extLaunch/.test(nv) && /completed === false/.test(nv) && /window\.open\(url, ?"_blank"\)/.test(nv));
  ok("review: sheet-grip มี SLOP กันนิ้วขยับแล้วกลืนการแตะ", /SLOP = 14/.test(sg) && /dy > SLOP/.test(sg));
  ok("review: แท็บชุมชนไม่มีลิงก์รีวิวภายนอกค้าง", !/tripcomUrl|xhsUrl/.test(read("community.js")) );
  ok("review: มีคำแปล EN ของ ⭐ รีวิว", /"⭐ รีวิว": "⭐ Reviews"/.test(en));
}
// ===== 24. ลิงก์ 小红书 บนเว็บมือถือ: ลองเปิดแอปก่อน แล้วสำรองเว็บ + หมายเหตุในแผ่น ⋯ =====
{
  const app = read("app.js"), en = read("lang-en-extra.js"), nv = read("native.js"), sw = read("sw.js");
  ok("xhs: CACHE เป็น cd-trip-vNN", /CACHE\s*=\s*"cd-trip-v\d+"/.test(sw));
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
  ok("tripcom: CACHE เป็น cd-trip-vNN", /CACHE\s*=\s*"cd-trip-v\d+"/.test(sw));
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
  ok("drag: CACHE เป็น cd-trip-vNN", /CACHE\s*=\s*"cd-trip-v\d+"/.test(sw));
  ok("drag: การ์ดที่ลากได้เว้นช่องขวาให้ไอคอนลาก (padding-right) ทั้งจอกว้างและมือถือ", /#v-days \.list>\.stop\[data-pi\]\{padding-right:46px\}/.test(blk) && /@media \(max-width:640px\)\{[\s\S]*padding-right:34px/.test(blk));
  ok("drag: ไอคอนลากอยู่กลางการ์ดในช่องว่าง กว้างไม่เกินช่อง สูง ≥44px", /\.drag\{right:4px;top:50%;width:36px;height:44px;margin-top:-22px/.test(blk) && /\.drag\{right:2px;width:28px;height:44px;margin-top:-22px/.test(blk));
  ok("drag: ช่องว่างขวา ≥ ความกว้างไอคอน + ระยะขอบ (46≥36+4, 34≥28+2)", 46 >= 36 + 4 && 34 >= 28 + 2);
  ok("drag: ไม่เหลือ padding-right:34px ซ้อนใน head-l ของการ์ดที่ลากได้", /\.stop\[data-pi\] \.head-l\{padding-right:0\}/.test(blk));
  ok("wechat: copy() รับข้อความ toast เอง (เรียกเดิมยังได้ 'คัดลอกแล้ว')", /function copy\(t, msg\)/.test(app) && /toast\(msg \|\| "คัดลอกแล้ว"\)/.test(app));
  ok("wechat: data-wx ส่งชื่อจีนของสถานที่ คัดลอก + toast ก่อนเรียก openApp(weixin://)", /data-wx="\$\{zh\}"/.test(bk) && /copy\(q, "คัดลอกชื่อ " \+ q \+ " แล้ว · วางค้นหาใน WeChat ได้เลย"\)/.test(bk) && /openApp\("weixin:\/\/", "https:\/\/weixin\.qq\.com\/"\)/.test(bk));
  ok("wechat: คำแนะนำเฉพาะปี้เผิงโกว (毕棚沟景区 / มินิโปรแกรม 阿坝旅游) แสดงเฉพาะสถานที่นี้", /wxHint = zh => \/毕棚沟\/\.test/.test(bk) && /หรือมินิโปรแกรม 阿坝旅游/.test(bk));
  ok("wechat: คำแปล EN ของ toast + คำแนะนำ (คีย์ใหม่ท้ายไฟล์)", /"คัดลอกชื่อ \{\*\} แล้ว · วางค้นหาใน WeChat ได้เลย": "Copied \{1\} · paste it in the WeChat search"/.test(en) && /"💬 ใน WeChat ค้นหา 毕棚沟景区[^"]*": "💬 In WeChat search 毕棚沟景区/.test(en));
}
// ===== 27. ไอคอนคนบนแผนที่รายวัน (แทนเกม 2D): ตามแผน (S.done) + GPS จริง =====
{
  const app = read("app.js"), nv = read("native.js"), fm = read("flightmap.js"), css = read("style.css"), en = read("lang-en-9.js");
  const src = /function hereOf\(day, seq\) \{[\s\S]*?\n\}\n/.exec(app), svg = /const svgUnit = [^\n]*\n[\s\S]*?function hereSVG\(x, y, h, side\) \{[\s\S]*?\n\}\n/.exec(app);
  ok("here: มี hereOf และ hereSVG ใน app.js", !!src && !!svg);
  if (src && svg) {
    const g = { S: { done: {} }, document: { documentElement: { clientWidth: 375 } }, matchMedia: () => ({ matches: true }), esc: x => String(x), PERSON_PATH: "" };
    vm.createContext(g); vm.runInContext(src[0] + svg[0] + "; this.hereOf = hereOf; this.hereSVG = hereSVG;", g);
    const ll = [104, 30], day = { id: "d", start: { kind: "hotel", name: "ที่พัก", ll } }, st = (zh, no) => ({ kind: "stop", zh, th: zh, ll, no });
    const seq = [day.start, st("甲", 1), st("乙", 2), st("丙", 3)], at = done => { g.S.done = done; return g.hereOf(day, seq); };
    ok("here: ยังไม่ติ๊ก = จุดเริ่มต้นของวัน (id ว่าง)", at({}).p === day.start && at({}).id === "");
    ok("here: ติ๊กหลายจุด = จุดที่ติ๊กล่าสุดตามเวลา ไม่ใช่เลขมากสุด", at({ "d|丙": 100, "d|甲": 200 }).id === "stop-1");
    ok("here: ข้อมูลเก่า (true) = จุดท้ายสุดตามลำดับ", at({ "d|甲": true, "d|乙": true }).id === "stop-2");
    ok("here: ติ๊กของวันอื่นไม่นับ", at({ "x|甲": 5 }).id === "");
    ok("here: ไม่มีจุดที่มีพิกัด = ไม่แสดง", g.hereOf({ id: "d" }, [{ kind: "stop", zh: "甲" }]) === null);
    const h = { id: "stop-1", label: "ป้าย" }, L = g.hereSVG(100, 100, h), R = g.hereSVG(630, 100, h);
    ok("here: ผัง SVG พื้นที่แตะ 44×44 อยู่ข้างจุด และกลับด้านเมื่อชิดขอบขวา", /<rect x="8" y="-22" width="44" height="44"/.test(L) && /<rect x="-52" y="-22" width="44" height="44"/.test(R) && /data-here="stop-1"/.test(L));
  }
  ok("here: ติ๊ก 'ไปแล้ว' เก็บเวลา", /else S\.done\[t\.dataset\.done\] = Date\.now\(\);/.test(app));
  ok("here: MapLibre ใส่ .here-mk และตั้ง aria-label หลังสร้าง Marker", /o\.markers\.push\(new maplibregl\.Marker\(\{ element: el, anchor: "left"[\s\S]{0,120}?\.addTo\(m\)\);\s*el\.setAttribute\("aria-label", h\.label\)/.test(app));
  ok("here: พิกัดแผน GCJ-02 แปลงก่อนวางบน MapLibre", /setLngLat\(GEO\.gcj2wgs\(h\.p\.ll\)\)/.test(app));
  ok("here: ผัง SVG และผังวันบินวาดไอคอนคน", /\$\{labs\}\$\{here\}/.test(app) && /hereSVG\(\.\.\.pj\(/.test(fm));
  const pad = /padding: tlCompact\(\) \? \{ top: (\d+), bottom: (\d+),/.exec(app);
  ok("here: โหมดไทม์ไลน์ padding บน+ล่าง เหลือที่ให้หมุด ≥60px จากแผนที่ 190px", !!pad && 190 - +pad[1] - +pad[2] >= 60);
  ok("gps: ไอคอนคน + ตั้ง aria-label หลังสร้าง Marker · ไม่แปลงพิกัด GPS ซ้ำ", /el\.innerHTML = personIcon\(\); o\.me = new maplibregl\.Marker[^\n]*\.addTo\(o\.map\); el\.setAttribute\("role", "img"\); el\.setAttribute\("aria-label"/.test(nv) && !/gcj2wgs\(\[lng, lat\]\)|wgs2gcj\(\[lng, lat\]\)/.test(nv));
  ok("gps: อยู่ไกลแผนของวัน (>FAR_KM) ไม่เลื่อนแผนที่", /const FAR_KM = 100;/.test(app) && /if \(away > FAR_KM\) toast\("[^"]*"[^\n]*แผนที่จึงไม่เลื่อนตาม[^\n]*\n\s*else \{\s*\n\s*o\.map\.easeTo/.test(nv));
  ok("here: คำแปล EN ของข้อความใหม่", /ตามแผน: อยู่ที่จุดที่/.test(en) && /ตามแผน: จุดเริ่มต้นของวัน/.test(en) && /ตำแหน่ง GPS ของฉัน/.test(en) && /แผนที่จึงไม่เลื่อนตาม/.test(en));
  ok("here: พื้นที่แตะ .here-mk 44×44 · สีผ่านตัวแปร", /\.here-mk\{width:44px;height:44px/.test(css) && /\.here-pin\{[^}]*background:var\(--accent\)/.test(css));
  ok("2d: ถอดเกม 2D ครบ (ไฟล์ · index.html · sw.js · accounts.js)", !fs.existsSync(path.join(root, "quest2d.js")) && !fs.existsSync(path.join(root, "quest2d-net.js")) && !/quest2d/.test(read("index.html") + read("sw.js")) && !/q2PurgeMine/.test(read("accounts.js")));
}
// ===== สเกลมือถือ: ข้อด้านบนตรวจค่าฐาน ข้อนี้ตรวจค่าที่จอมือถือได้จริง =====
{
  const raw = f => fs.readFileSync(path.join(root, f), "utf8"), css = raw("style.css"), at = css.indexOf("/* ===== exp: สเกลกระชับ"), blk = at < 0 ? "" : css.slice(at);
  const vars = Object.fromEntries([...blk.matchAll(/--([fh]\d+):(\d+)px/g)].map(x => [x[1], +x[2]]));
  const used = [...(css + raw("insurance.js")).matchAll(/var\(--([fh])(\d+),(\d+)px\)/g)];
  ok("scale: มีบล็อกสเกลมือถือในจอ ≤640px เฉพาะ html.ui-tl", /@media \(max-width:640px\)\{\s*html\.ui-tl\{--f14:/.test(blk));
  ok("scale: ตัวอักษรบนมือถือ ≥13px · ความสูงปุ่ม ≥44px", Object.entries(vars).every(([k, v]) => v >= (k[0] === "h" ? 44 : 13)) && !/font-size:(\d|1[0-2])(\.\d+)?px/.test(blk) && ![...blk.matchAll(/min-height:(\d+)px/g)].some(x => +x[1] < 44));
  ok("scale: ทุกตัวแปรที่ใช้มีค่าในบล็อก และค่าฐานตรงกับชื่อ", used.length > 0 && used.every(x => x[1] + x[2] in vars && x[2] === x[3] && vars[x[1] + x[2]] <= +x[3]));
  ok("scale: ตัวใหญ่ที่เปิดให้คนท้องถิ่นดู (.big-zh · .mn-dish) ไม่ถูกย่อ", /\.big-zh\{font-size:34px/.test(css) && /\.mn-dish\{font-size:40px/.test(css));
  ok("scale: กฎของช่องกรอก (input/textarea/select/.fld/#cm-f-cap) ไม่ใช้สเกลย่อ", ![...css.matchAll(/([^{}]*)\{([^{}]*)\}/g)].some(x => /(^|[\s,>+~])(input|textarea|select)(?![\w-])|\.fld(?![\w-])|#cm-f-cap/.test(x[1].replace(/:not\([^)]*\)/g, "")) && !/\[style\*=/.test(x[1]) && /font(-size)?:[^;]*var\(--f/.test(x[2])));
  ok("scale: ช่องกรอก/ตัวเลือกบนมือถือคง 16px (กัน iOS ซูม)", /html\.ui-tl body :is\(input[^{]*select,textarea\)\{font-size:16px\}/.test(blk));
}
// ===== ไทม์ไลน์: แถวที่ไม่มีช่วงเดินทางต่อท้าย (ไม่มีพิกัด) ต้องจัดวางเหมือนแถวอื่น =====
ok("timeline: แถวย่อที่ไม่มีพิกัดยังเว้นช่องเวลา 60px (ไม่ให้เลขลำดับทับเวลา)", /\.ui-tl #v-days \.list > \.stop:not\(\.is-open\),\s*\.ui-tl[^{]*\{[^}]*padding:4px 10px 4px 60px/.test(read("style.css")));
// ===== วันบินกับที่พัก · จุดใหม่ในวันบินกลับ · ไอคอนหลบป้าย · เที่ยวบินตามวันเริ่มทริป =====
{
  const app = read("app.js"), src = /\/\* สนามบินที่อยู่ไกลจากที่พัก[\s\S]*?function sequence\(day\) \{[\s\S]*?\n\}\n/.exec(app);
  ok("flyday: มี dayEnds/dayAddPoint/sequence ใน app.js", !!src);
  if (src) {
    const g = { CITIES: { chengdu: { center: [104.06, 30.66] } }, GEO: { wgs2gcj: x => x }, cityOf: () => "chengdu", activeTrip: () => ({}), km: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 100 };
    vm.createContext(g); vm.runInContext(src[0] + "; this.sequence = sequence; this.dayAddPoint = dayAddPoint;", g);
    const hotel = { kind: "hotel", zh: "H", ll: [104.08, 30.66] }, air = (code, ll, leg) => ({ kind: "air", code, zh: code, ll, leg });
    const bkk = leg => air("BKK", [100.75, 13.68], leg), tfu = leg => air("TFU", [104.44, 30.31], leg), tag = d => g.sequence(d).map(p => p.kind === "air" ? p.code : p.kind === "hotel" ? "H" : "S").join(" ");
    const arrive = { start: hotel, end: hotel, points: [bkk(), tfu("flight")] }, leave = { start: hotel, end: hotel, points: [tfu(), bkk("flight")] };
    ok("flyday: วันบินมาถึง ไม่เริ่มจากที่พัก แต่จบที่ที่พัก", tag(arrive) === "BKK TFU H" && arrive.start === hotel);
    ok("flyday: วันบินกลับ เริ่มจากที่พัก ไม่จบที่ที่พัก", tag(leave) === "H TFU BKK" && leave.end === hotel);
    ok("flyday: ที่พักไม่มีพิกัด ใช้กลางเมืองของวันตัดสิน", tag({ start: { kind: "hotel" }, end: { kind: "hotel" }, points: [bkk(), tfu("flight")] }) === "BKK TFU H");
    ok("flyday: วันธรรมดา และวันที่ต้นทางอยู่เมืองเดียวกับที่พัก ไม่เปลี่ยน", tag({ start: hotel, end: hotel, points: [{ zh: "a" }] }) === "H S H" && tag({ start: hotel, end: hotel, points: [tfu()] }) === "H TFU H");
    g.dayAddPoint(leave, { zh: "ใหม่" }); g.dayAddPoint(arrive, { zh: "ใหม่" });
    ok("flyday: จุดใหม่ในวันบินกลับแทรกก่อนไปสนามบิน · วันบินมาถึงต่อท้ายตามเดิม", tag(leave) === "H S TFU BKK" && tag(arrive) === "BKK TFU S H");
  }
  const svg = /const svgUnit = [^\n]*\n[\s\S]*?function hereSVG\(x, y, h, side\) \{[\s\S]*?\n\}\n/.exec(app);
  const g2 = { document: { documentElement: { clientWidth: 375 } }, esc: x => String(x), PERSON_PATH: "" };
  vm.createContext(g2); vm.runInContext(svg[0] + "; this.hereSVG = hereSVG;", g2);
  ok("here: สั่งวางด้านซ้ายได้ · ด้านนั้นล้นผังขึ้นไปด้านบน", /<rect x="-52" y="-22"/.test(g2.hereSVG(300, 100, {}, "left")) && /<rect x="-22" y="-52"/.test(g2.hereSVG(40, 100, {}, "left")));
  ok("legs: ป้ายเวลาหลบหมุดหลังจัดแผนที่และหลังเลื่อน/ซูม", /m\.on\("moveend", \(\) => legTidy\(o\)\)/.test(app) && /requestAnimationFrame\(\(\) => legTidy\(o\)\)/.test(app));
  const tr = read("trips.js"), wz = read("wizard.js"), br = read("bookread.js");
  ok("trip: เปลี่ยนวันเริ่มแล้วถามเรื่องเที่ยวบิน โดยไม่ปิดหน้าต่างก่อนถาม", /save\(\); renderAll\(\); renderTrips\(\); shiftFlights\(t, oldStart\)/.test(tr) && /if \(!fl\.length \|\| !n\) return \$\("#dlg"\)\.close\(\);/.test(tr));
  ok("wizard: แบนเนอร์ทำต่อวาดใหม่หลังโหลดและหลังปิดหน้าต่าง · จุดอ้างอิงไม่ใช้สนามบิน", /addEventListener\("close", \(\) => \{ if \(wizTrip\(\)\) renderDays\(\)/.test(wz) && /DOMContentLoaded/.test(wz) && /p\.ll && p\.kind !== "air"/.test(wz));
  ok("bookread: ไม่ใช่สมาชิกกดอ่านจากรูปแล้วไปหน้าสมาชิก (ไม่เปิดตัวเลือกไฟล์)", /e\.preventDefault\(\); \$\$\("dlg"\)\.close\(\); show\("ai"\)/.test(br));
}
// ===== ติ๊ก "ไปแล้ว" ให้เองเมื่อถึง =====
{
  const nv = read("native.js"), src = /function autoPick\(day, seq, pos\) \{[\s\S]*?\n\}\n/.exec(nv);
  ok("auto: มี autoPick ใน native.js", !!src);
  const num = k => +new RegExp(k + " = ([\\d.]+)").exec(nv)[1];
  const g = { S: {}, AUTO_NEAR: num("AUTO_NEAR"), AUTO_CLOSER: num("AUTO_CLOSER"), GEO: { gcj2wgs: x => x }, km: (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * 111 };
  const pk = /const pinKind = [^\n]+/.exec(read("app.js"));   // v164: autoPick ใช้ pinKind ของ app.js
  vm.createContext(g); vm.runInContext(pk[0] + "\n" + src[0] + "; this.autoPick = autoPick;", g);
  const day = { id: "d" }, st = (zh, x) => ({ kind: "stop", zh, ll: [x, 0] }), hotel = { kind: "hotel", zh: "H", ll: [0, 0] };
  const seq = [hotel, st("1", 0.001), st("2", 0.01), st("3", 0.02)], at = (x, done, seen) => { g.S = { done: done || {}, autoSeen: seen || {} }; const p = g.autoPick(day, seq, [x, 0]); return p ? p.zh : ""; };
  ok("auto: อยู่ที่พักข้างจุด 1 ยังไม่ติ๊ก · เดินถึงจุด 1 จึงติ๊ก", at(0) === "" && at(0.001) === "1");
  ok("auto: ติ๊ก 1 แล้ว ถึง 2 ติ๊ก 2 · ระหว่างทางไม่ติ๊ก", at(0.01, { "d|1": 1 }) === "2" && at(0.005, { "d|1": 1 }) === "" && at(0.001, { "d|1": 1 }) === "");
  ok("auto: ข้ามได้ 1 จุด ข้าม 2 จุดไม่ติ๊ก", at(0.02, { "d|1": 1 }) === "3" && at(0.02) === "");
  const near = [hotel, st("a", 0.02), st("b", 0.02065)], nx = x => { g.S = { done: { "d|a": 1 }, autoSeen: {} }; const p = g.autoPick(day, near, [x, 0]); return p ? p.zh : ""; };
  ok("auto: สองจุดห่าง 72 ม. ยืนจุดแรกหรือครึ่งทางไม่ติ๊กจุดสอง · ถึงแล้วจึงติ๊ก", nx(0.02) === "" && nx(0.02035) === "" && nx(0.02065) === "b");
  { g.S = { done: {}, autoSeen: {} }; const ap = by => (g.autoPick(day, [hotel, Object.assign(st("p", 0.03), { llAuto: [0.03, 0, by] })], [0.03, 0]) || {}).zh || "";
    ok("auto: หมุดโดยประมาณ (ย่านใกล้เคียง) ไม่ติ๊กว่าถึงแล้ว · หมุดชื่อตรงติ๊กได้", ap("area") === "" && ap("name") === "p"); }
  ok("auto: จุดที่เคยติ๊กให้แล้วถูกยกเลิก ไม่ติ๊กซ้ำ", at(0.001, {}, { "d|1": 1 }) === "");
  ok("auto: ปิดเป็นค่าเริ่มต้น · ไม่ใช่วันเดินทางไม่ขอตำแหน่ง · แอปถูกซ่อนไม่ทำงาน", /getItem\(AUTO_KEY\) === "1"/.test(nv) && /if \(!autoOn\(\) \|\| autoBusy \|\| document\.hidden \|\| editing \|\| autoDay\(\) < 0\) return;/.test(nv));
}
{
  const w = { window: {} }; vm.createContext(w); vm.runInContext(read("geo.js") + ";this.G = GEO;", w);
  const moved = p => w.G.gcj2wgs(p).join() !== p.join();
  ok("geo: พิกัดกรุงเทพไม่ถูกเลื่อน · เฉิงตูและซานย่ายังแปลงเหมือนเดิม", !moved([100.5, 13.75]) && moved([104.066, 30.657]) && moved([109.51, 18.25]));
}
{   // v136: ไทยเหนือ 17.9°N ไม่เลื่อน · จีนใต้สุดยังแปลง
  const w = { window: {} }; vm.createContext(w); vm.runInContext(read("geo.js") + ";this.G = GEO;", w);
  const moved = p => w.G.gcj2wgs(p).join() !== p.join();
  ok("geo: เชียงใหม่ เชียงราย แม่สาย หนองคาย บึงกาฬ ไม่ถูกเลื่อน", ![[98.985, 18.788], [99.832, 19.91], [99.881, 20.433], [102.742, 17.878], [103.646, 18.361]].some(moved));
  ok("geo: สิบสองปันนา รุ่ยลี่ เหมิงล่า โม่ฮาน เหอโข่ว ตงซิง ซานย่า อิงเกอไห่ ยังแปลง", [[100.797, 22.008], [97.855, 24.013], [101.567, 21.459], [101.69, 21.19], [103.96, 22.529], [107.972, 21.547], [109.512, 18.253], [108.69, 18.51]].every(moved));
}
{   // v136: อ่านใบจองโรงแรม · รหัสจองต้องไม่ใช่คำว่า Hotel
  const w = { window: {}, document: { addEventListener() {} }, localStorage: { getItem: () => null }, console, esc: x => x }; vm.createContext(w);
  vm.runInContext([/const MON_EN[\s\S]*?\nfunction parseTicket/.exec(read("flights.js"))[0].replace(/function parseTicket$/, ""), /function parseISO[^\n]*\nfunction isoOf[^\n]*/.exec(read("trips.js"))[0], /const _aiqCleanStr = [^\n]*/.exec(read("members.js"))[0], /function aiqPlace[\s\S]*?\n\}/.exec(read("members.js"))[0], /const BR_HOTEL_RE[\s\S]*?\nfunction parseTrainText/.exec(read("bookread.js"))[0].replace(/function parseTrainText$/, "")].join("\n"), w);
  const h = s => { const r = w.parseHotelText(s, "2027-01-01"); return r && [r.ref, r.name, r.cin, r.cout].join("|"); }, d = "\nCheck-in: 2027-01-02\nCheck-out: 2027-01-04";
  ok("bookread: หัวเมล Booking Confirmation แล้วบรรทัด Hotel: ได้รหัสจริง", h("Booking Confirmation\nHotel: Atour Hotel\nConfirmation number: 987654321" + d) === "987654321|Atour Hotel|2027-01-02|2027-01-04");
  ok("bookread: Hotel booking confirmation ไม่กลายเป็นชื่อที่พัก · วันที่แบบ Jan 2, 2027", h("Hotel booking confirmation\nHoliday Inn Chengdu\nBooking ID: HX-1234\nCheck-in: Jan 2, 2027\nCheck-out: Jan 4, 2027") === "HX-1234|Holiday Inn Chengdu|2027-01-02|2027-01-04");
  ok("bookread: ไม่มีรหัส = เว้นว่าง · รหัสไทย/จีนยังอ่านได้", h("Confirmation\nHotel: Atour" + d) === "|Atour|2027-01-02|2027-01-04" && /^KX92PL\|/.test(h("โรงแรม: อาทัวร์\nรหัสการจอง: KX92PL" + d)) && /^3322110099\|亚朵酒店/.test(h("酒店名称：亚朵酒店\n订单号：3322110099" + d)));
}
{   // v136: แผนที่เมืองโหลดไม่ได้ = ผังแบบย่อ + ลองใหม่ · จอแคบไม่ตัดชื่อเมือง/ปี
  const bm = read("basemap.js"), app = read("app.js"), mt = read("metro-ui.js"), css = read("style.css");
  ok("basemap: อ่านหัวไฟล์ก่อนสร้างแผนที่ ล้มเหลวแล้วแจ้ง onFail", /await Promise\.race\(\[pm\.getHeader\(\)/.test(bm) && /MAP_DEAD\.add\(city\)/.test(bm) && /data-off="retry"/.test(bm));
  ok("basemap: หน้าแผนรายวันและรถไฟฟ้าใช้ผังแบบย่อเมื่อโหลดไม่ได้", /cityMap = canGL && inCity && !cityDead/.test(app) && /glOK = \(\) => BM\.ok\(\) && !MAP_DEAD\.has\(CITY\)/.test(mt));
  ok("narrow: แถวเมืองแยกสองบรรทัด และช่องวันที่เที่ยวบินเต็มแถวที่ ≤340px", /\.w-row:has\(\[data-wr\]\) \.w-step\{grid-row:2/.test(css) && /\.wz-grid>label:has\(\[data-k="date"\]\)/.test(css));
}
{   // v136: วันบินที่มีที่เที่ยว: ชิปกับหมุดใช้ลำดับเดียวกัน · ชิปสนามบินไม่เลื่อนแผนที่เมือง
  const app = read("app.js"), air = c => ({ kind: "air", code: c, ll: [1, 1] }), stp = (no, x) => ({ kind: "stop", no, ll: [x, 30.6] });
  const run = (seq, i) => {
    const log = { ease: null, on: null, scroll: 0 };
    const pins = {}, cl = k => ({ classList: { add: () => { log.on = k; }, remove() {}, contains: () => false }, scrollIntoView() {} });
    const map = { easeTo: o => { log.ease = o.center; }, getZoom: () => 12 }, o = { loaded: true, map, el: { querySelector: s => { const k = /data-pi="(\d+)"/.exec(s)[1]; return pins[k] ? cl(pins[k]) : null; } } };
    const w = { S: { days: [{}] }, cur: 0, sequence: () => seq, hasFlight: s => s.some(p => p.kind === "air"), flightsForDay: () => [1], km: () => 1, GEO: { gcj2wgs: l => l }, BM: { get: () => o }, CSS: { escape: x => x },
      document: { querySelector: s => s.includes(".fl-map") ? { scrollIntoView() { log.scroll++; } } : s.includes(".bmap") ? {} : null, querySelectorAll: () => [] } };
    vm.createContext(w); vm.runInContext(/function daySeqMap\(seq\) \{[\s\S]*?\n\}\n/.exec(app)[0] + /function flyToStep\(i\) \{[\s\S]*?\n\}\n/.exec(app)[0], w);
    const all = seq.filter(p => p.ll); w.daySeqMap(seq).filter(p => p.ll).forEach(p => { pins[all.indexOf(p)] = p.code || String(p.no); });
    w.flyToStep(i); return log;
  };
  const day = [air("BKK"), air("TFU"), stp(1, 104.08), stp(2, 104.07)], a = run(day, 0), b = run(day, 1), c = run(day, 2), d = run(day, 3);
  ok("steps: ชิป BKK/TFU ไม่เลื่อนแผนที่เมืองและไม่เน้นหมุดผิด พาไปแผนที่เส้นบิน", !a.ease && !a.on && a.scroll === 1 && !b.ease && !b.on && b.scroll === 1);
  ok("steps: ชิปจุด 1/2 เน้นหมุด 1/2", c.on === "1" && c.ease[0] === 104.08 && d.on === "2" && d.ease[0] === 104.07 && /all\.indexOf\(p\)\)\);/.test(app));
}
{   // v136: โหมดอังกฤษ: กล่องยืนยันลบวันและตัวอย่างในช่องที่พักของตัวช่วย
  const w = {}; vm.createContext(w); vm.runInContext("var LANG_EN = {};" + read("lang-en-9.js") + ";this.K = LANG_EN;", w);
  ok("en: มีคำแปลลบวัน/ตั๋วนอกแผน/ตัวอย่างที่พัก", ["ทริปจะสั้นลง {n} วัน จบ {*}", "⚠ เที่ยวบิน {*} จะอยู่นอกแผน (วันบนตั๋วไม่ถูกแก้)", "เช่น Holiday Inn Express Chunxi", "เช่น {n}"].every(k => w.K[k] && !/[ก-๙]/.test(w.K[k])));
}
{   // v138: ฟุกุโอกะ/ญี่ปุ่น WGS-84 + poi-extra.js ญี่ปุ่น 6 เมือง + กรองปิดกิจการ/ซ้ำ/เขต + ไม่ซ้ำ zh ใน SUGGEST
  const se = read("search.js"), nb = read("nearby.js");
  ok("v138: search.js และ nearby.js ใช้ GEO.fromWgs(..., countryOfCity(city)) สำหรับ POI[city]",
    /ll:\s*GEO\.fromWgs\(\[r\[0\],\s*r\[1\]\],\s*countryOfCity\(city\)\)/.test(se) &&
    /const p = GEO\.fromWgs\(\[r\[0\],\s*r\[1\]\],\s*countryOfCity\(city\)\)/.test(nb));
  const fnBody = (src, name) => {
    const m = new RegExp(`(?:async\\s+)?function\\s+${name}\\s*\\([\\s\\S]*?\\n\\}`).exec(src);
    return m ? m[0] : "";
  };
  const seFns = ["findAnchors", "findPlaces", "photonSearch", "nominatimSearch"].map(n => fnBody(se, n)).join("\n");
  ok("v138: search.js (findAnchors/findPlaces/photonSearch/nominatimSearch) ไม่มี bare GEO.wgs2gcj(/gcj2wgs(",
    seFns.length > 0 && !/GEO\.(?:wgs2gcj|gcj2wgs)\(/.test(seFns) && /GEO\.fromWgs\(/.test(seFns) && /GEO\.toWgs\(/.test(seFns));
  ok("v138: nearby.js ไม่มี bare GEO.wgs2gcj(/gcj2wgs(",
    !/GEO\.(?:wgs2gcj|gcj2wgs)\(/.test(nb) && /GEO\.fromWgs\(/.test(nb) && /GEO\.toWgs\(/.test(nb));
  const pxRaw = read("poi-extra.js");
  const badJp = ["東京ワンピースタワー", "交通博物館", "大阪人権博物館", "SHIBUYA SKY", "大観密寺", "猿楽町"];
  ok("v138: poi-extra.js ไม่มี JP ปิดกิจการ/ซ้ำ/เขต (" + badJp.join(", ") + ")", badJp.every(t => !pxRaw.includes(t)));
  const pCtx = { POI: {} }; vm.createContext(pCtx); vm.runInContext(pxRaw, pCtx);
  const jpCities = ["tokyo", "sendai", "osaka", "kyoto", "sapporo", "fukuoka"];
  ok("v138: poi-extra.js มีข้อมูลครบ 6 เมืองญี่ปุ่น", jpCities.every(c => Array.isArray(pCtx.POI[c]) && pCtx.POI[c].length > 0));
  const sCtx = { window: {} }; vm.createContext(sCtx);
  vm.runInContext(read("suggest.js") + "\n" + read("spots.js") + "\n" + read("japan.js") + "\n" + read("spots-more.js") + "\n;this.SUGGEST = SUGGEST;", sCtx);
  const dupCities = Object.entries(sCtx.SUGGEST).filter(([, list]) => {
    const seen = new Set();
    return list.some(x => { if (seen.has(x.zh)) return true; seen.add(x.zh); return false; });
  }).map(([c]) => c);
  ok("v138: SUGGEST ทุกเมืองไม่มี zh ซ้ำ", dupCities.length === 0);
}
// ===== 24. v141: Gemini trigger + ต่อเครื่อง + อ่านใบจองจากรูปทุกจุด + ค้นหาไม่ปนเมือง + วันบินแมพไม่หาย =====
{
  const ra = read("rsv-ai.js"), rs = read("rsv.js"), mem = read("members.js"), fl = read("flights.js"), wz = read("wizard.js"), br = read("bookread.js"), se = read("search.js"), pf = read("placeform.js"), ap = read("app.js");
  ok("v141: members.js มี aiqKick และ aiqRecoverStuck และไม่มีข้อความเครื่องผู้พัฒนาปิดอยู่",
    /function aiqKick\(/.test(mem) && /function aiqRecoverStuck\(/.test(mem) && /aiqKick\(jid, tok\)/.test(mem) && !/เครื่องผู้พัฒนาปิดอยู่/.test(mem) && !/เครื่องผู้พัฒนาปิดอยู่/.test(ra));
  ok("v141: ปุ่มอ่านจากรูปอยู่ใน wizard (ตั๋ว+ที่พัก), flights, bookread, rsv",
    /id="wz-flimg"/.test(wz) && /id="wz-hoimg"/.test(wz) && /data-flphoto="1"/.test(fl) && /id="fl-img"/.test(fl) && /multiple id="br-img"/.test(br) && /accept="image\/\*" multiple hidden data-rvai/.test(rs));
  const a = ra.indexOf("/* ----- แปลงผล"), b = ra.indexOf("/* ----- หน้าต่างแจ้งสถานะ");
  if (a > 0 && b > a) {
    const g = {}; vm.createContext(g); vm.runInContext(AI_DEPS + ra.slice(a, b) + "; this.mapAll = rvaiMapAll;", g);
    const ml = g.mapAll({ type: "flight", ref: "PNR1", date: "2026-12-31", legs: [
      { number: "CZ9001", date: "2026-12-31", from: "BKK", to: "CAN", time: "15:05", end_time: "19:00" },
      { number: "CZ9002", date: "2026-12-31", from: "CAN", to: "CTU", time: "21:30", end_time: "23:55" }
    ] }, "th");
    ok("v141: rvaiMapAll แยก 2 ขาต่อเครื่องครบ", ml.length === 2 && ml[0].f.from === "BKK" && ml[1].f.to === "CTU" && ml[1].f.code === "PNR1");
    ok("v141: rvaiMapAll รองรับ transfer และ doc", g.mapAll({ type: "transfer", place_zh: "Airport Car", date: "2026-12-31" }, "th")[0].type === "transfer" &&
      g.mapAll({ type: "doc", place_zh: "eSIM", ref: "ES1" }, "th")[0].type === "doc");
  }
  const lmMatch = /function flLayoverMinutes\(a, b\) \{[\s\S]*?\n\}/.exec(fl);
  if (lmMatch) {
    const g = {}; vm.createContext(g); vm.runInContext((/const flNextDay = [^\n]*/.exec(fl) || [""])[0] + "\n" + lmMatch[0] + "; this.lm = flLayoverMinutes;", g);
    ok("v141: flLayoverMinutes คำนวณวันเดียวกันและข้ามเที่ยงคืนได้",
      g.lm({ date: "2026-12-31", to: "CAN", arr: "19:00" }, { date: "2026-12-31", from: "CAN", dep: "21:30" }) === 150 &&
      g.lm({ date: "2026-12-31", to: "CAN", arr: "23:00" }, { date: "2027-01-01", from: "CAN", dep: "01:15" }) === 135 &&
      g.lm({ date: "2026-12-31", to: "CAN", arr: "19:00" }, { date: "2026-12-31", from: "PEK", dep: "21:30" }) === null);
  } else ok("v141: พบ flLayoverMinutes", false);
  ok("v141: search.js ข้ามต่างเมืองเมื่อเป็นคำหมวด + หักต่างเมือง 10000 + ติดป้ายต่างเมือง",
    /const cat = !!word && sameCity && tagOk/.test(se) && /sameCity === false \? 20 : 0/.test(se) && /\(ต่างเมือง\)/.test(se) && /x\.city && CITIES\[tripCity\(\)\] && x\.city !== tripCity\(\)/.test(pf));
  ok("v141: app.js flyOnly ใช้ !withLl.length (เพิ่มจุดไม่มีพิกัดในวันบินแล้วแมพไม่หาย)",
    /const flyOnly = !fly && !withLl\.length && !!dayFlightMapHTML\(cur\);/.test(ap) && /const noCoords = /.test(ap));
}
console.log(fail ? `ui: FAIL ${fail}/${n}` : `ui: ผ่าน ${n} ข้อ`); process.exit(fail ? 1 : 0);
