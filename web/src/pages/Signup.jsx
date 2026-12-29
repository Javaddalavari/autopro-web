import { useState } from 'react';
import { provinces, citiesByProvince } from '../../../data.js';
import { submitBusinessSignup, submitDriverSignup } from '../lib/api.js';
import { useSession } from '../lib/useSession.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

const accountTypes = [
  { id: 'driver', title: 'راننده / مالک خودرو', description: 'ثبت خودرو، درخواست تعمیر و امداد، پیگیری سفارش قطعات', icon: '🚗', image: 'https://www.segurosmundial.com.co/media/hombre_manejando.webp', imageAlt: 'راننده در کابین خودروی مدرن' },
  { id: 'repairer', title: 'تعمیرکار و خدمات خودرو', description: 'تعمیرگاه، تعمیرکار سیار یا امداد خودرو', icon: '🔧', image: 'https://vfg-auto.com/assets/images/service_mecanique.png', imageAlt: 'تعمیرکار در تعمیرگاه مجهز خودرو' },
  { id: 'seller', title: 'فروشنده قطعات', description: 'معرفی فروشگاه، ثبت کالا و مدیریت سفارش‌ها', icon: '⚙️', image: 'https://www.otosparepart.com/grunymto/2026/03/Perbandingan-Sparepart-Mobil-Original-vs.-Non-Original-scaled3.png', imageAlt: 'قفسه‌های مرتب قطعات یدکی خودرو' },
];

const providerTypes = [
  { id: 'shop', title: 'تعمیرگاه ثابت' },
  { id: 'mobile', title: 'تعمیرکار سیار' },
  { id: 'roadside', title: 'امداد خودرو' },
];

const planCatalog = {
  driver: [
    { name: 'راننده رایگان', price: 'رایگان', period: 'همیشه', perks: ['ثبت و مدیریت خودروها', 'ثبت درخواست تعمیر و امداد', 'دریافت و مقایسه پیشنهادها', 'پیگیری سوابق درخواست‌ها'] },
  ],
  repairer: [
    { name: 'پایه ماهانه', price: '۴۹۰٬۰۰۰', period: 'تومان / ماه', perks: ['معرفی کسب‌وکار در جست‌وجو', 'دریافت درخواست‌های مرتبط', 'مدیریت اطلاعات و ساعات کاری'] },
    { name: 'حرفه‌ای ماهانه', price: '۸۹۰٬۰۰۰', period: 'تومان / ماه', featured: true, perks: ['تمام امکانات پایه', 'اولویت نمایش در نتایج', 'آمار بازدید و عملکرد', 'ابزارهای مدیریت درخواست‌ها'] },
  ],
  seller: [
    { name: 'پایه ماهانه', price: '۴۹۰٬۰۰۰', period: 'تومان / ماه', perks: ['معرفی فروشگاه', 'ثبت و نمایش کالاها', 'مدیریت اولیه سفارش‌ها'] },
    { name: 'حرفه‌ای ماهانه', price: '۸۹۰٬۰۰۰', period: 'تومان / ماه', featured: true, perks: ['تمام امکانات پایه', 'نمایش اولویت‌دار محصولات', 'آمار بازدید کالاها', 'مدیریت پیشرفته موجودی و سفارش'] },
  ],
};

export default function Signup() {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState('');
  const [accountKind, setAccountKind] = useState('driver');
  const [businessType, setBusinessType] = useState('shop');
  const [province, setProvince] = useState('تهران');
  const [city, setCity] = useState(citiesByProvince['تهران']?.[0] || 'تهران');
  const { authenticated, loading } = useSession();
  const needsLogin = isSupabaseConfigured && !loading && !authenticated;
  const plans = planCatalog[accountKind] || planCatalog.driver;

  const submit = async (e) => {
    e.preventDefault();
    if (loading || submitting) return;
    if (needsLogin) {
      window.location.hash = '#/login';
      return;
    }
    setSubmitting(true);
    setError('');
    setSubmitted(null);
    const el = e.currentTarget.elements;
    const cityName = `${city}، ${province}`;
    try {
      const result = accountKind === 'driver'
        ? await submitDriverSignup({
            fullName: el.fullName.value.trim(),
            city: cityName,
          })
        : await submitBusinessSignup({
            name: el.name.value.trim(),
            type: accountKind === 'seller' ? 'parts' : businessType,
            city: cityName,
            spec: el.spec.value.trim(),
            addr: el.addr.value.trim(),
            hours: el.hours.value.trim(),
          });
      setSubmitted(result);
    } catch (err) {
      setError(err?.message || 'ثبت اطلاعات انجام نشد. دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  };

  const successText = submitted?.source === 'supabase'
    ? (accountKind === 'driver'
      ? 'حساب راننده با موفقیت ثبت شد. اکنون می‌توانید وارد پنل راننده شوید.'
      : 'اطلاعات کسب‌وکار ثبت شد و برای بررسی مدیریت در انتظار تأیید است.')
    : 'ثبت نمایشی انجام شد؛ اطلاعات در سرور ذخیره نشده است.';

  return (
    <>
      <div className="hero">
        <div className="wrap" style={{ textAlign: 'center' }}>
          <div className="signup-visual"><SectionVisual type="workshop" /></div>
          <span className="badge">ثبت‌نام و انتخاب نوع فعالیت</span>
          <h1 style={{ fontSize: 34 }}>به <em>همراه مکانیک</em> بپیوندید</h1>
          <p style={{ maxWidth: 650, margin: '0 auto' }}>
            هنگام ثبت‌نام، نوع فعالیت خود را انتخاب کنید تا پنل و امکانات متناسب با نقش شما نمایش داده شود.
          </p>
          {!isSupabaseConfigured && <div className="empty" role="status">حالت نمایشی فعال است؛ اطلاعات این فرم در سرور ذخیره نمی‌شود.</div>}
        </div>
      </div>

      <section className="signup-section">
        <div className="wrap">
          <h2 className="center-title">نوع فعالیت <em>خود را انتخاب کنید</em></h2>
          <p className="page-sub center">این انتخاب، نوع حساب و امکانات اولیه شما را مشخص می‌کند.</p>
          <div className="account-kind-grid">
            {accountTypes.map((item) => (
              <button
                className={`account-kind-card ${accountKind === item.id ? 'selected' : ''}`}
                type="button"
                key={item.id}
                aria-pressed={accountKind === item.id}
                onClick={() => { setAccountKind(item.id); setSubmitted(null); setError(''); }}
              >
                <img className="account-kind-photo" src={item.image} alt={item.imageAlt} loading="lazy" referrerPolicy="no-referrer" />
                <span className="account-kind-icon" aria-hidden="true">{item.icon}</span>
                <strong>{item.title}</strong>
                <span>{item.description}</span>
                <small>{accountKind === item.id ? 'انتخاب شده' : 'انتخاب این نقش'}</small>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="signup-section">
        <div className="wrap">
          <h2 className="center-title">پلن‌های <em>{accountKind === 'driver' ? 'راننده' : accountKind === 'seller' ? 'فروشنده قطعات' : 'تعمیرکار و خدمات'}</em></h2>
          <p className="page-sub center">امکانات هر پلن متناسب با نوع فعالیت انتخابی نمایش داده می‌شود.</p>
          <div className="role-plans">
            {plans.map((plan) => (
              <article className={`role-plan ${plan.featured ? 'featured' : ''}`} key={plan.name}>
                {plan.featured && <span className="plan-ribbon">پیشنهاد حرفه‌ای</span>}
                <h3>{plan.name}</h3>
                <div className="role-plan-price">{plan.price}</div>
                <div className="role-plan-period">{plan.period}</div>
                <ul>{plan.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
                <span className="plan-status">{accountKind === 'driver' ? 'فعال به‌صورت رایگان' : 'تعرفه پیشنهادی؛ پرداخت هنوز فعال نیست'}</span>
              </article>
            ))}
          </div>
          <p className="tiny-note center" style={{ marginTop: 14 }}>
            قیمت‌های پلن‌های کسب‌وکار فعلاً نمایشی و پیشنهادی هستند؛ هیچ مبلغی دریافت نمی‌شود و اتصال پرداخت نیازمند راه‌اندازی جداگانه است.
          </p>
        </div>
      </section>

      <section className="signup-section" style={{ paddingBottom: 42 }}>
        <div className="wrap">
          <h2 className="center-title">تکمیل <em>اطلاعات ثبت‌نام</em></h2>
          <p className="page-sub center">
            {accountKind === 'driver' ? 'اطلاعات پایه راننده را وارد کنید.' : 'اطلاعات کسب‌وکار را وارد کنید؛ ثبت نهایی پس از بررسی مدیریت انجام می‌شود.'}
          </p>
          <div className="form-card">
            <form onSubmit={submit}>
              {accountKind === 'repairer' && (
                <>
                  <label>زمینه فعالیت تعمیرکار</label>
                  <div className="provider-type-grid">
                    {providerTypes.map((item) => (
                      <button type="button" key={item.id} className={`provider-type-option ${businessType === item.id ? 'selected' : ''}`} onClick={() => setBusinessType(item.id)} aria-pressed={businessType === item.id}>
                        {item.title}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {accountKind === 'driver' ? (
                <>
                  <label>نام و نام خانوادگی</label>
                  <input name="fullName" placeholder="نام و نام خانوادگی" required maxLength={120} />
                </>
              ) : (
                <>
                  <label>نام کسب‌وکار</label>
                  <input name="name" placeholder={accountKind === 'seller' ? 'نام فروشگاه قطعات' : businessType === 'roadside' ? 'نام مجموعه امداد خودرو' : 'نام تعمیرگاه یا مرکز خدمات'} required maxLength={160} />
                  <label>تخصص یا دسته قطعات</label>
                  <input name="spec" placeholder={accountKind === 'seller' ? 'مثلاً قطعات موتور و جلوبندی' : 'مثلاً برق خودرو، موتور یا گیربکس'} />
                  <div className="two">
                    <div><label>ساعت کاری</label><input name="hours" placeholder="مثلاً ۸ تا ۱۹" /></div>
                    <div><label>آدرس</label><input name="addr" placeholder="نشانی کسب‌وکار" /></div>
                  </div>
                </>
              )}
              <div className="two">
                <div>
                  <label>استان</label>
                  <select name="province" required value={province} onChange={(e) => {
                    const nextProvince = e.target.value;
                    setProvince(nextProvince);
                    setCity(citiesByProvince[nextProvince]?.[0] || '');
                  }}>
                    {provinces.map((item) => <option key={item}>{item}</option>)}
                  </select>
                </div>
                <div>
                  <label>شهر</label>
                  <select name="city" required value={city} onChange={(e) => setCity(e.target.value)}>
                    {(citiesByProvince[province] || []).map((item) => <option key={item}>{item}</option>)}
                  </select>
                </div>
              </div>
              <p className="tiny-note">برای ادامه ابتدا با شماره موبایل وارد شوید. از وارد کردن اطلاعات محرمانه یا مدارک هویتی در این فرم خودداری کنید.</p>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="submit" type="submit" disabled={submitting || loading}>
                {submitting ? 'در حال ثبت…' : needsLogin ? 'ورود و ادامه ثبت‌نام' : 'ثبت نوع فعالیت و اطلاعات'}
              </button>
              {submitted?.ok && <div className="note" role="status">{successText}</div>}
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
