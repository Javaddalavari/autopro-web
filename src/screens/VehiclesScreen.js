import React, { useState } from 'react';
import { View, TextInput, FlatList, Alert, StyleSheet } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { AppText, Button, Card, Tag, Photo } from '../ui';
import { photos } from '../media';
import { colors, fa, font } from '../theme';

export default function VehiclesScreen({ vehicles, onAdd, onOpenVehicle }) {
  const [name, setName] = useState('');
  const [cls, setCls] = useState('light');

  return (
    <View style={{ flex: 1 }}>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>خودروهای من</AppText>
      <Photo uri={photos.vehicle} style={{ width: "100%", height: 125, borderRadius: 12, marginBottom: 10 }} />
      <FlatList
        data={vehicles}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item: v }) => (
          <Card onPress={() => onOpenVehicle(v)} style={{ padding: 10 }}>
            <Photo uri={photos.vehicle} style={{ width: "100%", height: 95, borderRadius: 9, marginBottom: 8 }} />
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
              <AppText bold style={{ fontSize: 15 }}>{v.name}</AppText>
              <Tag>{v.cls === 'light' ? 'سبک' : 'سنگین'}</Tag>
            </View>
            <AppText style={{ color: colors.muted, marginTop: 6 }}>سرویس بعدی: {fa(5000)} کیلومتر دیگر — برای سوابق و فاکتور لمس کنید</AppText>
          </Card>
        )}
        ListFooterComponent={
          <Card>
            <AppText bold style={{ marginBottom: 10 }}>افزودن خودرو</AppText>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="مثلاً سمند ۱۴۰۰"
              placeholderTextColor={colors.muted}
              style={s.input}
            />
            <View style={s.pickerWrap}>
              <Picker selectedValue={cls} onValueChange={setCls} style={{ color: colors.text, fontFamily: font.regular }}>
                <Picker.Item label="سبک" value="light" color={colors.text} />
                <Picker.Item label="سنگین" value="heavy" color={colors.text} />
              </Picker>
            </View>
            <Button
              title="افزودن"
              onPress={() => {
                if (!name.trim()) {
                  Alert.alert('خطا', 'نام خودرو را وارد کنید.');
                  return;
                }
                onAdd({ name: name.trim(), cls });
                setName('');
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
  pickerWrap: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 10, marginBottom: 12 },
});
