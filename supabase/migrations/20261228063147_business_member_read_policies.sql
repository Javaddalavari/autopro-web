-- Preserve public marketplace discovery while allowing active business members
-- to read their own business record for provider dashboards.
DROP POLICY IF EXISTS businesses_public_read ON public.businesses;
CREATE POLICY businesses_public_read
  ON public.businesses FOR SELECT
  USING (
    (verification_status = 'verified' AND is_active = true)
    OR owner_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS businesses_member_read ON public.businesses;
CREATE POLICY businesses_member_read
  ON public.businesses FOR SELECT TO authenticated
  USING (public.has_active_business_role(id));
