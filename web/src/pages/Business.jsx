import { useEffect, useState } from 'react';
import { typeLabel } from '../../../data.js';
import { getBusinesses } from '../lib/api.js';
import { toman } from '../format.js';

const servicesOf = {
  shop: [
    { name: 'تعویض روغن موتور و فیلتر', time: '۴۵ دقیقه', price: 450000 },
    { name: 'تنظیم موتور', time: '۲ ساعت', price: 980000 },
    { name: 'تعویض لنت ترمز جلو', time: '۱ ساعت', price: 720000 },
  ],
  mobile: [
    { name: 'یدک‌کشی در محل', time: '۴۵ دقیقه', price: 300000 },
    { name: 'تعویض باتری', time: '۳۰ دقیقه', price: 550000 },
    { name: 'پنچرگیری سیار', time: '۴۰ دقیقه', price: 380000 },
  ],
  parts: [
    { name: 'لنت پژو ۲۰۶ (اصل)', time: 'موجود', price: 1850000 },
    { name: 'باطری ۵۵ آمپر', time: 'موجود', price: 2900000 },
  ],
};

const reviews = [
  { name: 'علی ر.', stars: 5, when: '۲ روز پیش', text: 'کار تمیز بود و فاکتور دیجیتال هم گرفتیم. قیمت با پیشنهاد اولیه یکی بود.' },
  { name: 'سمیرا ک.', stars: 4, when: '۱ هفته پیش', text: 'نوبت‌دهی دقیق بود و منتظر نمی‌مانی. کمی پارکینگ در ساعات شلوغ سخت است.' },
  { name: 'مهدی ط.', stars: 5, when: '۳ هفته پیش', text: 'سوابق سرویس خودرو در پروفایل ثبت شد؛ دفترچه نگه‌داری لازم نیست.' },
];

export default function Business({ id }) {
  const [business, setBusiness] = useState(undefined);

  useEffect(() => {
    let cancelled = false;
    getBusinesses().then((list) => {
      if (!cancelled) setBusiness(list.find((b) => b.id === id) || null);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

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

  return (
    <div className="wrap">
      <div className="crumbs"><a href="#/">جست‌وجوی کسب‌وکار</a> / {business.city} / {business.name}</div>

      <div className="head">
        <div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="type">{typeLabel[business.type]}</span>
            {business.verified !== false && <span className="verified">✓ مدارک تأیید شده</span>}
          </div>
          <h1>{business.name}</h1>
          <div className="spec">{business.spec} — {business.addr}</div>
          <div className="facts">
            <span><span className="star">★</span> <b>{business.rating.toLocaleString('fa-IR')}</b></span>
            <span>ساعت کاری: <b>{business.hours}</b></span>
            <span>شهر: <b>{business.city}</b></span>
            <span>تلفن: <b>{business.phone}</b></span>
          </div>
        </div>
        <div className="actions">
          <a className="btn btn-ghost" href={`tel:${business.phone}`}>تماس</a>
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
                  {services.map((s) => (
                    <tr key={s.name}>
                      <td><b>{s.name}</b></td>
                      <td>{s.time}</td>
                      <td><b>{toman(s.price)}</b> تومان</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="tiny-note">* قیمت پایه است و قیمت نهایی پس از بررسی تکنسین و تأیید شما ثبت می‌شود.</p>
            </div>
          </section>

          <section>
            <div className="panel">
              <h2>نظرات <em>کاربران</em></h2>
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
              <div className="map">📍 محل تقریبی روی نقشه — {business.city}، {business.addr}</div>
            </div>
          </section>

          <section>
            <div className="cta">
              <h2>سرویس نیاز دارید؟</h2>
              <p>مشکل خودرو را ثبت کنید و پیشنهاد قیمت همین کسب‌وکار و چند گزینه دیگر را مقایسه کنید.</p>
              <a className="btn" href="#/request">ثبت درخواست</a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
