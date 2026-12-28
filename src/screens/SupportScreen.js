import React, { useState } from 'react';
import { View, TextInput, Alert, StyleSheet } from 'react-native';
import { AppText, Button, Chip, Photo } from '../ui';
import { photos } from '../media';
import { colors, font } from '../theme';
import { supportCategories } from '../data';

export default function SupportScreen({ onBack, onSubmit, tickets = [] }) {
  const [cat, setCat] = useState(supportCategories[0]);
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);

  return (
    <View>
      <Photo uri={photos.service} style={{ width: "100%", height: 120, borderRadius: 12, marginBottom: 12 }} />
      <AppText onPress={onBack} style={{ color: colors.gold2, marginBottom: 10 }}>بازگشت</AppText>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>پشتیبانی و گزارش تخلف</AppText>

      <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 8 }}>موضوع</AppText>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', marginBottom: 10 }}>
        {supportCategories.map((c) => (
          <Chip key={c} title={c} active={cat === c} onPress={() => setCat(c)} />
        ))}
      </View>

      <AppText style={{ color: colors.muted, fontSize: 13 }}>توضیح</AppText>
      <TextInput
        value={msg}
        onChangeText={setMsg}
        multiline
        numberOfLines={5}
        placeholder="موضوع را با جزئیات بنویسید…"
        placeholderTextColor={colors.muted}
        style={s.input}
      />

      <Button
        title={sending ? 'در حال ارسال...' : 'ارسال درخواست پشتیبانی'}
        disabled={sending}
        onPress={async () => {
          if (!msg.trim()) {
            Alert.alert('خطا', 'توضیح را وارد کنید.');
            return;
          }
          setSending(true);
          try {
            await onSubmit({ cat, msg: msg.trim() });
            setMsg('');
            Alert.alert('ثبت شد', 'درخواست پشتیبانی در سامانه ثبت شد.');
          } catch (error) {
            Alert.alert('ارسال ناموفق بود', error?.message || 'دوباره تلاش کنید.');
          } finally { setSending(false); }
        }}
      />
      {tickets.length > 0 ? (
        <View style={{ marginTop: 18 }}>
          <AppText bold style={{ marginBottom: 8 }}>درخواست‌های قبلی</AppText>
          {tickets.map((ticket) => (
            <View key={ticket.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }}>
              <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText bold>{ticket.category}</AppText>
                <AppText style={{ color: colors.muted, fontSize: 11 }}>
                  {ticket.status === 'open' ? 'در انتظار بررسی' : ticket.status === 'closed' ? 'بسته‌شده' : ticket.status}
                </AppText>
              </View>
              <AppText style={{ color: colors.text, marginTop: 5, lineHeight: 22 }}>{ticket.message}</AppText>
              {ticket.admin_reply ? (
                <View style={{ marginTop: 9, padding: 10, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
                  <AppText bold style={{ color: colors.gold2, fontSize: 12 }}>پاسخ پشتیبانی</AppText>
                  <AppText style={{ color: colors.text, marginTop: 4, lineHeight: 22 }}>{ticket.admin_reply}</AppText>
                  <AppText style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>{ticket.replied_at ? new Date(ticket.replied_at).toLocaleString('fa-IR') : ''}</AppText>
                </View>
              ) : null}
              <AppText style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                {ticket.created_at ? new Date(ticket.created_at).toLocaleDateString('fa-IR') : ''}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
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
    marginTop: 6,
    marginBottom: 14,
    height: 120,
    textAlignVertical: 'top',
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
});
