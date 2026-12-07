-- Wanla AI: นับจำนวนครั้งที่สมาชิกส่งงานให้ AI ต่อบัญชี (ใช้ร่วมกับ clip-jobs.sql)
-- วิธีใช้: Supabase Dashboard > SQL Editor > วางทั้งไฟล์แล้วกด Run (รันซ้ำได้) แล้วค่อยรัน clip-jobs.sql
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Bangkok')::date,
  kind text not null,
  n int not null default 0,
  primary key (user_id, day, kind)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;   -- อ่าน/เขียนผ่านฟังก์ชันใน clip-jobs.sql เท่านั้น

-- ฟังก์ชันเดิมของเวอร์ชันที่ใช้ Claude API (เลิกใช้แล้ว) ลบทิ้งถ้ามี
drop function if exists public.ai_take(text, int, int);
drop function if exists public.ai_refund(text);
