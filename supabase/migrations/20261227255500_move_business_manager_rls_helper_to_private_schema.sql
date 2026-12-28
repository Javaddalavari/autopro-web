CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;
CREATE OR REPLACE FUNCTION private.is_business_manager(p_business_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_members bm
    WHERE bm.business_id=p_business_id AND bm.user_id=(SELECT auth.uid())
      AND bm.status='active' AND bm.member_role='manager'
  );
$$;
REVOKE ALL ON FUNCTION private.is_business_manager(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.is_business_manager(uuid) TO authenticated;
DROP POLICY IF EXISTS business_members_select_self_owner_admin ON public.business_members;
CREATE POLICY business_members_select_self_owner_admin
  ON public.business_members FOR SELECT TO authenticated
  USING (
    user_id=(SELECT auth.uid()) OR public.owns_business(business_id)
    OR public.is_admin() OR private.is_business_manager(business_id)
  );
DROP FUNCTION IF EXISTS public.is_business_manager(uuid);
