-- K-Agency Story — skema awal (SPEC §18.2) + Row Level Security.
-- State satu save disimpan utuh sebagai JSONB (engine murni = sumber kebenaran);
-- tabel lain menyimpan ringkasan/log untuk kueri dan rollback.

create extension if not exists pgcrypto;

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  locale text not null default 'id',
  text_scale int not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists saves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  slot int not null check (slot between 1 and 3),
  rng_seed bigint not null,
  current_week int not null default 1,
  game_version text not null,
  agency_name text not null,
  money bigint not null default 0,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, slot)
);

create table if not exists save_snapshots (
  id bigserial primary key,
  save_id uuid not null references saves(id) on delete cascade,
  week int not null,
  state jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists save_snapshots_save_idx on save_snapshots(save_id, created_at desc);

create table if not exists events_log (
  id bigserial primary key,
  save_id uuid not null references saves(id) on delete cascade,
  week int not null,
  type text not null,
  payload jsonb,
  created_at timestamptz not null default now()
);
create index if not exists events_log_save_idx on events_log(save_id, week);

create table if not exists bug_reports (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete set null,
  save_id uuid references saves(id) on delete set null,
  week int,
  message text not null check (char_length(message) <= 2000),
  created_at timestamptz not null default now()
);

-- Profil otomatis saat pengguna mendaftar
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name) values (new.id, split_part(new.email, '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Row Level Security: setiap pemain hanya bisa mengakses datanya sendiri
alter table profiles enable row level security;
alter table saves enable row level security;
alter table save_snapshots enable row level security;
alter table events_log enable row level security;
alter table bug_reports enable row level security;

create policy "own profile" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own saves" on saves for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own snapshots" on save_snapshots for all
  using (exists (select 1 from saves s where s.id = save_id and s.user_id = auth.uid()))
  with check (exists (select 1 from saves s where s.id = save_id and s.user_id = auth.uid()));
create policy "own events" on events_log for all
  using (exists (select 1 from saves s where s.id = save_id and s.user_id = auth.uid()))
  with check (exists (select 1 from saves s where s.id = save_id and s.user_id = auth.uid()));
create policy "insert own bug reports" on bug_reports for insert with check (auth.uid() = user_id);
