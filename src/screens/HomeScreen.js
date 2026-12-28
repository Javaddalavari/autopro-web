import React, { useMemo, useState } from 'react';
import { View, TextInput, FlatList, StyleSheet, Platform, TouchableOpacity } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { AppText, Chip, Card, Tag, Photo } from '../ui';
import { photos, businessPhoto } from '../media';
import { colors, fa, font } from '../theme';
import { businesses, cities, typeLabel, cityCenters, latLngOf } from '../data';

const TABS = [
  ['all', 'همه'],
  ['shop', 'تعمیرگاه'],
  ['mobile', 'سیار'],
  ['parts', 'قطعه'],
];

export default function HomeScreen({ role, city, setCity, onOpenBusiness, onOpenNotifications, unreadCount }) {
  const [tab, setTab] = useState('all');
  const [cls, setCls] = useState('all');
  const [q, setQ] = useState('');
  const [view, setView] = useState('list'); // list | map

  const list = useMemo(
    () =>
      businesses.filter(
        (b) =>
          b.city === city &&
          (tab === 'all' || b.type === tab) &&
          (cls === 'all' || b.cls === cls) &&
          (!q.trim() || (b.name + b.spec).includes(q.trim()))
      ),
    [city, tab, cls, q]
  );

  return (
    <View style={{ flex: 1 }}>
      {role !== 'driver' && (
        <View style={s.banner}>
          <AppText style={{ color: colors.gold2, fontSize: 13 }}>
            حساب شما در انتظار تأیید مدارک است. پس از تأیید، اشتراک ماهانه فعال می‌شود. فعلاً نمای راننده را می‌بینید.
          </AppText>
        </View>
      )}
      <View style={s.topRow}>
        <AppText bold style={{ fontSize: 22, color: colors.gold }}>همراه مکانیک</AppText>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center' }}>
          <TouchableOpacity onPress={onOpenNotifications} style={s.bell}>
            <AppText style={{ color: colors.gold2 }}>{unreadCount > 0 ? `🔔 ${fa(unreadCount)}` : '🔔'}</AppText>
          </TouchableOpacity>
          <View style={s.citySelect}>
          <Picker
            selectedValue={city}
            onValueChange={setCity}
            dropdownIconColor={colors.gold2}
            style={{ color: colors.text, fontFamily: font.regular }}
          >
            {cities.map((c) => (
              <Picker.Item key={c} label={c} value={c} color={colors.text} />
            ))}
          </Picker>
        </View>
        </View>
      </View>

      <Photo uri={photos.hero} style={{ width: '100%', height: 132, borderRadius: 12, marginBottom: 10 }} />

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="جست‌وجوی تعمیرکار یا قطعه"
        placeholderTextColor={colors.muted}
        style={s.search}
      />

      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={[...TABS.map(([k, t]) => ({ k, t, kind: 'tab' })), { k: 'light', t: 'سبک', kind: 'cls' }, { k: 'heavy', t: 'سنگین', kind: 'cls' }]}
        keyExtractor={(i) => i.kind + i.k}
        renderItem={({ item }) =>
          item.kind === 'tab' ? (
            <Chip title={item.t} active={tab === item.k} onPress={() => setTab(item.k)} />
          ) : (
            <Chip title={item.t} active={cls === item.k} onPress={() => setCls(cls === item.k ? 'all' : item.k)} />
          )
        }
        style={{ marginBottom: 10, flexGrow: 0 }}
        inverted={false}
      />

      <View style={{ flexDirection: 'row-reverse', marginBottom: 10 }}>
        <Chip title="فهرست" active={view === 'list'} onPress={() => setView('list')} />
        <Chip title="نقشه" active={view === 'map'} onPress={() => setView('map')} />
      </View>

      {view === 'map' ? (
        <View style={{ flex: 1 }}>
          <MapView
            key={city}
            provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
            style={{ flex: 1, borderRadius: 12, borderWidth: 1, borderColor: colors.line }}
            initialRegion={{
              latitude: cityCenters[city].lat,
              longitude: cityCenters[city].lng,
              latitudeDelta: 0.15,
              longitudeDelta: 0.15,
            }}
          >
            {list.map((b) => (
              <Marker
                key={b.id}
                coordinate={latLngOf(b)}
                title={b.name}
                description={`${typeLabel[b.type]} — از ${fa(b.price)} تومان`}
                onCalloutPress={() => onOpenBusiness(b)}
              />
            ))}
          </MapView>
          <AppText style={{ color: colors.muted, fontSize: 11, marginTop: 6 }}>
            مختصات نمایشی و آزمایشی است. برای نقشهٔ واقعی روی اندروید، کلید Google Maps را به‌صورت متغیر محیطی هنگام ساخت اپ تنظیم کنید.
          </AppText>
        </View>
      ) : (
      <FlatList
        data={list}
        keyExtractor={(b) => String(b.id)}
        ListEmptyComponent={
          <AppText style={{ color: colors.muted, textAlign: 'center', paddingVertical: 30 }}>
            نتیجه‌ای در {city} پیدا نشد. فیلترها را بردارید یا شهر دیگری انتخاب کنید.
          </AppText>
        }
        renderItem={({ item: b }) => (
          <Card onPress={() => onOpenBusiness(b)} style={{ padding: 10 }}>
            <Photo uri={businessPhoto(b.type)} style={{ width: '100%', height: 104, borderRadius: 9, marginBottom: 9 }} />
            <View style={s.rowSp}>
              <AppText bold style={{ fontSize: 15 }}>{b.name}</AppText>
              <Tag>{typeLabel[b.type]}</Tag>
            </View>
            <AppText style={{ color: colors.muted, marginVertical: 4 }}>{b.spec} — {b.city}</AppText>
            <View style={s.rowSp}>
              <AppText style={{ color: colors.muted }}>{'★ ' + fa(b.rating.toFixed(1))}</AppText>
              <AppText bold style={{ color: colors.gold2 }}>از {fa(b.price)} تومان</AppText>
            </View>
          </Card>
        )}
      />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  banner: {
    backgroundColor: '#2a2210',
    borderWidth: 1,
    borderColor: colors.gold,
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
  },
  topRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  bell: { paddingHorizontal: 10, paddingVertical: 6 },
  citySelect: { backgroundColor: colors.surface, borderRadius: 10, borderWidth: 1, borderColor: colors.line, width: 140 },
  search: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 12,
    marginVertical: 10,
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
  rowSp: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
});
