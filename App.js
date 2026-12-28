import React, { useEffect, useState } from 'react';
import { I18nManager, View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Vazirmatn_400Regular, Vazirmatn_700Bold, Vazirmatn_800ExtraBold } from '@expo-google-fonts/vazirmatn';
import Root from './src/Root';

// راست‌چین کردن کل اپ. در اندروید معمولاً نیاز به بارگذاری مجدد اپ دارد؛
// در Expo Go ممکن است لازم باشد یک‌بار اپ را به‌صورت دستی ببندید و دوباره باز کنید.
if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Vazirmatn_400Regular,
    Vazirmatn_700Bold,
    Vazirmatn_800ExtraBold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: '#f5f7fa', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#075985" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Root />
    </>
  );
}
