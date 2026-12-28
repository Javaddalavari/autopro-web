drop policy if exists listings_public_or_owner_read on public.listings;
drop policy if exists listings_public_verified_read on public.listings;
drop policy if exists listings_owner_read on public.listings;

create policy listings_public_verified_read
on public.listings for select to anon, authenticated
using (
  is_active
  and exists (
    select 1 from public.businesses b
    where b.id = listings.business_id
      and b.verification_status = 'verified'::public.business_status
      and b.is_active = true
  )
);

create policy listings_owner_read
on public.listings for select to authenticated
using (
  public.owns_business(business_id) or public.is_admin()
);

drop policy if exists compatibility_read_visible_listing on public.vehicle_compatibility;
drop policy if exists compatibility_public_visible_listing_read on public.vehicle_compatibility;
drop policy if exists compatibility_owner_admin_read on public.vehicle_compatibility;

create policy compatibility_public_visible_listing_read
on public.vehicle_compatibility for select to anon, authenticated
using (
  exists (
    select 1
    from public.listings l
    join public.businesses b on b.id = l.business_id
    where l.id = vehicle_compatibility.listing_id
      and l.is_active = true
      and b.verification_status = 'verified'::public.business_status
      and b.is_active = true
  )
);

create policy compatibility_owner_admin_read
on public.vehicle_compatibility for select to authenticated
using (
  exists (
    select 1 from public.listings l
    where l.id = vehicle_compatibility.listing_id
      and public.owns_business(l.business_id)
  )
  or public.is_admin()
);
