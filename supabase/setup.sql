-- Запусти цей файл один раз у Supabase: SQL Editor → New query → встав усе → Run.
-- Перед запуском заміни дві пошти внизу блоку «Хто має доступ».

-- ───────────── Хто має доступ ─────────────
create table if not exists public.allowed_users (
  email text primary key,
  name  text not null
);

insert into public.allowed_users (email, name) values
  ('katya@example.com', 'Катя'),
  ('alisa@example.com', 'Аліса')
on conflict (email) do update set name = excluded.name;

-- true, якщо пошта того, хто зараз увійшов, є у списку
create or replace function public.is_allowed()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.allowed_users
    where lower(email) = lower(auth.jwt() ->> 'email')
  );
$$;

alter table public.allowed_users enable row level security;
drop policy if exists "allowed can read list" on public.allowed_users;
create policy "allowed can read list" on public.allowed_users
  for select to authenticated using (public.is_allowed());

-- ───────────── Справи ─────────────
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 1 and 80),
  done        boolean not null default false,
  caption     text not null default '' check (char_length(caption) <= 300),
  photo_path  text,
  created_at  timestamptz not null default now(),
  added_by    text default (auth.jwt() ->> 'email'),
  done_at     timestamptz,
  done_by     text
);

alter table public.tasks enable row level security;
drop policy if exists "allowed full access" on public.tasks;
create policy "allowed full access" on public.tasks
  for all to authenticated
  using (public.is_allowed())
  with check (public.is_allowed());

-- живе оновлення: коли Аліса щось додає, у тебе з'являється одразу
do $$ begin
  alter publication supabase_realtime add table public.tasks;
exception when duplicate_object then null; end $$;

-- ───────────── Фото ─────────────
-- приватний bucket: фото видно лише вам двом, через тимчасові посилання
insert into storage.buckets (id, name, public)
values ('photos', 'photos', false)
on conflict (id) do nothing;

drop policy if exists "allowed read photos"   on storage.objects;
drop policy if exists "allowed upload photos" on storage.objects;
drop policy if exists "allowed delete photos" on storage.objects;

create policy "allowed read photos" on storage.objects
  for select to authenticated using (bucket_id = 'photos' and public.is_allowed());
create policy "allowed upload photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'photos' and public.is_allowed());
create policy "allowed delete photos" on storage.objects
  for delete to authenticated using (bucket_id = 'photos' and public.is_allowed());
