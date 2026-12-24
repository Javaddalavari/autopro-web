-- 20261224000000_harden_otp_rpc.sql
-- Hardening OTP RPCs (audited; see security audit thread)
-- 1) Cleanup indexes (immutable predicates only)
CREATE INDEX IF NOT EXISTS otp_codes_expires_idx
  ON public.otp_codes (expires_at);
CREATE INDEX IF NOT EXISTS otp_codes_consumed_created_idx
  ON public.otp_codes (created_at) WHERE consumed = true;

-- 2) Cleanup helper
CREATE OR REPLACE FUNCTION public.cleanup_expired_otp_codes()
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_cnt integer;
begin
  delete from public.otp_codes
   where expires_at < now() - interval '24 hours'
      or (consumed = true and created_at < now() - interval '24 hours');
  get diagnostics v_cnt = row_count;
  return v_cnt;
end;
$function$;

REVOKE EXECUTE ON FUNCTION public.cleanup_expired_otp_codes()
  FROM PUBLIC, anon, authenticated;

-- 3) verify_otp_code: constant-time hash compare, no sleeps
CREATE OR REPLACE FUNCTION public.verify_otp_code(p_phone text, p_code text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_row public.otp_codes%rowtype;
  v_hash text;
  v_diff integer := 0;
  i integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('otp:' || p_phone, 0));

  select * into v_row
    from public.otp_codes
    where phone = p_phone and consumed = false
    order by created_at desc
    limit 1;

  if not found then
    return json_build_object('status', 'not_found');
  end if;

  if v_row.expires_at < now() then
    return json_build_object('status', 'expired');
  end if;

  if v_row.attempts >= 5 then
    return json_build_object('status', 'too_many_attempts');
  end if;

  v_hash := encode(extensions.digest(v_row.salt || ':' || p_code, 'sha256'), 'hex');

  -- constant-time comparison over the full 64 hex characters
  if length(v_hash) = 64 and length(v_row.code_hash) = 64 then
    for i in 1..64 loop
      v_diff := v_diff | (ascii(substr(v_hash, i, 1)) # ascii(substr(v_row.code_hash, i, 1)));
    end loop;
  else
    v_diff := 1;
  end if;

  if v_diff <> 0 then
    update public.otp_codes set attempts = attempts + 1 where id = v_row.id;
    return json_build_object('status', 'wrong', 'remainingAttempts', 5 - v_row.attempts - 1);
  end if;

  return json_build_object('status', 'ok', 'otpId', v_row.id);
end;
$function$;

-- 4) request_otp_code: original logic preserved verbatim; cleanup runs only
--    after all rate limits pass, right before the insert
CREATE OR REPLACE FUNCTION public.request_otp_code(p_phone text, p_code_hash text, p_salt text, p_expires_at timestamp with time zone, p_ip text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_last timestamptz;
  v_phone_count integer;
  v_ip_count integer;
  v_global_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('otp:global-cap', 0));

  select count(*) into v_global_count
    from public.otp_codes
    where created_at > now() - interval '1 hour';
  if v_global_count >= 200 then
    return json_build_object('status', 'global_rate_limited', 'retryAfter', 3600);
  end if;

  perform pg_advisory_xact_lock(hashtextextended('otp:' || p_phone, 0));

  select max(created_at) into v_last
    from public.otp_codes where phone = p_phone;
  if v_last is not null and v_last > now() - interval '90 seconds' then
    return json_build_object(
      'status', 'cooldown',
      'retryAfter', 90 - extract(epoch from (now() - v_last))::int
    );
  end if;

  select count(*) into v_phone_count
    from public.otp_codes
    where phone = p_phone and created_at > now() - interval '1 hour';
  if v_phone_count >= 5 then
    return json_build_object('status', 'phone_rate_limited', 'retryAfter', 3600);
  end if;

  if p_ip is not null then
    select count(*) into v_ip_count
      from public.otp_codes
      where ip = p_ip and created_at > now() - interval '1 hour';
    if v_ip_count >= 20 then
      return json_build_object('status', 'ip_rate_limited', 'retryAfter', 3600);
    end if;
  end if;

  -- opportunistic cleanup for accepted requests only, before inserting
  perform public.cleanup_expired_otp_codes();

  update public.otp_codes set consumed = true
    where phone = p_phone and consumed = false;

  insert into public.otp_codes (phone, salt, code_hash, expires_at, ip)
    values (p_phone, p_salt, p_code_hash, p_expires_at, p_ip);

  return json_build_object('status', 'ok');
end;
$function$;

-- 5) Explicit deny-all policies (hygiene; makes default-deny explicit)
DROP POLICY IF EXISTS otp_codes_deny_select ON public.otp_codes;
DROP POLICY IF EXISTS otp_codes_deny_insert ON public.otp_codes;
DROP POLICY IF EXISTS otp_codes_deny_update ON public.otp_codes;
DROP POLICY IF EXISTS otp_codes_deny_delete ON public.otp_codes;

CREATE POLICY otp_codes_deny_select ON public.otp_codes
  FOR SELECT TO anon, authenticated USING (false);
CREATE POLICY otp_codes_deny_insert ON public.otp_codes
  FOR INSERT TO anon, authenticated WITH CHECK (false);
CREATE POLICY otp_codes_deny_update ON public.otp_codes
  FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY otp_codes_deny_delete ON public.otp_codes
  FOR DELETE TO anon, authenticated USING (false);
