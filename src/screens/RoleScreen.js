import React, { useState } from 'react';
import { View, ActivityIndicator, ScrollView } from 'react-native';
import { AppText, Card, Photo, Button } from '../ui';
import { photos } from '../media';
import { colors } from '../theme';

const NAVY = '#082b50';
const BLUE = '#0759a8';
const YELLOW = '#ffc928';

const ROLES = [
  { key: 'driver', title: 'راننده', subtitle: 'جست‌وجو و دریافت خدمات', detail: 'ثبت خودرو، درخواست تعمیر و امداد', image: photos.driver },
  { key: 'repairer', title: 'تعمیرکار', subtitle: 'تعمیرگاه ثابت، سیار و امداد خودرو', detail: 'ارائه خدمات تخصصی و ثبت درخواست‌ها', image: photos.workshop },
  { key: 'seller', title: 'فروشنده قطعات', subtitle: 'عرضه و فروش قطعات خودرو', detail: 'معرفی فروشگاه و مدیریت سفارش‌ها', image: photos.parts },
];

const REPAIR_TYPES = [
  { key: 'shop', title: 'تعمیرگاه ثابت' },
  { key: 'mobile', title: 'تعمیرکار سیار' },
  { key: 'roadside', title: 'امداد خودرو' },
];

export default function RoleScreen({ onPick, warning }) {
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState('driver');
  const [repairType, setRepairType] = useState('shop');
  const [error, setError] = useState('');

  const plans = selected === 'driver'
    ? [{ name: 'رایگان', price: 'رایگان', note: 'برای کاربران عادی', features: ['جست‌وجوی خدمات و قطعات', 'ثبت و پیگیری درخواست‌ها'] }]
    : [
        { name: 'پایه', price: '۴۹۰٬۰۰۰', note: 'برای شروع فعالیت', features: ['معرفی کسب‌وکار', 'مدیریت اولیه درخواست‌ها'] },
        { name: 'حرفه‌ای', price: '۸۹۰٬۰۰۰', note: 'برای کسب‌وکارها', features: ['امکانات کامل‌تر', 'نمایش اولویت‌دار'] },
      ];

  const pick = async () => {
    if (busy) return;
    const accountType = selected === 'driver' ? 'driver' : selected === 'seller' ? 'parts' : repairType;
    setBusy(true);
    setError('');
    try {
      await onPick(accountType);
    } catch (e) {
      setError(e?.message || 'ثبت نقش ناموفق بود. دوباره تلاش کنید.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 28 }}>
      <View style={{ backgroundColor: NAVY, borderRadius: 18, padding: 18, marginBottom: 18, overflow: 'hidden' }}>
        <AppText bold style={{ color: '#fff', fontSize: 22 }}>به همراه مکانیک بپیوندید!</AppText>
        <AppText style={{ color: '#dce9f5', fontSize: 13, marginTop: 6 }}>همه خدمات خودرو، در یک سامانه پیشرفته</AppText>
        <View style={{ flexDirection: 'row-reverse', gap: 8, marginTop: 16 }}>
          {['امن و مطمئن', 'سریع و آسان', 'پشتیبانی'].map((v) => (
            <View key={v} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,.10)', borderRadius: 9, padding: 8 }}>
              <AppText style={{ color: YELLOW, fontSize: 10, textAlign: 'center' }}>✓ {v}</AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginBottom: 14 }}>
        {['۱ انتخاب نقش', '۲ اطلاعات کاربری', '۳ تکمیل'].map((v, i) => (
          <View key={v} style={{ alignItems: 'center', flex: 1 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: i === 0 ? BLUE : '#dce5ee', alignItems: 'center', justifyContent: 'center' }}>
              <AppText bold style={{ color: i === 0 ? '#fff' : NAVY }}>{i + 1}</AppText>
            </View>
            <AppText bold style={{ fontSize: 10, color: NAVY, marginTop: 5 }}>{v.slice(2)}</AppText>
          </View>
        ))}
      </View>

      <AppText bold style={{ color: NAVY, fontSize: 19, marginBottom: 4 }}>نوع فعالیت خود را انتخاب کنید</AppText>
      <AppText style={{ color: colors.muted, fontSize: 12, marginBottom: 12 }}>نقش مناسب خود را انتخاب کنید تا امکانات مرتبط نمایش داده شود.</AppText>
      {!!warning && <AppText style={{ color: '#a66b00', marginBottom: 10, fontSize: 12 }}>{warning}</AppText>}

      {ROLES.map((role) => {
        const active = selected === role.key;
        return (
          <Card key={role.key} onPress={() => setSelected(role.key)} style={{ padding: 8, borderWidth: active ? 2 : 1, borderColor: active ? BLUE : '#d6e0e9', backgroundColor: active ? '#f3f8ff' : '#fff' }}>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 11 }}>
              <Photo uri={role.image} style={{ width: 112, height: 86, borderRadius: 9 }} />
              <View style={{ flex: 1 }}>
                <AppText bold style={{ color: NAVY, fontSize: 15 }}>{role.title}</AppText>
                <AppText bold style={{ color: BLUE, fontSize: 11, marginTop: 3 }}>{role.subtitle}</AppText>
                <AppText style={{ color: colors.muted, fontSize: 11, marginTop: 3 }}>{role.detail}</AppText>
              </View>
              <View style={{ width: 23, height: 23, borderRadius: 12, borderWidth: 2, borderColor: active ? BLUE : '#b9c6d3', backgroundColor: active ? BLUE : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                <AppText style={{ color: '#fff', fontSize: 13 }}>{active ? '✓' : ''}</AppText>
              </View>
            </View>
          </Card>
        );
      })}

      {selected === 'repairer' && (
        <View style={{ marginTop: 4, marginBottom: 8 }}>
          <AppText bold style={{ color: NAVY, fontSize: 13, marginBottom: 8 }}>نوع خدمات تعمیرکار</AppText>
          <View style={{ flexDirection: 'row-reverse', gap: 7 }}>
            {REPAIR_TYPES.map((item) => (
              <Card key={item.key} onPress={() => setRepairType(item.key)} style={{ flex: 1, padding: 8, marginBottom: 0, borderColor: repairType === item.key ? BLUE : '#d6e0e9', backgroundColor: repairType === item.key ? '#eaf2ff' : '#fff' }}>
                <AppText bold style={{ color: repairType === item.key ? BLUE : NAVY, fontSize: 10, textAlign: 'center' }}>{item.title}</AppText>
              </Card>
            ))}
          </View>
        </View>
      )}

      <AppText bold style={{ color: NAVY, fontSize: 17, marginTop: 14, marginBottom: 10, textAlign: 'center' }}>پلن‌های پیشنهادی برای شما</AppText>
      <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
        {plans.map((p, i) => (
          <View key={p.name} style={{ flex: 1, backgroundColor: i === 1 ? '#eaf7ef' : i === 0 && selected !== 'driver' ? '#e9f2ff' : '#edf2f8', borderRadius: 11, padding: 10, borderWidth: 1, borderColor: i === 1 ? '#a8d7ba' : '#cbd8e5' }}>
            <AppText bold style={{ color: NAVY, fontSize: 12, textAlign: 'center' }}>{p.name}</AppText>
            <AppText bold style={{ color: BLUE, fontSize: 14, textAlign: 'center', marginTop: 5 }}>{p.price}</AppText>
            {selected !== 'driver' && <AppText style={{ color: NAVY, fontSize: 9, textAlign: 'center' }}>تومان / ماه</AppText>}
            <AppText style={{ color: colors.muted, fontSize: 10, marginTop: 6, textAlign: 'center' }}>{p.note}</AppText>
            {p.features.map((f) => <AppText key={f} style={{ color: NAVY, fontSize: 9, marginTop: 4 }}>✓ {f}</AppText>)}
          </View>
        ))}
      </View>
      <AppText style={{ color: colors.muted, fontSize: 10, marginTop: 8 }}>تعرفه‌های کسب‌وکار پیشنهادی و نمایشی هستند؛ پرداخت و فعال‌سازی اشتراک در این مرحله انجام نمی‌شود.</AppText>

      {busy && <ActivityIndicator color={BLUE} style={{ marginTop: 12 }} />}
      {!!error && <AppText style={{ color: '#c43d3d', marginTop: 10, fontSize: 12 }}>{error}</AppText>}
      <Button title={busy ? 'در حال ثبت…' : 'ادامه و ثبت‌نام  →'} onPress={pick} disabled={busy} style={{ marginTop: 15, backgroundColor: NAVY, borderRadius: 12 }} />
      <AppText style={{ color: colors.muted, marginTop: 10, fontSize: 11, textAlign: 'center' }}>حساب‌های کسب‌وکار پس از بررسی مدیریت تأیید می‌شوند.</AppText>
    </ScrollView>
  );
}
