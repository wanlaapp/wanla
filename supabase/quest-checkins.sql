-- Wanla (ทดลอง · feat/quest-2d): โพสต์เช็กอินจากโหมด "ลุยเมือง 2D" ขึ้นคอมมูนิตี้
-- สถานะ: ร่างพร้อมรัน · ยังไม่เคยรันกับ Supabase จริง · แอปทำงานได้ปกติแม้ยังไม่รัน (ฉบับร่างอยู่ในเครื่อง ปุ่มโพสต์ขึ้นออนไลน์จะแจ้งว่ายังไม่พร้อม)
-- วิธีรัน: Supabase Dashboard > SQL Editor > วางทั้งไฟล์ > Run (รันซ้ำได้ ไม่ทำให้ข้อมูลหาย) · ต้องรัน schema.sql มาก่อนแล้ว
-- ความเป็นส่วนตัว: ไม่เก็บอีเมล/ชื่อผู้ใช้/พิกัด GPS/ชื่อทริป · ซ่อนเวลาเช็กอินจริงได้ (เก็บเฉพาะวันที่) · รูป JPEG ย่อและล้าง EXIF มาจากแอปแล้ว

create table if not exists public.quest_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,   -- ลบบัญชี = ลบโพสต์ (ไฟล์รูปแอปลบให้ก่อนลบบัญชี)
  spot_name text not null check (char_length(spot_name) between 1 and 80),
  city text not null default '' check (char_length(city) <= 40),
  lv integer not null check (lv between 1 and 999),
  xp integer not null check (xp between 0 and 1000000),
  caption text not null default '' check (char_length(caption) <= 280),
  photo_path text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[0-9a-f]{32}\.jpg$'),   -- path ใน bucket quest-checkins (โฟลเดอร์ = user_id ตรวจด้านล่าง)
  hide_exact_time boolean not null default true,
  checked_at timestamptz not null,
  created_at timestamptz not null default now(),
  hidden boolean not null default false,
  constraint quest_checkins_path_owner check (photo_path is null or split_part(photo_path, '/', 1) = user_id::text),
  constraint quest_checkins_time_hidden check (not hide_exact_time or (checked_at at time zone 'UTC')::time = time '00:00')   -- ซ่อนเวลา = ต้องเป็นเที่ยงคืน UTC เท่านั้น
);
create index if not exists quest_checkins_feed_idx on public.quest_checkins(created_at desc) where not hidden;
create index if not exists quest_checkins_user_idx on public.quest_checkins(user_id);

alter table public.quest_checkins enable row level security;
revoke all on public.quest_checkins from anon, authenticated;
grant select, insert, delete on public.quest_checkins to authenticated;   -- ไม่มี update: แก้ไม่ได้ ลบแล้วโพสต์ใหม่

drop policy if exists "qc own read" on public.quest_checkins;
drop policy if exists "qc insert" on public.quest_checkins;
drop policy if exists "qc delete" on public.quest_checkins;
create policy "qc own read" on public.quest_checkins for select to authenticated using (user_id = auth.uid());
create policy "qc insert"   on public.quest_checkins for insert to authenticated with check (user_id = auth.uid() and not hidden);
create policy "qc delete"   on public.quest_checkins for delete to authenticated using (user_id = auth.uid());

-- กันสแปม: โพสต์ได้ไม่เกิน 30 โพสต์ต่อ 24 ชั่วโมงต่อคน
create or replace function public.qc_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.quest_checkins where user_id = new.user_id and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'quest_checkins rate limit';
  end if;
  return new;
end; $$;
revoke all on function public.qc_rate_limit() from public, anon, authenticated;
drop trigger if exists qc_rate on public.quest_checkins;
create trigger qc_rate before insert on public.quest_checkins for each row execute function public.qc_rate_limit();

-- ฟีดสาธารณะ (อ่านได้ทุกคน แม้ยังไม่ล็อกอิน): ไม่เปิด user_id ให้ใคร บอกแค่ว่าเป็นโพสต์ของฉันหรือไม่ · โพสต์ที่ถูกซ่อนเห็นเฉพาะเจ้าของ
create or replace view public.quest_feed with (security_invoker = false) as
select q.id, q.spot_name, q.city, q.lv, q.xp, q.caption, q.photo_path, q.hide_exact_time, q.checked_at, q.created_at,
  (q.user_id = auth.uid()) as mine
from public.quest_checkins q
where not q.hidden or q.user_id = auth.uid();
revoke all on public.quest_feed from anon, authenticated;
grant select on public.quest_feed to anon, authenticated;

-- ที่เก็บรูป: อ่านสาธารณะ (ชื่อไฟล์สุ่ม) · อัป/ลบ/ดูรายการได้เฉพาะโฟลเดอร์ <user_id>/ ของตัวเอง · jpeg ไม่เกิน 300 KB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quest-checkins', 'quest-checkins', true, 307200, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "qci insert" on storage.objects;
drop policy if exists "qci delete" on storage.objects;
drop policy if exists "qci list own" on storage.objects;
create policy "qci insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'quest-checkins' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "qci delete" on storage.objects for delete to authenticated
  using (bucket_id = 'quest-checkins' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "qci list own" on storage.objects for select to authenticated
  using (bucket_id = 'quest-checkins' and (storage.foldername(name))[1] = auth.uid()::text);
