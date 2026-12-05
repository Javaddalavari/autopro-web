import React from 'react';
import { View, FlatList } from 'react-native';
import { AppText, Card } from '../ui';
import { colors } from '../theme';

export default function NotificationsScreen({ notifications, onBack, onOpen }) {
  return (
    <View style={{ flex: 1 }}>
      <AppText onPress={onBack} style={{ color: colors.accentDark, marginBottom: 10 }}>بازگشت</AppText>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>اعلان‌ها</AppText>
      <FlatList
        data={notifications}
        keyExtractor={(n) => String(n.id)}
        ListEmptyComponent={
          <AppText style={{ color: colors.muted, textAlign: 'center', paddingVertical: 30 }}>اعلانی وجود ندارد.</AppText>
        }
        renderItem={({ item: n }) => (
          <Card onPress={() => onOpen(n.id)} style={!n.read && { borderColor: colors.accent }}>
            <AppText bold style={{ fontSize: 14 }}>{n.title}{!n.read ? '  •' : ''}</AppText>
            <AppText style={{ color: colors.muted, marginTop: 4 }}>{n.body}</AppText>
          </Card>
        )}
      />
    </View>
  );
}
