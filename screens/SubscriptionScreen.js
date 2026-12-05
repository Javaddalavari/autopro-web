import React from 'react';
import { View, FlatList } from 'react-native';
import { AppText, Card, Button, Tag } from '../ui';
import { colors, fa } from '../theme';
import { subscriptionPlans } from '../data';

export default function SubscriptionScreen({ subscription, onBack, onActivate }) {
  return (
    <View style={{ flex: 1 }}>
      <AppText onPress={onBack} style={{ color: colors.accentDark, marginBottom: 10 }}>بازگشت</AppText>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>اشتراک ماهانه</AppText>

      <Card style={!subscription ? { borderColor: colors.accent } : null}>
        <AppText style={{ color: colors.muted, fontSize: 13 }}>وضعیت فعلی</AppText>
        <AppText bold style={{ color: subscription ? colors.ok : colors.accentDark, marginTop: 4 }}>
          {subscription ? `اشتراک «${subscription.name}» فعال — تا ${subscription.until}` : 'بدون اشتراک فعال'}
        </AppText>
      </Card>

      <FlatList
        data={subscriptionPlans}
        keyExtractor={(p) => p.id}
        renderItem={({ item: p }) => (
          <Card style={subscription?.id === p.id && { borderColor: colors.ok }}>
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
              <AppText bold style={{ fontSize: 15 }}>{p.name}</AppText>
              {subscription?.id === p.id && <Tag>فعال</Tag>}
            </View>
            <AppText style={{ color: colors.accentDark, marginVertical: 6 }}>{fa(p.price)} تومان در ماه</AppText>
            {p.perks.map((perk) => (
              <AppText key={perk} style={{ color: colors.muted, fontSize: 13 }}>• {perk}</AppText>
            ))}
            <Button
              title={subscription?.id === p.id ? 'تمدید آزمایشی' : 'فعال‌سازی آزمایشی'}
              style={{ marginTop: 10 }}
              onPress={() => onActivate(p)}
            />
          </Card>
        )}
      />
      <AppText style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>
        پرداخت واقعی هنوز وصل نشده؛ فعال‌سازی فقط برای نمایش جریان کار است.
      </AppText>
    </View>
  );
}
