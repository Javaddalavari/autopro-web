import React from 'react';
import { View } from 'react-native';
import { AppText, Button, Card, Chip } from '../ui';
import { colors } from '../theme';
import { roleLabel } from '../data';

export default function ProfileScreen({
  phone, role, lowData, setLowData, subscription,
  onOpenSubscription, onOpenSupport, onOpenAdmin, onLogout,
}) {
  return (
    <View>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>پروفایل</AppText>
      <Card>
        <AppText style={{ color: colors.muted, fontSize: 13 }}>شماره</AppText>
        <AppText style={{ marginBottom: 8 }}>{phone}</AppText>
        <AppText style={{ color: colors.muted, fontSize: 13 }}>نوع حساب</AppText>
        <AppText>{roleLabel[role]}</AppText>
      </Card>

      <Card style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText>حالت کم‌مصرف اینترنت</AppText>
        <Chip title={lowData ? 'روشن' : 'خاموش'} active={lowData} onPress={() => setLowData(!lowData)} />
      </Card>

      {role !== 'driver' && (
        <Card onPress={onOpenSubscription}>
          <AppText bold style={{ marginBottom: 6 }}>اشتراک ماهانه</AppText>
          <AppText style={{ color: subscription ? colors.ok : colors.muted }}>
            {subscription ? `«${subscription.name}» فعال` : 'فعال نیست — برای مدیریت لمس کنید'}
          </AppText>
        </Card>
      )}

      <Card onPress={onOpenSupport}>
        <AppText bold style={{ marginBottom: 6 }}>پشتیبانی و گزارش تخلف</AppText>
        <AppText style={{ color: colors.muted }}>برای ارسال پیام به تیم کاراه لمس کنید.</AppText>
      </Card>

      {onOpenAdmin ? <Button title="ورود به پنل مدیریت" variant="ghost" style={{ marginBottom: 12 }} onPress={onOpenAdmin} /> : null}
      <Button title="خروج" variant="ghost" onPress={onLogout} />
    </View>
  );
}
