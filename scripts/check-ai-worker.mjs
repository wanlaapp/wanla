/* ตรวจความปลอดภัย ai-worker (supabase/functions/ai-worker) ด้วย fetch จำลอง ไม่ต่อเน็ต · ต้องใช้ Node 24 (อ่าน .ts ได้) */
import { handleRequest, processJob, isAllowedOrigin, isSafeJobPath, normalizeResult, resolveAmapLink } from "../supabase/functions/ai-worker/index.ts";
let bad = 0; const ok = (n, v) => { if (!v) { bad++; console.log("FAIL " + n); } };
const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", J = "33333333-3333-4333-8333-333333333333";
const env = { supabaseUrl: "https://x.supabase.co", serviceRoleKey: "svc", anonKey: "anon", geminiApiKey: "g", geminiModel: "m", geminiFallbackModel: "m2" };
const log = []; let model429 = false;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s });
const ai = o => json({ candidates: [{ content: { parts: [{ text: JSON.stringify(o) }] } }] });
let owner = A, jobRow = null;
const mock = async (u, o = {}) => {
  const url = new Request(u, { method: "GET" }).url, m = o.method || "GET"; log.push(m + " " + url);
  if (url.includes("/auth/v1/user")) return o.headers.Authorization === "Bearer good" ? json({ id: A }) : json({}, 401);
  if (url.includes("/rest/v1/clip_jobs")) { if (m === "PATCH" && url.includes("status=eq.queued")) return json(owner === A && jobRow ? [jobRow] : []); return m === "GET" ? json([]) : new Response(null, { status: 204 }); }
  if (url.includes("/storage/v1/object/")) return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
  if (url.includes("generativelanguage")) { if (model429 && url.includes("/m:")) return json({}, 429); return ai({ is_menu: true, items: [{ zh: "面", th: "บะหมี่" }] }); }
  return json({}, 404);
};
const job = (path, kind = "menu") => ({ id: J, user_id: A, kind, path, body: null, status: "processing", started_at: "t" });
for (const p of [`${A}/../${B}/x.jpg`, `${A}/../../../../../rest/v1/clip_jobs`, `${A}/../../../../../auth/v1/admin/users/${B}`, `${B}/x.jpg`, `${A}/a/b.jpg`, `${A}/..`, `${A}/%2e%2e`, `${A}/x.jpg?a=1`, "", null])
  for (const kind of ["menu", "clip"]) {
    log.length = 0; await processJob(job(p, kind), env, mock);
    ok(`path อันตรายต้องไม่ถูกเรียก: ${p} (${kind})`, log.length === 1 && log[0].startsWith("PATCH https://x.supabase.co/rest/v1/clip_jobs?id=eq." + J));
  }
ok("path ปกติผ่าน", isSafeJobPath(`${A}/${J}.jpg`, A) && isSafeJobPath(`${A}/${J}.mp4`, A));
log.length = 0; await processJob(job(`${A}/${J}.jpg`), env, mock);
ok("งานปกติ: อ่านรูป, เรียก AI, ลบรูป", log.some(l => l.startsWith("GET") && l.endsWith(`photos/${A}/${J}.jpg`)) && log.some(l => l.includes("generativelanguage")) && log.some(l => l.startsWith("DELETE") && l.endsWith(`photos/${A}/${J}.jpg`)));
log.length = 0; model429 = true; await processJob(job(`${A}/${J}.jpg`), env, mock); model429 = false;
ok("429 แล้วสลับโมเดลสำรอง", log.some(l => l.includes("/m2:")));
for (const o of ["https://localhost", "capacitor://localhost", "https://wanlaapp.github.io", "https://wanla.app"]) ok("origin ที่ต้องได้: " + o, isAllowedOrigin(o));
for (const o of ["https://evil.com", "https://localhost.evil.com", "null", "*", "https://wanlaapp.github.io.evil.com"]) ok("origin ที่ต้องไม่ได้: " + o, !isAllowedOrigin(o));
const call = (tok, id) => handleRequest(new Request("https://f/ai-worker", { method: "POST", headers: tok ? { authorization: "Bearer " + tok } : {}, body: JSON.stringify({ job_id: id }) }), env, mock);
ok("ไม่ล็อกอิน = 401", (await call("", J)).status === 401); ok("โทเคนปลอม = 401", (await call("bad", J)).status === 401);
ok("job_id ผิดรูป = 400", (await call("good", "x")).status === 400);
owner = B; jobRow = job(`${B}/x.jpg`); ok("งานของคนอื่น = 404", (await call("good", J)).status === 404);
owner = A; jobRow = job(`${A}/${J}.jpg`); ok("งานตัวเอง = 202", (await call("good", J)).status === 202);
const ml = normalizeResult("ticket", {
  is_ticket: true, type: "flight", ref: "PNR999", airline: "CZ test@example.com",
  legs: [
    { number: "cz 9001", date: "2026-12-31", time: "15:05", end_time: "19:00", from: "bkk", to: "can", term_d: "t1" },
    { number: "cz 9002", date: "2026-12-31", time: "21:30", end_time: "00:10", from: "can", to: "ctu", seat: "12a" }
  ],
  note_th: "ต่อเครื่อง 2.5 ชม. passport: AB1234567"
});
ok("multi-leg flights normalized + top-level fallback + PII scrubbed",
  ml.result && ml.result.number === "CZ9001" && ml.result.from === "BKK" && ml.result.to === "CAN" &&
  Array.isArray(ml.result.legs) && ml.result.legs.length === 2 && ml.result.legs[1].to === "CTU" &&
  !String(ml.result.airline).includes("@") && !String(ml.result.note_th).includes("AB1234567"));
ok("transfer และ doc type ผ่าน", normalizeResult("ticket", { is_ticket: true, type: "transfer", place_zh: "Airport Car", date: "2026-12-31" }).result.type === "transfer" &&
  normalizeResult("ticket", { is_ticket: true, type: "doc", place_zh: "eSIM", ref: "ES123" }).result.type === "doc");
// v142: ชื่อสนามบินยาวไม่ถูกตัดจนรหัสหาย · ชื่อที่พักภาษาไทย/อังกฤษผ่าน · prompt สั่งชัด
const lg = normalizeResult("ticket", { is_ticket: true, type: "flight", legs: [{ number: "XX1", from: "Suvarnabhumi International Airport (BKK)", to: "CAN" }] });
ok("v142: ชื่อสนามบินยาวยังมีรหัส IATA", /\(BKK\)/.test(lg.result.legs[0].from));
ok("v142: ชื่อที่พักอังกฤษ/ไทยผ่าน", ["Test Garden Hotel", "โรงแรมทดสอบ"].every(n => normalizeResult("ticket", { is_ticket: true, type: "hotel", place_zh: n, date: "2027-01-01" }).result.place_zh === n));
const src = (await import("node:fs")).readFileSync(new URL("../supabase/functions/ai-worker/index.ts", import.meta.url), "utf8");
ok("v142: PROMPT_TICKET ให้ใส่ชื่อโรงแรมได้ทุกภาษา", /HOTEL RULE:[^"]*always type `hotel`[^"]*Chinese, English, or Thai/.test(src));
// v143: เวลาทุกขาถูกบังคับใน schema · ประกัน/รถ/วีซ่า/ชื่อโรงแรม 3 ภาษา · ข้อมูลส่วนตัวยังถูกตัด
ok("v143: schema บังคับ date/time/end_time ของทุกขา และ legs", /required: \["number", "date", "time", "end_date", "end_time", "from", "to"\]/.test(src) && /"seat", "ref", "legs", "name_en"/.test(src) && /layover rows/.test(src));
const T = o => normalizeResult("ticket", { is_ticket: true, ...o }).result;
const ins = T({ type: "insurance", place_zh: "Test Insurance", number: "Gold", ref: "TA-12345678901234", date: "2027-01-01", end_date: "2027-01-05", hotline: "+66 2 000 0000" });
ok("v143: ประกัน เลขกรมธรรม์ยาว + เบอร์ฉุกเฉินอยู่ครบ", ins.type === "insurance" && ins.ref === "TA-12345678901234" && ins.hotline === "+66 2 000 0000", ins);
ok("v143: เลขบัตรประชาชนไทยไม่หลุดเป็นเลขกรมธรรม์/เบอร์", T({ type: "insurance", place_zh: "X", ref: "1-1017-00230-70-8", hotline: "1101700230708" }).ref === "" && T({ type: "insurance", place_zh: "X", hotline: "1101700230708" }).hotline === "");
ok("v143: วีซ่าไม่เก็บเลข · รถรับส่งไม่เก็บเบอร์คนขับ", T({ type: "visa", place_zh: "China", ref: "V123456" }).ref === "" && T({ type: "car", place_zh: "Rent Co", hotline: "0812345678", car: "SUV 5 seats" }).hotline === "" && T({ type: "car", place_zh: "Rent Co", car: "SUV 5 seats" }).car === "SUV 5 seats");
const h3 = T({ type: "hotel", place_zh: "测试酒店", name_en: "Test Hotel", name_th: "โรงแรมทดสอบ", name_zh: "测试酒店", date: "2027-01-01" }); ok("v143: ชื่อโรงแรม 3 ภาษา", h3.name_en === "Test Hotel" && h3.name_th === "โรงแรมทดสอบ" && h3.name_zh === "测试酒店");
ok("v143: legs ของที่ไม่ใช่เที่ยวบินถูกทิ้ง", !T({ type: "train", number: "G1", legs: [{ number: "G1", from: "A", to: "B" }] }).legs);
// v164: ลิงก์แชร์ Amap -> พิกัด · ไม่ออกนอก amap.com · ต้องล็อกอิน · ใบ้ย่านจากคลิป
{
  const hops = {}, seen = [], f = async u => { seen.push(String(u)); const l = hops[String(u)]; return l ? new Response(null, { status: 302, headers: { location: l } }) : new Response("page", { status: 200 }); };
  hops["https://surl.amap.com/abCD12"] = "http://wb.amap.com/?p=B0TEST0001,30.654321,104.076543,%E6%B5%8B%E8%AF%95%E5%BA%97,%E6%B5%8B%E8%AF%95%E8%B7%AF1%E5%8F%B7&src=app_share";
  hops["https://surl.amap.com/twoHop"] = "https://surl.amap.com/abCD12"; hops["https://surl.amap.com/evil01"] = "https://evil.com/?p=B0,30.6,104.0,x"; hops["https://surl.amap.com/evil02"] = "https://amap.com.evil.com/?p=B0,30.6,104.0,x"; hops["https://surl.amap.com/local1"] = "http://127.0.0.1/?p=B0,30.6,104.0,x"; hops["https://surl.amap.com/port01"] = "https://wb.amap.com:8443/?p=B0,30.6,104.0,x"; hops["https://surl.amap.com/noPos1"] = "https://wb.amap.com/?p=B0TEST0001"; hops["https://surl.amap.com/loop01"] = "https://surl.amap.com/loop01"; hops["https://surl.amap.com/zero01"] = "https://wb.amap.com/?p=B0,,,x";
  const r = await resolveAmapLink("https://surl.amap.com/abCD12", f), r2 = await resolveAmapLink("https://surl.amap.com/twoHop", f);
  ok("amap: ลิงก์สั้น -> [ลองจิจูด, ละติจูด] ชื่อ ที่อยู่", r && r.ll.join() === "104.076543,30.654321" && r.name === "测试店" && r.addr === "测试路1号" && r2 && r2.ll.join() === r.ll.join());
  seen.length = 0; let none = true; for (const k of ["evil01", "evil02", "local1", "port01", "noPos1", "loop01", "zero01", "gone01"]) if (await resolveAmapLink("https://surl.amap.com/" + k, f)) none = false;
  ok("amap: ส่งต่อออกนอก amap.com / ไม่มีพิกัด / วนไม่จบ = ไม่รับ", none && seen.every(u => /^https:\/\/(surl|wb)\.amap\.com\//.test(u)) && seen.length <= 14);
  seen.length = 0; for (const u of ["https://evil.com/abCD12", "http://169.254.169.254/latest", "https://surl.amap.com@evil.com/abCD", "https://surl.amap.com:81/abCD12", "https://surl.amap.com/../x?u=1", "file:///etc/passwd", ""]) await resolveAmapLink(u, f);
  ok("amap: ที่อยู่อื่นไม่ถูกเรียกเลย", seen.length === 0);
  const m2 = async (u, o) => String(u).includes("/auth/v1/user") ? mock(u, o) : f(u), ask = (tok, amap) => handleRequest(new Request("https://f/ai-worker", { method: "POST", headers: tok ? { authorization: "Bearer " + tok } : {}, body: JSON.stringify({ amap }) }), env, m2);
  const g = await ask("good", "https://surl.amap.com/abCD12"); ok("amap: ล็อกอินแล้วได้พิกัด", g.status === 200 && (await g.json()).ll.join() === "104.076543,30.654321");
  seen.length = 0; ok("amap: ไม่ล็อกอิน = 401 และไม่เปิดลิงก์", (await ask("", "https://surl.amap.com/abCD12")).status === 401 && seen.length === 0); ok("amap: อ่านไม่ได้ = 422", (await ask("good", "https://surl.amap.com/noPos1")).status === 422);
  const pl = normalizeResult("clip", { city: "chengdu", places: [{ zh: "测试店", en: "", tag: "eat", known: "", sure: true, as: "", near: "测试广场".repeat(30) }, { zh: "乙店", tag: "eat" }] }).result.places;
  const bus = normalizeResult("ticket", { is_ticket: true, type: "bus", from: "ทางออก B สถานีทดสอบ", from_zh: "测试地铁站B口", to: "X", to_zh: "测试山", date: "2099-01-01" }).result, htl = normalizeResult("ticket", { is_ticket: true, type: "hotel", place_zh: "H", from_zh: "x", date: "2099-01-01" }).result;
  ok("v164: ชื่อจีนของจุดขึ้นรถส่งต่อเฉพาะใบรถ · prompt สั่งเลือกจุดที่จอง", bus.from_zh === "测试地铁站B口" && bus.to_zh === "测试山" && htl.from_zh === "" && /PICK-UP POINT RULE/.test(src));
  ok("v164: near ถูกส่งต่อและตัดความยาว ไม่มี = ว่าง", pl[0].near.length === 60 && pl[1].near === "");
}
console.log(bad ? `${bad} ล้มเหลว` : "ai-worker ผ่านทุกข้อ"); process.exit(bad ? 1 : 0);
