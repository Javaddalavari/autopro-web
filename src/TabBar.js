import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { AppText } from './ui';
import { colors } from './theme';

const LABELS = {
  home: 'خانه',
  requests: 'درخواست‌ها',
  vehicles: 'خودروها',
  business: 'کسب‌وکار من',
  roadside: 'امداد و اعزام',
  profile: 'پروفایل',
};

export default function TabBar({ active, onChange, tabs }) {
  return (
    <View style={s.wrap}>
      {tabs.map((key) => (
        <TouchableOpacity key={key} style={s.tab} onPress={() => onChange(key)}>
          <AppText
            style={{ color: active === key ? colors.gold2 : colors.muted, fontSize: 12, textAlign: 'center' }}
            bold={active === key}
          >
            {LABELS[key]}
          </AppText>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row-reverse', borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface },
  tab: { flex: 1, paddingVertical: 11, alignItems: 'center' },
});
