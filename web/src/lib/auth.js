import { isSupabaseConfigured, supabase } from './supabase.js';

const errorMessages = {
  invalid_phone: 'شماره موبایل معتبر نیست.',
  phone_rate_limited: 'تعداد درخواست‌های این شماره بیش از حد مجاز است. یک ساعت دیگر تلاش کنید.',
  ip_rate_limited: 'تعداد درخواست‌ها از این شبکه بیش از حد مجاز است. کمی بعد تلاش کنید.',
  global_rate_limited: 'تعداد درخواست‌های ارسال کد در کل سیستم موقتاً به سقف رسیده است. لطفاً یک ساعت دیگر تلاش کنید.',
  code_already_used: 'این کد قبلاً استفاده یا مصرف شده است. پس از پایان زمان انتظار، دکمه «ارسال مجدد کد» را بزنید تا کد جدید دریافت کنید.',
  internal_error: 'خطای داخلی سرور. دوباره تلاش کنید.',
  invalid_input: 'شماره یا کد واردشده معتبر نیست.',
  too_many_requests: 'تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.',
  sms_send_failed: 'ارسال پیامک با خطا مواجه شد. دوباره تلاش کنید.',
  sms_provider_unreachable: 'سرویس پیامک در دسترس نیست. دوباره تلاش کنید.',
  wrong_code: 'کد واردشده صحیح نیست.',
  code_expired: 'کد منقضی شده است. کد جدید درخواست کنید.',
  invalid_or_expired: 'کد معتبر نیست یا منقضی شده است. کد جدید درخواست کنید.',
  too_many_attempts: 'تعداد تلاش‌های ناموفق زیاد است. کد جدید درخواست کنید.',
  session_setup_failed: 'ورود ناموفق بود. به مرحله شماره موبایل برمی‌گردیم؛ پس از پایان زمان انتظار، کد جدید دریافت کنید.',
  server_not_configured: 'سرور پیکربندی نشده است.',
  sms_provider_not_configured: 'سرویس پیامک هنوز پیکربندی نشده است.',
  network_error: 'ارتباط با سرور برقرار نشد. اینترنت خود را بررسی کنید.',
};

const RATE_LIMIT_ERRORS = ['cooldown', 'too_many_requests', 'phone_rate_limited', 'ip_rate_limited', 'global_rate_limited'];

export function describeError(code, payload) {
  if (payload?.retryAfter && RATE_LIMIT_ERRORS.includes(code)) {
    return `لطفاً ${payload.retryAfter.toLocaleString('fa-IR')} ثانیه دیگر دوباره تلاش کنید.`;
  }
  if (code === 'wrong_code' && payload?.remainingAttempts !== undefined) {
    return `کد واردشده صحیح نیست. ${payload.remainingAttempts.toLocaleString('fa-IR')} تلاش باقی مانده.`;
  }
  return errorMessages[code] || errorMessages.network_error;
}

export function toLatinDigits(value) {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  return String(value ?? '').replace(/[۰-۹٠-٩]/g, (d) => {
    const i = fa.indexOf(d);
    return String(i >= 0 ? i : ar.indexOf(d));
  });
}

export function normalizePhone(raw) {
  let p = toLatinDigits(raw).replace(/[\s\-()]/g, '');
  if (p.startsWith('+98')) p = '0' + p.slice(3);
  else if (p.startsWith('0098')) p = '0' + p.slice(4);
  else if (p.startsWith('98') && p.length === 12) p = '0' + p.slice(2);
  else if (p.length === 10 && p.startsWith('9')) p = '0' + p;
  return /^09\d{9}$/.test(p) ? p : null;
}

export async function sendOtp(phone) {
  if (!isSupabaseConfigured) {
    throw { code: 'network_error', payload: null };
  }
  try {
    const { data, error } = await supabase.functions.invoke('send-otp', { body: { phone } });
    if (error) throw await functionError(error);
    return data;
  } catch (e) {
    if (e && e.code) throw e;
    throw { code: 'network_error', payload: null };
  }
}

export async function verifyOtp(phone, code) {
  if (!isSupabaseConfigured) {
    throw { code: 'network_error', payload: null };
  }
  const res = await supabase.functions.invoke('verify-otp', { body: { phone, code } });
  if (res.error) throw await functionError(res.error);
  const { error: verifyError } = await supabase.auth.verifyOtp({
    token_hash: res.data.tokenHash,
    type: res.data.type,
  });
  if (verifyError) {
    throw { code: 'session_setup_failed', payload: null };
  }
  return res.data;
}

export async function signOut() {
  if (isSupabaseConfigured) await supabase.auth.signOut();
}

async function functionError(error) {
  let payload = null;
  if (error.context && typeof error.context.json === 'function') {
    try {
      payload = await error.context.json();
    } catch {
      payload = null;
    }
  }
  return { code: payload?.error || 'network_error', payload };
}
