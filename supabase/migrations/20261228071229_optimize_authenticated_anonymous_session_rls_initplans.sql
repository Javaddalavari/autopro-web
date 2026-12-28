-- Evaluate auth.jwt() once per statement in the restrictive RLS policies.
-- This preserves the anonymous-session guard while avoiding per-row initplan work.
DO $$
DECLARE
  policy_target record;
BEGIN
  FOR policy_target IN
    SELECT DISTINCT p.schemaname, p.tablename
    FROM pg_policies p
    WHERE p.schemaname = 'public'
      AND p.policyname = 'authenticated_permanent_users_only'
  LOOP
    EXECUTE format(
      'ALTER POLICY authenticated_permanent_users_only ON %I.%I USING (((SELECT auth.jwt()) ->> ''is_anonymous'') IS DISTINCT FROM ''true'') WITH CHECK (((SELECT auth.jwt()) ->> ''is_anonymous'') IS DISTINCT FROM ''true'')',
      policy_target.schemaname,
      policy_target.tablename
    );
  END LOOP;
END
$$;
