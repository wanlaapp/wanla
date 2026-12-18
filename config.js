/* ตั้งค่าระบบบัญชีออนไลน์ (Supabase) — เว้นว่างไว้ = แอปทำงานแบบผู้เยี่ยมชม ข้อมูลอยู่ในเครื่องอย่างเดียว
   วิธีเปิด: ดู supabase/README.md แล้วใส่ Project URL กับ anon key (ค่า anon เป็นคีย์สาธารณะ ใส่ในแอปได้ ไม่ใช่ความลับ)
   ห้ามใส่ service_role key ที่นี่เด็ดขาด */
window.WANLA_CFG = {
  supabaseUrl: "https://fosyqwfzhyuigbxkpsaw.supabase.co",       // เช่น "https://xxxxxxxx.supabase.co"
  supabaseAnonKey: "sb_publishable_V9P0zcupGO3_MuczxZTQDg_-uGEofWg",   // anon / publishable key
  trendingUrl: "https://wanlaapp.github.io/wanla/data/trending.json",   // ที่เที่ยวตามเทรนด์ (OTA) — ในแอปมือถือดึงจากเว็บนี้
  japanOn: false,         // ญี่ปุ่น: false = ซ่อนจากทริปใหม่/ที่เที่ยว/ค้นหา/ตั๋ว (ข้อมูลยังอยู่ · ทริปญี่ปุ่นเดิมยังเปิดได้) · true = เปิดกลับ
  paywall: true,          // รถไฟฟ้า + พูดจีน เป็นฟีเจอร์สมาชิก (ใส่ false = ใช้ฟรีทั้งหมด)
  sharedTripsOn: false,   // ทดลอง v116: ทริปเดียวหลายบัญชี (ต้องรัน supabase/shared-trips.sql ก่อน)
  communityOn: true,      // ทดลองเฉพาะ branch feat/quest-2d: แท็บ "ชุมชน" + โพสต์เช็กอินลุยเมือง 2D (ต้องรัน supabase/community.sql และ supabase/quest-checkins.sql ก่อน · ยังไม่รัน = แอปแจ้งว่ายังไม่พร้อม ไม่พัง) · บน main ต้องเป็น false
  oauth: []              // เปิดปุ่มเมื่อตั้งค่าที่ Supabase แล้ว: "google", "apple" (ใช้ได้บนเว็บ; ในแอปมือถือยังไม่รองรับ)
};
