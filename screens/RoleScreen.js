import React from 'react';
import { View } from 'react-native';
import { AppText, Card } from '../ui';
import { colors } from '../theme';

const ROLES = [
  ['driver', 'راننده', 'برای پیدا کردن تعمیرکار و قطعه'],
  ['shop', 'تعمیرکار ثابت یا تعمیرگاه', 'نیازمند تأیید مدارک و اشتراک'],
  ['mobile', 'تعمیرکار سیار', 'نیازمند تأیید مدارک و اشتراک'],
  ['parts', 'فروشندهٔ قطعات', 'نیازمند تأیید مدارک و اشتراک'],
];

export default function RoleScreen({ onPick }) {
  return (
    <View style={{ paddingTop: 30 }}>
      <AppText bold style={{ fontSize: 18, marginBottom: 14 }}>نوع حساب شما چیست؟</AppText>
      {ROLES.map(([key, title, sub]) => (
        <Card key={key} onPress={() => onPick(key)}>
          <AppText bold style={{ fontSize: 15 }}>{title}</AppText>
          <AppText style={{ color: colors.muted, marginTop: 4 }}>{sub}</AppText>
        </Card>
      ))}
    </View>
  );
}
