# احراز هویت پیامکی (OTP) — ملی پیامک + Supabase Auth

## ۱. نوع API ملی پیامک (تعیین‌شده، نه حدسی)

**گزینه (الف): ارسال پترن با کد تولیدشده توسط برنامه.**

ملی پیامک هیچ سرویس تولید/اعتبارسنجی OTP ندارد (OTP را خودش تولید یا تأیید نمی‌کند)؛
فقط SMS می‌فرستد. کد ۵ رقمی توسط Edge Function تولید، هش و اعتبارسنجی می‌شود.

منابع تأیید:
- مستندات رسمی: https://www.melipayamak.com/api/
- SDK رسمی پایتون: `Melipayamak/melipayamak-python` → `melipayamak/sms/rest.py`
  (`send_by_base_number(text, to, bodyId)`)

## ۲. مشخصات Endpoint تأییدشده

| مورد | مقدار |
|---|---|
| Endpoint | `POST https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber` |
| HTTP Method | POST |
| Content-Type | `application/x-www-form-urlencoded` |
| نوع Authentication | نام کاربری و رمز پنل داخل بدنه درخواست (`username`، `password`) |
| پارامتر شماره موبایل | `to` (فرمت `09xxxxxxxxx`) |
| شناسه الگوی تأییدشده | `bodyId` (شناسه پترن «کد تأیید ورود شما به همراه مکانیک:{0}» در پنل) |
| پارامتر کد OTP | `text` — مقادیر پلنهولدرهای پترن؛ برای پترن با یک `{0}` فقط کد |
| پارامترهای دیگر | `isFlash` ندارد؛ `from` برای این متد **استفاده نمی‌شود** |

ساختار پاسخ (JSON): `{ Value, RetStatus, StrRetStatus }`
- موفق: `RetStatus == 1` و `Value` برابر شناسه مثبت پیام (recId)
- ناموفق: `Value` کد خطای منفی است (مثلاً اعتبار ناکافی یا اطلاعات نامعتبر)

### نکات نیازمند تأیید از سمت مالک پنل (حدس زده نشده)
1. برخی حساب‌های جدید رمز پنل را روی REST نمی‌پذیرند (خطای `-110`) و باید
   «API Key» از بخش توسعه‌دهندگان پنل گرفته و به‌جای password استفاده شود.
2. اگر گزینه محدودسازی IP در پنل فعال باشد، IP سرورهای Supabase باید مجاز شود.
3. مقدار دقیق `bodyId` پترن تأییدشده باید از پنل (بخش خدمات پترن) خوانده شود.

## ۳. Secrets موردنیاز (فقط سمت سرور)

در پروژه Supabase `ymrlguswnioenmkbcbdj` تنظیم شود:

```bash
supabase secrets set \
  MELIPAYAMAK_USERNAME=<نام‌کاربری‌پنل> \
  MELIPAYAMAK_PASSWORD=<رمز‌یا‌APIKey‌پنل> \
  MELIPAYAMAK_PATTERN_BODY_ID=<شناسه‌پترن‌تأییدشده>
```

این مقادیر هرگز در کد React Native یا Git قرار نمی‌گیرند. کلاینت فقط
`EXPO_PUBLIC_SUPABASE_URL` و `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (عمومی) می‌خواند.

## ۴. استقرار

```bash
supabase link --project-ref ymrlguswnioenmkbcbdj
supabase db push          # اجرای migration جداول otp_codes و profiles + RLS
supabase functions deploy send-otp
supabase functions deploy verify-otp
```

بازگشت تغییرات (Rollback) فقط اجبارِ OTP:

```bash
supabase db execute --file supabase/migrations/rollback_20261204000000.sql
```

## ۵. معماری امنیتی

- **ارسال SMS فقط از سرور:** اعتبارهای ملی پیامک فقط در Secrets تابع Edge هستند.
- **ذخیره کد:** فقط `SHA-256(salt:code)` با salt تصادفی per-row؛ کد خام هرگز ذخیره نمی‌شود.
- **انقضا:** ۳۰۰ ثانیه.
- **محدودیت‌ها اتمیک و در سطح دیتابیس:** سه تابع `SECURITY DEFINER` فقط برای
  service_role قابل اجرا هستند (`REVOKE ... FROM public`) و با
  `pg_advisory_xact_lock` روی هر شماره سریال می‌شوند؛ درخواست‌های موازی
  نمی‌توانند سقف‌ها را دور بزنند:
  - `request_otp_code`: فاصله ارسال مجدد ۹۰ ثانیه، سقف ۵ ارسال/ساعت برای هر
    شماره، سقف ۲۰ ارسال/ساعت برای هر IP (`x-forwarded-for` اولین مقدار؛
    بهترین تلاش ممکن پشت پروکسی)، غیرفعال‌سازی کد فعال قبلی و درج کد جدید در
    یک تراکنش — ارسال مجدد هرگز با ایندکس یکتا مسدود نمی‌شود.
  - `verify_otp_code`: بررسی انقضا و سقف ۵ تلاش با شمارش اتمیک
    `attempts = attempts + 1`.
  - `consume_otp_code`: مصرف یک‌بارِ کد فقط پس از گرفتن موفق `token_hash`
    انجام می‌شود؛ خطای `generateLink` کد را نسوخته نگه می‌دارد تا کاربر همان
    کد را دوباره امتحان کند.
- **ایندکس یکتا** `phone where consumed = false` تضمین نهایی «فقط یک کد
  فعال» است؛ تصمیم‌گیری قبلاً در تابع اتمیک انجام شده است.
- **نقش کاربر:** ستون `account_type` فقط یک‌بار توسط خود کاربر قابل تنظیم است؛
  پس از آن trigger `profiles_guard_account_type` هر تغییر سمت کلاینت را رد
  می‌کند و فقط service_role (جریان ادمین/تأیید مدارک) می‌تواند آن را تغییر دهد
  — ارتقای نقش یا وضعیت تأیید از طریق سیاست UPDATE ممکن نیست.
- **اعتبارسنجی شماره:** نرمال‌سازی ارقام فارسی/عربی و پیش‌شماره‌های
  `+98/0098/98/9` → فرمت استاندارد `09xxxxxxxxx`؛ در غیر این صورت رد.
- **RLS:** جدول `otp_codes` بدون هیچ policy (فقط service role از داخل توابع
  دسترسی دارد)؛ جدول `profiles` فقط سطر خود کاربر (`auth.uid() = id`).
- **نشست واقعی:** تابع `verify-otp` پس از تطبیق کد با `auth.admin.generateLink`
  (نوع `magiclink`) یک `token_hash` صادر می‌کند؛ کلاینت با
  `supabase.auth.verifyOtp({ token_hash, type: 'magiclink' })` نشست امنِ
  قابل تمدید Supabase می‌سازد. هیچ نشست جعلی‌ای ساخته نمی‌شود و Admin API
  فقط داخل Edge Function با service role اجرا می‌شود.
- **هویت کاربر:** هر شماره به یک کاربر با ایمیل داخلی
  `<phone>@otp.hamrahmechanic.ir` نگاشت می‌شود (قرارداد داخلی؛ ایمیل واقعی نیست).

## ۶. نکته درباره Endpoint دیگری به نام SendOTP

SDK رسمی متد `SendOTP` را هم دارد (`to`, `from`, `code`) که فرمت متن را خودِ
سرویس تعیین می‌کند؛ چون الگوی تأییدشده پروژه
«کد تأیید ورود شما به همراه مکانیک:{0}» است، مسیر انتخابی همان ارسال پترن
(`BaseServiceNumber`) است.
