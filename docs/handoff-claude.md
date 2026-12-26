# โน้ตส่งต่อถึง Claude Code (Antigravity · 26 ธ.ค. 2026)

สาขา: `feat/photo-booking-transit` (ฐาน `86efceb`, แตกจาก `origin/data/poi-th` @ `f60e2a6`)  
พรีวิว Cloud Run ล่าสุด: https://wanla-preview-7roqcdrxyq-as.a.run.app (`cd-trip-v141`, revision `wanla-preview-00009-dfg`)  
**กติกาสำคัญ:** ห้าม merge/push เข้า `main` จนกว่าเจ้าของจะตอบว่า **"ใช่"**

---

## บั๊ก 4 ข้อจากผลลองบน iPhone จริง (26 ธ.ค. 2026)

### 1. ลบทริปไม่ได้ (Reproduce ยืนยันแล้วบน Playwright)
- **อาการ:** กดลบทริปแล้วทริปไม่หายไป (และผู้ใช้ต้องเข้าไปหาปุ่มลบในหน้า `✏️ แก้ไข`)
- **สาเหตุจริง:** `app.js:651-660` (`askYes`) เรียก `if (d.open) d.close(); res(v);` — ตามสเปก HTML `<dialog>`, `d.close()` คิว event `"close"` แบบ async แต่ `res(v)` resolve ทันทีใน microtask  
  เมื่อ `trips.js:122-123` (หรือ `trips.js:222`) เรียก `askYes` ต่อด้วย `rsvAskDrop(t.id)` (ซึ่งเรียก `askYes` รอบ 2 สำหรับทริปที่มีรายการจองอย่างน้อย 1 รายการ) รอบที่ 2 เปิด `d.showModal()` และผูก `onClose` ก่อนที่ event `"close"` ค้างจากรอบแรกจะยิง → พอ tick ถัดไป event `"close"` ค้างยิงโดน `onClose` ปิด dialog ทันทีและ resolve `false` → `dropTrip(t.id)` ไม่เคยทำงาน  
  *(เจอแบบเดียวกันที่ `trips.js:121` ซึ่งสั่ง `$("#dlg").close()` ก่อน `stDeleteTrip(t)` · เทียบคอมเมนต์เดิมที่ `trips.js:146`)*
- **UX เสริม:** `trips.js:93` การ์ดทริปมีแค่ปุ่ม `เปิดทริปนี้` / `✏️ แก้ไข` / `ทำสำเนา` (ปุ่ม `ลบทริปนี้` ซ่อนอยู่ใน `✏️ แก้ไข`) พิจารณาทำให้หาปุ่มลบง่ายขึ้นด้วย
- **แนวทางแก้:**
  - แก้ `askYes` ใน `app.js:651-660` ให้กัน stale `close` event (เช่น ตรวจ `if (!d.open) fin(false)` ใน `onClose` และ/หรือไม่ปิด-เปิดซ้ำเมื่อเปลี่ยนคำถามติดกัน)
  - เอา `$("#dlg").close()` หน้า `stDeleteTrip(t)` ที่ `trips.js:121` ออก (หรือรวมคำเตือนรายการจองไว้ใน `askYes` เดียว)
  - เพิ่มเทสต์ regression ลบทริปที่มีรายการจองอย่างน้อย 1 รายการใน `scripts/check-ui.mjs` / `smoke`

### 2. AI การจอง ส่ง 4 รูป อ่านแค่ 2 รูป
- **อาการ:** เลือกส่ง 4 รูปพร้อมกันในหน้าการจอง แต่อ่านออกมาได้แค่ 2 รูป
- **สาเหตุจริง:** `supabase/clip-jobs.sql:90-91` (`_ai_job_take`) จำกัดงานค้าง (`queued`/`processing`) สูงสุด **3 งานพร้อมกัน (`>= 3` → `too_many_pending`)**  
  แต่ `rsv-ai.js:168-174` (`rvaiStart`) และ `members.js:491-496` (`aiqReadTicketPhotos`) วนอัปโหลดทั้ง 4 รูปติดกันก่อนรอผล → รูปที่ 4 ชน `too_many_pending` เสมอ และถ้ามีงานเก่าค้างในคิวอยู่แล้ว 1 งาน (เช่น รูปที่พักที่เพิ่งหมุนค้าง) รูปที่ 3–4 จะโดนปฏิเสธทันที เหลือแค่ 2 รูป แถม `rsv-ai.js:173` กลืน error เงียบไม่แจ้งผู้ใช้
- **แนวทางแก้:**
  - เปลี่ยนทั้ง `rvaiStart` (`rsv-ai.js`) และ `aiqReadTicketPhotos` (`members.js`) ให้ส่งทีละ 1–2 รูป (รอให้เสร็จก่อนส่งรูปถัดไป) เพื่อไม่ชนเพดาน pending 3 งานแม้มีงานเก่าค้าง
  - แสดงสรุปชัดเจนถ้ามีรูปไม่สำเร็จ (เช่น `อ่านได้ 2/4 รูป · ไม่สำเร็จ 2 รูป (...)`) แทนการกลืนเงียบ
  - หากจะขยายเพดาน pending ใน `supabase/clip-jobs.sql:90` ให้ระบุโน้ตให้เจ้าของรัน SQL เอง

### 3. อ่านตั๋วไม่อ่านขาต่อเครื่อง
- **อาการ:** ส่งรูปตั๋วที่มีต่อเครื่อง แล้วยังแตกขาต่อเครื่องไม่ครบ
- **สาเหตุฝั่ง Server:** `ai-worker` ที่ deploy อยู่บน Supabase ตอนนี้ยังเป็นรุ่น PR #1 เดิม (ไม่มี `legs[]` ใน `TICKET_RESULT_SCHEMA` และ `PROMPT_TICKET` ยังไม่สั่งแตกขาต่อเครื่อง) · โค้ดใหม่ที่มี `legs[]` อยู่ใน `supabase/functions/ai-worker/index.ts` บนสาขานี้แล้ว รอเจ้าของรัน `supabase functions deploy ai-worker`
- **สาเหตุฝั่ง Client:**
  - `members.js:444` ใช้ `_aiqCleanAp(x.from).slice(0, 3).toUpperCase()` — ถ้า Gemini คืนชื่อสนามบินยาว เช่น `"Bangkok (BKK)"`, `"Suvarnabhumi BKK"`, `"成都天府"` จะตัด 3 ตัวแรก (`BAN` / `SUV`) แล้วหลุด regex `/^[A-Z]{3}$/` กลายเป็นค่าว่าง → ให้ดึงรหัส IATA 3 ตัวเทียบ `AIRPORTS` และ fallback `AP_ALIAS` (จาก `flights.js`)
  - ถ้า Gemini รุ่นเก่าหรือรูปต่อเครื่องคืนหลายไฟลต์ใน `number` เดียว (เช่น `"CZ3082 / CZ3403"`) หรือ `from`/`to` แบบ `"BKK-CAN-CTU"` บรรทัด `members.js:443` ตัดทิ้งที่ 10 ตัวอักษร และ fallback `parseTicket` (`members.js:455-457`, `rsv-ai.js:58-65`) อ่านแค่ `note_th`/`note_en` ไม่ได้รวม `number`, `from`, `to`, `place_zh`
  - `wizard.js:119-123` ไม่ได้เช็ก `res.errors` ก่อนขึ้น `"ไม่พบเที่ยวบินในรูป"`
- **แนวทางแก้:** แก้ parser ทั้ง `aiqExtractFlights` (`members.js:439-465`) และ `rvaiMapAll` (`rsv-ai.js:49-68`) ให้สกัด IATA/หลายขาได้ครบ และเช็ก `res.errors` ใน `wizard.js:119-123`

### 4. อ่านรูปจองที่พักหมุนนาน แล้วขึ้น `"ไม่พบข้อมูลที่พักในรูปนี้"`
- **อาการ (ภาพหน้าจอจาก iPhone):** Wizard ขั้นที่ 2 ค้าง `Gemini กำลังอ่านรูป... (ราว 5–30 วินาที)` นาน แล้วจบด้วย `ไม่พบข้อมูลที่พักในรูปนี้ ลองถ่ายหน้าใบยืนยันที่เห็นชื่อโรงแรมและวันเช็กอิน`
- **สาเหตุที่หมุนนาน:**
  - `members.js:401` เรียก `aiqKick(jid, tok)` แบบ fire-and-forget ไม่เช็ก HTTP error (ถ้า Edge Function คืน 4xx/5xx/504 จะไม่รู้แล้ววน poll ยาวสุด ~81 วินาที)
  - `aiqRecoverStuck` (`members.js:380-384`) รอ 20 วินาทีสำหรับ `queued` และ 7 นาที (`420000ms`) สำหรับ `processing` ซึ่งนานเกินเวลา poll ของ dialog
- **สาเหตุที่ขึ้น `"ไม่พบข้อมูลที่พักในรูปนี้"`:**
  - `wizard.js:176-180` ไม่เช็ก `res.errors` เลย — ถ้าจริง ๆ เกิด `timeout` / `too_many_pending` / `failed` / `not_a_ticket` ก็ยังขึ้น `"ไม่พบข้อมูลที่พักในรูปนี้"` ปิดบังสาเหตุจริง
  - `wizard.js:176` กรองเฉพาะ `x.type === "hotel"` และ `ai-worker` รุ่นเดิมกำหนด `place_zh` เป็น local script ทำให้ใบจอง Agoda / Trip.com / Booking / Airbnb ภาษาไทยหรืออังกฤษบางรูปได้ `place_zh: ""` หรือ `type: "other"` → ถูกทิ้งทั้งหมด
- **แนวทางแก้:**
  - เช็ก `res.errors` ใน `wizard.js` ทั้ง flight (`119-123`) และ hotel (`176-180`) เพื่อแสดงสาเหตุจริง (หมดเวลา / งานค้างเต็ม / อ่านไม่สำเร็จ)
  - ให้ `aiqKick` คืนสถานะหรือตรวจ HTTP status เพื่อ retry/แจ้ง error ได้เร็วขึ้น
  - ปรับ `wizard.js` + `aiqExtractBookingItems` (`members.js:466-481`) ให้รับชื่อโรงแรมภาษาอังกฤษ/ไทย (fallback `number`/`note_th` และกรณี `other` ที่มีข้อมูลที่พัก เช่น `cin`/`cout`)
  - ปรับ `PROMPT_TICKET` ใน `supabase/functions/ai-worker/index.ts` ให้ระบุชัดว่า `place_zh` ใส่ชื่อโรงแรมตามที่เห็นในรูปได้ทุกภาษา (จีน/อังกฤษ/ไทย)

---

## เช็กลิสต์ก่อน push กลับ
- [ ] แก้เฉพาะไฟล์ที่เกี่ยวข้องกับ 4 ข้อนี้ และเพิ่มเทสต์ regression สำหรับทั้ง 4 ข้อ
- [ ] รัน `node scripts/verify.mjs` (รวม `check-ui.mjs`, `check-ai-worker.mjs`, `check-flight-sync.mjs`, `check-shared-trips.mjs`) และ `node scripts/build-www.mjs`
- [ ] ถ้าแก้ไฟล์ที่อยู่ใน `FILES` ของ `sw.js` ให้ bump `CACHE` เป็น `cd-trip-v142` ครั้งเดียวตอนจบ
- [ ] push ขึ้น `origin/feat/photo-booking-transit` เท่านั้น (ห้าม push/merge เข้า `main`)
- [ ] แจ้งเจ้าของเมื่อพร้อมให้รัน `supabase functions deploy ai-worker` (และโน้ต T5 เรื่อง Gemini Free vs Paid สำหรับข้อมูลส่วนตัวในตั๋ว/ใบจอง) รวมถึงแจ้งให้ Antigravity deploy พรีวิว Cloud Run ใหม่
