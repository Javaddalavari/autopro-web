-- Marketplace RLS hardening.
-- This file is a repository change only; it is NOT applied to any Supabase project.
-- Pending businesses remain private, owners cannot self-verify, and only verified
-- business owners can submit offers for open requests in their city.

drop policy if exists businesses_read_all on public.businesses;
drop policy if exists businesses_read_verified_or_own on public.businesses;
create policy businesses_read_verified_or_own on public.businesses
  for select
  using (verified = true or owner_profile = auth.uid());

drop policy if exists businesses_insert_own on public.businesses;
create policy businesses_insert_own on public.businesses
  for insert to authenticated
  with check (owner_profile = auth.uid() and verified = false);

-- Business profile edits are disabled until a server-side allowlist/RPC is added.
drop policy if exists businesses_update_own on public.businesses;

-- Verified businesses can see open requests in their own city to prepare offers.
drop policy if exists requests_select_open_for_verified_businesses on public.requests;
create policy requests_select_open_for_verified_businesses on public.requests
  for select to authenticated
  using (
    status = 'open'
    and exists (
      select 1
      from public.businesses b
      where b.owner_profile = auth.uid()
        and b.verified = true
        and b.city = requests.city
    )
  );

drop policy if exists offers_insert_authenticated on public.offers;
drop policy if exists offers_insert_owned_business on public.offers;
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
        and r.city = (
          select b.city from public.businesses b
          where b.id = business_id and b.owner_profile = auth.uid()
        )
    )
  );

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
