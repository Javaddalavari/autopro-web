-- Tighten marketplace offer creation.
-- This migration only changes policies on the new marketplace table.
-- It does not touch profiles, OTP functions, or any existing production table.

drop policy if exists offers_insert_authenticated on public.offers;

create policy offers_insert_owned_business on public.offers
  for insert to authenticated
  with check (
    price > 0
    and exists (
      select 1
      from public.businesses b
      where b.id = business_id
        and b.owner_profile = auth.uid()
        and b.verified = true
    )
    and exists (
      select 1
      from public.requests r
      where r.id = request_id
        and r.status = 'open'
    )
  );

-- Allow a business owner to review offers submitted by their own business.
drop policy if exists offers_select_own_business on public.offers;

create policy offers_select_own_business on public.offers
  for select to authenticated
  using (
    exists (
      select 1
      from public.businesses b
      where b.id = business_id
        and b.owner_profile = auth.uid()
    )
  );
