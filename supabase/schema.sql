-- Wanla: ตารางเก็บทริปของแต่ละบัญชี + ฟังก์ชันลบบัญชี
-- วิธีใช้: Supabase Dashboard > SQL Editor > วางทั้งไฟล์แล้วกด Run (รันซ้ำได้)
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
grant select, insert, update, delete on public.user_data to authenticated;   -- จำเป็น: ไม่งั้นผู้ล็อกอินจะขึ้น permission denied
revoke all on public.user_data from anon;

drop policy if exists "own select" on public.user_data;
drop policy if exists "own insert" on public.user_data;
drop policy if exists "own update" on public.user_data;
drop policy if exists "own delete" on public.user_data;
create policy "own select" on public.user_data for select to authenticated using (auth.uid() = user_id);
create policy "own insert" on public.user_data for insert to authenticated with check (auth.uid() = user_id);
create policy "own update" on public.user_data for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own delete" on public.user_data for delete to authenticated using (auth.uid() = user_id);

-- ลบบัญชีตัวเอง (แอปเรียกจากปุ่ม "ลบบัญชีและข้อมูลของฉัน") แถวใน user_data ถูกลบตามอัตโนมัติ
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  delete from auth.users where id = auth.uid();
end; $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;