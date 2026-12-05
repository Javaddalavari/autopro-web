import React, { useState } from 'react';
import { View, FlatList, TextInput, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { AppText, Button } from '../ui';
import { colors, font } from '../theme';

export default function ChatScreen({ request, onBack, onSend }) {
  const [text, setText] = useState('');
  const messages = request.messages || [];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <AppText onPress={onBack} style={{ color: colors.accentDark, marginBottom: 10 }}>بازگشت</AppText>
      <AppText bold style={{ fontSize: 16, marginBottom: 10 }}>گفت‌وگو دربارهٔ درخواست {request.vehicle}</AppText>

      <FlatList
        data={messages}
        keyExtractor={(_, i) => String(i)}
        style={{ flex: 1 }}
        ListEmptyComponent={
          <AppText style={{ color: colors.muted, textAlign: 'center', paddingVertical: 20 }}>
            هنوز پیامی رد‌وبدل نشده. اولین پیام را بنویسید.
          </AppText>
        }
        renderItem={({ item: m }) => (
          <View style={[s.bubble, m.from === 'me' ? s.me : s.them]}>
            <AppText style={{ color: m.from === 'me' ? colors.onAccent : colors.text, fontSize: 13 }}>{m.text}</AppText>
          </View>
        )}
      />

      <View style={{ flexDirection: 'row-reverse', marginTop: 8 }}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="پیام خود را بنویسید…"
          placeholderTextColor={colors.muted}
          style={s.input}
        />
        <Button
          title="ارسال"
          style={{ width: 90, marginRight: 8 }}
          onPress={() => {
            if (!text.trim()) return;
            onSend(text.trim());
            setText('');
          }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  bubble: { maxWidth: '80%', padding: 10, borderRadius: 10, marginBottom: 8 },
  me: { backgroundColor: colors.accent, alignSelf: 'flex-start' },
  them: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignSelf: 'flex-end' },
  input: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 10,
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
});
