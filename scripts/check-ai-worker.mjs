/* ตรวจความปลอดภัย ai-worker (supabase/functions/ai-worker) ด้วย fetch จำลอง ไม่ต่อเน็ต · ต้องใช้ Node 24 (อ่าน .ts ได้) */
import { handleRequest, processJob, isAllowedOrigin, isSafeJobPath, normalizeResult } from "../supabase/functions/ai-worker/index.ts";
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
console.log(bad ? `${bad} ล้มเหลว` : "ai-worker ผ่านทุกข้อ"); process.exit(bad ? 1 : 0);
