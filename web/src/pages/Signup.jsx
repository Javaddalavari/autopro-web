import { useState } from 'react';
import { cities, subscriptionPlans, typeLabel } from '../../../data.js';
import { submitBusinessSignup } from '../lib/api.js';
import { toman } from '../format.js';
import { useSession } from '../lib/useSession.js';
import { isSupabaseConfigured } from '../lib/supabase.js';

const planSteps = ['۱ اطلاعات کسب‌وکار', '۲ بارگذاری مدارک', '۳ بررسی و تأیید'];
const planOrder = { basic: 0, pro: 1 };

export default function Signup() {
  const [selectedPlan, setSelectedPlan] = useState('pro');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState('');
  const { authenticated, loading } = useSession();
  const needsLogin = isSupabaseConfigured && !loading && !authenticated;
  const plans = [...subscriptionPlans].sort((a, b) => planOrder[a.id] - planOrder[b.id]);

  return (
    <>
      <div className="hero">
        <div className="wrap" style={{ textAlign: 'center' }}>
          <span className="badge">برای تعمیرگاه، تعمیرکار سیار و فروشنده‌ی قطعات</span>
          <h1 style={{ fontSize: 34 }}>کسب‌وکار خود را به <em>همراه مکانیک</em> بیاورید</h1>
          <p style={{ maxWidth: 560, margin: '0 auto' }}>
            اطلاعات پایهٔ کسب‌وکار خود را ثبت کنید. بارگذاری مدارک، پنل پیشنهاد قیمت و امکانات اشتراک در مراحل بعدی تکمیل می‌شوند.
          </p>
          <div className="perks">
            <div className="perk"><b>📥 درخواست نامحدود</b><span>درخواست‌های سرویس رانندگان شهر شما، بدون محدودیت.</span></div>
            <div className="perk"><b>🏅 نشان تأیید مدارک</b><span>پس از تأیید مدارک، نشان اعتماد کنار نام شما نمایش داده می‌شود.</span></div>
            <div className="perk"><b>📊 آمار بازدید</b><span>مشاهده‌ی بازدید و نرخ تبدیل پروفایل کسب‌وکار.</span></div>
            <div className="perk"><b>🧾 فاکتور دیجیتال</b><span>صدور فاکتور و ثبت سوابق سرویس خودروی مشتری.</span></div>
          </div>
        </div>
      </div>

      <section>
        <div className="wrap">
          <h2 className="center-title">پلن‌های <em>اشتراک</em></h2>
          <p className="page-sub">ماهانه، بدون قرارداد؛ در هر زمان می‌توانید تغییر دهید.</p>
          <div className="plans">
            {plans.map((p) => (
              <div className={'plan' + (selectedPlan === p.id ? ' best' : '')} key={p.id}>
                {selectedPlan === p.id && <span className="flag">انتخاب شما</span>}
                <h3>{p.name}</h3>
                <div className="price">{toman(p.price)} <small>تومان / ماه</small></div>
                <ul>
                  {p.perks.map((perk) => <li key={perk}>{perk}</li>)}
                </ul>
                <button
                  className={selectedPlan === p.id ? 'btn btn-o' : 'btn btn-ghost'}
                  type="button"
                  onClick={() => setSelectedPlan(p.id)}
                >
                  انتخاب این پلن
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="form" style={{ paddingBottom: 30 }}>
        <div className="wrap">
          <h2 className="center-title">فرم <em>ثبت‌نام</em></h2>
          <p className="page-sub">اطلاعات کسب‌وکار را وارد کنید؛ پس از تکمیل فرایند بارگذاری مدارک و بررسی، زمان‌بندی اعلام خواهد شد.</p>
          <div className="form-card">
            <div className="steps">
              {planSteps.map((s, i) => (
                <span key={s} className={i === 0 ? 'active' : ''}>{s}</span>
              ))}
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (loading) return;
              if (needsLogin) { window.location.hash = '#/login'; return; }
              setSubmitting(true);
              setError('');
              const el = e.target.elements;
              try {
                const res = await submitBusinessSignup({
                name: el.name.value,
                type: el.type.value,
                city: el.city.value,
                spec: el.spec.value,
                addr: el.addr.value,
                hours: el.hours.value,
                });
                setSubmitted(res.ok);
              } catch (err) {
                setSubmitted(false);
                setError(err?.message || 'ثبت‌نام انجام نشد. دوباره تلاش کنید.');
              } finally {
                setSubmitting(false);
              }
            }}>
              <label>نوع کسب‌وکار</label>
              <select name="type">
                {Object.entries(typeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <div className="two">
                <div>
                  <label>نام کسب‌وکار</label>
                  <input name="name" placeholder="مثلاً: تعمیرگاه مرکزی نوین" required />
                </div>
                <div>
                  <label>شهر</label>
                  <select name="city">{cities.map((c) => <option key={c}>{c}</option>)}</select>
                </div>
              </div>
              <div className="two">
                <div>
                  <label>تخصص اصلی</label>
                  <input name="spec" placeholder="مثلاً: برق و انژکتور" />
                </div>
                <div>
                  <label>ساعت کاری</label>
                  <input name="hours" placeholder="مثلاً: ۸ تا ۱۹" />
                </div>
              </div>
              <label>آدرس</label>
              <input name="addr" placeholder="خیابان، پلاک" />
              <label>بارگذاری مدارک (جواز کسب و شناسه ملی)</label>
              <p className="tiny-note">بارگذاری مدارک هنوز فعال نیست؛ لطفاً مدارک هویتی یا اطلاعات حساس را در این فرم وارد نکنید.</p>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="submit" type="submit" disabled={submitting || loading}>
                {submitting
                  ? (loading ? 'در حال بررسی ورود…' : 'در حال ارسال…')
                  : submitted === null
                    ? (needsLogin ? 'برای ثبت کسب‌وکار وارد شوید' : `ثبت اطلاعات اولیه`)
                    : submitted
                      ? 'اطلاعات اولیه ثبت شد؛ بررسی مدارک هنوز در این نسخه فعال نیست.'
                      : 'ارسال ناموفق بود — دوباره تلاش کنید'}
              </button>
              <div className="note">پس از تأیید مدارک، پلن اشتراک فعال می‌شود.</div>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
