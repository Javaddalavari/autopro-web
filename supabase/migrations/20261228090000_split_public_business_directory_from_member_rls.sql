-- Keep public directory reads separate from authenticated membership checks.
-- The old PUBLIC policy invoked has_active_business_role() for anon requests,
-- but that helper is intentionally executable only by authenticated users.

drop policy if exists businesses_public_or_member_read on public.businesses;
drop policy if exists businesses_public_verified_read on public.businesses;
drop policy if exists businesses_owner_or_member_read on public.businesses;

create policy businesses_public_verified_read
on public.businesses
for select
to anon, authenticated
using (
  verification_status = 'verified'::public.business_status
  and is_active = true
);

create policy businesses_owner_or_member_read
on public.businesses
for select
to authenticated
using (
  owner_id = (select auth.uid())
  or public.is_admin()
  or public.has_active_business_role(id)
);
