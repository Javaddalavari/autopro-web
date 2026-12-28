// تنظیمات Expo؛ کلید نقشه فقط از متغیر محیطی خوانده می‌شود.
const mapsApiKey = process.env.GOOGLE_MAPS_API_KEY;

module.exports = ({ config }) => ({
  ...config,
  name: 'همراه مکانیک',
  slug: 'hamrah-mechanic',
  owner: 'javaddalavari',
  extra: {
    eas: {
      projectId: '037cd547-2d56-4e8f-a0b2-fa6332f2913e',
    },
  },
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  splash: {
    backgroundColor: '#f5f7fa',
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
    ...(mapsApiKey ? { config: { googleMapsApiKey: mapsApiKey } } : {}),
  },
});
