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
create index if not exists place_pins_day on public.place_pins (user_id, updated_at);

-- "หมุดผิด": คนละ 1 เสียงต่อสถานที่ หักลบกับจำนวนคนที่ปักตรงนั้น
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

-- หาหมุดของหลายที่ในเมืองเดียว: กลุ่มที่คนปักตรงกันมากสุดในรัศมี 200 ม. (หักเสียง "หมุดผิด") · เสมอกัน = ใช้อันที่ปักล่าสุด
create or replace function public.pp_find(p_city text, p_keys text[]) returns table (key text, lng double precision, lat double precision, n int, mine boolean)
language sql stable security definer set search_path = '' as $$
  with k as (select distinct u.key from unnest(p_keys[1:60]) as u(key)),
  p as (select x.* from public.place_pins x join k on k.key = x.key where x.city = p_city),
  g as (
    select a.key, a.user_id, a.updated_at, avg(b.lng) as lng, avg(b.lat) as lat, count(*)::int as n, bool_or(b.user_id = auth.uid()) as mine
    from p a join p b on b.key = a.key and public._pp_m(a.lng, a.lat, b.lng, b.lat) <= 200
    group by a.key, a.user_id, a.updated_at
  ),
  s as (
    select g.*, g.n - (select count(*)::int from public.place_pin_flags f where f.city = p_city and f.key = g.key and public._pp_m(f.lng, f.lat, g.lng, g.lat) <= 200) as ok
    from g
  )
  select distinct on (s.key) s.key, round(s.lng::numeric, 6)::double precision, round(s.lat::numeric, 6)::double precision, s.ok, s.mine
  from s where s.ok > 0 and auth.uid() is not null
  order by s.key, s.mine desc, s.ok desc, s.updated_at desc;
$$;

-- ปักหมุด / ย้ายหมุดของตัวเอง / ยืนยันหมุดที่คนอื่นปัก (= ปักที่จุดเดียวกัน)
create or replace function public.pp_put(p_city text, p_key text, p_zh text, p_lng double precision, p_lat double precision) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  if (select count(*) from public.place_pins x where x.user_id = me and x.updated_at > now() - interval '1 day') >= 150 then raise exception 'too_many_pins'; end if;
  insert into public.place_pins as t (user_id, city, key, zh, lng, lat, updated_at)
  values (me, p_city, p_key, p_zh, round(p_lng::numeric, 6)::double precision, round(p_lat::numeric, 6)::double precision, now())
  on conflict (user_id, city, key) do update set zh = excluded.zh, lng = excluded.lng, lat = excluded.lat, updated_at = now();
  delete from public.place_pin_flags f where f.user_id = me and f.city = p_city and f.key = p_key and public._pp_m(f.lng, f.lat, p_lng, p_lat) <= 200;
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
  if (select count(*) from public.place_pin_flags x where x.user_id = me and x.updated_at > now() - interval '1 day') >= 100 then raise exception 'too_many_flags'; end if;
  insert into public.place_pin_flags (user_id, city, key, lng, lat, updated_at) values (me, p_city, p_key, p_lng, p_lat, now())
  on conflict (user_id, city, key) do update set lng = excluded.lng, lat = excluded.lat, updated_at = now();
  delete from public.place_pins x where x.user_id = me and x.city = p_city and x.key = p_key and public._pp_m(x.lng, x.lat, p_lng, p_lat) <= 200;
end; $$;

revoke all on function public.pp_find(text, text[]), public.pp_put(text, text, text, double precision, double precision), public.pp_drop(text, text), public.pp_flag(text, text, double precision, double precision) from public, anon;
grant execute on function public.pp_find(text, text[]), public.pp_put(text, text, text, double precision, double precision), public.pp_drop(text, text), public.pp_flag(text, text, double precision, double precision) to authenticated;

-- ลบบัญชี = หมุดและเสียงของคนนั้นหายตาม (cascade)
-- ผู้ดูแลลบหมุดที่ผิด: delete from public.place_pins where city = 'chengdu' and key = '<ชื่อ>';
