DROP POLICY IF EXISTS businesses_public_read ON public.businesses;
DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
ALTER FUNCTION public.profiles_guard_role_change() SET search_path = '';
