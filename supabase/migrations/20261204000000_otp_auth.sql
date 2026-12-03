-- OTP codes. Rows are written by the send-otp Edge Function with the
-- service role and are never readable by anon/authenticated clients.
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  salt text not null,
  code_hash text not null,
  attempts integer not null default 0,
  consumed boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists otp_codes_phone_created_idx
  on public.otp_codes (phone, created_at desc);

create unique index if not exists otp_codes_one_active_per_phone
  on public.otp_codes (phone) where consumed = false;

alter table public.otp_codes enable row level security;

-- No policies on purpose: RLS blocks every client access.
-- Only the service role used inside Edge Functions bypasses RLS.

-- ------------------------------------------------------------------
-- Profiles: one row per auth user, created/updated by verify-otp.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text not null unique,
  display_name text,
  role text not null default 'driver' check (role in ('driver', 'shop', 'mobile', 'parts')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id);
