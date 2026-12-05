import React, { useState } from 'react';
import { View, FlatList } from 'react-native';
import { AppText, Button, Card, Chip, Tag } from '../ui';
import { colors, fa } from '../theme';

const SECTIONS = [
  ['docs', 'مدارک در انتظار تأیید'],
  ['users', 'کاربران'],
  ['subs', 'اشتراک‌ها'],
  ['ads', 'آگهی‌ها'],
  ['requests', 'درخواست‌ها'],
];

// دادهٔ آزمایشی پنل مدیریت؛ در نسخهٔ متصل به سرور، این‌ها از API مدیریت می‌آیند.
const mockDocs = [
  { id: 1, name: 'تعمیرگاه رضوی', role: 'تعمیرگاه', status: 'در انتظار' },
  { id: 2, name: 'سیار باتری شیراز', role: 'تعمیرکار سیار', status: 'در انتظار' },
];
const mockUsers = [
  { id: 1, name: 'کاربر ۰۹۱۲xxxxxxx', role: 'راننده' },
  { id: 2, name: 'تعمیرگاه مرکزی نوین', role: 'تعمیرگاه' },
];
const mockSubs = [
  { id: 1, name: 'لوازم یدکی پارس‌قطعه', plan: 'حرفه‌ای ماهانه', until: '۱۴۰۳/۰۶/۱۰' },
];
const mockAds = [];

export default function AdminScreen({ requestsCount, onBack }) {
  const [section, setSection] = useState('docs');
  const [docs, setDocs] = useState(mockDocs);

  return (
    <View style={{ flex: 1 }}>
      <AppText onPress={onBack} style={{ color: colors.accentDark, marginBottom: 10 }}>بازگشت</AppText>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>پنل مدیریت (آزمایشی)</AppText>

      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', marginBottom: 10 }}>
        {SECTIONS.map(([k, t]) => (
          <Chip key={k} title={t} active={section === k} onPress={() => setSection(k)} />
        ))}
      </View>

      {section === 'docs' && (
        <FlatList
          data={docs}
          keyExtractor={(d) => String(d.id)}
          ListEmptyComponent={<AppText style={{ color: colors.muted, textAlign: 'center' }}>مدرکی در انتظار نیست.</AppText>}
          renderItem={({ item: d }) => (
            <Card>
              <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
                <AppText bold>{d.name}</AppText>
                <Tag>{d.role}</Tag>
              </View>
              <AppText style={{ color: colors.muted, marginVertical: 6 }}>وضعیت: {d.status}</AppText>
              <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
                <Button
                  title="تأیید"
                  style={{ flex: 1 }}
                  onPress={() => setDocs((p) => p.map((x) => (x.id === d.id ? { ...x, status: 'تأیید شد' } : x)))}
                />
                <Button
                  title="رد"
                  variant="ghost"
                  style={{ flex: 1 }}
                  onPress={() => setDocs((p) => p.map((x) => (x.id === d.id ? { ...x, status: 'رد شد' } : x)))}
                />
              </View>
            </Card>
          )}
        />
      )}

      {section === 'users' && (
        <FlatList
          data={mockUsers}
          keyExtractor={(u) => String(u.id)}
          renderItem={({ item: u }) => (
            <Card>
              <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
                <AppText bold>{u.name}</AppText>
                <Tag>{u.role}</Tag>
              </View>
            </Card>
          )}
        />
      )}

      {section === 'subs' && (
        <FlatList
          data={mockSubs}
          keyExtractor={(s) => String(s.id)}
          ListEmptyComponent={<AppText style={{ color: colors.muted, textAlign: 'center' }}>اشتراک فعالی ثبت نشده.</AppText>}
          renderItem={({ item: s }) => (
            <Card>
              <AppText bold>{s.name}</AppText>
              <AppText style={{ color: colors.muted, marginTop: 4 }}>{s.plan} — تا {s.until}</AppText>
            </Card>
          )}
        />
      )}

      {section === 'ads' && (
        <AppText style={{ color: colors.muted, textAlign: 'center', paddingVertical: 20 }}>
          هنوز آگهی‌ای ثبت نشده است.
        </AppText>
      )}

      {section === 'requests' && (
        <Card>
          <AppText>مجموع درخواست‌های ثبت‌شده در این نشست: {fa(requestsCount)}</AppText>
          <AppText style={{ color: colors.muted, marginTop: 6, fontSize: 12 }}>
            در نسخهٔ متصل به سرور، این بخش فهرست کامل درخواست‌ها با فیلتر وضعیت و شهر را نشان می‌دهد.
          </AppText>
        </Card>
      )}
    </View>
  );
}
