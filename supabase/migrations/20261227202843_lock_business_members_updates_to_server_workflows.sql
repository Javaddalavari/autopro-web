-- Membership status changes are performed by trusted invitation Edge Functions only.
REVOKE UPDATE ON TABLE public.business_members FROM authenticated;
