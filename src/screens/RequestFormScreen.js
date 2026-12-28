import React, { useState } from 'react';
import { View, TextInput, Alert, StyleSheet, Image, Linking } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import * as ImagePicker from 'expo-image-picker';
import { AppText, Button, Chip, Photo } from '../ui';
import { photos } from '../media';
import { colors, font } from '../theme';
import { timeSlots } from '../data';

export default function RequestFormScreen({ business, vehicles, onBack, onSubmit, submitting = false }) {
  const [vehicle, setVehicle] = useState(vehicles[0]?.name || '');
  const [desc, setDesc] = useState('');
  const [photo, setPhoto] = useState(null);
  const [time, setTime] = useState(timeSlots[0]);
  const [location, setLocation] = useState({ latitude: 35.6892, longitude: 51.3890 });
  const [locationSelected, setLocationSelected] = useState(false);

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('دسترسی لازم است', 'برای افزودن عکس، دسترسی به گالری را فعال کنید.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
    if (!res.canceled) setPhoto(res.assets[0].uri);
  };

  return (
    <View>
      <Photo uri={photos.service} style={{ width: "100%", height: 130, borderRadius: 12, marginBottom: 12 }} />
      <AppText onPress={onBack} style={{ color: colors.gold2, marginBottom: 10 }}>بازگشت</AppText>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>درخواست از {business.name}</AppText>

      <AppText style={{ color: colors.muted, fontSize: 13 }}>خودرو</AppText>
      <TextInput value={vehicle} onChangeText={setVehicle} style={s.input} />

      <AppText style={{ color: colors.muted, fontSize: 13 }}>توضیح مشکل</AppText>
      <TextInput
        value={desc}
        onChangeText={setDesc}
        multiline
        numberOfLines={4}
        placeholder="مثلاً: صدای غیرعادی از موتور هنگام سرد بودن"
        placeholderTextColor={colors.muted}
        style={[s.input, { height: 100, textAlignVertical: 'top' }]}
      />

      <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>موقعیت خودرو روی نقشه گوگل</AppText>
      <MapView provider={PROVIDER_GOOGLE} style={{ width: '100%', height: 220, borderRadius: 12, marginBottom: 8 }} initialRegion={{ ...location, latitudeDelta: 0.035, longitudeDelta: 0.035 }} onPress={(event) => { setLocation(event.nativeEvent.coordinate); setLocationSelected(true); }}>
        <Marker coordinate={location} title="محل خودرو" draggable onDragEnd={(event) => { setLocation(event.nativeEvent.coordinate); setLocationSelected(true); }} />
      </MapView>
      <AppText style={{ color: colors.muted, fontSize: 11, marginBottom: 8 }}>{locationSelected ? `مختصات انتخاب‌شده: ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}` : 'برای تعیین محل، نقشه را لمس کنید یا نشانگر را جابه‌جا کنید.'}</AppText>
      <Button title="بازکردن موقعیت در Google Maps" variant="ghost" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`)} style={{ marginBottom: 12 }} />
      <AppText style={{ color: colors.muted, fontSize: 13 }}>عکس (اختیاری)</AppText>
      <Button title={photo ? 'عکس انتخاب شد — تغییر' : 'افزودن عکس'} variant="ghost" onPress={pickPhoto} style={{ marginBottom: 12 }} />
      {photo && <Image source={{ uri: photo }} style={{ width: '100%', height: 160, borderRadius: 10, marginBottom: 12 }} />}

      <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>زمان ترجیحی برای نوبت</AppText>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', marginBottom: 16 }}>
        {timeSlots.map((t) => (
          <Chip key={t} title={t} active={time === t} onPress={() => setTime(t)} />
        ))}
      </View>

      <Button title={submitting ? "در حال ثبت..." : "ارسال درخواست"} disabled={submitting || !vehicle.trim() || !desc.trim()} onPress={() => onSubmit({ vehicle, vehicleId: vehicles.find((item) => item.name === vehicle)?.id || null, desc, photo, time, location })} />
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
    marginBottom: 12,
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
});
