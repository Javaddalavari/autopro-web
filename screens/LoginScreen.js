import React, { useState } from 'react';
import { View, TextInput, Alert, StyleSheet } from 'react-native';
import { AppText, Button } from '../ui';
import { colors, font } from '../theme';

export default function LoginScreen({ onVerified }) {
  const [step, setStep] = useState(0); // 0: phone, 1: otp
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');

  if (step === 0) {
    return (
      <View style={{ paddingTop: 60 }}>
        <AppText bold style={{ fontSize: 28, color: colors.accent }}>کاراه</AppText>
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
        <Button
          title="دریافت کد تأیید"
          onPress={() => {
            if (phone.trim().length < 10) {
              Alert.alert('خطا', 'شمارهٔ موبایل را کامل وارد کنید.');
              return;
            }
            setStep(1);
          }}
        />
      </View>
    );
  }

  return (
    <View style={{ paddingTop: 60 }}>
      <AppText bold style={{ fontSize: 18, marginBottom: 8 }}>کد تأیید را وارد کنید</AppText>
      <AppText style={{ color: colors.muted }}>
        کد چهاررقمی به {phone} ارسال شد. (نمونهٔ آزمایشی: هر کد چهاررقمی پذیرفته می‌شود)
      </AppText>
      <TextInput
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="۱۲۳۴"
        placeholderTextColor={colors.muted}
        style={[s.input, { marginTop: 16 }]}
      />
      <Button
        title="تأیید و ادامه"
        onPress={() => {
          if (code.trim().length < 4) {
            Alert.alert('خطا', 'کد چهاررقمی را وارد کنید.');
            return;
          }
          onVerified(phone);
        }}
      />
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
});
