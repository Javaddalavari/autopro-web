import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, json, normalizeCode, normalizePhone } from '../_shared/otp.ts';

// Identity convention: each phone maps to exactly one auth user with a
// deterministic internal email. Verification, attempt counting, expiry and
// one-time consumption are atomic in Postgres (verify_otp_code /
// consume_otp_code with a per-phone advisory lock). The token_hash from
// admin.generateLink is exchanged by the client for a real Supabase
// session via auth.verifyOtp. No fake sessions, no admin API in the client.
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

  const { data: check, error: checkError } = await db.rpc('verify_otp_code', {
    p_phone: phone,
    p_code: code,
  });

  if (checkError) {
    console.error('verify_otp_code failed', checkError.message);
    return json({ error: 'internal_error' }, 500);
  }

  const status = check?.status;
  if (status !== 'ok') {
    if (status === 'wrong') {
      return json({ error: 'wrong_code', remainingAttempts: check.remainingAttempts }, 400);
    }
    const mapped: Record<string, string> = {
      not_found: 'invalid_or_expired',
      expired: 'code_expired',
      too_many_attempts: 'too_many_attempts',
    };
    return json({ error: mapped[status] ?? 'invalid_or_expired' }, 400);
  }

  const otpId: string = check.otpId;
  if (!otpId) return json({ error: 'internal_error' }, 500);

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

  // One-time consumption happens only after a session token exists.
  // A generateLink failure leaves the code unconsumed so the user can
  // retry the same code instead of burning it.
  const { data: consumed } = await db.rpc('consume_otp_code', { p_otp_id: otpId });
  if (consumed !== true) {
    return json({ error: 'code_already_used' }, 409);
  }

  // M1: a profiles upsert failure must not be silently ignored, but it also
  // must not destroy a valid session (the code is already consumed at this
  // point). The session is returned with an explicit non-secret warning so
  // the client can surface/profile-fix later; RoleScreen's saveRole will
  // still fail loudly if the row truly is missing.
  let profileSync = 'ok';
  if (userId) {
    const { error: profileError } = await db
      .from('profiles')
      .upsert({ id: userId, phone }, { onConflict: 'id' });
    if (profileError) {
      console.error('profiles upsert failed', profileError.message);
      profileSync = 'failed';
    }
  }

  return json({ tokenHash, type: 'magiclink', profileSync });
});
