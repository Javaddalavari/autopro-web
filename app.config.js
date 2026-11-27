// این فایل جای app.json را گرفته تا کلید Google Maps از متغیر محیطی خوانده شود،
// نه این‌که مستقیم در کد یا تنظیمات نوشته شود.
// روی سیستم خودتان، پیش از build این متغیر را ست کنید:
//   GOOGLE_MAPS_API_KEY=کلید_واقعی_شما npx eas build -p android --profile preview
// یا آن را به‌صورت یک "secret" در حساب EAS خودتان ثبت کنید (eas secret:create).
module.exports = ({ config }) => ({
  ...config,
  name: 'کاراه',
  slug: 'karah',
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
    config: {
      googleMaps: {
        apiKey: process.env.GOOGLE_MAPS_API_KEY || null,
      },
    },
  },
  ios: {
    bundleIdentifier: 'ir.karah.app',
    // iOS از نقشهٔ اپل به‌صورت پیش‌فرض استفاده می‌کند و نیازی به کلید ندارد.
  },
  extra: {
    eas: {
      projectId: 'REPLACE_WITH_YOUR_EAS_PROJECT_ID',
    },
  },
});
