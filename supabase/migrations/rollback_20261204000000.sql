-- Rollback of 20261204000000_otp_auth.sql
-- Run manually with: supabase db execute --file supabase/migrations/rollback_20261204000000.sql
-- The profiles table and its baseline policies are intentionally kept:
-- only OTP-specific objects are removed.
--
-- RLS on profiles: the migration never touches RLS, policies, or triggers of
-- a PRE-EXISTING profiles table (the baseline table/RLS/policies are created
-- only on fresh environments where the table did not exist). This rollback
-- therefore also never changes production RLS state. The only profiles
-- object it removes is the migration's own guard trigger/function, which is
-- a no-op after the guard was removed from the migration itself.

drop trigger if exists profiles_guard_account_type on public.profiles;
drop function if exists public.profiles_guard_account_type();
drop function if exists public.consume_otp_code(uuid);
drop function if exists public.verify_otp_code(text, text);
drop function if exists public.request_otp_code(text, text, text, timestamptz, text);
drop table if exists public.otp_codes;
