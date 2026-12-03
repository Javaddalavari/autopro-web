# تست‌های OTP

## دسته ۱ — تست‌های قابل اجرا در CI (بدون Supabase و بدون Secret)

| فایل | اجرا | پیش‌نیاز |
|---|---|---|
| `otp-logic.test.mjs` | `node --experimental-strip-types supabase/tests/otp-logic.test.mjs` (Node ≥ 22.6) | فقط Node — منطق خالص `supabase/functions/_shared/otp.ts` |

این تست‌ها در GitHub Actions (`ci.yml` → job `edge-tests`) به‌صورت خودکار اجرا می‌شوند.

## دسته ۲ — تست‌های نیازمند Supabase واقعی و Secretها (صریحاً خارج از CI)

این تست‌ها به `SUPABASE_ACCESS_TOKEN`، credentials ملی پیامک و اجرای migration روی
پروژه `ymrlguswnioenmkbcbdj` نیاز دارند و **هرگز به‌صورت خودکار در CI اجرا نمی‌شوند**.
چک‌لیست اجرای دستی (بعد از deploy روی staging):

- [ ] ارسال اولین کد برای یک شماره واقعی
- [ ] ارسال مجدد پیش از ۹۰ ثانیه → باید `cooldown` با `retryAfter` برگرداند
- [ ] ارسال مجدد پس از ۹۰ ثانیه → کد قبلی باید مصرف و کد جدید ثبت شود
- [ ] دو درخواست هم‌زمان برای یک شماره → فقط یک کد فعال
- [ ] کد اشتباه → `wrong_code` با `remainingAttempts`
- [ ] کد منقضی (بعد از ۳۰۰ ثانیه) → `code_expired`
- [ ] ۵ تلاش ناموفق → `too_many_attempts`
- [ ] ۵ درخواست ارسال در یک ساعت برای یک شماره → `phone_rate_limited`
- [ ] بیش از ۲۰۰ درخواست سراسری در یک ساعت (یا مقدار تنظیم‌شده) → `global_rate_limited`
- [ ] ورود موفق → نشست واقعی Supabase (`supabase.auth.getSession()` غیر null)
- [ ] بستن و بازکردن برنامه → نشست حفظ شود؛ خروج → نشست پاک شود
- [ ] `verifyOtp` موفق با `profileSync: 'failed'` (با حذف دستی دسترسی insert) → خطا لاگ شود ولی نشست برسد
- [ ] سیاست‌های RLS: کاربر فقط ردیف خودش در `profiles` را ببیند؛ `otp_codes` برای همه کلاینت‌ها بسته باشد

## دسته ۳ — بررسی Deno

`deno check` روی دو Edge Function در CI (job `functions`) اجرا می‌شود؛ فقط
type-check ایستا، بدون اجرا و بدون نیاز به Secret.
