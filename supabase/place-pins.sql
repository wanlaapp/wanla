-- Wanla · หมุดกลาง (v164): คนแรกปักที่ใหม่ครั้งเดียว คนถัดไปที่เพิ่มที่เดียวกันได้หมุดเลย
-- วิธีใช้: SQL Editor > วางทั้งไฟล์ > Run (รันซ้ำได้ ไม่ลบข้อมูล) · ยังไม่รัน = แอปข้ามฟีเจอร์นี้เอง
-- เก็บแค่: เมือง, ชื่อท้องถิ่นของสถานที่, พิกัด และรหัสบัญชีไว้นับจำนวนคน · แอปอ่านได้เฉพาะผลรวม (พิกัด + กี่คน) ไม่มีทางรู้ว่าใครปัก
-- แอปส่งขึ้นมาเฉพาะหมุดที่คนแตะปักเองบนแผนที่ (ไม่ส่งหมุดจากลิงก์ Amap ที่พัก หรือสถานที่จากใบจอง)

create table if not exists public.place_pins (
  user_id uuid not null references auth.users(id) on delete cascade,
  city text not null check (city ~ '^[a-z][a-z0-9_-]{1,23}$'),
  key text not null check (char_length(key) between 2 and 60),
  zh text not null check (char_length(zh) between 2 and 80),
  lng double precision not null check (lng between 70 and 150),
  lat double precision not null check (lat between 0 and 56),
  updated_at timestamptz not null default now(),
  primary key (user_id, city, key)
);
create index if not exists place_pins_find on public.place_pins (city, key);

-- "หมุดผิด": คนละ 1 เสียงต่อสถานที่ (กติกาการนับอยู่ที่ pp_find)
create table if not exists public.place_pin_flags (
  user_id uuid not null references auth.users(id) on delete cascade,
  city text not null check (city ~ '^[a-z][a-z0-9_-]{1,23}$'),
  key text not null check (char_length(key) between 2 and 60),
  lng double precision not null check (lng between 70 and 150),
  lat double precision not null check (lat between 0 and 56),
  updated_at timestamptz not null default now(),
  primary key (user_id, city, key)
);
create index if not exists place_pin_flags_find on public.place_pin_flags (city, key);

-- ไม่มีใครอ่าน/เขียนตารางตรงๆ ได้ (เปิด RLS โดยไม่มี policy + ถอนสิทธิ์) ใช้ผ่านฟังก์ชันด้านล่างเท่านั้น
alter table public.place_pins enable row level security;
alter table public.place_pin_flags enable row level security;
revoke all on public.place_pins, public.place_pin_flags from public, anon, authenticated;

-- ระยะโดยประมาณ (เมตร) พอสำหรับเทียบจุดในเมืองเดียวกัน
create or replace function public._pp_m(x1 double precision, y1 double precision, x2 double precision, y2 double precision) returns double precision
language sql immutable set search_path = '' as $$
  select sqrt(power((x1 - x2) * 111320 * cos(radians((y1 + y2) / 2)), 2) + power((y1 - y2) * 110540, 2));
$$;
revoke all on function public._pp_m(double precision, double precision, double precision, double precision) from public, anon, authenticated;

-- นับการใช้ต่อวัน (นับทุกครั้งที่เรียก ไม่ใช่จำนวนแถวที่เหลือ จึงปักแล้วถอนวนไม่ได้ · เพิ่มทีละแถวแบบล็อก เรียกพร้อมกันก็ไม่หลุด)
create table if not exists public.place_pin_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default timezone('Asia/Bangkok', now())::date,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.place_pin_usage enable row level security;
revoke all on public.place_pin_usage from public, anon, authenticated;
create or replace function public._pp_take(p_max int) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); today date := timezone('Asia/Bangkok', now())::date; c int;
begin
  if me is null then raise exception 'not signed in'; end if;
  insert into public.place_pin_usage as u (user_id, day, n) values (me, today, 1)
  on conflict (user_id, day) do update set n = u.n + 1 returning n into c;
  if c > p_max then raise exception 'too_many_pins'; end if;
  delete from public.place_pin_usage x where x.user_id = me and x.day < today - 7;
end; $$;
revoke all on function public._pp_take(int) from public, anon, authenticated;

-- หาหมุดของหลายที่ในเมืองเดียว (ไม่เกิน 60 ชื่อต่อครั้ง) · p_lng/p_lat = ใจกลางเมือง หมุดที่ไกลเกิน 150 กม. ไม่นับ (กันคนใส่พิกัดเมืองอื่นมาบังหมุดดี)
-- 1) ตัวเองเคยปัก = ได้ของตัวเองเป๊ะๆ ใครแจ้งผิดก็ไม่หาย
-- 2) ของคนอื่น = กลุ่มที่คนปักตรงกันมากสุดในรัศมี 120 ม. ใช้พิกัดของคนที่ปักก่อนในกลุ่ม ไม่เฉลี่ย (คนปักทีหลังดึงหมุดให้เลื่อนไม่ได้) · จำนวนเท่ากัน = กลุ่มที่ปักล่าสุด
--    ซ่อนเมื่อมีคนแจ้งผิดอย่างน้อย 2 คน และไม่น้อยกว่าคนที่ปัก · คนที่แจ้งผิดเองไม่ได้หมุดนั้นอีก
--    n ที่ส่งกลับ = คนปัก ลบคนแจ้งผิด (ต่ำสุด 1) · มีอีกจุดที่คนปักเท่ากันหรือมากกว่า = 1 (ยังไม่ถือว่ายืนยัน)
drop function if exists public.pp_find(text, text[]);
create or replace function public.pp_find(p_city text, p_keys text[], p_lng double precision, p_lat double precision) returns table (key text, lng double precision, lat double precision, n int, mine boolean)
language sql stable security definer set search_path = '' as $$
  with k as (select distinct u.key from unnest(p_keys) with ordinality as u(key, i) where u.i <= 60),
  p as (select x.* from public.place_pins x join k on k.key = x.key where x.city = p_city and auth.uid() is not null and public._pp_m(x.lng, x.lat, p_lng, p_lat) <= 150000),
  own as (select x.key, x.lng, x.lat from p x where x.user_id = auth.uid()),
  g as (
    select a.key, a.user_id, a.updated_at, a.lng, a.lat, count(*)::int as n, max(b.updated_at) as fresh
    from p a join p b on b.key = a.key and public._pp_m(a.lng, a.lat, b.lng, b.lat) <= 120
    where not exists (select 1 from own o where o.key = a.key)
    group by a.key, a.user_id, a.updated_at, a.lng, a.lat
  ),
  s as (
    select g.*,
      (select count(*)::int from public.place_pin_flags f where f.city = p_city and f.key = g.key and public._pp_m(f.lng, f.lat, g.lng, g.lat) <= 120) as bad,
      exists (select 1 from public.place_pin_flags f where f.city = p_city and f.key = g.key and f.user_id = auth.uid() and public._pp_m(f.lng, f.lat, g.lng, g.lat) <= 120) as no,
      exists (select 1 from g r where r.key = g.key and r.n >= g.n and public._pp_m(r.lng, r.lat, g.lng, g.lat) > 240) as rival
    from g
  ),
  best as (
    select distinct on (s.key) s.key, s.lng, s.lat, case when s.rival then 1 else greatest(1, s.n - s.bad) end as n
    from s where not s.no and not (s.bad >= 2 and s.bad >= s.n)
    order by s.key, s.n desc, s.fresh desc, s.updated_at asc
  )
  select o.key, o.lng, o.lat, 1, true from own o
  union all
  select b.key, b.lng, b.lat, b.n, false from best b;
$$;

-- ปักหมุด / ย้ายหมุดของตัวเอง / ยืนยันหมุดที่คนอื่นปัก (= ปักที่จุดเดียวกัน)
create or replace function public.pp_put(p_city text, p_key text, p_zh text, p_lng double precision, p_lat double precision) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  perform public._pp_take(200);
  insert into public.place_pins as t (user_id, city, key, zh, lng, lat, updated_at)
  values (me, p_city, p_key, p_zh, round(p_lng::numeric, 6)::double precision, round(p_lat::numeric, 6)::double precision, now())
  on conflict (user_id, city, key) do update set zh = excluded.zh, lng = excluded.lng, lat = excluded.lat, updated_at = now();
  delete from public.place_pin_flags f where f.user_id = me and f.city = p_city and f.key = p_key and public._pp_m(f.lng, f.lat, p_lng, p_lat) <= 120;
end; $$;

-- ถอนหมุดของตัวเอง
create or replace function public.pp_drop(p_city text, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from public.place_pins x where x.user_id = auth.uid() and x.city = p_city and x.key = p_key;
end; $$;

-- แจ้งว่าหมุดผิด (ถอนหมุดของตัวเองที่จุดนั้นด้วย ถ้ามี)
create or replace function public.pp_flag(p_city text, p_key text, p_lng double precision, p_lat double precision) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  perform public._pp_take(200);
  insert into public.place_pin_flags (user_id, city, key, lng, lat, updated_at) values (me, p_city, p_key, round(p_lng::numeric, 6)::double precision, round(p_lat::numeric, 6)::double precision, now())
  on conflict (user_id, city, key) do update set lng = excluded.lng, lat = excluded.lat, updated_at = now();
  delete from public.place_pins x where x.user_id = me and x.city = p_city and x.key = p_key and public._pp_m(x.lng, x.lat, p_lng, p_lat) <= 120;
end; $$;

revoke all on function public.pp_find(text, text[], double precision, double precision), public.pp_put(text, text, text, double precision, double precision), public.pp_drop(text, text), public.pp_flag(text, text, double precision, double precision) from public, anon;
grant execute on function public.pp_find(text, text[], double precision, double precision), public.pp_put(text, text, text, double precision, double precision), public.pp_drop(text, text), public.pp_flag(text, text, double precision, double precision) to authenticated;

-- ลบบัญชี = หมุดและเสียงของคนนั้นหายตาม (cascade)
-- ข้อจำกัด: คนเดียวที่สมัครหลายบัญชียังดันหมุดของตัวเองขึ้นได้ (แอปจึงบอกจำนวนคนเสมอ และหมุดที่มีจุดแย้งกันไม่ใช้พาไปโดยตรง)
-- ผู้ดูแลลบหมุดที่ผิด: delete from public.place_pins where city = 'chengdu' and key = '<ชื่อ>';
