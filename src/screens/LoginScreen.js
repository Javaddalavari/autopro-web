import React, { useEffect, useState } from 'react';
import { View, TextInput, StyleSheet, ActivityIndicator } from 'react-native';
import { AppText, Button } from '../ui';
import { colors, font } from '../theme';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const RESEND_COOLDOWN_SECONDS = 90;

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function toLatinDigits(input) {
  return input.replace(/[۰-۹٠-٩]/g, (d) => {
    const p = PERSIAN_DIGITS.indexOf(d);
    if (p >= 0) return String(p);
    return String(ARABIC_DIGITS.indexOf(d));
  });
}

function normalizePhone(raw) {
  let p = toLatinDigits(String(raw ?? '')).replace(/[\s\-()]/g, '');
  if (p.startsWith('+98')) p = '0' + p.slice(3);
  else if (p.startsWith('0098')) p = '0' + p.slice(4);
  else if (p.startsWith('98') && p.length === 12) p = '0' + p.slice(2);
  else if (p.length === 10 && p.startsWith('9')) p = '0' + p;
  return /^09\d{9}$/.test(p) ? p : null;
}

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

function describeError(code, payload) {
  if (payload?.retryAfter && RATE_LIMIT_ERRORS.includes(code)) {
    return `لطفاً ${payload.retryAfter} ثانیه دیگر دوباره تلاش کنید.`;
  }
  if (code === 'wrong_code' && payload?.remainingAttempts !== undefined) {
    return `کد واردشده صحیح نیست. ${payload.remainingAttempts} تلاش باقی مانده.`;
  }
  return errorMessages[code] || errorMessages.network_error;
}

async function callFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let payload = null;
    if (error.context && typeof error.context.json === 'function') {
      try {
        payload = await error.context.json();
      } catch {
        payload = null;
      }
    }
    throw { code: payload?.error || 'network_error', payload };
  }
  return data;
}

export default function LoginScreen({ onVerified }) {
  const [step, setStep] = useState(0); // 0: phone, 1: otp
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const requestOtp = async () => {
    const normalized = normalizePhone(phone);
    if (!normalized) {
      setError('لطفاً شماره موبایل معتبر (۱۱ رقم، با ۰۹) وارد کنید.');
      return;
    }
    setPhone(normalized);
    setBusy(true);
    setError('');
    try {
      const res = await callFunction('send-otp', { phone: normalized });
      setStep(1);
      setCode('');
      setCooldown(res?.cooldownSeconds || RESEND_COOLDOWN_SECONDS);
    } catch (e) {
      setError(describeError(e.code, e.payload));
    } finally {
      setBusy(false);
    }
  };

  const resendOtp = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await callFunction('send-otp', { phone });
      setCode('');
      setCooldown(res?.cooldownSeconds || RESEND_COOLDOWN_SECONDS);
    } catch (e) {
      setError(describeError(e.code, e.payload));
    } finally {
      setBusy(false);
    }
  };

  const backToPhoneStep = (errorCode) => {
    setStep(0);
    setCode('');
    setError(describeError(errorCode));
  };

  const verifyOtp = async () => {
    const normalized = toLatinDigits(code).replace(/\D/g, '');
    if (normalized.length !== 5) {
      setError('کد پنج‌رقمی را کامل وارد کنید.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await callFunction('verify-otp', { phone, code: normalized });
      const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: res.tokenHash,
        type: res.type,
      });
      if (verifyError) {
        backToPhoneStep('session_setup_failed');
        return;
      }
      if (res.profileSync === 'failed') {
        onVerified(phone, { profileSyncFailed: true });
        return;
      }
      onVerified(phone);
    } catch (e) {
      if (e.code === 'code_already_used' || e.code === 'session_setup_failed') {
        backToPhoneStep(e.code);
        return;
      }
      setError(describeError(e.code, e.payload));
    } finally {
      setBusy(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <View style={{ paddingTop: 60 }}>
        <AppText bold style={{ fontSize: 28, color: colors.gold }}>کاراه</AppText>
        <AppText style={{ color: colors.muted, marginTop: 6, marginBottom: 20 }}>
          تعمیرکار، امداد و قطعه خودرو، نزدیک شما
        </AppText>
        <View style={s.demoBanner}>
          <AppText style={{ color: colors.gold2, fontSize: 13 }}>
            حالت نمایشی: احراز هویت واقعی پیکربندی نشده است.
          </AppText>
          <AppText style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
            هیچ پیامکی ارسال نمی‌شود و نشست واقعی ساخته نمی‌شود. متغیرهای
            EXPO_PUBLIC_SUPABASE_URL و EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY را تنظیم کنید.
          </AppText>
        </View>
        <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>شماره موبایل</AppText>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="۰۹۱۲۱۲۳۴۵۶۷"
          placeholderTextColor={colors.muted}
          style={s.input}
        />
        <Button
          title="ورود نمایشی (بدون احراز هویت واقعی)"
          onPress={() => {
            const normalized = normalizePhone(phone);
            if (!normalized) {
              setError('لطفاً شماره موبایل معتبر وارد کنید.');
              return;
            }
            setError('');
            onVerified(normalized);
          }}
        />
        {!!error && <AppText style={s.error}>{error}</AppText>}
      </View>
    );
  }

  if (step === 0) {
    return (
      <View style={{ paddingTop: 60 }}>
        <AppText bold style={{ fontSize: 28, color: colors.gold }}>کاراه</AppText>
        <AppText style={{ color: colors.muted, marginTop: 6, marginBottom: 30 }}>
          تعمیرکار، امداد و قطعه خودرو، نزدیک شما
        </AppText>
        <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>شماره موبایل</AppText>
        <TextInput
          value={phone}
          onChangeText={(v) => setPhone(toLatinDigits(v).replace(/\D/g, ''))}
          keyboardType="phone-pad"
          maxLength={13}
          placeholder="۰۹۱۲۱۲۳۴۵۶۷"
          placeholderTextColor={colors.muted}
          style={s.input}
          editable={!busy}
        />
        <Button
          title={busy ? 'در حال ارسال…' : 'دریافت کد تأیید'}
          onPress={requestOtp}
          disabled={busy}
        />
        {busy && <ActivityIndicator color={colors.gold} style={{ marginTop: 12 }} />}
        {!!error && <AppText style={s.error}>{error}</AppText>}
      </View>
    );
  }

  return (
    <View style={{ paddingTop: 60 }}>
      <AppText bold style={{ fontSize: 18, marginBottom: 8 }}>کد تأیید را وارد کنید</AppText>
      <AppText style={{ color: colors.muted }}>
        کد پنج‌رقمی به {phone} پیامک شد.
      </AppText>
      <TextInput
        value={code}
        onChangeText={(v) => setCode(toLatinDigits(v).replace(/\D/g, ''))}
        keyboardType="number-pad"
        maxLength={5}
        placeholder="۱۲۳۴۵"
        placeholderTextColor={colors.muted}
        style={[s.input, { marginTop: 16 }]}
        editable={!busy}
      />
      <Button
        title={busy ? 'در حال بررسی…' : 'تأیید و ادامه'}
        onPress={verifyOtp}
        disabled={busy}
      />
      <Button
        title={cooldown > 0 ? `ارسال مجدد کد (${cooldown} ثانیه)` : 'ارسال مجدد کد'}
        onPress={resendOtp}
        disabled={busy || cooldown > 0}
        variant="ghost"
      />
      {busy && <ActivityIndicator color={colors.gold} style={{ marginTop: 12 }} />}
      {!!error && <AppText style={s.error}>{error}</AppText>}
    </View>
  );
}

const s = StyleSheet.create({
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 12,
    marginVertical: 6,
    marginBottom: 12,
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
  error: {
    color: '#e05a5a',
    marginTop: 12,
    fontSize: 13,
  },
  demoBanner: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.gold2,
    borderRadius: 10,
    padding: 12,
    marginBottom: 24,
  },
});
