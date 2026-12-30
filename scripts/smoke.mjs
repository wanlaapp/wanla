// เปิดแอปจริงใน Chromium ขนาดมือถือ (ธีมสว่าง + มืด) แล้วล้มถ้ามี error ที่ทำให้สคริปต์พัง
// ใช้: npm i --no-save playwright && npx playwright install chromium && node scripts/smoke.mjs
// ภาพหน้าจออยู่ที่ smoke/ (GitHub Actions แนบไว้ใน Artifacts)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { setup, cases } from "./smoke-cases.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "smoke");
fs.mkdirSync(outDir, { recursive: true });

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav", ".pmtiles": "application/octet-stream" };

// เซิร์ฟเวอร์ไฟล์นิ่งแบบรองรับ Range (แผนที่ .pmtiles อ่านทีละช่วง)
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  let file = path.join(root, url === "/" ? "index.html" : url);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  const size = fs.statSync(file).size;
  const type = TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (m) {
    const start = m[1] ? +m[1] : size - +m[2];
    const end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
    res.writeHead(206, { "Content-Type": type, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": end - start + 1, "Accept-Ranges": "bytes" });
    return fs.createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
let crashes = 0;
for (const scheme of ["light", "dark"]) {
  const ctx = await browser.newContext({
    viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    colorScheme: scheme, locale: "th-TH", timezoneId: "Asia/Bangkok", serviceWorkers: "block",
  });
  const page = await ctx.newPage();
  const errors = [], warnings = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", msg => { if (msg.type() === "error") warnings.push(msg.text()); });
  page.on("requestfailed", r => { if (r.url().startsWith(base)) warnings.push("โหลดไม่ได้: " + r.url().slice(base.length)); });
  page.on("response", r => { if (r.url().startsWith(base) && r.status() === 404) errors.push("ไม่มีไฟล์: " + r.url().slice(base.length)); });
  await page.goto(base, { waitUntil: "load", timeout: 60000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(outDir, `home-${scheme}.png`) });
  console.log(`[${scheme}] title: ${await page.title()}`);
  // v116: แฟล็กคอมมูนิตี้ปิดอยู่ = ไม่มีแท็บชุมชน · ยังไม่มีทริป = ไม่มีปุ่มชวนเพื่อน (v142 เปิดแชร์ทริปแล้ว)
  const extra = await page.evaluate(() => ({ tab: !!document.querySelector('[data-v="community"],#v-community'), st: !!document.querySelector('[data-st]'), tabs: document.querySelectorAll('.tabbar .tab').length }));
  if (extra.tab || extra.st || extra.tabs !== 3) { errors.push("แฟล็กทดลองปิดอยู่แต่พบแท็บชุมชน/ปุ่มชวนเพื่อน: " + JSON.stringify(extra)); }
  // v117: กล่อง "ก่อนไป" ของที่เที่ยวจีน: มีเฉพาะที่มีข้อมูล + เป็นจีน, ปุ่ม 小红书 เป็นลิงก์ค้นหาเท่านั้น, ไม่ล้นจอ
  const sxr = await page.evaluate(async () => {
    const open = (zh, ll) => { SHEETS = [{ p: { name: "ทดสอบ", zh, ll }, prev: null, i: 0, k: "stop", isExtra: true }]; openSheet(0); return document.querySelector("#dlg .sx"); };
    const out = {};
    const b = open("故宫博物院", [116.3908, 39.9164]);
    out.has = !!b; out.chips = b ? [...b.querySelectorAll(".sx-chip.xhs")].map(a => a.href) : [];
    out.warn = b ? b.querySelectorAll(".sx-w").length : 0; out.img = b ? !!b.querySelector("img.sx-img[width][height][alt]") : false;
    out.over = document.documentElement.scrollWidth > innerWidth + 1;
    $("#dlg").close();
    out.none = !open("ที่ไม่มีข้อมูลเสริม", [104.0469, 30.6488]); $("#dlg").close();
    out.jp = !open("故宫博物院", [139.7671, 35.6812]); $("#dlg").close();
    return out;
  });
  if (!sxr.has || sxr.chips.length !== 3 || sxr.chips.some(u => !u.startsWith("https://www.xiaohongshu.com/search_result?keyword="))) errors.push("กล่องข้อมูลน่ารู้ผิด: " + JSON.stringify(sxr));
  if (!sxr.img || sxr.warn < 2 || sxr.over) errors.push("กล่องข้อมูลน่ารู้ไม่ครบ/ล้นจอ: " + JSON.stringify(sxr));
  if (!sxr.none || !sxr.jp) errors.push("กล่องข้อมูลน่ารู้โผล่ในที่ที่ไม่ควรมี: " + JSON.stringify(sxr));
  // v124: กล่อง "ข้อมูลน่ารู้" เปิด/ปิดได้ไม่จำกัด (เดิมผู้ใช้แจ้งว่าแตะรอบสองแล้วค้าง) + ปุ่มปิดท้ายกล่อง + ไม่มีคำเดิม "ก่อนไป" เป็นหัวกล่อง
  const tg = await page.evaluate(async () => {
    const o = { bad: 0, n: 0 }; try {
      if (!hasTrips()) addSampleTrip();
      show("days"); addPlaceDialog(); await new Promise(r => setTimeout(r, 1500));
      const d = document.querySelector("#dlg .sx-det"); if (!d) return { none: true };
      const sm = d.querySelector("summary"); o.label = sm.textContent;
      for (let i = 0; i < 40; i++) { sm.click(); o.n++; if (d.open !== (i % 2 === 0)) o.bad++; }
      d.open = true; d.querySelector(".sx-close").click(); if (d.open) o.bad++;
      o.oldLabel = [...document.querySelectorAll("#dlg .sx-det summary")].some(x => /ก่อนไป/.test(x.textContent));
    } finally { const dl = document.getElementById("dlg"); if (dl.open) dl.close(); }
    return o;
  });
  if (tg.none || tg.err || (tg.bad || tg.oldLabel || !/ข้อมูลน่ารู้/.test(tg.label || ""))) errors.push("กล่องข้อมูลน่ารู้เปิด/ปิดไม่ครบ: " + JSON.stringify(tg));
  // v171: หน้าการจอง: เปิดได้ เพิ่ม/ลบได้ ซิงก์เข้า t.data.rsv และ payload ทริปร่วมเมื่อเปิดแชร์ (ค่าเริ่มต้น) · ปิดหมวด rsv แล้วไม่ส่ง
  const rv = await page.evaluate(() => {
    const o = {}; try {
      show("rsv"); o.page = !!document.querySelector("#v-rsv .rv-priv");
      rsvSave([{ id: "t1", type: "hotel", status: "ok", title: "SMOKE-RSV", code: "SECRET-CODE-123", phone: "+86 1", date: "2099-01-01" }]); renderRsv();
      o.card = !!document.querySelector('#v-rsv [data-rid="t1"]');
      o.inTrips = JSON.stringify(activeTrip().data.rsv || []).includes("SECRET-CODE-123") && (localStorage.getItem(acctKey("cd-trips-v1")) || "").includes("SECRET-CODE-123");
      o.inPayload = typeof stPayload === "function" && JSON.stringify(stPayload(activeTrip()) || "").includes("SECRET-CODE-123");
      o.offPayload = typeof stPayload === "function" && !JSON.stringify(stPayload(activeTrip(), { v: 2, rsv: false, ins: false, expenses: false, notes: false, emg: false }) || "").includes("SECRET-CODE-123");
      rsvSave([]); renderRsv(); o.gone = !document.querySelector('#v-rsv [data-rid="t1"]') && !JSON.stringify(activeTrip().data.rsv || []).includes("SECRET-CODE-123");
    } catch (e) { o.err = String(e); } return o;
  });
  if (!rv.page || !rv.card || !rv.inTrips || !rv.inPayload || !rv.offPayload || !rv.gone || rv.err) errors.push("หน้าการจอง v171 ผิดพลาด: " + JSON.stringify(rv));
  // v125: ความสนใจสมาชิก (เก็บในเครื่อง ต่อบัญชี) + การ์ดจัดช่วงแสงถ่ายรูป
  const v5 = await page.evaluate(() => {
    const o = {}; try {
      localStorage.setItem(intKey(), JSON.stringify(["cafe", "bogus", "hotpot"]));
      o.load = JSON.stringify(intLoad());
      o.card = typeof interestCardHTML === "function";
      o.perAcct = intKey().startsWith("cd-int-v1");
      localStorage.removeItem(intKey());
      o.pt = typeof ptCardHTML === "function" && /จัดให้ถ่ายรูปสวย/.test(ptCardHTML()) && /ไม่เดา/.test(ptCardHTML());
      o.cnt = typeof ptCount === "function" ? ptCount(SX_DATA).any : -1;
    } catch (e) { o.err = String(e); } return o;
  });
  if (v5.err || v5.load !== '["cafe","hotpot"]' || !v5.card || !v5.perAcct || !v5.pt || !(v5.cnt > 0)) errors.push("ความสนใจ/จัดช่วงแสงผิด: " + JSON.stringify(v5));
  // v142: ลบทริปที่มีรายการจองจากการ์ด (คลิกจริง 2 คำถามติดกัน) · เดิม event close ค้างปิดคำถามที่ 2 เอง ทริปไม่เคยหาย
  try {
    const lp = page.locator('#lang-pick [data-pick="th"]'); if (await lp.count()) { await lp.click(); await page.waitForTimeout(800); }   // หน้าเลือกภาษาตอนเปิดครั้งแรก
    await page.evaluate(() => { document.querySelectorAll("#lang-pick,#ob").forEach(x => x.remove()); if (document.getElementById("dlg").open) document.getElementById("dlg").close(); const d = blankData("2099-01-01", 2); ALL.trips.push({ id: "smoke-del", name: "SMOKE-DEL", start: "2099-01-01", city: "chengdu", data: d }); const was = ALL.active; ALL.active = "smoke-del"; rsvSave([{ id: "r1", type: "hotel", status: "ok", title: "SMOKE", date: "2099-01-01" }]); ALL.active = was; save(); renderTrips(); show("trips"); });
    await page.waitForTimeout(300); await page.screenshot({ path: path.join(outDir, `trips-${scheme}.png`), fullPage: true });
    const box = await page.locator('[data-t="del"][data-id="smoke-del"]').boundingBox(); if (!box || box.height < 44) errors.push("ปุ่มลบทริปบนการ์ดเล็กกว่า 44px: " + JSON.stringify(box));
    await page.click('[data-t="del"][data-id="smoke-del"]'); await page.click("#ay-y"); await page.waitForTimeout(200);
    const q2 = await page.evaluate(() => ({ open: document.getElementById("dlg").open, t: document.getElementById("dlg").textContent })); if (!q2.open || !/รายการจอง 1 รายการ/.test(q2.t)) errors.push("ลบทริป: คำถามรายการจองปิดเอง: " + JSON.stringify(q2));
    await page.click("#ay-y", { timeout: 3000 }); await page.waitForTimeout(200);
    if (await page.evaluate(() => ALL.trips.some(t => t.id === "smoke-del") || rsvCountOf("smoke-del") > 0)) errors.push("ลบทริปที่มีรายการจองไม่สำเร็จ");
  } catch (e) { errors.push("ลบทริป: " + e.message.slice(0, 600)); }
  // v164: เปิดแอปใหม่ขณะที่แผนมีสถานที่ยังไม่มีหมุด/หมุดยังไม่แน่ (เดิมสคริปต์พังก่อนวาด หน้าแผนว่างเปล่า ลองในหน้าที่โหลดแล้วไม่เจอ)
  try {
    const keep = await page.evaluate(() => { const k = JSON.stringify([...Array(localStorage.length)].map((_, i) => localStorage.key(i)).map(n => [n, localStorage.getItem(n)])); const d = blankData("2099-01-01", 2), P = (zh, x) => Object.assign({ tag: "see", name: zh, zh }, x); d.days[0].points = [P("新建广场"), P("ร้านไม่มีหมุด"), P("某某测试小店", { rsv: "r" }), P("测试一", { ll: [104.07, 30.65], llAuto: [104.07, 30.65, "area", "测试"] }), P("测试二", { ll: [104.08, 30.65], llAuto: [104.08, 30.65, "crowd", 1] })]; ALL.trips = [{ id: "smoke-pin", name: "SMOKE-PIN", start: "2099-01-01", city: "chengdu", data: d }]; ALL.active = "smoke-pin"; setActiveData(d); save(); return k; });
    const n0 = errors.length; await page.reload({ waitUntil: "load" }); await page.waitForTimeout(2500);
    const st = await page.evaluate(() => ({ cards: document.querySelectorAll("#v-days .list > .stop").length, notes: document.querySelectorAll("#v-days .pin-note").length, ph: typeof showPhrase }));
    if (errors.length > n0 || st.cards < 5 || st.notes < 4) errors.push("เปิดแอปใหม่ที่มีสถานที่ยังไม่มีหมุด: " + JSON.stringify(st));
    await page.evaluate(k => { localStorage.clear(); JSON.parse(k).forEach(([a, b]) => localStorage.setItem(a, b)); window.__cdReloading = true; }, keep); await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500); await page.evaluate(async () => { document.querySelectorAll("#lang-pick,#ob,#start").forEach(x => x.remove()); await loadFood("chengdu"); await loadFood("beijing"); });   // ข้อมูลร้านโหลดก่อน ข้อถัดไปจำลอง fetch
  } catch (e) { errors.push("เปิดแอปใหม่ (หมุด): " + e.message.slice(0, 300)); }
  // v142: ส่ง 4 รูปในหน้าการจอง (เซิร์ฟเวอร์จำลอง รับงานค้าง ≤ 3 มีงานเก่าค้าง 1) อ่านครบ 4 · ที่พักใน wizard บอกสาเหตุจริง
  const ph = await page.evaluate(async () => {
    const o = {}, keep = { ACCT, sb, fetch: window.fetch, tok: acctToken, pw: CFG.paywall };
    try {
      const jobs = [{ id: "old", status: "processing" }]; let seq = 0;
      ACCT = { id: "u" }; acctToken = async () => "t"; CFG.paywall = false;
      window.fetch = async (u, q) => { if (/ai-worker/.test(u)) { const j = jobs.find(x => x.id === JSON.parse(q.body).job_id); setTimeout(() => { if (o.fail) Object.assign(j, { status: "error", error: "not_a_ticket" }); else Object.assign(j, { status: "done", result: { type: "hotel", place_zh: "Smoke Hotel " + j.n, date: "2099-01-01", end_date: "2099-01-02" } }); }, 300); return new Response("{}", { status: 202 }); } return new Response("{}", { status: 200 }); };
      sb = async (p, q) => { if (/photo_submit/.test(p)) { if (jobs.filter(j => j.status !== "done" && j.status !== "error").length >= 3) { const e = new Error("too_many_pending"); e.status = 400; throw e; } const id = "00000000-0000-4000-8000-" + String(++seq).padStart(12, "0"); jobs.push({ id, n: seq, status: "queued", created_at: new Date().toISOString() }); return id; } return /clip_jobs/.test(p) ? jobs.map(j => Object.assign({}, j)) : null; };
      const cv = document.createElement("canvas"); cv.width = cv.height = 20; const bl = await new Promise(r => cv.toBlob(r, "image/png")), files = [1, 2, 3, 4].map(i => new File([bl], i + ".png", { type: "image/png" }));
      if (!hasTrips()) addSampleTrip(); show("rsv"); await rvaiStart(files);
      o.items = document.querySelectorAll("#dlg .rv-bitem").length; o.over = document.documentElement.scrollWidth > innerWidth + 1;
      o.fail = true; const r = await aiqReadTicketPhotos(files.slice(0, 2), { expect: "hotel" }); o.msg = aiqPhotoSummary(r);
    } catch (e) { o.err = String((e && (e.stack || e.code)) || e); }
    finally { ACCT = keep.ACCT; sb = keep.sb; window.fetch = keep.fetch; acctToken = keep.tok; CFG.paywall = keep.pw; }
    return o;
  });
  await page.screenshot({ path: path.join(outDir, `photos4-${scheme}.png`) });
  if (ph.err || ph.items !== 4 || ph.over || !/อ่านได้ 0\/2 รูป · ไม่สำเร็จ 2 รูป \(รูปที่ 1, 2: ไม่เห็นตั๋วหรือใบจองในรูปนี้\)/.test(ph.msg || "")) errors.push("ส่ง 4 รูปอ่านไม่ครบ/ไม่บอกสาเหตุ: " + JSON.stringify(ph));
  await page.evaluate(() => { const d = document.getElementById("dlg"); if (d.open) d.close(); show("days"); });
  // v143: การจอง → แผนรายวัน (เพิ่ม/แก้/ลบ) + ขั้นที่พักใน wizard ใช้ข้อมูลเดียวกับหน้าการจอง
  const pl = await page.evaluate(async () => {
    const o = {}, keep = { trips: ALL.trips, active: ALL.active, read: aiqReadTicketPhotos };
    try {
      const d = blankData("2099-01-01", 5); d.days[1].points.push({ kind: "stop", tag: "see", name: "แพนด้า", zh: "测试熊猫基地", ll: [104.13, 30.74] });
      ALL.trips = [{ id: "smoke-pl", name: "SMOKE-PLAN", start: "2099-01-01", city: "chengdu", data: d }]; ALL.active = "smoke-pl"; setActiveData(d); save();
      const R = x => Object.assign({ status: "ok" }, x), end = () => S.days.map(x => (x.end || {}).name || "-").join("|"), st = () => S.days.map(x => (x.start || {}).name || "-").join("|"), pts = i => S.days[i].points.map(p => p.code || p.name);
      rsvSave([R({ id: "h1", type: "hotel", title: "H-ONE", nameTh: "หนึ่ง", date: "2099-01-01", endDate: "2099-01-03", code: "SECCODE", phone: "0899999999", price: "9999 THB" }), R({ id: "h2", type: "hotel", title: "H-TWO", date: "2099-01-03", endDate: "2099-01-05" })]);
      o.h1 = end() === "H-ONE (หนึ่ง)|H-ONE (หนึ่ง)|H-TWO|H-TWO|-" && st() === "-|H-ONE (หนึ่ง)|H-ONE (หนึ่ง)|H-TWO|H-TWO"; o.h1v = end() + " / " + st();
      const upd = (id, x) => rsvSave(rsvLoad().map(r => r.id === id ? Object.assign(r, x) : r));
      S.days[0].end.ll = [104.06, 30.66]; upd("h1", { endDate: "2099-01-02" }); o.h2 = end() === "H-ONE (หนึ่ง)|-|H-TWO|H-TWO|-" && S.days[0].end.ll[0] === 104.06;
      rsvSave(rsvLoad().concat([R({ id: "f1", type: "flight", no: "XX101", from: "BKK", to: "CAN", date: "2099-01-01", time: "08:00", endTime: "11:00", code: "SECPNR" }), R({ id: "f2", type: "flight", no: "XX102", from: "CAN", to: "CTU", date: "2099-01-01", time: "13:00", endTime: "15:00" })]));
      o.f1 = pts(0).join() === "BKK,CAN,CTU" && S.flights.length === 2; o.f1v = pts(0).join();
      upd("f2", { time: "14:10", endTime: "16:20" }); const can = S.days[0].points.find(p => p.code === "CAN"); o.f2 = S.flights.find(f => f.no === "XX102").dep === "14:10" && can.desc === "ถึง 11:00 · ต่อเครื่อง 14:10" && pts(0).join() === "BKK,CAN,CTU"; o.f2v = can.desc;
      rsvSave(rsvLoad().concat([R({ id: "t1", type: "ticket", title: "测试熊猫基地 Panda", date: "2099-01-02", time: "08:30" }), R({ id: "c1", type: "transfer", title: "Rent Co", pickup: "Hotel", dropoff: "Airport", date: "2099-01-02", time: "13:00", endDate: "2099-01-04", endTime: "18:00", driver: "SECDRIVER", code: "SECCAR" })]));
      o.t1 = S.days[1].points.length === 2 && S.days[1].points[0].at === "08:30" && S.days[1].points[1].at === "13:00" && S.days[3].points.length === 1 && S.days[3].points[0].at === "18:00"; o.t1v = JSON.stringify([S.days[1].points, S.days[3].points]);
      upd("c1", { date: "2099-01-03", time: "07:00" }); o.c1 = S.days[1].points.length === 1 && S.days[2].points[0].at === "07:00";
      rsvSave(rsvLoad().concat([R({ id: "i1", type: "doc", kind: "ประกันเดินทาง", title: "Test Ins", code: "SECPOL", phone: "+66 2 000 0000", date: "2099-01-01", endDate: "2099-01-05" })])); o.i1 = INSCORE.getRec("smoke-pl").policy === "SECPOL";
      const j = JSON.stringify([S.days, S.flights]); o.leak = /SECCODE|SECPNR|SECDRIVER|SECCAR|SECPOL|0899999999|9999 THB/.test(j);
      upd("c1", { status: "cancel" }); rsvSave(rsvLoad().filter(r => !["t1", "f1", "f2", "h2"].includes(r.id)));
      o.del = S.flights.length === 0 && !pts(0).length && pts(1).join() === "แพนด้า" && !S.days[1].points[0].at && !S.days[2].points.length && !S.days[3].points.length && end() === "H-ONE (หนึ่ง)|-|-|-|-"; o.delv = JSON.stringify([S.flights, S.days.map(x => x.points.length), end()]);
      const s0 = JSON.stringify(S.days); rsvPlanSync(rsvLoad(), rsvLoad(), true); rsvPlanSync(rsvLoad(), rsvLoad(), true); o.idem = JSON.stringify(S.days) === s0;
      // wizard: AI อ่านได้ 3 แห่ง (เมืองเดียว) → 3 กล่อง วันถูก ลงแผนถูกคืน ตรงกับหน้าการจอง
      rsvSave([]); const hz = [["A", "01", "03"], ["B", "03", "04"], ["C", "04", "05"]].map(([n, a, b]) => ({ jid: "", result: { type: "hotel", place_zh: "Wiz " + n, name_en: "Wiz " + n + " EN", ref: "SECW" + n, date: "2099-01-" + a, end_date: "2099-01-" + b } }));
      aiqReadTicketPhotos = async () => ({ items: [], rawResults: hz, jids: [], errors: [], total: 3, skipped: 0 });
      WIZ_HO = null; activeTrip().wiz = { step: "hotel", d: 0 }; wizOpen(); const inp = document.getElementById("wz-hoimg"), dt = new DataTransfer(); dt.items.add(new File(["x"], "a.png", { type: "image/png" })); inp.files = dt.files; await inp.onchange({ target: inp });
      o.wz = document.querySelectorAll("#dlg [data-ho]").length === 3 && document.querySelector('#dlg [data-ho="1"] [data-h="date"]').value === "2099-01-03" && !JSON.stringify(ALL).includes("SECW");
      const fs = document.querySelector("#dlg fieldset[data-ho]").getBoundingClientRect(); o.fit = [...document.querySelectorAll('#dlg [data-ho="0"] input')].every(x => { const r = x.getBoundingClientRect(); return r.right <= fs.right && r.height >= 44; });
      window.__pl = { keep };
    } catch (e) { o.err = String((e && e.stack) || e).slice(0, 500); } return o;
  });
  await page.screenshot({ path: path.join(outDir, `wizhotel-${scheme}.png`) });
  const pl2 = await page.evaluate(() => { const o = {}, k = window.__pl && window.__pl.keep; try {
    document.getElementById("wz-ok").click(); o.end = S.days.map(x => (x.end || {}).name || "-").join("|"); o.rsv = rsvLoad().map(r => r.title + ":" + r.date + ":" + r.endDate + ":" + r.code).join("|");
    document.getElementById("dlg").close(); show("rsv"); o.card = document.querySelectorAll("#v-rsv .rv-card").length;
  } catch (e) { o.err = String(e); } return o; });
  await page.screenshot({ path: path.join(outDir, `rsv-${scheme}.png`) });
  await page.evaluate(() => { WIZ_HO = null; const t = activeTrip(); t.wiz = { step: "flight", d: 0, legs: [{ no: "XX201", date: "2099-01-01", from: "BKK", to: "", dep: "15:05", arr: "", _mirror: 1 }, { no: "XX202", date: "2099-01-01", from: "", to: "CTU", dep: "", arr: "23:00" }] }; wizOpen(); });
  await page.fill('#wz-f0 [data-k="to"]', "CAN"); const mir = await page.inputValue('#wz-f1 [data-k="from"]'), gapOk = await page.locator("#dlg .fl-trans.gap").count();
  await page.locator("#dlg .fl-trans.gap").scrollIntoViewIfNeeded(); await page.screenshot({ path: path.join(outDir, `layover-${scheme}.png`) });
  if (pl.err || !pl.h1 || !pl.h2 || !pl.f1 || !pl.f2 || !pl.t1 || !pl.c1 || !pl.i1 || pl.leak || !pl.del || !pl.idem || !pl.wz || !pl.fit) errors.push("การจอง→แผนรายวันผิด: " + JSON.stringify(pl));
  if (pl2.err || pl2.end !== "Wiz A EN|Wiz A EN|Wiz B EN|Wiz C EN|-" || pl2.rsv !== "Wiz A:2099-01-01:2099-01-03:SECWA|Wiz B:2099-01-03:2099-01-04:SECWB|Wiz C:2099-01-04:2099-01-05:SECWC" || pl2.card !== 3) errors.push("wizard ที่พักไม่ตรงกับการจอง: " + JSON.stringify(pl2));
  if (mir !== "CAN" || gapOk !== 1) errors.push("ช่วงต่อเครื่อง: ไม่เตือน/ไม่เติมสนามบินขาถัดไป: " + mir + " " + gapOk);
  await page.evaluate(() => { const k = window.__pl.keep; document.getElementById("dlg").close(); rsvSave([], { noPlan: true }); INSCORE.setRec("smoke-pl", {}); aiqReadTicketPhotos = k.read; ALL.trips = k.trips; ALL.active = k.active; setActiveData(activeTrip().data); save(); renderAll(); show("days"); });
  // v171: แชร์ทริปครบวงจร (เซิร์ฟเวอร์จำลอง · เจ้าของ + เพื่อนแก้ไข + เพื่อนดูอย่างเดียว): ที่พัก/เลขใบจอง/เที่ยวบิน/รถรับส่ง/ประกัน+รูป · ตรวจหน้าจอและโหมด EN
  try {
    await page.evaluate(() => {
      const db = window.__db = { trip: null, inv: {}, mem: {}, sent: "" }; window.__keep = { ACCT, sb, acctToken, trips: ALL.trips, active: ALL.active };
      acctToken = async () => "t"; ACCT = { id: "owner", name: "เจ้าของทดสอบ" };
      sb = async (p, q) => {
        q = q || {}; const m = q.method || "GET", b = q.body, bad = x => { const e = new Error(x); e.status = 400; throw e; }; if (b) db.sent += JSON.stringify(b);
        if (/rpc\/peek_trip_invite/.test(p)) { const i = db.inv[b.p_code]; return i ? [{ title: db.trip.title, owner_name: db.trip.owner_name, role: i.role, valid: true }] : []; }
        if (/rpc\/join_shared_trip/.test(p)) { const i = db.inv[b.p_code]; if (!i) bad("invite invalid"); db.mem[ACCT.id] = i.role; return i.trip_id; }
        if (/shared_trip_invites/.test(p)) { db.inv[b.code] = b; return null; }
        if (/shared_trip_members/.test(p)) return Object.entries(db.mem).filter(([u]) => !/user_id=eq/.test(p) || p.includes(u)).map(([u, role]) => ({ user_id: u, role, display_name: u }));
        if (/shared_trips/.test(p)) {
          if (m === "POST") { if (q.headers && q.headers.Prefer) bad("new row violates row-level security policy"); db.trip = Object.assign({ updated_at: new Date().toISOString() }, JSON.parse(JSON.stringify(b))); return null; }
          if (m === "PATCH") { if (+/version=eq\.(\d+)/.exec(p)[1] !== db.trip.version) return []; Object.assign(db.trip, JSON.parse(JSON.stringify(b)), { updated_at: new Date().toISOString() }); }
          return db.trip ? [JSON.parse(JSON.stringify(db.trip))] : [];
        }
        return null;
      };
      const d = blankData("2099-01-01", 3); d.days[0].points.push({ kind: "stop", name: "SMOKE-STOP", zh: "测试", ll: [104.06, 30.66] });
      ALL.trips = [{ id: "smoke-sh", name: "SMOKE-SHARE", start: "2099-01-01", city: "chengdu", data: d }]; ALL.active = "smoke-sh"; setActiveData(d);
      localStorage.removeItem(acctKey("cd-rsv-v1"));
      rsvSave([
        { id: "sh-h1", type: "hotel", status: "ok", title: "SMOKE-HOTEL", nameZh: "测试酒店", code: "HTL-999", address: "88 Chunxi Rd", phone: "+86 28 8888", date: "2099-01-01", endDate: "2099-01-03" },
        { id: "sh-f1", type: "flight", status: "ok", no: "XX999", from: "BKK", to: "TFU", code: "PNR-888", date: "2099-01-01", time: "08:00", endTime: "12:00" },
        { id: "sh-c1", type: "transfer", status: "ok", title: "TFU Shuttle", pickup: "TFU T2", dropoff: "SMOKE-HOTEL", date: "2099-01-01", time: "13:00" }
      ]);
      const cv = document.createElement("canvas"); cv.width = cv.height = 4; const ctx2 = cv.getContext("2d"); ctx2.fillStyle = "#c2410c"; ctx2.fillRect(0, 0, 4, 4);
      const jpg = cv.toDataURL("image/jpeg", 0.5); window.__smokeJpg = jpg;
      INSCORE.setRec("smoke-sh", { company: "SmokeIns", plan: "Gold", policy: "POL-777", phone: "+66 2 111 2222", start: "2099-01-01", end: "2099-01-03", note: "SOS" });
      INSCORE.setPhoto("smoke-sh", jpg);
      if (typeof insOnChange === "function") insOnChange("smoke-sh");
      save(); renderTrips(); show("trips");
    });
    await page.click('[data-st="invite"][data-id="smoke-sh"]'); await page.waitForTimeout(200);
    const invAll = await page.evaluate(() => { const boxes = [...document.querySelectorAll('#dlg input[data-cat]')]; return { n: boxes.length, checked: boxes.every(b => b.checked) }; });
    if (invAll.n !== 5 || !invAll.checked) errors.push("แชร์ทริป: หน้าชวนเพื่อนต้องติ๊กครบ 5 หมวดเป็นค่าเริ่มต้น: " + JSON.stringify(invAll));
    await page.screenshot({ path: path.join(outDir, `share-${scheme}.png`) });
    await page.click("#st-mk"); await page.waitForSelector("#st-lnk", { timeout: 5000 }); const link = await page.inputValue("#st-lnk"); await page.click("#st-done");
    if (!/#join=/.test(link)) errors.push("แชร์ทริป: ลิงก์เชิญผิดรูป");
    const join = await page.evaluate(async lk => {
      const own = ALL.trips, o = {}, jpg = window.__smokeJpg; ACCT = { id: "friend", name: "เพื่อนทดสอบ" }; ALL.trips = [];
      const t = await stJoin(stCodeFromHash(lk.slice(lk.indexOf("#")))); ALL.active = t.id; setActiveData(t.data); cur = 0;
      o.name = t.name; o.role = t.shared.role; o.stop = JSON.stringify(t.data).includes("SMOKE-STOP");
      show("days"); renderAll();
      o.hoMini = [...document.querySelectorAll("#v-days .ho-mini")].some(x => x.textContent.includes("HTL-999"));
      const hoBtn = [...document.querySelectorAll("#v-days .stop")].find(el => el.querySelector(".ho-mini"))?.querySelector("[data-opencard]");
      if (hoBtn) hoBtn.click();
      const daysTxt = document.querySelector("#v-days").innerText;
      o.hoExpanded = daysTxt.includes("HTL-999") && daysTxt.includes("88 Chunxi Rd") && !!document.querySelector('#v-days [data-copy="HTL-999"]');
      show("notes"); renderNotes();
      const notesTxt = document.querySelector("#v-notes").innerText;
      o.staySum = notesTxt.includes("ที่พัก & ใบจองของทริป") && notesTxt.includes("HTL-999");
      show("rsv"); renderRsv();
      const rsvTxt = document.querySelector("#v-rsv").innerText;
      o.rsvHas = rsvTxt.includes("HTL-999") && rsvTxt.includes("PNR-888") && !!document.querySelector('#v-rsv [data-copy="HTL-999"]');
      o.insOk = INSCORE.getRec(t.id).policy === "POL-777" && INSCORE.getPhoto(t.id) === jpg;
      // เพื่อน (editor) แก้เลขใบจอง + เพิ่มสถานที่ → เจ้าของต้องเห็นทั้งคู่
      rsvSave(rsvLoad().map(r => r.id === "sh-h1" ? Object.assign({}, r, { code: "HTL-999-ED" }) : r));
      t.data.days[1].points.push({ kind: "stop", name: "FRIEND-ADDED", zh: "朋友", ll: [104.07, 30.65] });
      t.shared.localAt = Date.now(); await stSyncTrip(t); o.ferr = t.shared.err || "";
      // เจ้าของซิงก์รับของที่เพื่อนแก้
      ACCT = { id: "owner", name: "เจ้าของทดสอบ" }; ALL.trips = own; ALL.active = "smoke-sh"; setActiveData(own[0].data); await stSyncTrip(own[0]); o.oerr = own[0].shared.err || "";
      o.seen = JSON.stringify(own[0].data).includes("FRIEND-ADDED") && rsvLoad().some(r => r.code === "HTL-999-ED");
      // ตรวจสิทธิ์ viewer: เห็นครบ แต่แก้ไขไม่ได้ + stMerge needPush=false
      const vw = Object.assign({}, own[0], { id: "smoke-vw", data: JSON.parse(JSON.stringify(own[0].data)), shared: Object.assign({}, own[0].shared, { role: "viewer" }) });
      ALL.trips.push(vw); ALL.active = "smoke-vw"; setActiveData(vw.data); cur = 0; rsvApplyTrip(vw); insApplyTrip(vw);
      o.roFlag = stReadOnly() && rsvRO();
      show("rsv"); renderRsv();
      o.vwRsv = !document.querySelector("#v-rsv #rv-add") && !document.querySelector("#v-rsv [data-rv-edit]") && !document.querySelector("#v-rsv [data-rv-del]") && document.querySelector("#v-rsv").innerText.includes("HTL-999-ED");
      show("notes"); renderNotes();
      o.vwNotes = !![...document.querySelectorAll("#v-notes [data-chk]")].every(x => x.disabled) && !document.querySelector("#v-notes #sh-add") && !document.querySelector("#v-notes #bk-add") && !document.querySelector("#v-notes #e-add") && !document.querySelector("#v-notes #bk-rst");
      show("days"); renderAll();
      o.vwNoAdd = !document.querySelector("#v-days [data-ho-add]") && !document.querySelector("#v-days #b-edit");
      rsvForm("sh-h1"); o.vwRefuse = !document.getElementById("rv-form");
      const mg = stMerge(stPayload(own[0]), stPayload(vw), stPayload(own[0]), { role: "viewer", localAt: 9, remoteAt: 1 });
      o.vwNoPush = mg.needPush === false && JSON.stringify(mg.merged).includes("HTL-999-ED") && JSON.stringify(mg.merged).includes("POL-777");
      o.sentOk = window.__db.sent.includes("HTL-999-ED") && window.__db.sent.includes("POL-777") && window.__db.sent.includes("PNR-888");
      // ตรวจคำแปล EN ของข้อความ v171
      const v171Thai = [
        "ที่พัก ใบจอง และเลขใบจอง (รวมเที่ยวบิน รถรับส่ง ตั๋ว เอกสาร)",
        "ประกันการเดินทาง (เลขกรมธรรม์ เบอร์ฉุกเฉิน รูปบัตร)",
        "โน้ตและเช็กลิสต์", "เบอร์ฉุกเฉินส่วนตัว",
        "ข้อมูลที่แชร์ในทริปนี้ (ค่าเริ่มต้น: แชร์ทั้งหมด)",
        "เพื่อนที่เข้าร่วมด้วยลิงก์นี้จะเห็นข้อมูลทุกหมวดที่ติ๊กไว้ (รวมที่พัก เลขใบจอง ที่อยู่ เบอร์โทร และประกัน) · สิทธิ์ \"แก้ไขได้\" ช่วยเพิ่มหรือแก้ไขได้ทั้งสองฝั่ง · ส่งลิงก์ให้เฉพาะคนที่ไว้ใจ",
        "ให้เพื่อนเห็นชื่อเล่น เลขเที่ยวบิน และที่นั่งของฉัน",
        "คัดลอกรหัสจอง", "ทริปนี้ดูอย่างเดียว แก้ไขไม่ได้", "ทริปนี้ดูอย่างเดียว",
        "1 คืน", "2 คืน", "🗣️ โชว์คนขับตัวใหญ่", "➕ ใส่เลขใบจอง", "เลขใบจอง",
        "คัดลอกเลขใบจอง", "ยังไม่ใส่เลขใบจอง", "🗓️ เข้าพัก", "ยกเลิกฟรีถึง", "ของใคร",
        "📋 คัดลอกใบจอง", "🗣️ โชว์ตัวใหญ่", "รายละเอียด", "ยังไม่มีข้อมูลที่พักของทริปนี้",
        "➕ เพิ่มที่พัก / สแกนใบจอง", "🏨 ที่พัก & ใบจองของทริป",
        "👀 ทริปร่วมนี้เป็นสิทธิ์ดูอย่างเดียว · ดูและคัดลอกข้อมูลได้ครบทุกส่วน",
        "กรุณาพาไปที่นี่",
        "เก็บในแท็บ \"การจอง\" ด้วย (ซิงก์บัญชี/ทริปร่วมตามหมวดที่เปิดแชร์ · ไม่ติ๊ก = ไม่เก็บรหัสจอง)",
        "ตรวจและแก้รายละเอียดก่อนกดบันทึก · รายการจองซิงก์บัญชี/ทริปร่วมตามหมวดที่เปิดแชร์ ส่วนวันเวลาจะลงแผนรายวันให้"
      ];
      o.enMiss = typeof LT === "object" && LT.tr ? v171Thai.filter(s => /[ก-๙]/.test(LT.tr(s))) : ["no-LT"];
      return o;
    }, link);
    if (join.name !== "SMOKE-SHARE" || join.role !== "editor" || !join.stop || !join.hoMini || !join.hoExpanded || !join.staySum || !join.rsvHas || !join.insOk || !join.seen || !join.roFlag || !join.vwRsv || !join.vwNotes || !join.vwNoAdd || !join.vwRefuse || !join.vwNoPush || !join.sentOk || join.ferr || join.oerr || (join.enMiss && join.enMiss.length)) errors.push("แชร์ทริป v171 ไม่ครบวงจร: " + JSON.stringify(join));
    await page.evaluate(() => { const k = window.__keep; ACCT = k.ACCT; sb = k.sb; acctToken = k.acctToken; ALL.trips = k.trips; ALL.active = k.active; setActiveData(activeTrip().data); OPEN_CARDS.clear(); const d = document.getElementById("dlg"); if (d.open) d.close(); show("days"); renderAll(); });
  } catch (e) { errors.push("แชร์ทริป: " + e.message.slice(0, 600)); }
  // v144: สถานการณ์ใช้งานจริง (ข้อมูลเก่า แก้ซ้ำ เลื่อนวัน สองเครื่อง)
  await page.evaluate(setup);
  for (const [name, fn] of cases) { let r; try { r = await page.evaluate(fn); } catch (e) { r = "ERR " + e.message.slice(0, 300); } if (r !== true) errors.push(name + ": " + JSON.stringify(r)); }
  for (const w of warnings) console.log(`  ::warning::[${scheme}] console: ${w}`);
  for (const e of errors) console.log(`  ::error::[${scheme}] ${e}`);
  crashes += errors.length;
  await ctx.close();
}
await browser.close();
server.close();
if (crashes) { console.error(`พบ ${crashes} error`); process.exit(1); }
console.log("เปิดแอปได้ ไม่มี error ที่ทำให้สคริปต์พัง");
