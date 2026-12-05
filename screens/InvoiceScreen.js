import React from 'react';
import { View, ScrollView } from 'react-native';
import { AppText, Card, Button } from '../ui';
import { colors, fa } from '../theme';

export default function InvoiceScreen({ request, onBack }) {
  const offer = request.offers[request.pick ?? 0];
  const today = new Date().toLocaleDateString('fa-IR');

  return (
    <ScrollView>
      <AppText onPress={onBack} style={{ color: colors.accentDark, marginBottom: 10 }}>بازگشت</AppText>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>فاکتور دیجیتال</AppText>
      <Card>
        <Row label="ارائه‌دهنده" value={offer?.name} />
        <Row label="خودرو" value={request.vehicle} />
        <Row label="تاریخ" value={today} />
        <Row label="شرح کار" value={request.desc || 'بدون توضیح'} />
        <Row label="وضعیت" value={request.status} />
        <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 10 }} />
        <Row label="مبلغ کل" value={`${fa(offer?.price || 0)} تومان`} big />
      </Card>
      <Button title="پرداخت آنلاین (به‌زودی)" disabled onPress={() => {}} />
      <AppText style={{ color: colors.muted, fontSize: 12, marginTop: 8, textAlign: 'center' }}>
        درگاه پرداخت هنوز به اپ وصل نشده؛ این دکمه جای‌نگه‌دار است.
      </AppText>
    </ScrollView>
  );
}

function Row({ label, value, big }) {
  return (
    <View style={{ marginBottom: 8 }}>
      <AppText style={{ color: colors.muted, fontSize: 12 }}>{label}</AppText>
      <AppText bold={big} style={{ fontSize: big ? 18 : 14, color: big ? colors.accentDark : colors.text }}>{value}</AppText>
    </View>
  );
}
