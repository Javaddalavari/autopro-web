import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, json, generateCode, hashCode, normalizePhone, randomSalt } from '../_shared/otp.ts';

const CODE_TTL_SECONDS = 300;

// Best-effort only (H1): x-forwarded-for can be spoofed by the client unless
// the platform's proxy overwrites it, which is not verifiable here. The IP
// limit is therefore cost-bounding per claimed network, NOT a definitive
// control; the atomic global cap in request_otp_code is the real backstop.
function clientIp(req: Request): string | null {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64) || null;
  return req.headers.get('cf-connecting-ip')?.slice(0, 64) || null;
}

// Melipayamak pattern SMS (option A): the app generates the code and sends it
// through the approved pattern body. Melipayamak only delivers the SMS.
// All rate limiting and code bookkeeping is atomic in Postgres
// (request_otp_code with a per-phone advisory lock).
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const username = Deno.env.get('MELIPAYAMAK_USERNAME');
  const password = Deno.env.get('MELIPAYAMAK_PASSWORD');
  const bodyId = Deno.env.get('MELIPAYAMAK_PATTERN_BODY_ID');

  if (!supabaseUrl || !serviceRoleKey) return json({ error: 'server_not_configured' }, 500);
  if (!username || !password || !bodyId) return json({ error: 'sms_provider_not_configured' }, 500);

  let payload: { phone?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }

  const phone = normalizePhone(payload.phone ?? '');
  if (!phone) return json({ error: 'invalid_phone' }, 400);

  const db = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  const code = generateCode();
  const salt = randomSalt();
  const codeHash = await hashCode(code, salt);
  const expiresAt = new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString();
  const ip = clientIp(req);

  const { data: decision, error: rpcError } = await db.rpc('request_otp_code', {
    p_phone: phone,
    p_code_hash: codeHash,
    p_salt: salt,
    p_expires_at: expiresAt,
    p_ip: ip,
  });

  if (rpcError) {
    console.error('request_otp_code failed', rpcError.message);
    return json({ error: 'internal_error' }, 500);
  }

  if (decision?.status !== 'ok') {
    return json(
      { error: decision?.status ?? 'phone_rate_limited', retryAfter: decision?.retryAfter ?? 3600 },
      429
    );
  }

  try {
    const res = await fetch('https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        username,
        password,
        to: phone,
        bodyId,
        text: code,
      }).toString(),
      // M4: never let a hanging provider request hold the function open.
      signal: AbortSignal.timeout(8000),
    });

    const data = await res.json();
    // M4: RetStatus may arrive as string; compare numerically and safely.
    const delivered =
      res.ok &&
      Number.isFinite(Number(data?.RetStatus)) &&
      Number(data?.RetStatus) === 1 &&
      Number(data?.Value) > 0;
    if (!delivered) {
      console.error('melipayamak send failed', {
        httpStatus: res.status,
        retStatus: data?.RetStatus,
        strRetStatus: data?.StrRetStatus,
      });
      // Invalidate the unused code; it still counts toward the hourly cap.
      await db.from('otp_codes').update({ consumed: true }).eq('phone', phone).eq('consumed', false);
      return json({ error: 'sms_send_failed' }, 502);
    }
  } catch (e) {
    console.error('melipayamak request error', e instanceof Error ? e.message : e);
    await db.from('otp_codes').update({ consumed: true }).eq('phone', phone).eq('consumed', false);
    return json({ error: 'sms_provider_unreachable' }, 502);
  }

  return json({ sent: true, cooldownSeconds: 90, expiresIn: CODE_TTL_SECONDS });
});
