# همراه مکانیک — نسخه‌ی وب

نسخه‌ی وب با **Vite + React** و سیستم طراحی «طرح B — روشن صنعتی» (همان پالت و کامپوننت‌های `design/option-b-light-industrial.html`).

## اجرا

```bash
cd web
npm install
npm run dev      # حالت توسعه روی localhost
npm run build    # خروجی نهایی در dist/
npm run preview  # پیش‌نمایش خروجی build
```

## صفحات (روتر هش‌محور، بدون وابستگی اضافه)

| مسیر | صفحه |
|---|---|
| `#/` | خانه: هیرو، جست‌وجوی شهر/تخصص، فیلتر نوع، کارت‌های کسب‌وکار از `data.js`، «چطور کار می‌کند»، CTA |
| `#/business/:id` | صفحه‌ی کسب‌وکار: خدمات و قیمت‌ها، نظرات، اطلاعات، CTA درخواست |
| `#/request` | ثبت درخواست و مقایسه‌ی پیشنهادهای قیمت کسب‌وکارهای همان شهر |
| `#/signup` | ثبت‌نام کسب‌وکار با پلن‌های اشتراک از `data.js` و فرم سه‌گامی |

## اتصال به Supabase

- کلاینت: `web/src/lib/supabase.js` با متغیرهای محیطی `VITE_SUPABASE_URL` و `VITE_SUPABASE_ANON_KEY` (نمونه: `web/.env.example`).
- لایه‌ی API: `web/src/lib/api.js` — `getBusinesses`، `createRequest`، `getOffers`، `submitBusinessSignup`.
- بدون تنظیم متغیرها، اپ در **حالت نمایشی** با داده‌های `data.js` کار می‌کند؛ خطای Supabase هم به حالت نمایشی برمی‌گردد.
- اسکیمای جداول (`businesses`، `requests`، `offers` با RLS و seed نمونه): `supabase/migrations/20261205000000_web_marketplace.sql` — با `supabase db push` اعمال کنید.
- RLS: خواندن کسب‌وکارها برای همه؛ ثبت درخواست/پیشنهاد فقط برای کاربران وارد‌شده؛ هر کاربر فقط درخواست‌ها و پیشنهادهای خودش را می‌بیند.
