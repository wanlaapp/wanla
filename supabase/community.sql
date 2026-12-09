-- Wanla (ทดลอง v116): คอมมูนิตี้ "ที่เที่ยวปักหมุด" (จุดถ่ายรูป · อาหาร · ที่เที่ยว)
-- สถานะ: ร่างสำหรับรอผู้ใช้อนุมัติ · ยังไม่เคยรันกับ Supabase จริง · ต้องรัน schema.sql ก่อน
-- แอปปิดฟีเจอร์นี้ไว้เป็นค่าเริ่มต้น (config.js: communityOn:false)
-- พิกัดเก็บเป็น WGS-84 (lat, lng) · ผู้ใช้โพสต์เนื้อหาของตัวเองเท่านั้น ห้ามนำเข้าจากแพลตฟอร์มอื่น

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,   -- ลบบัญชี = ลบโพสต์ (ไฟล์รูปต้องลบผ่าน Storage API: แอปทำให้ก่อนลบบัญชี)
  author_name text not null default '' check (char_length(author_name) <= 40),
  city text not null check (char_length(city) between 1 and 40),
  category text not null check (category in ('photo','food','sight','stay','tip')),
  place_name text not null check (char_length(place_name) between 1 and 80),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  caption text not null default '' check (char_length(caption) <= 500),
  photos text[] not null default '{}' check (coalesce(array_length(photos, 1), 0) <= 2),   -- path ใน bucket community-photos
  created_at timestamptz not null default now(),
  hidden boolean not null default false
);
create index if not exists community_posts_feed_idx on public.community_posts(created_at desc) where not hidden;
create index if not exists community_posts_city_idx on public.community_posts(city, created_at desc) where not hidden;
create index if not exists community_posts_author_idx on public.community_posts(author_id);

create table if not exists public.community_likes (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table if not exists public.community_reports (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  reporter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, reporter_id)            -- 1 คนรายงาน 1 โพสต์ได้ครั้งเดียว
);

alter table public.community_posts enable row level security;
alter table public.community_likes enable row level security;
alter table public.community_reports enable row level security;
revoke all on public.community_posts, public.community_likes, public.community_reports from anon;
grant select, insert, delete on public.community_posts to authenticated;
-- v119: ตารางถูกใจไม่เปิดให้ผู้ใช้อ่าน/เขียนตรง (กันเห็น user_id ของผู้กดถูกใจ) · ใช้ community_feed (ยอดรวม + สถานะของตัวเอง) กับ cm_set_like() เท่านั้น
revoke all on public.community_likes from authenticated;
grant insert on public.community_reports to authenticated;

drop policy if exists "cp read" on public.community_posts;
drop policy if exists "cp insert" on public.community_posts;
drop policy if exists "cp delete" on public.community_posts;
create policy "cp read"   on public.community_posts for select to authenticated using (not hidden or author_id = auth.uid());
create policy "cp insert" on public.community_posts for insert to authenticated with check (author_id = auth.uid() and not hidden);
create policy "cp delete" on public.community_posts for delete to authenticated using (author_id = auth.uid());

drop policy if exists "cl read" on public.community_likes;
drop policy if exists "cl insert" on public.community_likes;
drop policy if exists "cl delete" on public.community_likes;
-- (ไม่มี policy ใดบนตารางนี้สำหรับ authenticated: RLS เปิดอยู่ = ปิดตายทุกแถว · ฟังก์ชัน security definer ด้านล่างเป็นทางเดียว)
create or replace function public.cm_set_like(p_post uuid, p_liked boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if not exists (select 1 from public.community_posts p where p.id = p_post and (not p.hidden or p.author_id = auth.uid())) then raise exception 'post not found'; end if;
  if p_liked then
    insert into public.community_likes(post_id, user_id) values (p_post, auth.uid()) on conflict do nothing;
  else
    delete from public.community_likes where post_id = p_post and user_id = auth.uid();
  end if;
end; $$;
revoke all on function public.cm_set_like(uuid, boolean) from public, anon;
grant execute on function public.cm_set_like(uuid, boolean) to authenticated;

-- รายงาน: เขียนได้อย่างเดียว (ผู้ใช้ทั่วไปอ่านรายงานไม่ได้) เจ้าของโพสต์รายงานโพสต์ตัวเองไม่ได้
drop policy if exists "cr insert" on public.community_reports;
create policy "cr insert" on public.community_reports for insert to authenticated
  with check (reporter_id = auth.uid() and not exists (select 1 from public.community_posts p where p.id = post_id and p.author_id = auth.uid()));

-- ซ่อนโพสต์อัตโนมัติเมื่อมีผู้รายงานต่างคนครบ 3 คน (ผู้ดูแลตรวจต่อใน Dashboard แล้วลบหรือคืนสถานะเอง)
create or replace function public.cm_auto_hide() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(distinct reporter_id) from public.community_reports where post_id = new.post_id) >= 3 then
    update public.community_posts set hidden = true where id = new.post_id;
  end if;
  return new;
end; $$;
drop trigger if exists cm_report_hide on public.community_reports;
create trigger cm_report_hide after insert on public.community_reports for each row execute function public.cm_auto_hide();

-- มุมมองฟีด: จำนวนถูกใจ + ตัวเองกดถูกใจแล้วหรือยัง · รันด้วยสิทธิ์เจ้าของวิว (อ่านตารางถูกใจได้) จึงต้องกรองโพสต์ที่ซ่อนเองให้ตรงกับ policy "cp read" ด้านบน
create or replace view public.community_feed with (security_invoker = false) as
select p.id, p.author_id, p.author_name, p.city, p.category, p.place_name, p.lat, p.lng, p.caption, p.photos, p.created_at, p.hidden,
  (select count(*) from public.community_likes l where l.post_id = p.id)::int as like_count,
  exists (select 1 from public.community_likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked_by_me
from public.community_posts p
where not p.hidden or p.author_id = auth.uid();
grant select on public.community_feed to authenticated;
revoke all on public.community_feed from anon;

-- ที่เก็บรูป: สาธารณะแบบอ่านอย่างเดียว (ชื่อไฟล์สุ่ม) · อัป/ลบได้เฉพาะโฟลเดอร์ <user_id>/ ของตัวเอง · jpeg ไม่เกิน 300 KB ต่อไฟล์
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-photos', 'community-photos', true, 307200, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "cph insert" on storage.objects;
drop policy if exists "cph delete" on storage.objects;
create policy "cph insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'community-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "cph delete" on storage.objects for delete to authenticated
  using (bucket_id = 'community-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "cph list own" on storage.objects;
create policy "cph list own" on storage.objects for select to authenticated
  using (bucket_id = 'community-photos' and (storage.foldername(name))[1] = auth.uid()::text);
