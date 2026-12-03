import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, json, generateCode, hashCode, normalizePhone, randomSalt } from '../_shared/otp.ts';

const RESEND_COOLDOWN_SECONDS = 90;
const MAX_SENDS_PER_HOUR = 5;
const CODE_TTL_SECONDS = 300;

// Melipayamak pattern SMS (option A): the app generates the code and sends it
// through the approved pattern body. Melipayamak only delivers the SMS.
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

  const { data: recent, error: recentError } = await db
    .from('otp_codes')
    .select('created_at')
    .eq('phone', phone)
    .gte('created_at', new Date(Date.now() - 3600_000).toISOString())
    .order('created_at', { ascending: false });

  if (recentError) return json({ error: 'internal_error' }, 500);

  const sentLastHour = recent?.length ?? 0;
  if (sentLastHour >= MAX_SENDS_PER_HOUR) {
    return json({ error: 'too_many_requests', retryAfter: 3600 }, 429);
  }
  if (recent && recent.length > 0) {
    const elapsed = Math.floor((Date.now() - new Date(recent[0].created_at).getTime()) / 1000);
    if (elapsed < RESEND_COOLDOWN_SECONDS) {
      return json({ error: 'cooldown', retryAfter: RESEND_COOLDOWN_SECONDS - elapsed }, 429);
    }
  }

  const code = generateCode();
  const salt = randomSalt();
  const codeHash = await hashCode(code, salt);
  const expiresAt = new Date(Date.now() + CODE_TTL_SECONDS * 1000).toISOString();

  const { error: insertError } = await db
    .from('otp_codes')
    .insert({ phone, salt, code_hash: codeHash, expires_at: expiresAt });

  if (insertError) {
    return json({ error: 'cooldown', retryAfter: RESEND_COOLDOWN_SECONDS }, 429);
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
    });

    const data = await res.json();
    const delivered = res.ok && data?.RetStatus === 1 && Number(data?.Value) > 0;
    if (!delivered) {
      console.error('melipayamak send failed', {
        httpStatus: res.status,
        retStatus: data?.RetStatus,
        strRetStatus: data?.StrRetStatus,
      });
      await db.from('otp_codes').delete().eq('phone', phone).eq('consumed', false);
      return json({ error: 'sms_send_failed' }, 502);
    }
  } catch (e) {
    console.error('melipayamak request error', e instanceof Error ? e.message : e);
    await db.from('otp_codes').delete().eq('phone', phone).eq('consumed', false);
    return json({ error: 'sms_provider_unreachable' }, 502);
  }

  return json({ sent: true, cooldownSeconds: RESEND_COOLDOWN_SECONDS, expiresIn: CODE_TTL_SECONDS });
});
