-- ============================================================
-- همراه مکانیک — اسکریپت یکپارچه‌ی استقرار (اجرای دستی)
--
-- روش استفاده:
--   1. وارد https://supabase.com/dashboard شوید و پروژه را باز کنید.
--   2. از منوی کنار، SQL Editor را انتخاب کنید و New query بزنید.
--   3. کل محتوای همین فایل را یکجا کپی و Paste کنید و Run بزنید.
--
-- این اسکریپت دفاعی است: دو مایگریشن به ترتیب اجرا می‌شوند
--   (۱) احراز هویت OTP   (۲) بازارگاه وب
-- و روی پروژه‌ی موجود چیزی را ALTER یا بازنویسی نمی‌کند.
-- پس از اجرای موفق، پیام «Success. No rows returned» را می‌بینید.
-- ============================================================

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
-- Profiles: baseline for FRESH environments only. The production table
-- already exists with account_type (NOT NULL, default 'driver'),
-- onboarding_completed, its own RLS state, its own policies, and the
-- existing triggers profiles_guard_sensitive_fields and
-- profiles_set_updated_at plus the official RPC set_my_account_type.
-- On a pre-existing table NOTHING below runs: no RLS flip, no policy
-- creation, no trigger changes.
do $$
begin
  if to_regclass('public.profiles') is null then
    create table public.profiles (
      id uuid primary key references auth.users(id) on delete cascade,
      phone text not null unique,
      full_name text,
      account_type text not null default 'driver',
      city text,
      avatar_path text,
      low_data_mode boolean not null default false,
      onboarding_completed boolean not null default false,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    alter table public.profiles enable row level security;

    create policy profiles_select_own on public.profiles for select
      using (auth.uid() = id);
    create policy profiles_insert_own on public.profiles for insert
      with check (auth.uid() = id);
    create policy profiles_update_own on public.profiles for update
      using (auth.uid() = id)
      with check (auth.uid() = id);
  end if;
end;
$$;

-- ------------------------------------------------------------------
-- The production database already enforces account_type changes through
-- the existing profiles_guard_sensitive_fields trigger and the official
-- public.set_my_account_type(p_account_type account_type) RPC (which sets
-- app.allow_account_type_change, records the role and completes
-- onboarding). A second guard would conflict with that flow, so this
-- migration's own guard is removed; the existing trigger and RPC are
-- never rewritten or dropped here.
drop trigger if exists profiles_guard_account_type on public.profiles;
drop function if exists public.profiles_guard_account_type();

-- ============================================================
-- بخش ۲: بازارگاه وب (کسب‌وکار، درخواست، پیشنهاد)
-- ============================================================

-- Marketplace tables for the web app (hamrah-mechanic).
--
-- Notes:
-- * All CREATE TABLE statements use IF NOT EXISTS and never ALTER existing
--   production tables (profiles is owned by the OTP auth migration).
-- * Businesses/requests/offers are new tables; the seed only runs when the
--   table is empty so re-running the migration is safe.
-- * account_type on profiles stays managed by its own migration/RPC; we only
--   reference profiles(id) for ownership.

create extension if not exists pgcrypto with schema extensions;

-- ------------------------------------------------------------------
-- Businesses (تعمیرگاه / تعمیرکار سیار / فروشنده‌ی قطعات)
create table if not exists public.businesses (
  id bigint generated always as identity primary key,
  name text not null,
  type text not null check (type in ('shop', 'mobile', 'parts')),
  city text not null,
  cls text not null default 'light' check (cls in ('light', 'heavy')),
  spec text,
  addr text,
  hours text,
  price bigint not null default 0,
  rating numeric(2, 1) not null default 0,
  phone text,
  verified boolean not null default false,
  owner_profile uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists businesses_city_idx on public.businesses (city);

alter table public.businesses enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'businesses' and policyname = 'businesses_read_all'
  ) then
    create policy businesses_read_all on public.businesses
      for select using (true);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'businesses' and policyname = 'businesses_insert_own'
  ) then
    create policy businesses_insert_own on public.businesses
      for insert to authenticated
      with check (owner_profile = auth.uid() or owner_profile is null);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'businesses' and policyname = 'businesses_update_own'
  ) then
    create policy businesses_update_own on public.businesses
      for update to authenticated
      using (owner_profile = auth.uid());
  end if;
end $$;

-- Seed demo businesses only when the table is empty.
insert into public.businesses (name, type, city, cls, spec, addr, hours, price, rating, phone, verified)
select * from (values
  ('تعمیرگاه مرکزی نوین', 'shop', 'تهران', 'light', 'موتور و گیربکس', 'خیابان آزادی، نرسیده به میدان آزادی', '۸ تا ۱۹', 450000, 4.7, '02112345678', true),
  ('امداد خودرو آرمان', 'mobile', 'تهران', 'light', 'یدک‌کش، باتری، پنچرگیری', 'سیار، سراسر تهران', '۲۴ ساعته', 300000, 4.5, '09120000001', true),
  ('لوازم یدکی پارس‌قطعه', 'parts', 'تهران', 'light', 'قطعات پژو و سمند', 'جمهوری، کوچه‌ی لوازم یدکی', '۹ تا ۲۰', 1850000, 4.3, '02187654321', true),
  ('تعمیرگاه سنگین راه‌آهن', 'shop', 'تهران', 'heavy', 'کامیون و اتوبوس', 'جاده‌ی ساوه، کیلومتر ۱۲', '۷ تا ۱۸', 1200000, 4.6, '02155550000', true),
  ('تعمیرگاه رضوی', 'shop', 'مشهد', 'light', 'برق و انژکتور', 'بلوار وکیل‌آباد', '۸ تا ۱۸', 380000, 4.4, '05133334444', true),
  ('امداد سیار توس', 'mobile', 'مشهد', 'heavy', 'جرثقیل و یدک‌کش سنگین', 'سیار، مشهد و حومه', '۲۴ ساعته', 900000, 4.2, '09150000002', true),
  ('قطعات نقش جهان', 'parts', 'اصفهان', 'light', 'قطعات خودروهای وارداتی', 'خیابان چهارباغ بالا', '۹ تا ۲۱', 2400000, 4.8, '03132221111', true),
  ('تعمیرگاه زاینده‌رود', 'shop', 'اصفهان', 'light', 'جلوبندی و ترمز', 'خیابان مصلی', '۸ تا ۱۹', 420000, 4.5, '03136667777', true),
  ('سیار باتری شیراز', 'mobile', 'شیراز', 'light', 'باتری و استارت', 'سیار، شیراز', '۸ تا ۲۴', 250000, 4.6, '09170000003', true),
  ('تعمیرگاه تبریز موتور', 'shop', 'تبریز', 'light', 'موتور و تنظیم', 'خیابان امام', '۸ تا ۱۸', 400000, 4.4, '04135556666', true)
) as seed(name, type, city, cls, spec, addr, hours, price, rating, phone, verified)
where not exists (select 1 from public.businesses limit 1);

-- ------------------------------------------------------------------
-- Service requests from drivers
create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  user_profile uuid references public.profiles (id) on delete set null,
  city text not null,
  vehicle text,
  vehicle_year text,
  service text,
  time_pref text,
  description text,
  status text not null default 'open' check (status in ('open', 'booked', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists requests_user_created_idx
  on public.requests (user_profile, created_at desc);

alter table public.requests enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'requests' and policyname = 'requests_insert_own'
  ) then
    create policy requests_insert_own on public.requests
      for insert to authenticated
      with check (user_profile = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'requests' and policyname = 'requests_select_own'
  ) then
    create policy requests_select_own on public.requests
      for select to authenticated
      using (user_profile = auth.uid());
  end if;
end $$;

-- ------------------------------------------------------------------
-- Price offers submitted by businesses
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests (id) on delete cascade,
  business_id bigint not null references public.businesses (id) on delete cascade,
  price bigint not null,
  eta text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);

create index if not exists offers_request_idx on public.offers (request_id);

alter table public.offers enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies where tablename = 'offers' and policyname = 'offers_insert_authenticated'
  ) then
    create policy offers_insert_authenticated on public.offers
      for insert to authenticated with check (true);
  end if;

  if not exists (
    select 1 from pg_policies where tablename = 'offers' and policyname = 'offers_select_request_owner'
  ) then
    create policy offers_select_request_owner on public.offers
      for select to authenticated
      using (
        exists (
          select 1 from public.requests r
          where r.id = offers.request_id and r.user_profile = auth.uid()
        )
      );
  end if;
end $$;
