import React, { useState } from 'react';
import { View, TextInput, Alert, StyleSheet, ActivityIndicator } from 'react-native';
import { AppText, Button, Photo } from '../ui';
import { photos } from '../media';
import { colors, font } from '../theme';
import { supabase, isSupabaseConfigured, isDemoAuthEnabled } from '../supabase';

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function normalizePhone(raw) {
  let digits = String(raw)
    .split('')
    .map((ch) => {
      const fa = FA_DIGITS.indexOf(ch);
      if (fa > -1) return String(fa);
      const ar = AR_DIGITS.indexOf(ch);
      if (ar > -1) return String(ar);
      return ch;
    })
    .join('')
    .replace(/[^0-9+]/g, '');

  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('098')) digits = `98${digits.slice(3)}`;
  else if (!digits.startsWith('98') && digits.startsWith('0')) digits = `98${digits.slice(1)}`;
  else if (digits.length === 10 && digits.startsWith('9')) digits = `98${digits}`;
  return `+${digits}`;
}

export default function LoginScreen({ onVerified }) {
  const [step, setStep] = useState(0); // 0: phone, 1: otp (real auth only)
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const sendOtp = async () => {
    const e164 = normalizePhone(phone);
    if (!/^\+989\d{9}$/.test(e164)) {
      Alert.alert('خطا', 'شمارهٔ موبایل را کامل وارد کنید.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
    setLoading(false);
    if (error) {
      Alert.alert('خطا در ارسال کد', error.message);
      return;
    }
    setPhone(e164);
    setStep(1);
  };

  const verifyOtp = async () => {
    if (code.trim().length < 4) {
      Alert.alert('خطا', 'کد تأیید را وارد کنید.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      phone,
      token: code.trim(),
      type: 'sms',
    });
    if (error) {
      setLoading(false);
      Alert.alert('کد نامعتبر', error.message);
      return;
    }
    try {
      await onVerified(phone);
    } catch (e) {
      setLoading(false);
      Alert.alert('خطا', e?.message || 'ورود ناموفق بود. دوباره تلاش کنید.');
    }
  };

  if (isDemoAuthEnabled) {
    return (
      <View style={{ paddingTop: 60 }}>
        <AppText bold style={{ fontSize: 28, color: colors.gold }}>همراه مکانیک</AppText>
        <AppText style={{ color: colors.muted, marginTop: 6, marginBottom: 14 }}>
          تعمیرکار، امداد و قطعهٔ خودرو، نزدیک شما
        </AppText>
        <View style={s.demoBanner}>
          <AppText style={{ color: colors.gold2, fontSize: 13 }}>
            حالت توسعه — ورود نمایشی فقط با flag صریح فعال است.
          </AppText>
        </View>
        <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 6, marginTop: 14 }}>شمارهٔ موبایل</AppText>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="۰۹۱۲۱۲۳۴۵۶۷"
          placeholderTextColor={colors.muted}
          style={s.input}
        />
        <Button
          title="ورود نمایشی بدون احراز هویت واقعی"
          onPress={() => {
            const e164 = normalizePhone(phone);
            if (!/^\+989\d{9}$/.test(e164)) {
              Alert.alert('خطا', 'شمارهٔ موبایل را کامل وارد کنید.');
              return;
            }
            onVerified(e164);
          }}
        />
      </View>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <View style={{ paddingTop: 60 }}>
        <AppText bold style={{ fontSize: 28, color: colors.gold }}>همراه مکانیک</AppText>
        <View style={s.demoBanner}>
          <AppText style={{ color: colors.gold2, fontSize: 13 }}>
            احراز هویت پیکربندی نشده است.
          </AppText>
          <AppText style={{ color: colors.muted, fontSize: 13, marginTop: 6 }}>
            برای ورود واقعی، EXPO_PUBLIC_SUPABASE_URL و EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY را در تنظیمات build تنظیم کنید.
          </AppText>
        </View>
      </View>
    );
  }

  if (step === 0) {
    return (
      <View style={{ paddingTop: 60 }}>
        <AppText bold style={{ fontSize: 28, color: colors.gold }}>همراه مکانیک</AppText>
        <AppText style={{ color: colors.muted, marginTop: 6, marginBottom: 30 }}>
          تعمیرکار، امداد و قطعهٔ خودرو، نزدیک شما
        </AppText>
        <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>شمارهٔ موبایل</AppText>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="۰۹۱۲۱۲۳۴۵۶۷"
          placeholderTextColor={colors.muted}
          style={s.input}
        />
        {loading ? (
          <ActivityIndicator color={colors.gold} style={{ marginTop: 12 }} />
        ) : (
          <Button title="دریافت کد تأیید" onPress={sendOtp} />
        )}
      </View>
    );
  }

  return (
    <View style={{ paddingTop: 20 }}>
      <Photo uri={photos.hero} style={{ width: "100%", height: 150, borderRadius: 12, marginBottom: 16 }} />
      <AppText bold style={{ fontSize: 18, marginBottom: 8 }}>کد تأیید را وارد کنید</AppText>
      <AppText style={{ color: colors.muted }}>کد پیامک‌شده به {phone} را وارد کنید.</AppText>
      <TextInput
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
        placeholder="۱۲۳۴۵۶"
        placeholderTextColor={colors.muted}
        style={[s.input, { marginTop: 16 }]}
      />
      {loading ? (
        <ActivityIndicator color={colors.gold} style={{ marginTop: 12 }} />
      ) : (
        <Button title="تأیید و ادامه" onPress={verifyOtp} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  demoBanner: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.gold,
    borderRadius: 10,
    padding: 12,
  },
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
});
