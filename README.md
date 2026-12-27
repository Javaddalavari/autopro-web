# همراه مکانیک — پلتفرم یکپارچه

این مخزن منبع اصلی کد وب، اپلیکیشن موبایل و بک‌اند همراه مکانیک است.

## ساختار مخزن
- `src/`: اپلیکیشن موبایل Expo / React Native
- `web/`: وب‌سایت React + Vite
- `supabase/migrations/`: تغییرات نسخه‌بندی‌شده دیتابیس
- `supabase/functions/`: Edge Functionهای احراز هویت، بازار، امداد، سفارش و پرداخت
- `docs/PLATFORM_ARCHITECTURE_FA.md`: قرارداد معماری و یکپارچه‌سازی فارسی

## اتصال مشترک به Supabase
وب و موبایل باید به یک پروژه Supabase متصل شوند؛ فقط نام متغیر محیطی متفاوت است.

وب:
```env
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

موبایل:
```env
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

کلید `service_role` یا `sb_secret_` فقط در محیط امن سرور/Edge Function مجاز است و نباید در هیچ کلاینتی قرار گیرد.

## اجرای وب
```bash
cd web
npm ci
npm run dev
```

ساخت نسخه تولید:
```bash
npm run build
```

یا از ریشه مخزن:
```bash
npm --prefix web run build
```

## اجرای اپلیکیشن
```bash
npm ci
npx expo start
```

## اصول امنیت و انتشار
- دسترسی داده‌ها با RLS و کنترل سمت سرور انجام می‌شود؛ کنترل ظاهری UI کافی نیست.
- اطلاعات کسب‌وکار تا تأیید مدیریت عمومی نمی‌شود.
- نقش و عضویت هر کسب‌وکار از دیتابیس خوانده می‌شود.
- مهاجرت‌های قدیمی وب که جدول‌های موازی `requests` و ستون‌های ناسازگار می‌سازند، جزو مسیر انتشار نیستند.
- Production، شاخه `main` و سایت عمومی بدون تأیید صریح تغییر نمی‌کنند.
- درگاه پرداخت فقط پس از تنظیم Secrets محیط آزمایشی و تست sandbox فعال می‌شود.
