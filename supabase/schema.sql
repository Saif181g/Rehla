create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default '00000000-0000-4000-8000-000000000001'::uuid,
  name text not null check (length(btrim(name)) > 0),
  student_phone text not null default '',
  guardian_phone text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.students drop constraint if exists students_owner_id_fkey;
update public.students
set owner_id = '00000000-0000-4000-8000-000000000001'
where owner_id <> '00000000-0000-4000-8000-000000000001';

alter table public.students enable row level security;

grant select, insert, update, delete on public.students to authenticated;

drop policy if exists "Students are readable by their owner" on public.students;
create policy "Students are readable by their owner"
  on public.students for select
  to authenticated
  using ((select auth.uid()) = owner_id);

drop policy if exists "Students can be added by their owner" on public.students;
create policy "Students can be added by their owner"
  on public.students for insert
  to authenticated
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Students can be changed by their owner" on public.students;
create policy "Students can be changed by their owner"
  on public.students for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "Students can be removed by their owner" on public.students;
create policy "Students can be removed by their owner"
  on public.students for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

create or replace function public.set_student_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_student_updated_at on public.students;
create trigger set_student_updated_at
  before update on public.students
  for each row
  execute function public.set_student_updated_at();
