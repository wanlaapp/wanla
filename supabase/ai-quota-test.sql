-- ⚠️ ห้ามเปิดค้างในระบบจริง! (สำหรับช่วงทดสอบส่วนตัวเท่านั้น · ต้องรัน clip-jobs.sql ทับก่อนเปิดสาธารณะ)
-- Wanla AI: ปลดโควตาต่อวัน/ต่อเดือนชั่วคราว สำหรับช่วงทดสอบ (มีผลกับทุกบัญชีที่ล็อกอิน)
-- วิธีใช้: Supabase Dashboard > SQL Editor > วางทั้งไฟล์แล้วกด Run (ต้องรัน ai.sql และ clip-jobs.sql มาก่อน · รันซ้ำได้)
-- ยังนับจำนวนครั้งลง ai_usage ตามเดิม (ดูยอดใช้ได้) และยังคงเพดานงานค้าง 3 งานต่อคน
-- เปิดโควตากลับ (ก่อนปล่อยให้คนอื่นใช้): รัน clip-jobs.sql ทั้งไฟล์อีกครั้ง
--   ถ้าช่วงทดสอบใช้เกินโควตาไปแล้ว ให้ล้างยอดเดือนนี้ด้วย: delete from public.ai_usage where day >= date_trunc('month', now() at time zone 'Asia/Bangkok')::date;
create or replace function public._ai_job_take(p_kind text, p_day_limit int default null, p_month_limit int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  -- v170: ล็อกตามผู้ใช้กันคำขอพร้อมกันทะลุเพดานงานค้าง
  perform pg_advisory_xact_lock(hashtext('ai_job_take:' || uid::text));
  if (select q.day_limit from _ai_quota(p_kind) q) is null then raise exception 'bad kind'; end if;
  if (select count(*) from clip_jobs where user_id = uid and status in ('queued','processing')) >= 3 then
    raise exception 'too_many_pending' using errcode = 'P0001'; end if;
  insert into ai_usage (user_id, day, kind, n) values (uid, today, p_kind, 1)
    on conflict (user_id, day, kind) do update set n = ai_usage.n + 1;
  return uid;
end; $$;
revoke all on function public._ai_job_take(text, int, int) from public, anon, authenticated;
