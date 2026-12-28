import React, { useState } from 'react';
import { View, FlatList, TextInput, StyleSheet } from 'react-native';
import { AppText, Card, Chip, Tag, Button, Photo } from '../ui';
import { photos } from '../media';
import { colors, fa, font } from '../theme';
import { timeSlots } from '../data';

function Stars({ value, onChange }) {
  return (
    <View style={{ flexDirection: 'row-reverse' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <AppText
          key={n}
          onPress={() => onChange(n)}
          style={{ fontSize: 22, color: n <= value ? colors.gold2 : colors.muted, marginStart: 4 }}
        >
          ★
        </AppText>
      ))}
    </View>
  );
}

function OfferRow({ o, isMin, status, onAccept }) {
  return (
    <Card style={isMin && { borderColor: colors.ok }}>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
        <AppText>{o.name}</AppText>
        <AppText bold style={{ color: isMin ? colors.ok : colors.gold2 }}>{fa(o.price)} تومان</AppText>
      </View>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 4 }}>
        <AppText style={{ color: colors.muted, fontSize: 12 }}>{isMin ? 'کمترین قیمت' : ''}</AppText>
        {status === 'در انتظار' ? <Chip title="پذیرش" onPress={onAccept} /> : null}
      </View>
    </Card>
  );
}

function RequestCard({ r, index, onAccept, onSchedule, onComplete, onRate, onOpenChat, onOpenInvoice }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const min = Math.min(...r.offers.map((o) => o.price));
  const accepted = r.status !== 'در انتظار';

  return (
    <Card>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
        <AppText bold style={{ fontSize: 15 }}>{r.vehicle}</AppText>
        <Tag>{r.status}</Tag>
      </View>
      <AppText style={{ color: colors.muted, marginVertical: 6 }}>{r.desc || 'بدون توضیح'}</AppText>

      {r.offers.length === 0 && (
        <AppText style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>در انتظار ثبت پیشنهاد از تعمیرکاران و مراکز خدماتی شهر شما.</AppText>
      )}

      {r.offers.map((o, j) =>
        !accepted || r.pick === j ? (
          <OfferRow key={j} o={o} isMin={o.price === min} status={r.status} onAccept={() => onAccept(index, j)} />
        ) : null
      )}

      {r.status === 'پذیرفته شد' && (
        <View style={{ marginTop: 6 }}>
          <AppText style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>زمان نوبت را مشخص کنید:</AppText>
          <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap' }}>
            {timeSlots.map((t) => (
              <Chip key={t} title={t} onPress={() => onSchedule(index, t)} />
            ))}
          </View>
        </View>
      )}

      {r.status === 'در حال انجام' && (
        <AppText style={{ color: colors.gold2, marginTop: 8 }}>خدمات در حال انجام است.</AppText>
      )}

      {r.status === 'زمان‌بندی شد' && (
        <View style={{ marginTop: 6 }}>
          <AppText style={{ color: colors.muted, marginBottom: 8 }}>نوبت: {r.scheduledTime}</AppText>
          <AppText style={{ color: colors.muted, fontSize: 12 }}>پس از انجام سرویس، مرکز خدمات وضعیت درخواست را تکمیل می‌کند.</AppText>
        </View>
      )}

      {r.status === 'انجام شد' && !r.rating && (
        <View style={{ marginTop: 8 }}>
          <AppText style={{ color: colors.muted, marginBottom: 6 }}>به این کار چند امتیاز می‌دهید؟</AppText>
          <Stars value={stars} onChange={setStars} />
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="نظر شما (اختیاری)"
            placeholderTextColor={colors.muted}
            style={s.input}
          />
          <Button
            title="ثبت امتیاز"
            disabled={stars === 0}
            style={{ marginTop: 8 }}
            onPress={() => onRate(index, stars, comment.trim())}
          />
        </View>
      )}

      {r.status === 'انجام شد' && r.rating && (
        <View style={{ marginTop: 8 }}>
          <Stars value={r.rating.stars} onChange={() => {}} />
          {!!r.rating.comment && <AppText style={{ color: colors.muted, marginTop: 4 }}>{r.rating.comment}</AppText>}
        </View>
      )}

      <View style={{ flexDirection: 'row-reverse', gap: 8, marginTop: 10 }}>
        {accepted && <Button title="گفت‌وگو" variant="ghost" style={{ flex: 1 }} onPress={() => onOpenChat(index)} />}
        {r.status === 'انجام شد' && <Button title="فاکتور" variant="ghost" style={{ flex: 1 }} onPress={() => onOpenInvoice(r)} />}
      </View>
    </Card>
  );
}

export default function RequestsScreen({ requests, onAccept, onSchedule, onComplete, onRate, onOpenChat, onOpenInvoice }) {
  return (
    <View style={{ flex: 1 }}>
      <Photo uri={photos.service} style={{ width: "100%", height: 125, borderRadius: 12, marginBottom: 12 }} />
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>درخواست‌های من</AppText>
      <FlatList
        data={requests}
        keyExtractor={(_, i) => String(i)}
        ListEmptyComponent={
          <AppText style={{ color: colors.muted, textAlign: 'center', paddingVertical: 30 }}>
            هنوز درخواستی ثبت نکرده‌اید. از صفحهٔ خانه یک تعمیرکار را انتخاب کنید.
          </AppText>
        }
        renderItem={({ item: r, index }) => (
          <RequestCard
            r={r}
            index={index}
            onAccept={onAccept}
            onSchedule={onSchedule}
            onComplete={onComplete}
            onRate={onRate}
            onOpenChat={onOpenChat}
            onOpenInvoice={onOpenInvoice}
          />
        )}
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
    padding: 10,
    marginTop: 8,
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
});
