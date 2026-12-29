# เปิดระบบบัญชีออนไลน์ (Supabase)

ผู้ใช้ต้องทำเองในบัญชีของตัวเอง (สร้างโปรเจกต์ ตั้งค่าล็อกอิน) แล้วนำ 2 ค่ามาใส่ใน `config.js`

1. สมัคร https://supabase.com แล้วสร้างโปรเจกต์ (แนะนำภูมิภาค Singapore)
2. SQL Editor > วางไฟล์ `schema.sql` > Run
3. Project Settings > API: คัดลอก **Project URL** กับ **anon public key** ใส่ `supabaseUrl` และ `supabaseAnonKey` ใน `config.js` (ห้ามใช้ service_role key)
4. Authentication > URL Configuration: ตั้ง Site URL เป็น `https://wanlaapp.github.io/wanla/` (ลิงก์ในอีเมลยืนยันจะกลับมาที่แอป)
5. Authentication > Providers: เปิด Email (เปิด "Confirm email" ไว้ได้)
6. (ภายหลัง) Google: ตั้ง OAuth client ที่ Google Cloud แล้วใส่ใน Providers > Google · Apple: ต้องมีบัญชี Apple Developer แล้วตั้ง Sign in with Apple ใน Providers > Apple จากนั้นใส่ `oauth: ["google","apple"]` ใน `config.js` (ใช้ได้บนเว็บก่อน แอปมือถือต้องเพิ่ม deep link อีกขั้น)
7. ก่อนขายจริง: ย้ายไปแพ็กเกจ Pro, ตั้ง SMTP ของตัวเอง (อีเมลยืนยันของ Supabase มีโควตาจำกัด), เปิดการสำรองข้อมูล

## เปิดใช้ AI อ่านรีวิว/คลิป/รูป (Google Gemini Free Tier ผ่าน Supabase Edge Function)

สมาชิกส่งข้อความ/รูป/คลิปเข้าคิวบน Supabase (`clip_jobs`) แล้วแอปสะกิด Edge Function (`supabase/functions/ai-worker`) ให้ประมวลผลผ่าน **Google Gemini API** (ค่าเริ่มต้น `gemini-3.1-flash-lite` พร้อม fallback `gemini-3.5-flash-lite`) คลิป รูป และข้อความต้นฉบับจะถูกพยายามลบทันทีหลังอ่าน (best-effort ทั้งใน Supabase Storage และ Gemini Files API) · ไม่ต้องเปิดคอมทิ้งไว้

1. SQL Editor > วางไฟล์ `ai.sql` > Run
2. SQL Editor > วางไฟล์ `clip-jobs.sql` > Run (สร้าง bucket `clips` / `photos`, ตาราง `clip_jobs`, ฟังก์ชัน `clip_submit` / `text_submit` / `photo_submit` / `amap_take` พร้อมล็อกกันแข่งโควตา)
3. ขอ API Key ฟรีที่ https://aistudio.google.com/apikey (ไม่ต้องผูกบัตรเครดิต)
4. ตั้ง secret และ deploy Edge Function (ห้ามใส่คีย์ลงในโค้ดแอปเด็ดขาด):
   ```bash
   supabase secrets set GEMINI_API_KEY="YOUR_KEY_HERE"
   # (ตัวเลือก) เปลี่ยนรุ่นโมเดลได้:
   # supabase secrets set GEMINI_MODEL="gemini-3.1-flash-lite" GEMINI_FALLBACK_MODEL="gemini-3.5-flash-lite"
   supabase functions deploy ai-worker
   ```
   *(Edge Function ต้องมี `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, และ `SUPABASE_ANON_KEY`)*
5. ลองในแอป: เข้าสู่ระบบ > แท็บทริป > ✨ AI & สมาชิก > วางข้อความแล้วกด "ให้ AI อ่านละเอียด" หรืออัปโหลดรูป/คลิป

โควตาต่อคน: คลิป 3/วัน 30/เดือน · ข้อความ 10/วัน 60/เดือน · เมนู 20/วัน 200/เดือน · ตั๋ว 10/วัน 30/เดือน · ป้าย 20/วัน 100/เดือน · อ่านลิงก์สั้น Amap 60/วัน 600/เดือน (และจำกัดอัตราในหน่วยความจำ 20 ครั้ง/นาที/บัญชี) · งานค้างได้ไม่เกิน 3 งาน
ช่วงทดสอบ: รัน `ai-quota-test.sql` = ปลดโควตาต่อวัน/เดือนชั่วคราวทุกบัญชี (**ห้ามเปิดค้างในระบบจริง**) · เปิดโควตากลับ = รัน `clip-jobs.sql` ซ้ำ (วิธีล้างยอดอยู่ในหัวไฟล์)
หมายเหตุด้านความเป็นส่วนตัว: ภายใต้ Google AI Free Tier Google อาจนำข้อมูลไปปรับปรุงผลิตภัณฑ์และผู้ตรวจสอบของ Google (human reviewers) อาจอ่านข้อมูลได้ หากเปิดใช้งานสาธารณะในวงกว้างและต้องการปิดการเก็บข้อมูลเทรน แนะนำอัปเกรดเป็น Paid Tier 1
"จัดแผนอัตโนมัติ" คำนวณในแอปเอง ไม่ต้องตั้งค่าเซิร์ฟเวอร์

## เปิดทริปร่วม (`config.js`: `sharedTripsOn: true`)

**ต้องรันก่อน merge เปิดให้ผู้ใช้จริง** ไม่อย่างนั้นปุ่มชวนเพื่อนจะขึ้นว่ายังไม่เปิดที่เซิร์ฟเวอร์

1. SQL Editor > วางไฟล์ `shared-trips.sql` > Run (รันซ้ำได้ ไม่ลบข้อมูล) สร้างตาราง `shared_trips`, `shared_trip_members`, `shared_trip_invites` พร้อม RLS และ trigger `st_guard_update`
2. ข้อมูลที่แชร์: แผนรายวัน ชื่อเล่น และสรุปเที่ยวบินของสมาชิก (เจ้าของ/ผู้แก้ไขเปิดเป็นค่าเริ่มต้น ปิดได้ใน 👥 สมาชิก) · ค่าใช้จ่าย/โน้ตเฉพาะเมื่อเจ้าของเปิด · ไม่ส่งรหัสจอง เบอร์โทร ราคา หรือรายการในแท็บการจอง


หมายเหตุ: สถานะสมาชิกตอนนี้ยังเป็นแบบทดลองในเครื่อง (ยังไม่มีระบบจ่ายเงินจริง) เซิร์ฟเวอร์จึงจำกัดด้วยการล็อกอิน + โควตาต่อบัญชี เมื่อมีระบบจ่ายเงินผ่าน App Store/Google Play ค่อยเพิ่มการตรวจสมาชิกที่เซิร์ฟเวอร์
ต้นทุนโดยประมาณ (ตรวจราคาล่าสุดที่ supabase.com/pricing): ฟรี = ผู้ใช้ 50,000 MAU, ฐานข้อมูล 500 MB, โปรเจกต์ถูกพักหากไม่มีการใช้งาน 1 สัปดาห์ · Pro = $25/เดือน
## เปิดโพสต์เช็กอินขึ้นคอมมูนิตี้ (City Quest 2D)

ทดลองอยู่บนสาขา `feat/quest-2d` เท่านั้น (`communityOn: true` ใน `config.js`; ห้ามเปิดบน main จนกว่าจะทดสอบกับ Supabase จริง) ถ้ายังไม่รัน SQL แอปจะบอกว่า "คอมมูนิตี้ยังไม่พร้อม" และเก็บฉบับร่างไว้ในเครื่อง ไม่พัง

1. SQL Editor > วางไฟล์ `quest-checkins.sql` > Run (รันซ้ำได้ ไม่ลบข้อมูล) สร้างตาราง `quest_checkins`, วิว `quest_feed`, ที่เก็บรูป `quest-checkins` และ RLS: ทุกคนอ่านฟีดได้, เขียน/ลบได้เฉพาะเจ้าของโพสต์
2. ไม่เก็บอีเมล ชื่อ หรือพิกัด GPS; เวลาที่โพสต์ซ่อนเป็นเที่ยงคืนตามค่าเริ่มต้น; จำกัด 30 โพสต์/วัน/คน; รูป JPEG ไม่เกิน 300 KB
3. ลองในแอป: เข้าสู่ระบบ > City Quest 2D > เช็กอิน > ✉️ โพสต์ > บันทึก > ☁️ โพสต์ขึ้นคอมมูนิตี้ > แท็บ "คอมมูนิตี้"
4. ซ่อนโพสต์ที่ไม่เหมาะสม (ผู้ดูแล): `update public.quest_checkins set hidden = true where id = '<id>';`

## เปิดหมุดกลาง (v164: คนแรกปักที่ใหม่ครั้งเดียว คนถัดไปได้หมุดเลย)

ยังไม่รัน = แอปข้ามฟีเจอร์นี้เอง · ปิดในแอปได้ที่ `placePinsOn: false` ใน `config.js`

1. SQL Editor > วางไฟล์ `place-pins.sql` > Run (รันซ้ำได้ ไม่ลบข้อมูล) สร้างตาราง `place_pins`, `place_pin_flags`, `place_pin_usage` และฟังก์ชัน `pp_find` / `pp_put` / `pp_drop` / `pp_flag`
2. เก็บแค่เมือง ชื่อท้องถิ่น พิกัด และรหัสบัญชีไว้นับคน · ไม่มีใครอ่านตารางตรงๆ ได้ แอปได้เฉพาะพิกัดกับจำนวนคน
3. จำกัด ปัก+แจ้งผิดรวม 200 ครั้ง/วัน/คน · ลบบัญชี = หมุดหายตาม
4. ลบหมุดที่ผิด (ผู้ดูแล): `delete from public.place_pins where city = 'chengdu' and key = '<ชื่อ>';`
