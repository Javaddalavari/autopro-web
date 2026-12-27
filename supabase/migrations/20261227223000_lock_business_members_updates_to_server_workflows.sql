-- Membership role, identity and status changes must use trusted server workflows.
-- RLS alone cannot prevent an owner from rewriting user_id/business_id on UPDATE.
REVOKE UPDATE ON TABLE public.business_members FROM authenticated;
