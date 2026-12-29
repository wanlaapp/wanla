-- Wanla: คิว AI ของสมาชิก (ประมวลผลผ่าน Supabase Edge Function `ai-worker` + Google Gemini API)
--   kind 'clip' = สมาชิกอัปคลิป → อ่านเสียง+ภาพ → รายชื่อสถานที่ → พยายามลบคลิปหลังอ่านเสร็จ
--   kind 'text' = สมาชิกวางข้อความรีวิว → ดึงชื่อสถานที่ → ลบข้อความทิ้ง (body = null)
--   kind 'menu' / 'ticket' / 'sign' = สมาชิกถ่ายรูปเมนู / ตั๋ว-ใบจอง / ป้าย → อ่านแปล → พยายามลบรูปหลังอ่านเสร็จ
-- วิธีใช้: Supabase Dashboard > SQL Editor > วางทั้งไฟล์แล้วกด Run (รันซ้ำได้) · ต้องรัน ai.sql มาก่อน
-- ตัวประมวลผล: supabase/functions/ai-worker/index.ts (ใช้ service_role key และ GEMINI_API_KEY ใน Supabase Secrets)

-- 1) ที่เก็บคลิปชั่วคราว (private) จำกัด 50MB/ไฟล์ เฉพาะวิดีโอ
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clips', 'clips', false, 52428800, array['video/mp4','video/quicktime','video/webm'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- สมาชิกอัปโหลด/ลบได้เฉพาะโฟลเดอร์ของตัวเอง: clips/<user_id>/<ไฟล์>
drop policy if exists "clips own insert" on storage.objects;
drop policy if exists "clips own delete" on storage.objects;
create policy "clips own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'clips' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "clips own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'clips' and (storage.foldername(name))[1] = auth.uid()::text);

-- 1b) ที่เก็บรูปชั่วคราว (private) จำกัด 5MB เฉพาะ JPEG (แอปย่อเหลือ ≤1600px และตัด EXIF/GPS ก่อนอัป)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "photos own insert" on storage.objects;
drop policy if exists "photos own delete" on storage.objects;
create policy "photos own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 2) ตารางงาน
create table if not exists public.clip_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'clip',
  path text,                                  -- clip: <user_id>/<ชื่อไฟล์> ใน bucket clips
  body text,                                  -- text: ข้อความที่วาง (ล้างเป็น null เมื่อเสร็จ)
  status text not null default 'queued' check (status in ('queued','processing','done','error')),
  result jsonb,                               -- {"city","cityZh","places":[{zh,en,source,tag,known}]}
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
-- อัปเกรดตารางเวอร์ชันแรก (มีแต่ clip)
alter table public.clip_jobs add column if not exists kind text not null default 'clip';
alter table public.clip_jobs add column if not exists body text;
alter table public.clip_jobs alter column path drop not null;
alter table public.clip_jobs drop constraint if exists clip_jobs_kind_check;
alter table public.clip_jobs add constraint clip_jobs_kind_check
  check (kind in ('clip','text','menu','ticket','sign'));
alter table public.clip_jobs drop constraint if exists clip_jobs_payload_check;
alter table public.clip_jobs add constraint clip_jobs_payload_check check (
  (kind in ('clip','menu','ticket','sign') and path is not null)
  or (kind = 'text' and (body is not null or status in ('done','error'))));

create index if not exists clip_jobs_queue on public.clip_jobs (status, created_at);
alter table public.clip_jobs enable row level security;
revoke all on public.clip_jobs from anon, authenticated;
grant select, delete on public.clip_jobs to authenticated;
grant select, update on public.clip_jobs to service_role;      -- Edge Function (ai-worker) อ่าน/อัปเดตผลงาน
drop policy if exists "own select" on public.clip_jobs;
drop policy if exists "own delete" on public.clip_jobs;
create policy "own select" on public.clip_jobs for select to authenticated using (auth.uid() = user_id);
create policy "own delete" on public.clip_jobs for delete to authenticated using (auth.uid() = user_id);

-- 3) ตัวช่วยร่วม: ตรวจล็อกอิน + งานค้าง ≤ 3 + โควตาต่อ kind แล้วนับ 1 ครั้ง
--    โควตากำหนดที่เซิร์ฟเวอร์เท่านั้น (ค่าที่แอปส่งมาใช้ได้แค่ "ลด" ไม่ใช่เพิ่ม) แก้ตัวเลขได้ที่ตารางนี้
create or replace function public._ai_quota(p_kind text, out day_limit int, out month_limit int)
language sql immutable set search_path = '' as $$
  select d, m from (values ('clip', 3, 30), ('text', 10, 60), ('menu', 20, 200),
                           ('ticket', 10, 30), ('sign', 20, 100), ('amap', 60, 600)) q(k, d, m) where k = p_kind;
$$;
revoke all on function public._ai_quota(text) from public, anon, authenticated;

drop function if exists public._ai_job_take(text, int, int);
create or replace function public._ai_job_take(p_kind text, p_day_limit int default null, p_month_limit int default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'Asia/Bangkok')::date;
        used_day int; used_month int; q record;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  -- v170: ล็อกตามผู้ใช้กันคำขอพร้อมกันทะลุเพดานงานค้างและโควตา (TOCTOU)
  perform pg_advisory_xact_lock(hashtext('ai_job_take:' || uid::text));
  select * into q from _ai_quota(p_kind);
  if q.day_limit is null then raise exception 'bad kind'; end if;
  p_day_limit := least(coalesce(p_day_limit, q.day_limit), q.day_limit);
  p_month_limit := least(coalesce(p_month_limit, q.month_limit), q.month_limit);
  if (select count(*) from clip_jobs where user_id = uid and status in ('queued','processing')) >= 3 then
    raise exception 'too_many_pending' using errcode = 'P0001'; end if;
  select coalesce(sum(n) filter (where day = today), 0), coalesce(sum(n), 0) into used_day, used_month
    from ai_usage where user_id = uid and kind = p_kind and day >= date_trunc('month', today)::date;
  if used_day >= p_day_limit then raise exception 'quota_day' using errcode = 'P0001'; end if;
  if used_month >= p_month_limit then raise exception 'quota_month' using errcode = 'P0001'; end if;
  insert into ai_usage (user_id, day, kind, n) values (uid, today, p_kind, 1)
    on conflict (user_id, day, kind) do update set n = ai_usage.n + 1;
  return uid;
end; $$;
revoke all on function public._ai_job_take(text, int, int) from public, anon, authenticated;

-- 3b) โควตาอ่านลิงก์สั้น Amap (v170): กันยิงวนให้เซิร์ฟเวอร์ดึงลิงก์ซ้ำไม่จำกัด
create or replace function public.amap_take()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); today date := (now() at time zone 'Asia/Bangkok')::date;
        used_day int; used_month int; q record;
begin
  if uid is null then raise exception 'not signed in' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext('amap_take:' || uid::text));
  select * into q from _ai_quota('amap');
  select coalesce(sum(n) filter (where day = today), 0), coalesce(sum(n), 0) into used_day, used_month
    from ai_usage where user_id = uid and kind = 'amap' and day >= date_trunc('month', today)::date;
  if used_day >= q.day_limit then raise exception 'quota_day' using errcode = 'P0001'; end if;
  if used_month >= q.month_limit then raise exception 'quota_month' using errcode = 'P0001'; end if;
  insert into ai_usage (user_id, day, kind, n) values (uid, today, 'amap', 1)
    on conflict (user_id, day, kind) do update set n = ai_usage.n + 1;
end; $$;
revoke all on function public.amap_take() from public, anon;
grant execute on function public.amap_take() to authenticated;

-- 4) สมาชิกส่งคลิป (อัปไฟล์ขึ้น clips/<uid>/... ก่อน แล้วเรียกฟังก์ชันนี้)
create or replace function public.clip_submit(p_path text, p_day_limit int default 3, p_month_limit int default 30)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid; jid uuid;
begin
  -- ต้องเป็น <uid>/<ไฟล์> เท่านั้น (กัน '../' ที่พา worker ซึ่งถือ service_role ไปไฟล์คนอื่น)
  if auth.uid() is null or p_path is null or p_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,80}\.(mp4|mov|webm)$') then raise exception 'bad path'; end if;
  uid := _ai_job_take('clip', p_day_limit, p_month_limit);
  insert into clip_jobs (user_id, kind, path) values (uid, 'clip', p_path) returning id into jid;
  return jid;
end; $$;
revoke all on function public.clip_submit(text, int, int) from public, anon;
grant execute on function public.clip_submit(text, int, int) to authenticated;

-- 5) สมาชิกส่งข้อความรีวิวที่วางเอง (4–6000 ตัวอักษร)
create or replace function public.text_submit(p_text text, p_day_limit int default 10, p_month_limit int default 60)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid; jid uuid; t text := btrim(coalesce(p_text, ''));
begin
  if char_length(t) < 4 or char_length(t) > 6000 then raise exception 'bad_text' using errcode = 'P0001'; end if;
  uid := _ai_job_take('text', p_day_limit, p_month_limit);
  insert into clip_jobs (user_id, kind, body) values (uid, 'text', t) returning id into jid;
  return jid;
end; $$;
revoke all on function public.text_submit(text, int, int) from public, anon;
grant execute on function public.text_submit(text, int, int) to authenticated;

-- 5b) สมาชิกส่งรูป เมนู / ตั๋ว / ป้าย (อัปขึ้น photos/<uid>/<ไฟล์>.jpg ก่อน แล้วเรียกฟังก์ชันนี้)
create or replace function public.photo_submit(p_path text, p_kind text)
returns uuid language plpgsql security definer set search_path = public as $$
declare uid uuid; jid uuid;
begin
  if p_kind not in ('menu','ticket','sign') then raise exception 'bad kind'; end if;
  -- ต้องเป็น <uid>/<ไฟล์> เท่านั้น (กัน '../' ที่พา worker ซึ่งถือ service_role ไปไฟล์คนอื่น)
  if auth.uid() is null or p_path is null or p_path !~ ('^' || auth.uid()::text || '/[A-Za-z0-9_-]{1,80}\.(jpg|jpeg)$') then raise exception 'bad path'; end if;
  uid := _ai_job_take(p_kind);
  insert into clip_jobs (user_id, kind, path) values (uid, p_kind, p_path) returning id into jid;
  return jid;
end; $$;
revoke all on function public.photo_submit(text, text) from public, anon;
grant execute on function public.photo_submit(text, text) to authenticated;

-- 6) สำหรับ service_role (Edge Function/worker เท่านั้น): หยิบงานถัดไปแบบไม่ชนกัน (งานค้าง processing เกิน 30 นาทีหยิบใหม่)
create or replace function public.clip_claim()
returns setof public.clip_jobs language sql security definer set search_path = public as $$
  update clip_jobs set status = 'processing', started_at = now()
   where id = (select id from clip_jobs
                where status = 'queued' or (status = 'processing' and started_at < now() - interval '30 minutes')
                order by created_at limit 1 for update skip locked)
  returning *;
$$;
revoke all on function public.clip_claim() from public, anon, authenticated;
grant execute on function public.clip_claim() to service_role;
