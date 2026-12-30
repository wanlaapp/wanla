-- Wanla (ทดลอง v116): ทริปเดียวใช้ร่วมกันหลายบัญชี
-- สถานะ: ร่างสำหรับรอผู้ใช้อนุมัติ · ยังไม่เคยรันกับ Supabase จริง · ต้องรัน schema.sql ก่อน (ใช้ auth.users)
-- วิธีใช้ (เมื่ออนุมัติ): Supabase Dashboard > SQL Editor > วางทั้งไฟล์ > Run (รันซ้ำได้)
-- แอปเปิดฟีเจอร์นี้แล้ว (config.js: sharedTripsOn: true) — ต้องรันไฟล์นี้ก่อน merge ขึ้นระบบจริง
-- ---------- ตาราง ----------
create table if not exists public.shared_trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null default '' check (char_length(owner_name) <= 40),
  title text not null check (char_length(title) between 1 and 120),
  data jsonb not null,                       -- v171: แผนรายวัน (รวมที่พัก/เที่ยวบิน/รถรับส่ง) + หมวดที่เจ้าของเปิดแชร์เป็นค่าเริ่มต้นทั้งหมด (rsv/flights/bookings/shows/ins/expenses/notes/checks/checksJp/emg) + สรุปเที่ยวบินสมาชิก (crew)
  version int not null default 1,            -- เพิ่มทีละ 1 ทุกครั้งที่บันทึก ใช้กันเขียนทับกัน (optimistic lock)
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check (pg_column_size(data) <= 1000000)    -- เพดานราว 1 MB ต่อทริป กันใช้พื้นที่เกิน
);

create table if not exists public.shared_trip_members (
  trip_id uuid not null references public.shared_trips(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('editor','viewer')),
  display_name text not null default '' check (char_length(display_name) <= 40),
  joined_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index if not exists shared_trip_members_user_idx on public.shared_trip_members(user_id);

create table if not exists public.shared_trip_invites (
  code text primary key check (char_length(code) between 16 and 64),
  trip_id uuid not null references public.shared_trips(id) on delete cascade,
  role text not null check (role in ('editor','viewer')),
  expires_at timestamptz not null,
  max_uses int not null default 10 check (max_uses between 1 and 50),
  uses int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists shared_trip_invites_trip_idx on public.shared_trip_invites(trip_id);

-- ---------- ตัวช่วยเช็กสิทธิ์ (security definer กัน RLS วนซ้ำตัวเอง) ----------
create or replace function public.st_is_owner(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shared_trips t where t.id = tid and t.owner_id = auth.uid());
$$;
create or replace function public.st_is_member(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.st_is_owner(tid) or exists (select 1 from public.shared_trip_members m where m.trip_id = tid and m.user_id = auth.uid());
$$;
create or replace function public.st_is_editor(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.st_is_owner(tid) or exists (select 1 from public.shared_trip_members m where m.trip_id = tid and m.user_id = auth.uid() and m.role = 'editor');
$$;
revoke all on function public.st_is_owner(uuid), public.st_is_member(uuid), public.st_is_editor(uuid) from public, anon;
grant execute on function public.st_is_owner(uuid), public.st_is_member(uuid), public.st_is_editor(uuid) to authenticated;

-- ---------- สิทธิ์ตาราง + RLS ----------
alter table public.shared_trips enable row level security;
alter table public.shared_trip_members enable row level security;
alter table public.shared_trip_invites enable row level security;
revoke all on public.shared_trips, public.shared_trip_members, public.shared_trip_invites from anon;
grant select, insert, update, delete on public.shared_trips, public.shared_trip_members, public.shared_trip_invites to authenticated;

drop policy if exists "st read" on public.shared_trips;
drop policy if exists "st insert" on public.shared_trips;
drop policy if exists "st update" on public.shared_trips;
drop policy if exists "st delete" on public.shared_trips;
create policy "st read"   on public.shared_trips for select to authenticated using (public.st_is_member(id));
create policy "st insert" on public.shared_trips for insert to authenticated with check (owner_id = auth.uid());
create policy "st update" on public.shared_trips for update to authenticated using (public.st_is_editor(id)) with check (public.st_is_editor(id));
create policy "st delete" on public.shared_trips for delete to authenticated using (owner_id = auth.uid());

-- editor แก้ได้เฉพาะเนื้อหา: ห้ามเปลี่ยนเจ้าของ/รหัสทริป และ version ต้องเพิ่มทีละ 1 เสมอ
create or replace function public.st_guard_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.owner_id <> old.owner_id or new.id <> old.id or new.created_at <> old.created_at or (new.owner_name <> old.owner_name and auth.uid() is distinct from old.owner_id) then raise exception 'cannot change owner or metadata'; end if;
  if new.version <> old.version + 1 then raise exception 'version conflict'; end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists st_guard on public.shared_trips;
create trigger st_guard before update on public.shared_trips for each row execute function public.st_guard_update();

drop policy if exists "stm read" on public.shared_trip_members;
drop policy if exists "stm delete" on public.shared_trip_members;
drop policy if exists "stm update" on public.shared_trip_members;
create policy "stm read"   on public.shared_trip_members for select to authenticated using (public.st_is_member(trip_id));
-- เจ้าของลบสมาชิกคนใดก็ได้ · สมาชิกลบแถวของตัวเองได้ (= ออกจากทริป) · ไม่มี insert ตรงๆ: เข้าร่วมผ่าน join_shared_trip() เท่านั้น
create policy "stm delete" on public.shared_trip_members for delete to authenticated using (public.st_is_owner(trip_id) or user_id = auth.uid());
create policy "stm update" on public.shared_trip_members for update to authenticated using (public.st_is_owner(trip_id)) with check (public.st_is_owner(trip_id));

drop policy if exists "sti all" on public.shared_trip_invites;
create policy "sti all" on public.shared_trip_invites for all to authenticated using (public.st_is_owner(trip_id)) with check (public.st_is_owner(trip_id));

-- ---------- ดูคำเชิญ / เข้าร่วม (ผู้รับยังไม่เป็นสมาชิกจึงอ่านตารางตรงๆ ไม่ได้) ----------
create or replace function public.peek_trip_invite(p_code text) returns table (title text, owner_name text, role text, valid boolean)
language sql stable security definer set search_path = public as $$
  select t.title, t.owner_name, i.role, (i.expires_at > now() and i.uses < i.max_uses) as valid
  from public.shared_trip_invites i join public.shared_trips t on t.id = i.trip_id
  where i.code = p_code and auth.uid() is not null;
$$;
create or replace function public.join_shared_trip(p_code text, p_name text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare inv public.shared_trip_invites; t public.shared_trips; had boolean;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into inv from public.shared_trip_invites where code = p_code for update;
  if not found or inv.expires_at <= now() or inv.uses >= inv.max_uses then raise exception 'invite invalid'; end if;
  select * into t from public.shared_trips where id = inv.trip_id;
  if t.owner_id = auth.uid() then return t.id; end if;            -- เจ้าของกดลิงก์ตัวเอง = เข้าทริปเดิม ไม่นับการใช้
  select exists (select 1 from public.shared_trip_members where trip_id = inv.trip_id and user_id = auth.uid()) into had;
  if not had then
    insert into public.shared_trip_members(trip_id, user_id, role, display_name) values (inv.trip_id, auth.uid(), inv.role, left(coalesce(p_name, ''), 40));
    update public.shared_trip_invites set uses = uses + 1 where code = p_code;
  end if;
  return inv.trip_id;
end; $$;
revoke all on function public.peek_trip_invite(text), public.join_shared_trip(text, text) from public, anon;
grant execute on function public.peek_trip_invite(text), public.join_shared_trip(text, text) to authenticated;

-- ลบบัญชีเจ้าของ = ทริปร่วมของเขาถูกลบตาม (cascade) สมาชิกยังมีสำเนาในเครื่องของตัวเอง · ลบบัญชีสมาชิก = หายจากรายชื่ออัตโนมัติ
