import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, json, hashCode, normalizeCode, normalizePhone, timingSafeEqualHex } from '../_shared/otp.ts';

const MAX_ATTEMPTS = 5;

// Identity convention: each phone maps to exactly one auth user with a
// deterministic internal email. Only the hashed token from admin.generateLink
// is returned; the client exchanges it for a real Supabase session via
// auth.verifyOtp. No fake sessions, no admin API in the client.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) return json({ error: 'server_not_configured' }, 500);

  let payload: { phone?: string; code?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }

  const phone = normalizePhone(payload.phone ?? '');
  const code = normalizeCode(payload.code ?? '');
  if (!phone || !code) return json({ error: 'invalid_input' }, 400);

  const db = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

  const { data: otp, error: otpError } = await db
    .from('otp_codes')
    .select('id, salt, code_hash, attempts, expires_at')
    .eq('phone', phone)
    .eq('consumed', false)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (otpError) return json({ error: 'internal_error' }, 500);
  if (!otp) return json({ error: 'invalid_or_expired' }, 400);
  if (new Date(otp.expires_at).getTime() < Date.now()) return json({ error: 'code_expired' }, 400);
  if (otp.attempts >= MAX_ATTEMPTS) return json({ error: 'too_many_attempts' }, 429);

  const hash = await hashCode(code, otp.salt);
  if (!timingSafeEqualHex(hash, otp.code_hash)) {
    await db.from('otp_codes').update({ attempts: otp.attempts + 1 }).eq('id', otp.id);
    return json({ error: 'wrong_code', remainingAttempts: MAX_ATTEMPTS - otp.attempts - 1 }, 400);
  }

  const { error: consumeError } = await db
    .from('otp_codes')
    .update({ consumed: true })
    .eq('id', otp.id);
  if (consumeError) return json({ error: 'internal_error' }, 500);

  const email = `${phone}@otp.hamrahmechanic.ir`;
  const admin = db.auth.admin;

  let link = await admin.generateLink({ type: 'magiclink', email });
  if (link.error) {
    const { error: createError } = await admin.createUser({ email, email_confirm: true });
    if (createError && !/already registered|already exists/i.test(createError.message)) {
      console.error('createUser failed', createError.message);
      return json({ error: 'session_setup_failed' }, 500);
    }
    link = await admin.generateLink({ type: 'magiclink', email });
  }

  const tokenHash = link.data?.properties?.hashed_token;
  const userId = link.data?.user?.id;
  if (link.error || !tokenHash) {
    console.error('generateLink failed', link.error?.message);
    return json({ error: 'session_setup_failed' }, 500);
  }

  if (userId) {
    await db.from('profiles').upsert({ id: userId, phone }, { onConflict: 'id' });
  }

  return json({ tokenHash, type: 'magiclink' });
});
