-- Hide known placeholder business records that were seeded for the prototype.
-- Source-only change: this migration has NOT been executed against any Supabase project.
-- owner_profile IS NULL plus exact sample phone values limits the update to demo seed rows.
update public.businesses
set verified = false,
    rating = 0,
    price = 0,
    phone = null
where owner_profile is null
  and phone in (
    '02112345678',
    '09120000001',
    '02187654321',
    '02155550000',
    '05133334444',
    '09150000002',
    '03132221111',
    '03136667777',
    '09170000003',
    '04135556666'
  );
