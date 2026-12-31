-- Hariom Site Manager - Supabase Schema & Row Level Security
-- Optimized with (select auth.uid()) for single-evaluation RLS performance.

create extension if not exists pgcrypto;

-- 1. User Profile (stores name, mobile number, email)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  email text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

grant select, insert, update on public.profiles to authenticated;

-- 2. Live Cloud Sync State (1 row per authenticated user)
create table if not exists public.site_cloud_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  device_label text,
  updated_at timestamptz not null default now()
);

alter table public.site_cloud_state enable row level security;

drop policy if exists "Users can read own cloud state" on public.site_cloud_state;
create policy "Users can read own cloud state"
  on public.site_cloud_state for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own cloud state" on public.site_cloud_state;
create policy "Users can insert own cloud state"
  on public.site_cloud_state for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own cloud state" on public.site_cloud_state;
create policy "Users can update own cloud state"
  on public.site_cloud_state for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own cloud state" on public.site_cloud_state;
create policy "Users can delete own cloud state"
  on public.site_cloud_state for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.site_cloud_state to authenticated;

-- 3. Point-in-time Cloud Backup Snapshots (restore history)
create table if not exists public.site_backup_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null default 'Manual Snapshot',
  data jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_site_backup_snapshots_user_created
  on public.site_backup_snapshots (user_id, created_at desc);

alter table public.site_backup_snapshots enable row level security;

drop policy if exists "Users can read own backup snapshots" on public.site_backup_snapshots;
create policy "Users can read own backup snapshots"
  on public.site_backup_snapshots for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own backup snapshots" on public.site_backup_snapshots;
create policy "Users can insert own backup snapshots"
  on public.site_backup_snapshots for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own backup snapshots" on public.site_backup_snapshots;
create policy "Users can delete own backup snapshots"
  on public.site_backup_snapshots for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, delete on public.site_backup_snapshots to authenticated;
