// تنظیمات Expo؛ کلید نقشه فقط از متغیر محیطی خوانده می‌شود.
const mapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

module.exports = ({ config }) => ({
  ...config,
  name: 'همراه مکانیک',
  slug: 'hamrah-mechanic',
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  splash: {
    backgroundColor: '#0c0c0c',
  },
  android: {
    package: 'ir.karah.app',
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: './assets/icon.png',
      backgroundColor: '#0c0c0c',
    },
    ...(mapsApiKey
      ? { config: { googleMaps: { apiKey: mapsApiKey } } }
      : {}),
  },
  ios: {
    bundleIdentifier: 'ir.karah.app',
  },
});
