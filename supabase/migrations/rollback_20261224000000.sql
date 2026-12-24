-- rollback_20261224000000.sql
-- Restores the exact pre-migration definitions (extracted from
-- pg_get_functiondef of the production/test database before the change).

DROP POLICY IF EXISTS otp_codes_deny_select ON public.otp_codes;
DROP POLICY IF EXISTS otp_codes_deny_insert ON public.otp_codes;
DROP POLICY IF EXISTS otp_codes_deny_update ON public.otp_codes;
DROP POLICY IF EXISTS otp_codes_deny_delete ON public.otp_codes;

CREATE OR REPLACE FUNCTION public.verify_otp_code(p_phone text, p_code text)
 RETURNS json LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_row public.otp_codes%rowtype;
  v_hash text;
begin
  perform pg_advisory_xact_lock(hashtextextended('otp:' || p_phone, 0));
  select * into v_row
    from public.otp_codes
    where phone = p_phone and consumed = false
    order by created_at desc limit 1;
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
  if v_hash <> v_row.code_hash then
    update public.otp_codes set attempts = attempts + 1 where id = v_row.id;
    return json_build_object('status', 'wrong', 'remainingAttempts', 5 - v_row.attempts - 1);
  end if;
  return json_build_object('status', 'ok', 'otpId', v_row.id);
end;
$function$;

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

  update public.otp_codes set consumed = true
    where phone = p_phone and consumed = false;

  insert into public.otp_codes (phone, salt, code_hash, expires_at, ip)
    values (p_phone, p_salt, p_code_hash, p_expires_at, p_ip);

  return json_build_object('status', 'ok');
end;
$function$;

DROP FUNCTION IF EXISTS public.cleanup_expired_otp_codes();
DROP INDEX IF EXISTS public.otp_codes_expires_idx;
DROP INDEX IF EXISTS public.otp_codes_consumed_created_idx;
