import { useState } from 'react';
import { provinces, citiesByProvince, typeLabel } from '../../../data.js';
import { submitBusinessSignup } from '../lib/api.js';
import { useSession } from '../lib/useSession.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

export default function Signup() {
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState('');
  const [province, setProvince] = useState('تهران');
  const [city, setCity] = useState(citiesByProvince['تهران']?.[0] || 'تهران');
  const { authenticated, loading } = useSession();
  const needsLogin = isSupabaseConfigured && !loading && !authenticated;

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    if (needsLogin) {
      window.location.hash = '#/login';
      return;
    }
    setSubmitting(true);
    setError('');
    const el = e.currentTarget.elements;
    try {
      const result = await submitBusinessSignup({
        name: el.name.value.trim(),
        type: el.type.value,
        city: `${city}، ${province}`,
        spec: el.spec.value.trim(),
        addr: el.addr.value.trim(),
        hours: el.hours.value.trim(),
      });
      setSubmitted(result);
    } catch (err) {
      setSubmitted({ ok: false });
      setError(err?.message || 'ثبت اطلاعات انجام نشد. دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="hero">
        <div className="wrap" style={{ textAlign: 'center' }}>
          <div className="signup-visual"><SectionVisual type="workshop" /></div>
          <span className="badge">ثبت اولیهٔ اطلاعات کسب‌وکار</span>
          <h1 style={{ fontSize: 34 }}>کسب‌وکار خود را به <em>همراه مکانیک</em> معرفی کنید</h1>
          <p style={{ maxWidth: 620, margin: '0 auto' }}>
            اطلاعات پایه را ثبت کنید. بارگذاری مدارک، تأیید نهایی، پنل پیشنهاد قیمت و امکانات اشتراک هنوز فعال نشده‌اند.
          </p>
          {!isSupabaseConfigured && (
            <div className="empty" role="status">
              حالت نمایشی فعال است؛ اطلاعات این فرم در سرور ذخیره نمی‌شود.
            </div>
          )}
        </div>
      </div>

      <section>
        <div className="wrap">
          <div className="panel">
            <h2>تعرفه و امکانات <em>اشتراک</em></h2>
            <p className="muted-note">
              مبلغ و شرایط اشتراک هنوز نهایی و به درگاه پرداخت متصل نشده است؛ در این نسخه هیچ هزینه‌ای دریافت نمی‌شود.
            </p>
          </div>
        </div>
      </section>

      <section style={{ paddingBottom: 30 }}>
        <div className="wrap">
          <h2 className="center-title">فرم <em>ثبت اطلاعات</em></h2>
          <p className="page-sub">پس از تکمیل فرم، اطلاعات اولیهٔ کسب‌وکار ثبت می‌شود؛ فرایند بارگذاری مدارک و بررسی در مرحلهٔ بعد اضافه خواهد شد.</p>
          <div className="form-card">
            <form onSubmit={submit}>
              <label>نوع کسب‌وکار</label>
              <select name="type" required>
                {Object.entries(typeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <div className="two">
                <div>
                  <label>نام کسب‌وکار</label>
                  <input name="name" placeholder="نام تعمیرگاه یا فروشگاه" required />
                </div>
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
              </div>
              <label>شهر</label>
              <select name="city" required value={city} onChange={(e) => setCity(e.target.value)}>
                {(citiesByProvince[province] || []).map((item) => <option key={item}>{item}</option>)}
              </select>
              <div className="two">
                <div>
                  <label>تخصص اصلی</label>
                  <input name="spec" placeholder="مثلاً برق و انژکتور" />
                </div>
                <div>
                  <label>ساعت کاری</label>
                  <input name="hours" placeholder="مثلاً ۸ تا ۱۹" />
                </div>
              </div>
              <label>آدرس</label>
              <input name="addr" placeholder="نشانی کسب‌وکار" />
              <p className="tiny-note">بارگذاری جواز کسب و مدارک هویتی هنوز فعال نیست؛ لطفاً اطلاعات حساس را در فرم یا توضیحات وارد نکنید.</p>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="submit" type="submit" disabled={submitting || loading}>
                {submitting
                  ? 'در حال ثبت…'
                  : needsLogin
                    ? 'برای ثبت اطلاعات وارد شوید'
                    : submitted === null
                      ? 'ثبت اطلاعات اولیه'
                      : submitted.ok && submitted.source === 'supabase'
                        ? 'اطلاعات در پایگاه داده ثبت شد ✓'
                        : submitted.ok
                          ? 'ثبت آزمایشی انجام شد'
                          : 'ثبت ناموفق بود — دوباره تلاش کنید'}
              </button>
              {submitted?.ok && (
                <div className="note">
                  {submitted.source === 'supabase'
                    ? 'رکورد اولیه ثبت شده است؛ هنوز پیامک تأیید، بارگذاری مدارک و فرایند بررسی خودکار فعال نیست.'
                    : 'این ثبت فقط نمایشی است و به سرور ارسال نشده است.'}
                </div>
              )}
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
