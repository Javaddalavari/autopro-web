# تست‌های OTP

## دسته ۱ — تست‌های قابل اجرا در CI (بدون Supabase و بدون Secret)

| فایل | اجرا | پیش‌نیاز |
|---|---|---|
| `otp-logic.test.mjs` | `node --experimental-strip-types supabase/tests/otp-logic.test.mjs` (Node ≥ 22.6) | فقط Node — منطق خالص `supabase/functions/_shared/otp.ts` |
| `profile-state.test.mjs` | `node --experimental-strip-types supabase/tests/profile-state.test.mjs` (Node ≥ 22.6) | فقط Node — منطق خالص onboarding/نقش در `src/lib/profile-state.ts` |
| `profile-session.test.mjs` | `node --experimental-strip-types supabase/tests/profile-session.test.mjs` (Node ≥ 22.6) | فقط Node — ماشین وضعیت پروفایل/نشست در `src/lib/profile-session.ts` (گیت بارگذاری، تعویض حساب، پاسخ دیرهنگام، logout) |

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
- [ ] مسیر کاربر جدید: `account_type = 'driver'` (پیش‌فرض) و `onboarding_completed = false` → صفحه انتخاب نقش نمایش داده شود و کاربر وارد صفحه اصلی نشود
- [ ] انتخاب هر چهار نقش از طریق RPC `set_my_account_type` → `onboarding_completed = true` و نقش ثبت شود
- [ ] خطای RPC (مثلاً نقش نامعتبر یا تعویض نقش پس از تکمیل) → پیام خطا در UI نمایش داده شود
- [ ] بستن و بازکردن برنامه پس از تکمیل onboarding → نقش قبلی بازیابی و مستقیم وارد صفحه اصلی شود
- [ ] `profileSync: 'failed'` در پاسخ verify-otp → هشدار بازیابی پروفایل در صفحه انتخاب نقش دیده شود و ثبت نقش خطای واضح بدهد
- [ ] سقف سراسری: پاسخ `global_rate_limited` با پیام فارسی و زمان انتظار نمایش داده شود

## دسته ۳ — بررسی Deno

`deno check` روی دو Edge Function در CI (job `functions`) اجرا می‌شود؛ فقط
type-check ایستا، بدون اجرا و بدون نیاز به Secret.
