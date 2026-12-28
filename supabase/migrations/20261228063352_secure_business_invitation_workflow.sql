CREATE TABLE IF NOT EXISTS public.business_invitation_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS business_invitation_attempts_inviter_created_idx
  ON public.business_invitation_attempts(inviter_id,created_at DESC);
ALTER TABLE public.business_invitation_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.business_invitation_attempts FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON TABLE public.business_invitation_attempts TO service_role;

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
