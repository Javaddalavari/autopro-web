CREATE OR REPLACE FUNCTION public.profiles_guard_role_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
  -- Trusted server-side operations have no end-user auth.uid(); retain their
  -- ability to provision profiles while protecting browser/mobile callers.
  IF auth.uid() IS NOT NULL
     AND current_setting('app.allow_account_type_change', true) IS DISTINCT FROM 'on' THEN
    IF TG_OP = 'INSERT' AND (
      NEW.account_type <> 'driver' OR NEW.onboarding_completed
    ) THEN
      RAISE EXCEPTION 'Role must be registered through set_my_account_type';
    END IF;

    IF TG_OP = 'UPDATE' AND (
      NEW.account_type IS DISTINCT FROM OLD.account_type OR
      NEW.onboarding_completed IS DISTINCT FROM OLD.onboarding_completed
    ) THEN
      RAISE EXCEPTION 'Role must be registered through set_my_account_type';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS profiles_guard_role_change ON public.profiles;
CREATE TRIGGER profiles_guard_role_change
BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.profiles_guard_role_change();
