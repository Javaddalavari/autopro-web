import { useState } from 'react';
import { businesses, cities, timeSlots, typeLabel } from '../../../data.js';
import { toman } from '../format.js';

const vehicleOptions = ['پژو ۲۰۶', 'سمند', 'پراید', 'تیبا', 'کمپرسور / سنگین'];
const serviceOptions = ['برق و انژکتور', 'موتور و گیربکس', 'جلوبندی و ترمز', 'قطعات'];

const steps = ['۱ ثبت درخواست', '۲ دریافت پیشنهاد', '۳ انتخاب و رزرو نوبت', '۴ فاکتور دیجیتال'];

export default function RequestPage() {
  const [city, setCity] = useState(cities[0]);
  const [submitted, setSubmitted] = useState(false);

  const cityBusinesses = businesses.filter((b) => b.city === city);

  const offers = submitted
    ? cityBusinesses.slice(0, 3).map((b, i) => ({
        business: b,
        price: b.price + (i === 0 ? 0 : 120000 * i),
        when: timeSlots[(i + 1) % timeSlots.length],
      }))
    : [];

  return (
    <div className="wrap">
      <h1 className="page-title">ثبت درخواست <em>سرویس</em></h1>
      <p className="page-sub">مشکل خودرو را توضیح دهید؛ چند کسب‌وکار تأیید‌شده پیشنهاد قیمت می‌دهند و شما بهترین را انتخاب می‌کنید.</p>

      <div className="status">
        {steps.map((s, i) => (
          <div key={s} className={i === 0 ? 'done' : i === 1 && submitted ? 'now' : ''}>{s}</div>
        ))}
      </div>

      <div className="grid">
        <div className="panel">
          <h2>مشخصات <em>درخواست</em></h2>
          <form onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }}>
            <label>شهر</label>
            <select value={city} onChange={(e) => { setCity(e.target.value); setSubmitted(false); }}>
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>
            <div className="two">
              <div>
                <label>نوع خودرو</label>
                <select>{vehicleOptions.map((v) => <option key={v}>{v}</option>)}</select>
              </div>
              <div>
                <label>سال ساخت</label>
                <input defaultValue="۱۴۰۲" />
              </div>
            </div>
            <div className="two">
              <div>
                <label>نوع سرویس</label>
                <select>{serviceOptions.map((s) => <option key={s}>{s}</option>)}</select>
              </div>
              <div>
                <label>زمان ترجیحی</label>
                <select>{timeSlots.map((t) => <option key={t}>{t}</option>)}</select>
              </div>
            </div>
            <label>توضیح مشکل</label>
            <textarea placeholder="مثلاً: موتور در دور آرام لرزش دارد و چراغ چک روشن شده..." />
            <label>عکس مشکل (اختیاری)</label>
            <div className="upload">📸 عکس را بکشید و رها کنید یا برای انتخاب کلیک کنید</div>
            <button className="submit" type="submit">
              {submitted ? 'درخواست شما ثبت شد ✓' : 'ثبت درخواست و دریافت پیشنهاد'}
            </button>
            <div className="note">ثبت درخواست رایگان است؛ فقط کاری که انتخاب می‌کنید هزینه دارد.</div>
          </form>
        </div>

        <div>
          {submitted ? (
            <div className="panel">
              <h2>پیشنهادهای <em>قیمت</em> ({offers.length.toLocaleString('fa-IR')})</h2>
              {offers.map(({ business, price, when }, i) => (
                <div className="quote" key={business.id}>
                  <div className="top">
                    <div>
                      <div className="name">{business.name}</div>
                      <div className="meta">{business.city} · <span className="star">★ {business.rating.toLocaleString('fa-IR')}</span> · {typeLabel[business.type]}</div>
                    </div>
                    <div className="price">{toman(price)} تومان</div>
                  </div>
                  <div className="row2">
                    <span className={i === 0 ? 'tag' : 'tag wait'}>{when}</span>
                    <button className="pick" type="button">انتخاب و رزرو نوبت</button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">
              پس از ثبت درخواست، پیشنهادهای قیمت کسب‌وکارهای {city} اینجا نمایش داده می‌شود.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
