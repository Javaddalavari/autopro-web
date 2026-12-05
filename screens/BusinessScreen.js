import React, { useState } from 'react';
import { View, TextInput, FlatList, Alert, StyleSheet, Switch } from 'react-native';
import { AppText, Button, Card, Tag } from '../ui';
import { colors, fa, font } from '../theme';

const isParts = (role) => role === 'parts';

export default function BusinessScreen({ role, subscription, listings, onAdd, onOpenSubscription }) {
  const [name, setName] = useState('');
  const [compat, setCompat] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [genuine, setGenuine] = useState(false);

  const itemLabel = isParts(role) ? 'قطعه' : 'خدمت';

  return (
    <View style={{ flex: 1 }}>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>کسب‌وکار من</AppText>

      <Card style={!subscription && { borderColor: colors.accent }}>
        <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <AppText style={{ color: colors.muted, fontSize: 13 }}>اشتراک ماهانه</AppText>
            <AppText bold style={{ color: subscription ? colors.ok : colors.accentDark, marginTop: 4 }}>
              {subscription ? `«${subscription.name}» فعال` : 'فعال نیست'}
            </AppText>
          </View>
          <Button title="مدیریت اشتراک" variant="ghost" style={{ width: 140 }} onPress={onOpenSubscription} />
        </View>
      </Card>

      <AppText bold style={{ marginTop: 6, marginBottom: 8 }}>
        {isParts(role) ? 'قطعات و موجودی ثبت‌شده' : 'خدمات ثبت‌شده'}
      </AppText>

      <FlatList
        data={listings}
        keyExtractor={(_, i) => String(i)}
        ListEmptyComponent={
          <AppText style={{ color: colors.muted, textAlign: 'center', paddingVertical: 10 }}>
            هنوز {itemLabel + 'ای'} ثبت نکرده‌اید.
          </AppText>
        }
        renderItem={({ item: it }) => (
          <Card>
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
              <AppText bold>{it.name}</AppText>
              {isParts(role) && it.genuine && <Tag>اصالت تضمین‌شده</Tag>}
            </View>
            {isParts(role) && it.compat ? (
              <AppText style={{ color: colors.muted, marginTop: 4, fontSize: 13 }}>سازگار با: {it.compat}</AppText>
            ) : null}
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 6 }}>
              <AppText style={{ color: colors.accentDark }}>{fa(it.price)} تومان</AppText>
              {isParts(role) && <AppText style={{ color: colors.muted }}>موجودی: {fa(it.stock)}</AppText>}
            </View>
          </Card>
        )}
        ListFooterComponent={
          <Card>
            <AppText bold style={{ marginBottom: 10 }}>افزودن {itemLabel}</AppText>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={isParts(role) ? 'نام قطعه، مثلاً لنت ترمز جلو' : 'نام خدمت، مثلاً تعویض روغن'}
              placeholderTextColor={colors.muted}
              style={s.input}
            />
            {isParts(role) && (
              <TextInput
                value={compat}
                onChangeText={setCompat}
                placeholder="سازگاری با مدل خودرو، مثلاً پژو ۲۰۶ و ۲۰۷"
                placeholderTextColor={colors.muted}
                style={s.input}
              />
            )}
            <TextInput
              value={price}
              onChangeText={setPrice}
              placeholder="قیمت به تومان"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              style={s.input}
            />
            {isParts(role) && (
              <TextInput
                value={stock}
                onChangeText={setStock}
                placeholder="موجودی"
                placeholderTextColor={colors.muted}
                keyboardType="number-pad"
                style={s.input}
              />
            )}
            {isParts(role) && (
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 12 }}>
                <AppText style={{ marginLeft: 8 }}>اصالت کالا تضمین می‌شود</AppText>
                <Switch value={genuine} onValueChange={setGenuine} trackColor={{ true: colors.accent }} />
              </View>
            )}
            <Button
              title="ثبت"
              onPress={() => {
                if (!name.trim() || !price.trim()) {
                  Alert.alert('خطا', 'نام و قیمت را وارد کنید.');
                  return;
                }
                onAdd({
                  name: name.trim(),
                  compat: compat.trim(),
                  price: Number(price) || 0,
                  stock: Number(stock) || 0,
                  genuine,
                });
                setName(''); setCompat(''); setPrice(''); setStock(''); setGenuine(false);
              }}
            />
          </Card>
        }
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
    marginBottom: 12,
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
});
