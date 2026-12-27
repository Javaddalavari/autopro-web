# معماری یکپارچه همراه مکانیک

## هدف
یک محصول واحد با سه کلاینت و یک بک‌اند مرجع:
- وب: برنامه Vite/React در مسیر `web/`؛ نسخه Bolt باید از همین قرارداد API و همین پروژه Supabase استفاده کند.
- موبایل: برنامه Expo/React Native در مسیر `src/`.
- سرور: مهاجرت‌ها و Edge Functionها در مسیر `supabase/`.

## منبع حقیقت
- مخزن مرجع کد: `Javaddalavari/autopro-web`.
- شاخه یکپارچه‌سازی: `integration/hamrah-platform`.
- پروژه Supabase آزمایشی: `snrfrfnrkkjvbwqkglcr`.
- پروژه Supabase عملیاتی: `ymrlguswnioenmkbcbdj`؛ فقط با تأیید صریح برای تغییرات.
- `main`، سایت منتشرشده و دیتابیس Production در این مرحله تغییر نمی‌کنند.

## قرارداد اتصال کلاینت‌ها
- وب: `VITE_SUPABASE_URL` و `VITE_SUPABASE_PUBLISHABLE_KEY`.
- Expo: `EXPO_PUBLIC_SUPABASE_URL` و `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- هر دو کلاینت باید از یک URL و یک publishable key متعلق به همان پروژه Supabase استفاده کنند.
- کلید `service_role` یا `sb_secret_` هرگز نباید در وب، Expo، Bolt یا فایل‌های قابل انتشار قرار گیرد.
- OTP از Edge Functionهای `send-otp` و `verify-otp` عبور می‌کند؛ نشست باید با Supabase Auth ساخته شود.

## مدل دامنه مشترک
- حساب‌ها: `driver`, `shop`, `mobile`, `parts`, `roadside`.
- کسب‌وکارها: `public.businesses` با `owner_id`, `business_type`, `verification_status`, `is_active`.
- اعضای کسب‌وکار: `public.business_members` با نقش‌های محدود و وضعیت عضویت.
- درخواست تعمیر: `public.service_requests` و پیشنهادها: `public.offers`.
- امداد: `roadside_requests`, `roadside_assignments`, `roadside_fleet` و رویدادهای مربوط.
- فروش قطعه: `listings`, `product_orders`, `product_order_items`, `product_shipments`.
- مالی: `invoices`, `invoice_items`, `payment_transactions`, `financial_ledger`, `provider_settlements`.

## قاعده پنل‌ها
پس از ورود، رابط کاربری باید نقش حساب و عضویت‌های فعال را از دیتابیس بخواند. هر کسب‌وکار فضای کاری مستقل دارد؛ دسترسی مدیر، اپراتور، تعمیرکار، اعزام‌گر، انباردار و مشاهده‌گر مالی از `business_members` کنترل می‌شود. مخفی‌کردن دکمه در UI جایگزین RLS و کنترل سمت سرور نیست.

## ناسازگاری شناسایی‌شده در وب قدیمی
نسخه وب قدیمی از جدول `requests` و ستون‌های `businesses.type`, `owner_profile`, `verified`, `offers.price` استفاده می‌کند. این ساختار با دیتابیس مرجع هم‌خوان نیست. نسخه یکپارچه باید به `service_requests`, `businesses.business_type/owner_id/verification_status` و `offers.amount/provider_id` متصل شود. مهاجرت قدیمی `20261205000000_web_marketplace.sql` نباید روی پروژه مرجع اجرا شود؛ ساختار موازی یا تغییر نام ستون‌های Production ایجاد نمی‌کنیم.

## وضعیت انتشار
این شاخه برای ادغام و آزمون است. تا پایان تطبیق وب، موبایل، API و تست‌های Auth/RLS، هیچ PRی merge و هیچ نسخه‌ای منتشر نمی‌شود. فعال‌سازی درگاه زرین‌پال فقط پس از تنظیم امن Secrets در محیط آزمایشی و تست callback واقعی sandbox انجام می‌شود.
