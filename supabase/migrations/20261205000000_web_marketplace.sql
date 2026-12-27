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
  ('تعمیرگاه مرکزی نوین', 'shop', 'تهران', 'light', 'موتور و گیربکس', 'خیابان آزادی، نرسیده به میدان آزادی', '۸ تا ۱۹', 450000, 4.7, '02112345678', false),
  ('امداد خودرو آرمان', 'mobile', 'تهران', 'light', 'یدک‌کش، باتری، پنچرگیری', 'سیار، سراسر تهران', '۲۴ ساعته', 300000, 4.5, '09120000001', false),
  ('لوازم یدکی پارس‌قطعه', 'parts', 'تهران', 'light', 'قطعات پژو و سمند', 'جمهوری، کوچه‌ی لوازم یدکی', '۹ تا ۲۰', 1850000, 4.3, '02187654321', false),
  ('تعمیرگاه سنگین راه‌آهن', 'shop', 'تهران', 'heavy', 'کامیون و اتوبوس', 'جاده‌ی ساوه، کیلومتر ۱۲', '۷ تا ۱۸', 1200000, 4.6, '02155550000', false),
  ('تعمیرگاه رضوی', 'shop', 'مشهد', 'light', 'برق و انژکتور', 'بلوار وکیل‌آباد', '۸ تا ۱۸', 380000, 4.4, '05133334444', false),
  ('امداد سیار توس', 'mobile', 'مشهد', 'heavy', 'جرثقیل و یدک‌کش سنگین', 'سیار، مشهد و حومه', '۲۴ ساعته', 900000, 4.2, '09150000002', false),
  ('قطعات نقش جهان', 'parts', 'اصفهان', 'light', 'قطعات خودروهای وارداتی', 'خیابان چهارباغ بالا', '۹ تا ۲۱', 2400000, 4.8, '03132221111', false),
  ('تعمیرگاه زاینده‌رود', 'shop', 'اصفهان', 'light', 'جلوبندی و ترمز', 'خیابان مصلی', '۸ تا ۱۹', 420000, 4.5, '03136667777', false),
  ('سیار باتری شیراز', 'mobile', 'شیراز', 'light', 'باتری و استارت', 'سیار، شیراز', '۸ تا ۲۴', 250000, 4.6, '09170000003', false),
  ('تعمیرگاه تبریز موتور', 'shop', 'تبریز', 'light', 'موتور و تنظیم', 'خیابان امام', '۸ تا ۱۸', 400000, 4.4, '04135556666', false)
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
