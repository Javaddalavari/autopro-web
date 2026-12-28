import { useEffect, useState } from 'react';
import { typeLabel } from '../../../data.js';
import { getBusinesses } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { toman } from '../format.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

const servicesOf = { shop: [], mobile: [], parts: [], roadside: [] };
const reviews = [];

export default function Business({ id }) {
  const [business, setBusiness] = useState(undefined);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getBusinesses().then((list) => {
      if (!cancelled) setBusiness(list.find((b) => b.id === id) || null);
    }).catch((error) => {
      if (!cancelled) setLoadError(error?.message || 'دریافت اطلاعات کسب‌وکار ناموفق بود.');
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loadError) {
    return <div className="wrap" style={{ padding: '60px 0' }}><p className="form-error" role="alert">{loadError}</p></div>;
  }

  if (business === undefined) {
    return (
      <div className="wrap" style={{ padding: '80px 0', textAlign: 'center', color: 'var(--muted)' }}>
        در حال بارگذاری…
      </div>
    );
  }

  if (business === null) {
    return (
      <div className="wrap" style={{ padding: '60px 0' }}>
        <div className="empty-panel">
          <h2>کسب‌وکار پیدا نشد</h2>
          <p><a className="more" href="#/">بازگشت به صفحه‌ی خانه ←</a></p>
        </div>
      </div>
    );
  }

  const services = servicesOf[business.type] || servicesOf.shop;
  const phone = isSupabaseConfigured ? business.phone : null;
  const rating = Number(business.rating || 0);

  return (
    <div className="wrap">
      <div className="crumbs"><a href="#/">جست‌وجوی کسب‌وکار</a> / {business.city} / {business.name}</div>
      <div className="business-cover"><SectionVisual type={business.type} /></div>

      <div className="head">
        <div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="type">{typeLabel[business.type]}</span>
            {business.verified === true && <span className="verified">✓ مدارک تأیید شده</span>}
          </div>
          <h1>{business.name}</h1>
          <div className="spec">{business.spec} — {business.addr}</div>
          {!isSupabaseConfigured && <p className="tiny-note">اطلاعات این پروفایل نمونه و صرفاً برای نمایش رابط کاربری است.</p>}
          <div className="facts">
            {rating > 0 && <span>امتیاز ثبت‌شده: <b>{rating.toLocaleString('fa-IR')}</b></span>}
            {business.hours && <span>ساعت کاری: <b>{business.hours}</b></span>}
            {business.city && <span>شهر: <b>{business.city}</b></span>}
            {phone && <span>تلفن: <b dir="ltr">{phone}</b></span>}
          </div>
        </div>
        <div className="actions">
          {phone && <a className="btn btn-ghost" href={`tel:${phone}`}>تماس</a>}
          <a className="btn btn-o" href="#/request">ثبت درخواست سرویس</a>
        </div>
      </div>

      <div className="grid">
        <div>
          <section>
            <div className="panel">
              <h2>خدمات و <em>قیمت‌ها</em></h2>
              <table>
                <thead>
                  <tr><th>خدمت</th><th>حدود زمان</th><th>قیمت پایه</th></tr>
                </thead>
                <tbody>
                  {services.length === 0 && <tr><td colSpan="3">خدمات تفصیلی برای این کسب‌وکار ثبت نشده است.</td></tr>}
                  {services.map((s) => (
                    <tr key={s.name}>
                      <td><b>{s.name}</b></td>
                      <td>{s.time}</td>
                      <td><b>{toman(s.price)}</b> تومان</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {Number(business.price || 0) > 0
                ? <p className="tiny-note">قیمت پایهٔ ثبت‌شده: {toman(Number(business.price))} تومان؛ مبلغ نهایی باید پیش از انجام خدمت تأیید شود.</p>
                : <p className="tiny-note">قیمت پایه‌ای برای این کسب‌وکار ثبت نشده است.</p>}
            </div>
          </section>

          <section>
            <div className="panel">
              <h2>نظرات <em>کاربران</em></h2>
              {reviews.length === 0 && <p className="muted-note">هنوز نظر تأییدشده‌ای در سامانه ثبت نشده است.</p>}
              {reviews.map((r) => (
                <div className="review" key={r.name}>
                  <div className="top"><b>{r.name}</b><span><span className="star">{'★'.repeat(r.stars)}</span> · {r.when}</span></div>
                  <p>{r.text}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="side">
          <section>
            <div className="panel">
              <h2>اطلاعات <em>کسب‌وکار</em></h2>
              <div className="row"><span>نوع</span><b>{typeLabel[business.type]}</b></div>
              <div className="row"><span>تخصص</span><b>{business.spec}</b></div>
              <div className="row"><span>شهر</span><b>{business.city}</b></div>
              <div className="row"><span>آدرس</span><b>{business.addr}</b></div>
              <div className="row"><span>ساعت کاری</span><b>{business.hours}</b></div>
              <div className="row"><span>خدمات سیار</span><b>{business.type === 'mobile' ? 'دارد' : 'ندارد'}</b></div>
              <div className="map">نمایش موقعیت روی نقشه پس از ثبت مختصات دقیق کسب‌وکار فعال می‌شود.</div>
            </div>
          </section>

          <section>
            <div className="cta">
              <h2>سرویس نیاز دارید؟</h2>
              <p>می‌توانید درخواست سرویس خود را ثبت کنید؛ انتخاب پیشنهاد و رزرو نوبت هنوز فعال نشده است.</p>
              <a className="btn" href="#/request">ثبت درخواست</a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
