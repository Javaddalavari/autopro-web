-- OTP authentication schema and atomic server-side logic.
--
-- Notes:
-- * otp_codes is a NEW table; safe to create with IF NOT EXISTS.
-- * The real production `profiles` table already exists with columns
--   (id, phone, full_name, account_type, city, avatar_path,
--   low_data_mode, onboarding_completed). We never ALTER it here.
--   The CREATE TABLE below only seeds a baseline for fresh environments
--   and is a no-op wherever the table already exists.
-- * Existing policies/enums/triggers on profiles are preserved: policies
--   are created only when no policy with the same name exists.

create extension if not exists pgcrypto with schema extensions;

-- ------------------------------------------------------------------
-- OTP codes
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  salt text not null,
  code_hash text not null,
  attempts integer not null default 0,
  consumed boolean not null default false,
  ip text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists otp_codes_phone_created_idx
  on public.otp_codes (phone, created_at desc);

create index if not exists otp_codes_ip_created_idx
  on public.otp_codes (ip, created_at desc)
  where ip is not null;

create unique index if not exists otp_codes_one_active_per_phone
  on public.otp_codes (phone) where consumed = false;

alter table public.otp_codes enable row level security;

-- No policies on purpose: RLS blocks every client access.
-- Only the service role used inside Edge Functions bypasses RLS.

-- ------------------------------------------------------------------
-- Atomic OTP request (rate limits + single active code, per phone)
create or replace function public.request_otp_code(
  p_phone text,
  p_code_hash text,
  p_salt text,
  p_expires_at timestamptz,
  p_ip text
) returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_last timestamptz;
  v_phone_count integer;
  v_ip_count integer;
  v_global_count integer;
begin
  -- Global cap against SMS pumping (H1): x-forwarded-for is not a verified
  -- trustworthy identifier on the Edge Runtime, so the per-IP limit below is
  -- best-effort only. This lock + count is the definitive backstop: no more
  -- than 200 total sends per hour regardless of IP spoofing. The global lock
  -- is taken BEFORE the per-phone lock (consistent order, no deadlock) and
  -- serializes all OTP requests, making the count atomic.
  perform pg_advisory_xact_lock(hashtextextended('otp:global-cap', 0));

  select count(*) into v_global_count
    from public.otp_codes
    where created_at > now() - interval '1 hour';
  if v_global_count >= 200 then
    return json_build_object('status', 'global_rate_limited', 'retryAfter', 3600);
  end if;

  perform pg_advisory_xact_lock(hashtextextended('otp:' || p_phone, 0));

  select max(created_at) into v_last
    from public.otp_codes where phone = p_phone;
  if v_last is not null and v_last > now() - interval '90 seconds' then
    return json_build_object(
      'status', 'cooldown',
      'retryAfter', 90 - extract(epoch from (now() - v_last))::int
    );
  end if;

  select count(*) into v_phone_count
    from public.otp_codes
    where phone = p_phone and created_at > now() - interval '1 hour';
  if v_phone_count >= 5 then
    return json_build_object('status', 'phone_rate_limited', 'retryAfter', 3600);
  end if;

  if p_ip is not null then
    select count(*) into v_ip_count
      from public.otp_codes
      where ip = p_ip and created_at > now() - interval '1 hour';
    if v_ip_count >= 20 then
      return json_build_object('status', 'ip_rate_limited', 'retryAfter', 3600);
    end if;
  end if;
  -- p_ip comes from client-controlled headers; it bounds cost per claimed
  -- network but is NOT a definitive security control. The global cap above is.

  -- Deactivate any previous active code: a new request must never be
  -- blocked by the partial unique index, and parallel requests can never
  -- keep more than one active code per phone (advisory lock serializes).
  update public.otp_codes set consumed = true
    where phone = p_phone and consumed = false;

  insert into public.otp_codes (phone, salt, code_hash, expires_at, ip)
    values (p_phone, p_salt, p_code_hash, p_expires_at, p_ip);

  return json_build_object('status', 'ok');
end;
$$;

-- ------------------------------------------------------------------
-- Atomic OTP verification (expiry + attempt cap, per phone lock)
create or replace function public.verify_otp_code(
  p_phone text,
  p_code text
) returns json
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.otp_codes%rowtype;
  v_hash text;
begin
  perform pg_advisory_xact_lock(hashtextextended('otp:' || p_phone, 0));

  select * into v_row
    from public.otp_codes
    where phone = p_phone and consumed = false
    order by created_at desc
    limit 1;

  if not found then
    return json_build_object('status', 'not_found');
  end if;

  if v_row.expires_at < now() then
    return json_build_object('status', 'expired');
  end if;

  if v_row.attempts >= 5 then
    return json_build_object('status', 'too_many_attempts');
  end if;

  v_hash := encode(extensions.digest(v_row.salt || ':' || p_code, 'sha256'), 'hex');

  if v_hash <> v_row.code_hash then
    update public.otp_codes
      set attempts = attempts + 1
      where id = v_row.id;
    return json_build_object(
      'status', 'wrong',
      'remainingAttempts', 5 - v_row.attempts - 1
    );
  end if;

  return json_build_object('status', 'ok', 'otpId', v_row.id);
end;
$$;

-- ------------------------------------------------------------------
-- One-time consumption: exactly one session per verified code
create or replace function public.consume_otp_code(p_otp_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  update public.otp_codes set consumed = true
    where id = p_otp_id and consumed = false
    returning id into v_id;
  return v_id is not null;
end;
$$;

-- These functions are only callable through Edge Functions (service role).
revoke all on function public.request_otp_code(text, text, text, timestamptz, text) from public;
revoke all on function public.verify_otp_code(text, text) from public;
revoke all on function public.consume_otp_code(uuid) from public;
grant execute on function public.request_otp_code(text, text, text, timestamptz, text) to service_role;
grant execute on function public.verify_otp_code(text, text) to service_role;
grant execute on function public.consume_otp_code(uuid) to service_role;

-- ------------------------------------------------------------------
-- Profiles: baseline for fresh environments only; the production table
-- (already containing id, phone, full_name, account_type, city,
-- avatar_path, low_data_mode, onboarding_completed) is not altered.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  phone text not null unique,
  full_name text,
  account_type text,
  city text,
  avatar_path text,
  low_data_mode boolean not null default false,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- M3: enable RLS on profiles only if it is not already enabled. If the
-- production table already has RLS on (or off by explicit decision), this
-- migration must not silently flip its state; existing policies are never
-- touched.
do $$
begin
  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'profiles'
      and c.relrowsecurity
  ) then
    alter table public.profiles enable row level security;
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
      and policyname = 'profiles_select_own'
  ) then
    create policy profiles_select_own on public.profiles for select
      using (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
      and policyname = 'profiles_insert_own'
  ) then
    create policy profiles_insert_own on public.profiles for insert
      with check (auth.uid() = id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'profiles'
      and policyname = 'profiles_update_own'
  ) then
    create policy profiles_update_own on public.profiles for update
      using (auth.uid() = id)
      with check (auth.uid() = id);
  end if;
end;
$$;

-- ------------------------------------------------------------------
-- Guard: a client session may set account_type once (first selection);
-- afterwards the value is locked and only the service role (admin
-- flows) may change it. This prevents self-escalation to privileged
-- or verified roles through the UPDATE policy.
create or replace function public.profiles_guard_account_type()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claims json;
  v_is_service_role boolean;
begin
  v_claims := nullif(current_setting('request.jwt.claims', true), '')::json;
  v_is_service_role := coalesce(v_claims ->> 'role', current_user) = 'service_role';

  if not v_is_service_role
     and tg_op = 'UPDATE'
     and old.account_type is not null
     and new.account_type is distinct from old.account_type
  then
    raise exception 'account_type is locked; changes require the service role';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_account_type on public.profiles;
create trigger profiles_guard_account_type
  before update on public.profiles
  for each row execute function public.profiles_guard_account_type();
