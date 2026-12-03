-- Rollback of 20261204000000_otp_auth.sql
-- Run manually with: supabase db execute --file supabase/migrations/rollback_20261204000000.sql
-- The profiles table and its baseline policies are intentionally kept:
-- only OTP-specific objects are removed.
--
-- RLS state is NEVER changed by this rollback (M3/L2): if the migration
-- enabled RLS on profiles, that state remains after rollback. Reverting it
-- would change production access semantics, so it requires a deliberate,
-- documented decision, e.g.:
--   alter table public.profiles disable row level security;  -- review first!
-- Only run such a statement after auditing existing policies and access needs.

drop trigger if exists profiles_guard_account_type on public.profiles;
drop function if exists public.profiles_guard_account_type();
drop function if exists public.consume_otp_code(uuid);
drop function if exists public.verify_otp_code(text, text);
drop function if exists public.request_otp_code(text, text, text, timestamptz, text);
drop table if exists public.otp_codes;
