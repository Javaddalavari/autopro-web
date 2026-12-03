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

## ۵. معماری امنیتی

- **ارسال SMS فقط از سرور:** اعتبارهای ملی پیامک فقط در Secrets تابع Edge هستند.
- **ذخیره کد:** فقط `SHA-256(salt:code)` با salt تصادفی per-row؛ کد خام هرگز ذخیره نمی‌شود.
- **انقضا:** ۳۰۰ ثانیه.
- **فاصله ارسال مجدد:** ۹۰ ثانیه (`retryAfter` به کلاینت برگردانده می‌شود).
- **سقف ارسال:** ۵ کد در ساعت برای هر شماره.
- **سقف تلاش تأیید:** ۵ تلاش برای هر کد؛ کد مصرفی فقط یک‌بار قابل استفاده است
  (ایندکس یکتا روی `phone where consumed = false` مانع کد فعال موازی می‌شود).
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
