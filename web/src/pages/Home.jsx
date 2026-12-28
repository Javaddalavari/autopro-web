import { useEffect, useState } from 'react';
import { cities, typeLabel } from '../../../data.js';
import { getBusinesses } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import BusinessCard from '../components/BusinessCard.jsx';
import { ServiceVisualCard, SectionVisual } from '../components/SectionVisual.jsx';

const typeFilters = [
  { key: 'all', label: 'همه' },
  { key: 'shop', label: 'تعمیرگاه' },
  { key: 'mobile', label: 'تعمیرکار سیار' },
  { key: 'parts', label: 'قطعه' },
  { key: 'roadside', label: 'امداد خودرو' },
];

export default function Home() {
  const [city, setCity] = useState(cities[0]);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('all');
  const [allBusinesses, setAllBusinesses] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getBusinesses().then((list) => {
      if (!cancelled) setAllBusinesses(list);
    }).catch((error) => {
      if (!cancelled) setLoadError(error?.message || 'دریافت فهرست کسب‌وکارها ناموفق بود.');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loadError) {
    return (
      <div className="wrap" style={{ padding: '80px 0', textAlign: 'center' }}>
        <p className="form-error" role="alert">{loadError}</p>
        <p className="muted-note">اتصال پایگاه داده را بررسی کنید و صفحه را دوباره بارگذاری کنید.</p>
      </div>
    );
  }

  if (allBusinesses === null) {
    return (
      <div className="wrap" style={{ padding: '80px 0', textAlign: 'center', color: 'var(--muted)' }}>
        در حال بارگذاری کسب‌وکارها…
      </div>
    );
  }

  const list = allBusinesses.filter(
    (b) =>
      b.city === city &&
      (type === 'all' || b.type === type) &&
      (b.name.includes(query) || (b.spec || '').includes(query))
  );

  return (
    <>
      <div className="hero">
        <div className="wrap">
          <span className="badge">پلتفرم خدمات خودرو — پیش‌نمایش نسخهٔ وب</span>
          <h1>
            خدمات خودرو را <em>شفاف‌تر</em>
            <br />و درخواست سرویس را ثبت کنید
          </h1>
          <p>
            کسب‌وکارهای ثبت‌شده را بر اساس شهر و تخصص جست‌وجو کنید و درخواست سرویس خود را ثبت کنید. دریافت پیشنهاد قیمت، رزرو و فاکتور دیجیتال در مراحل بعدی تکمیل می‌شود.
          </p>
          <div className="home-hero-photo"><SectionVisual type="workshop" /></div>
                    {!isSupabaseConfigured && <div className="empty" role="status">اتصال پایگاه داده تنظیم نشده است؛ فهرست فعلی فقط دادهٔ نمونه برای پیش‌نمایش است.</div>}
          <div className="search">
            <select value={city} onChange={(e) => setCity(e.target.value)}>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <input
              placeholder="نام یا تخصص (مثلاً برق و انژکتور...)"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <a className="btn btn-o" href="#/request">ثبت درخواست</a>
          </div>
          <div className="chips">
            {typeFilters.map((t) => (
              <button
                key={t.key}
                className={'chip' + (type === t.key ? ' active' : '')}
                onClick={() => setType(t.key)}
                type="button"
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="stats">
            <div className="stat"><b>{allBusinesses.length.toLocaleString('fa-IR')}</b><span>رکورد کسب‌وکار در فهرست</span></div>
            <div className="stat"><b>{list.length.toLocaleString('fa-IR')}</b><span>نتیجه در شهر انتخابی</span></div>
            <div className="stat"><b>{cities.length.toLocaleString('fa-IR')}</b><span>شهر در فهرست انتخاب</span></div>
            <div className="stat"><b>نسخهٔ اولیه</b><span>وضعیت محصول</span></div>
          </div>
        </div>
      </div>

      <section className="service-visual-section">
        <div className="wrap">
          <div className="sec-head"><h2>خدمات <em>همراه مکانیک</em></h2><span className="muted-note">بخش‌های اصلی پلتفرم</span></div>
          <div className="service-visual-grid">
            <ServiceVisualCard type="workshop" href="#/signup" />
            <ServiceVisualCard type="mobile" href="#/signup" />
            <ServiceVisualCard type="parts" href="#/parts-marketplace" />
            <ServiceVisualCard type="roadside" href="#/signup" />
            <ServiceVisualCard type="driver" href="#/request" />
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="sec-head">
            <h2>کسب‌وکارهای <em>{city}</em></h2>
            <span className="muted-note">{list.length.toLocaleString('fa-IR')} نتیجه</span>
          </div>
          <div className="cards">
            {list.map((b) => (
              <BusinessCard key={b.id} business={b} typeLabel={typeLabel} />
            ))}
          </div>
          {list.length === 0 && <div className="empty">در این شهر و دسته‌بندی، کسب‌وکار تأییدشده‌ای پیدا نشد.</div>}
        </div>
      </section>

      <section style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="sec-head"><h2>چطور کار <em>می‌کند؟</em></h2></div>
          <div className="steps">
            <div className="step"><div className="n">۱</div><h3>درخواست ثبت کنید</h3><p>مشکل خودرو و عکس آن را همراه زمان ترجیحی نوبت بفرستید.</p></div>
            <div className="step"><div className="n">۲</div><h3>پیشنهاد قیمت بگیرید</h3><p>چند تعمیرکار و فروشنده پیشنهاد قیمت خود را ثبت می‌کنند.</p></div>
            <div className="step"><div className="n">۳</div><h3>بهترین را انتخاب کنید</h3><p>با مقایسه‌ی قیمت و امتیاز، یکی را تأیید و نوبت رزرو کنید.</p></div>
            <div className="step"><div className="n">۴</div><h3>فاکتور دیجیتال بگیرید</h3><p>پس از اتمام کار، امتیاز دهید و سوابق در پروفایل خودرو ثبت می‌شود.</p></div>
          </div>
        </div>
      </section>

      <section id="about" className="info-section">
        <div className="wrap info-panel">
          <div><span className="badge">درباره پلتفرم</span><h2>همراه مکانیک؛ ارتباط ساده‌تر در خدمات خودرو</h2></div>
          <p>همراه مکانیک بستری برای ارتباط رانندگان با تعمیرگاه‌ها، تعمیرکاران سیار، فروشندگان قطعات و امداد خودرو است. هدف این پلتفرم، ساده‌تر کردن جست‌وجو، ثبت درخواست، دریافت پیشنهاد و پیگیری خدمات خودرو در یک فضای یکپارچه است.</p>
          <div className="info-points"><span>جست‌وجوی خدمات</span><span>ثبت و پیگیری درخواست</span><span>بازار قطعات یدکی</span><span>پنل مجزا برای کسب‌وکارها</span></div>
        </div>
      </section>

      <section id="contact" className="info-section">
        <div className="wrap contact-panel">
          <div><span className="badge">ارتباط با ما</span><h2>پرسش یا درخواست پشتیبانی دارید؟</h2><p>برای پیگیری حساب کاربری یا درخواست‌های ثبت‌شده، از مسیر ورود و پشتیبانی داخل سامانه استفاده کنید. اطلاعات تماس مستقیم پس از نهایی‌شدن کانال‌های رسمی در همین بخش درج خواهد شد.</p></div>
          <div className="contact-actions"><a className="btn btn-o" href="#/login">ورود به حساب</a><a className="btn btn-ghost" href="#/signup">ثبت‌نام در سامانه</a></div>
        </div>
      </section>

      <section style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="cta">
            <div>
              <h2>تعمیرگاه یا فروشگاه دارید؟</h2>
              <p>با ثبت‌نام در همراه مکانیک، درخواست‌های رانندگان شهر خود را دریافت کنید و مشتریان بیشتری جذب کنید.</p>
            </div>
            <a className="btn" href="#/signup">ثبت‌نام کسب‌وکار</a>
          </div>
        </div>
      </section>
    </>
  );
}
