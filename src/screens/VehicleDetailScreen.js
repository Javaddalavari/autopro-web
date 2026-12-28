import React from 'react';
import { View, FlatList } from 'react-native';
import { AppText, Card, Tag, Button, Photo } from '../ui';\nimport { photos } from '../media';
import { colors, fa } from '../theme';

export default function VehicleDetailScreen({ vehicle, history, onBack, onOpenInvoice }) {
  return (
    <View style={{ flex: 1 }}>
      <AppText onPress={onBack} style={{ color: colors.gold2, marginBottom: 10 }}>بازگشت</AppText>\n      <Photo uri={photos.vehicle} style={{ width: '100%', height: 170, borderRadius: 14, marginBottom: 12 }} />
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <AppText bold style={{ fontSize: 18 }}>{vehicle.name}</AppText>
        <Tag>{vehicle.cls === 'light' ? 'سبک' : 'سنگین'}</Tag>
      </View>
      <Card>
        <AppText style={{ color: colors.muted, fontSize: 13 }}>یادآوری سرویس دوره‌ای</AppText>
        <AppText>سرویس بعدی: {fa(5000)} کیلومتر دیگر یا ۳۰ روز دیگر، هر کدام زودتر برسد</AppText>
      </Card>

      <AppText bold style={{ marginTop: 6, marginBottom: 8 }}>سوابق تعمیر و سرویس</AppText>
      <FlatList
        data={history}
        keyExtractor={(_, i) => String(i)}
        ListEmptyComponent={
          <AppText style={{ color: colors.muted, textAlign: 'center', paddingVertical: 20 }}>
            هنوز سرویس تکمیل‌شده‌ای برای این خودرو ثبت نشده است.
          </AppText>
        }
        renderItem={({ item: r, index }) => {
          const offer = r.offers[r.pick ?? 0];
          return (
            <Card>
              <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
                <AppText bold>{offer?.name}</AppText>
                <AppText style={{ color: colors.gold2 }}>{fa(offer?.price || 0)} تومان</AppText>
              </View>
              <AppText style={{ color: colors.muted, marginVertical: 4 }}>{r.desc || 'بدون توضیح'}</AppText>
              <Button title="مشاهدهٔ فاکتور دیجیتال" variant="ghost" onPress={() => onOpenInvoice(r)} />
            </Card>
          );
        }}
      />
    </View>
  );
}
