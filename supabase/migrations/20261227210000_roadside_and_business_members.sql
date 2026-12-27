-- Hamrah Mechanic: roadside provider role and multi-user business membership.
-- Safe additive migration. Apply first in TEST; production rollout only after integration QA.

ALTER TYPE public.account_type ADD VALUE IF NOT EXISTS 'roadside';
ALTER TYPE public.business_type ADD VALUE IF NOT EXISTS 'roadside';

CREATE TABLE IF NOT EXISTS public.business_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role text NOT NULL CHECK (member_role IN (
    'manager','operator','technician','dispatcher','inventory_manager','finance_viewer'
  )),
  status text NOT NULL DEFAULT 'invited'
    CHECK (status IN ('invited','active','suspended','revoked')),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT business_members_business_user_unique UNIQUE (business_id, user_id)
);

CREATE INDEX IF NOT EXISTS business_members_user_status_idx
  ON public.business_members (user_id, status);
CREATE INDEX IF NOT EXISTS business_members_business_status_idx
  ON public.business_members (business_id, status);

ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.business_members FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.business_members TO authenticated;

DROP POLICY IF EXISTS business_members_select_self_owner_admin ON public.business_members;
CREATE POLICY business_members_select_self_owner_admin
  ON public.business_members FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.owns_business(business_id)
    OR public.is_admin()
  );

DROP POLICY IF EXISTS business_members_insert_owner_admin ON public.business_members;
CREATE POLICY business_members_insert_owner_admin
  ON public.business_members FOR INSERT TO authenticated
  WITH CHECK (
    (public.owns_business(business_id) OR public.is_admin())
    AND user_id <> (SELECT auth.uid())
    AND member_role IN ('manager','operator','technician','dispatcher','inventory_manager','finance_viewer')
    AND status = 'invited'
    AND (invited_by IS NULL OR invited_by = (SELECT auth.uid()) OR public.is_admin())
  );

DROP POLICY IF EXISTS business_members_update_owner_admin ON public.business_members;
CREATE POLICY business_members_update_owner_admin
  ON public.business_members FOR UPDATE TO authenticated
  USING (public.owns_business(business_id) OR public.is_admin())
  WITH CHECK (
    (public.owns_business(business_id) OR public.is_admin())
    AND member_role IN ('manager','operator','technician','dispatcher','inventory_manager','finance_viewer')
  );

DROP POLICY IF EXISTS business_members_delete_owner_admin ON public.business_members;
CREATE POLICY business_members_delete_owner_admin
  ON public.business_members FOR DELETE TO authenticated
  USING (public.owns_business(business_id) OR public.is_admin());

-- Permit only matching roadside profiles to register roadside businesses.
DROP POLICY IF EXISTS businesses_insert_owner ON public.businesses;
CREATE POLICY businesses_insert_owner
  ON public.businesses FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND verification_status = 'pending'
    AND is_active = false
    AND verified_at IS NULL
    AND rejection_reason IS NULL
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND (
          (businesses.business_type = 'shop' AND p.account_type = 'shop')
          OR (businesses.business_type = 'mobile' AND p.account_type = 'mobile')
          OR (businesses.business_type = 'parts' AND p.account_type = 'parts')
          OR (businesses.business_type = 'roadside' AND p.account_type = 'roadside')
        )
    )
  );
