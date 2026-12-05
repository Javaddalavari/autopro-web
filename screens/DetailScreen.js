import React from 'react';
import { View, Linking, ScrollView } from 'react-native';
import { AppText, Button, Card, Tag } from '../ui';
import { colors, fa } from '../theme';
import { typeLabel } from '../data';

export default function DetailScreen({ business: b, onBack, onRequest }) {
  return (
    <ScrollView>
      <AppText onPress={onBack} style={{ color: colors.accentDark, marginBottom: 10 }}>بازگشت</AppText>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText bold style={{ fontSize: 18 }}>{b.name}</AppText>
        <Tag>{typeLabel[b.type]}</Tag>
      </View>
      <Card style={{ marginTop: 10 }}>
        <Field label="تخصص" value={b.spec} />
        <Field label="نشانی" value={`${b.addr}، ${b.city}`} />
        <Field label="ساعات کاری" value={b.hours} />
        <Field label="امتیاز" value={`★ ${fa(b.rating.toFixed(1))} (از ${fa(40 + b.id * 7)} نظر)`} />
        <Field label="قیمت شروع" value={`${fa(b.price)} تومان`} valueColor={colors.accentDark} last />
        {b.type === 'parts' && <Field label="ضمانت و اصالت" value="اصالت ثبت‌شده توسط فروشنده" last />}
      </Card>
      <View style={{ flexDirection: 'row-reverse', gap: 10 }}>
        <Button
          title="تماس"
          variant="ghost"
          style={{ flex: 1 }}
          onPress={() => Linking.openURL(`tel:${b.phone}`)}
        />
        <Button title="ثبت درخواست" style={{ flex: 1 }} onPress={onRequest} />
      </View>
    </ScrollView>
  );
}

function Field({ label, value, valueColor, last }) {
  return (
    <View style={{ marginBottom: last ? 0 : 8 }}>
      <AppText style={{ color: colors.muted, fontSize: 13 }}>{label}</AppText>
      <AppText style={{ color: valueColor || colors.text }}>{value}</AppText>
    </View>
  );
}
