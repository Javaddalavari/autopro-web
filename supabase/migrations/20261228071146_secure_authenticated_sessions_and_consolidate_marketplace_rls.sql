-- Production RLS hardening: deny anonymous-authenticated sessions on tables with
-- authenticated policies while retaining public read access through the anon role.
DO $$
DECLARE
  policy_target record;
BEGIN
  FOR policy_target IN
    SELECT DISTINCT p.schemaname, p.tablename
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND EXISTS (
        SELECT 1
        FROM unnest(p.roles) role_name
        WHERE role_name::text = 'authenticated'
      )
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS authenticated_permanent_users_only ON %I.%I',
      policy_target.schemaname,
      policy_target.tablename
    );
    EXECUTE format(
      'CREATE POLICY authenticated_permanent_users_only ON %I.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((SELECT auth.jwt() ->> ''is_anonymous'') IS DISTINCT FROM ''true'') WITH CHECK ((SELECT auth.jwt() ->> ''is_anonymous'') IS DISTINCT FROM ''true'')',
      policy_target.schemaname,
      policy_target.tablename
    );
  END LOOP;
END
$$;

-- Separate public catalogue reads from authenticated owner/member reads.
DROP POLICY IF EXISTS businesses_member_read ON public.businesses;
DROP POLICY IF EXISTS businesses_owner_or_member_read ON public.businesses;
DROP POLICY IF EXISTS businesses_public_verified_read ON public.businesses;
DROP POLICY IF EXISTS businesses_authenticated_read ON public.businesses;

CREATE POLICY businesses_public_verified_read ON public.businesses
  FOR SELECT TO anon
  USING (
    verification_status = 'verified'::public.business_status
    AND is_active = true
  );

CREATE POLICY businesses_authenticated_read ON public.businesses
  FOR SELECT TO authenticated
  USING (
    (verification_status = 'verified'::public.business_status AND is_active = true)
    OR owner_id = (SELECT auth.uid())
    OR public.is_admin()
    OR public.has_active_business_role(id)
  );

DROP POLICY IF EXISTS listings_owner_read ON public.listings;
DROP POLICY IF EXISTS listings_public_verified_read ON public.listings;
DROP POLICY IF EXISTS listings_public_verified_anon_read ON public.listings;
DROP POLICY IF EXISTS listings_authenticated_read ON public.listings;

CREATE POLICY listings_public_verified_anon_read ON public.listings
  FOR SELECT TO anon
  USING (
    is_active
    AND EXISTS (
      SELECT 1
      FROM public.businesses b
      WHERE b.id = listings.business_id
        AND b.verification_status = 'verified'::public.business_status
        AND b.is_active = true
    )
  );

CREATE POLICY listings_authenticated_read ON public.listings
  FOR SELECT TO authenticated
  USING (
    (
      is_active
      AND EXISTS (
        SELECT 1
        FROM public.businesses b
        WHERE b.id = listings.business_id
          AND b.verification_status = 'verified'::public.business_status
          AND b.is_active = true
      )
    )
    OR public.owns_business(business_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS compatibility_owner_admin_read ON public.vehicle_compatibility;
DROP POLICY IF EXISTS compatibility_public_visible_listing_read ON public.vehicle_compatibility;
DROP POLICY IF EXISTS compatibility_public_visible_listing_anon_read ON public.vehicle_compatibility;
DROP POLICY IF EXISTS compatibility_authenticated_read ON public.vehicle_compatibility;

CREATE POLICY compatibility_public_visible_listing_anon_read ON public.vehicle_compatibility
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.listings l
      JOIN public.businesses b ON b.id = l.business_id
      WHERE l.id = vehicle_compatibility.listing_id
        AND l.is_active = true
        AND b.verification_status = 'verified'::public.business_status
        AND b.is_active = true
    )
  );

CREATE POLICY compatibility_authenticated_read ON public.vehicle_compatibility
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.listings l
      JOIN public.businesses b ON b.id = l.business_id
      WHERE l.id = vehicle_compatibility.listing_id
        AND l.is_active = true
        AND b.verification_status = 'verified'::public.business_status
        AND b.is_active = true
    )
    OR EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = vehicle_compatibility.listing_id
        AND public.owns_business(l.business_id)
    )
    OR public.is_admin()
  );

-- Keep the timestamped seller/status index; remove its exact duplicate.
DROP INDEX IF EXISTS public.product_orders_seller_status_idx;
