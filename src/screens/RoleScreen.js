import React, { useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { AppText, Card, Photo } from '../ui';
import { photos } from '../media';
import { colors } from '../theme';

const ROLES = [
  ['driver', 'راننده', 'برای پیدا کردن تعمیرکار و قطعه', photos.driver],
  ['shop', 'تعمیرکار ثابت یا تعمیرگاه', 'نیازمند تأیید مدارک و اشتراک', photos.workshop],
  ['mobile', 'تعمیرکار سیار', 'نیازمند تأیید مدارک و اشتراک', photos.mobile],
  ['parts', 'فروشندهٔ قطعات', 'نیازمند تأیید مدارک و اشتراک', photos.parts],
  ['roadside', 'امداد خودرو', 'امداد جاده‌ای، اعزام نیرو و پشتیبانی ناوگان؛ نیازمند تأیید مدارک', photos.roadside],
];

export default function RoleScreen({ onPick, warning }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (key) => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await onPick(key);
    } catch (e) {
      setError(e?.message || 'ثبت نقش ناموفق بود. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ paddingTop: 30 }}>
      <AppText bold style={{ fontSize: 18, marginBottom: 14 }}>نوع حساب شما چیست؟</AppText>
      {!!warning && (
        <AppText style={{ color: colors.gold2, marginBottom: 10, fontSize: 13 }}>
          {warning}
        </AppText>
      )}
      {ROLES.map(([key, title, sub, uri]) => (
        <Card key={key} onPress={() => pick(key)} style={[{ padding: 10 }, busy ? { opacity: 0.5 } : null]}>
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
            <Photo uri={uri} style={{ width: 96, height: 76, borderRadius: 9 }} />
            <View style={{ flex: 1 }}>
              <AppText bold style={{ fontSize: 15 }}>{title}</AppText>
              <AppText style={{ color: colors.muted, marginTop: 4 }}>{sub}</AppText>
            </View>
          </View>
        </Card>
      ))}
      {busy && <ActivityIndicator color={colors.gold} style={{ marginTop: 10 }} />}
      {!!error && <AppText style={{ color: '#e05a5a', marginTop: 10, fontSize: 13 }}>{error}</AppText>}
      <AppText style={{ color: colors.muted, marginTop: 14, fontSize: 12 }}>
        انتخاب نقش به‌معنی تأیید صلاحیت حساب نیست؛ حساب‌های کسب‌وکار جداگانه بررسی و تأیید می‌شوند.
      </AppText>
    </View>
  );
}
