# همراه مکانیک — مخزن یکپارچه وب و اپ

این مخزن شامل دو کلاینت مستقل با **یک Backend و منبع دادهٔ مشترک** است:

- وب‌سایت: پوشهٔ `web/` با Vite و React
- اپ Android/iOS: ریشهٔ مخزن با Expo و React Native
- Backend مشترک: Supabase Auth، PostgreSQL، RLS و Edge Functions

## اصل یکپارچگی داده

هر دو کلاینت باید به یک Supabase project متصل باشند و از جداول مشترک استفاده کنند: `profiles`، `businesses`، `business_members`، `listings`، `service_requests`، `offers`، `product_orders`، `product_order_items` و سایر جداول عملیاتی. حساب کاربر، آگهی قطعه/خدمت، موجودی، درخواست و سفارش در یک دیتابیس ذخیره می‌شود؛ وب و اپ فقط رابط‌های متفاوت آن هستند.

## متغیرهای محیطی

### Expo (ریشهٔ مخزن)
از `.env.example` برای ساخت `.env` استفاده کنید:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `EXPO_PUBLIC_ENABLE_DEMO_AUTH=false`

### وب (پوشهٔ web)
از `web/.env.example` برای ساخت `web/.env` استفاده کنید:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

در هیچ کلاینتی کلید `service_role` یا `sb_secret_` قرار ندهید. متغیرهای محیطی محلی در Git commit نمی‌شوند.

## محیط‌های مجاز

- شاخهٔ توسعه: `integration/hamrah-platform`
- Supabase آزمایشی: `autopro-security-test`
- Vercel: پروژهٔ مستقل Preview
- شاخهٔ `main`، دیتابیس Supabase Production و دامنه/سایت اصلی در این مرحله تغییر نمی‌کنند.

## اجرا و بررسی

```bash
# وب
cd web
npm ci
npm run build

# اپ
# در ریشهٔ مخزن
npm ci
npx expo start
```

## وضعیت قابلیت‌ها

- ورود و پروفایل مشترک با Supabase در کد کلاینت‌ها پیاده‌سازی شده؛ فعال‌بودن OTP/SMS به تنظیمات Edge Function و سرویس پیامک محیط آزمایشی وابسته است.
- بازار قطعات وب: دسته‌بندی، فیلتر زیرگروه، جزئیات کالا، سبد و ثبت سفارش/رزرو موجودی.
- پنل تعمیرگاه/تعمیرکار سیار در وب و اپ: ثبت خدمات و عرضهٔ قطعات در بازار مشترک.
- پرداخت آنلاین و تسویهٔ واقعی هنوز فعال نیست.
- تصاویر اختصاصی کالا نیازمند تکمیل بارگذاری فروشنده و Storage است.
- دیتابیس آزمایشی در حال حاضر دادهٔ کسب‌وکار و کالا ندارد؛ ثبت و تأیید کسب‌وکار برای نمایش عمومی لازم است.

## نگهداری مخزن

فایل‌های منبع و lockfileها نگهداری می‌شوند. فایل ZIP تکراری پروژه نباید جایگزین سورس اصلی شود؛ سورس استخراج‌شده در پوشه‌های ریشه و `web/` مرجع توسعه است.
