import { useState } from 'react';
import { cities, timeSlots, typeLabel } from '../../../data.js';
import { createRequest } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';
import { toman } from '../format.js';

const vehicleOptions = ['پژو ۲۰۶', 'سمند', 'پراید', 'تیبا', 'کمپرسور / سنگین'];
const serviceOptions = ['برق و انژکتور', 'موتور و گیربکس', 'جلوبندی و ترمز', 'قطعات'];

const steps = ['۱ ثبت درخواست', '۲ دریافت پیشنهاد', '۳ انتخاب و رزرو نوبت', '۴ فاکتور دیجیتال'];

export default function RequestPage() {
  const [city, setCity] = useState(cities[0]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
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
    const el = e.target.elements;
    const payload = {
      city,
      vehicle: el.vehicle.value,
      vehicle_year: el.year.value,
      service: el.service.value,
      time_pref: el.time.value,
      description: el.description.value,
    };
    try {
      const res = await createRequest(payload);
      setResult(res);
    } catch (err) {
      setError(err?.message || 'ثبت درخواست انجام نشد. دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wrap">
      <h1 className="page-title">ثبت درخواست <em>سرویس</em></h1>
      <p className="page-sub">اطلاعات خودرو و مشکل را ثبت کنید. ثبت پیشنهاد قیمت و رزرو نوبت توسط کسب‌وکارها هنوز در حال توسعه است.</p>
      {!isSupabaseConfigured && <div className="empty" role="status">حالت نمایشی فعال است؛ درخواست و پیشنهادهای نمونه به پایگاه داده ارسال نمی‌شوند.</div>}

      <div className="status">
        {steps.map((s, i) => (
          <div key={s} className={i === 0 ? 'done' : i === 1 && result ? 'now' : ''}>{s}</div>
        ))}
      </div>

      <div className="grid">
        <div className="panel">
          <h2>مشخصات <em>درخواست</em></h2>
          <form onSubmit={submit}>
            <label>شهر</label>
            <select name="city" value={city} onChange={(e) => { setCity(e.target.value); setResult(null); }}>
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>
            <div className="two">
              <div>
                <label>نوع خودرو</label>
                <select name="vehicle">{vehicleOptions.map((v) => <option key={v}>{v}</option>)}</select>
              </div>
              <div>
                <label>سال ساخت</label>
                <input name="year" defaultValue="۱۴۰۲" />
              </div>
            </div>
            <div className="two">
              <div>
                <label>نوع سرویس</label>
                <select name="service">{serviceOptions.map((s) => <option key={s}>{s}</option>)}</select>
              </div>
              <div>
                <label>زمان ترجیحی</label>
                <select name="time">{timeSlots.map((t) => <option key={t}>{t}</option>)}</select>
              </div>
            </div>
            <label>توضیح مشکل</label>
            <textarea name="description" placeholder="مثلاً: موتور در دور آرام لرزش دارد و چراغ چک روشن شده..." />
            <p className="tiny-note">بارگذاری عکس در این نسخه هنوز فعال نیست.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="submit" type="submit" disabled={submitting || loading}>
              {submitting
                ? (loading ? 'در حال بررسی ورود…' : 'در حال ارسال…')
                : needsLogin
                  ? 'برای ثبت درخواست وارد شوید'
                  : result
                    ? 'درخواست شما ثبت شد ✓'
                    : 'ثبت درخواست و دریافت پیشنهاد'}
            </button>
            <div className="note">پرداخت آنلاین و دریافت وجه در این نسخه فعال نیست.</div>
          </form>
        </div>

        <div>
          {result === null ? (
            <div className="empty">
              پس از ثبت درخواست، پیشنهادهای قیمت کسب‌وکارهای {city} اینجا نمایش داده می‌شود.
            </div>
          ) : result.offers.length === 0 ? (
            <div className="empty">
              <p>درخواست شما ثبت شد؛ هنوز پیشنهادی برای این درخواست ثبت نشده است.</p>
              {result.requestId && <p className="tiny-note">کد پیگیری: <b dir="ltr">{result.requestId}</b></p>}
            </div>
          ) : (
            <div className="panel">
              <h2>پیشنهادهای <em>قیمت</em> ({result.offers.length.toLocaleString('fa-IR')})</h2>
              {result.offers.map(({ business, price, eta, status }, i) => (
                <div className="quote" key={business.id}>
                  <div className="top">
                    <div>
                      <div className="name">{business.name}</div>
                      <div className="meta">{business.city} · <span className="star">★ {business.rating.toLocaleString('fa-IR')}</span> · {typeLabel[business.type]}</div>
                    </div>
                    <div className="price">{toman(price)} تومان</div>
                  </div>
                  <div className="row2">
                    <span className={status === 'accepted' || i === 0 ? 'tag' : 'tag wait'}>{eta}</span>
                    <span className="tiny-note">انتخاب پیشنهاد و رزرو نوبت هنوز فعال نیست.</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
