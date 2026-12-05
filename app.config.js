// تنظیمات Expo؛ کلید نقشه فقط از متغیر محیطی خوانده می‌شود.
const mapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

module.exports = ({ config }) => ({
  ...config,
  name: 'همراه مکانیک',
  slug: 'hamrah-mechanic',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  splash: {
    backgroundColor: '#f6f6f4',
  },
  android: {
    package: 'ir.karah.app',
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/icon.png',
      backgroundColor: '#f6f6f4',
    },
    ...(mapsApiKey
      ? { config: { googleMaps: { apiKey: mapsApiKey } } }
      : {}),
  },
  ios: {
    bundleIdentifier: 'ir.karah.app',
  },
});
