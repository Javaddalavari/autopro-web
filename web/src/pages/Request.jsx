import { useEffect, useState } from 'react';
import { provinces, citiesByProvince, timeSlots, typeLabel, vehicleCatalog } from '../../../data.js';
import { acceptServiceOffer, createRequest, getOffers, scheduleServiceBooking } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';
import { toman } from '../format.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

const serviceOptions = [
  'سرویس دوره‌ای و تعویض روغن',
  'عیب‌یابی و دیاگ خودرو',
  'تعمیر موتور و سرسیلندر',
  'تعمیر گیربکس دستی و اتوماتیک',
  'کلاچ و سیستم انتقال قدرت',
  'برق خودرو و سیم‌کشی',
  'باتری، دینام و استارت',
  'انژکتور و سیستم سوخت‌رسانی',
  'جلوبندی، فرمان و تعلیق',
  'ترمز و ABS',
  'سیستم خنک‌کننده و رادیاتور',
  'کولر و سیستم تهویه',
  'اگزوز و کاتالیزور',
  'تسمه تایم و تسمه‌ها',
  'لاستیک، پنچرگیری و تنظیم باد',
  'بالانس و تنظیم زوایای چرخ',
  'صافکاری و نقاشی بدنه',
  'شیشه، آینه و چراغ خودرو',
  'تزئینات و آپشن خودرو',
  'کارواش و نظافت خودرو',
  'کارشناسی فنی و بازدید پیش از خرید',
  'نصب و تعویض قطعات یدکی',
  'تعمیر سیستم تعلیق و ترمز خودرو سنگین',
  'تعمیر موتور و گیربکس خودرو سنگین',
  'تعمیر برق و سیستم بادی خودرو سنگین',
  'سرویس کامیون، اتوبوس و ماشین‌آلات',
  'امداد خودرو و مکانیک سیار',
  'باتری به باتری و تعویض باتری سیار',
  'یدک‌کش و حمل خودرو',
  'پنچرگیری سیار',
  'سایر خدمات و درخواست تخصصی',
];

const steps = ['۱ ثبت درخواست', '۲ دریافت پیشنهاد', '۳ انتخاب و رزرو نوبت', '۴ فاکتور دیجیتال'];

export default function RequestPage() {
  const [province, setProvince] = useState('تهران');
  const [city, setCity] = useState(citiesByProvince['تهران']?.[0] || 'تهران');
  const [vehicleMake, setVehicleMake] = useState('ایران‌خودرو');
  const [vehicleModel, setVehicleModel] = useState(vehicleCatalog['ایران‌خودرو'][0]);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [acceptedOfferId, setAcceptedOfferId] = useState(null);
  const [acceptedBookingId, setAcceptedBookingId] = useState(null);
  const [scheduledTime, setScheduledTime] = useState('');
  const [busyOfferId, setBusyOfferId] = useState(null);
  const [scheduleBusy, setScheduleBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [mapPoint, setMapPoint] = useState(null);
  const [locationAddress, setLocationAddress] = useState('');
  const [locationError, setLocationError] = useState('');
  const { authenticated, loading } = useSession();

  const locateMe = () => {
    setLocationError('');
    if (!navigator.geolocation) {
      setLocationError('مرورگر شما مکان‌یابی را پشتیبانی نمی‌کند.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setMapPoint({ lat: coords.latitude, lng: coords.longitude }),
      () => setLocationError('دریافت موقعیت ممکن نشد؛ اجازه مکان‌یابی مرورگر را بررسی کنید.'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  };

  const needsLogin = isSupabaseConfigured && !loading && !authenticated;

  useEffect(() => {
    if (!result?.requestId || acceptedOfferId) return undefined;
    let active = true;
    const refreshOffers = async () => {
      try {
        const offers = await getOffers(result.requestId);
        if (active) setResult((current) => current?.requestId === result.requestId ? { ...current, offers } : current);
      } catch (err) {
        if (active) setError(err?.message || 'به‌روزرسانی پیشنهادها ناموفق بود.');
      }
    };
    const timer = window.setInterval(refreshOffers, 8000);
    return () => { active = false; window.clearInterval(timer); };
  }, [result?.requestId, acceptedOfferId]);

  const chooseOffer = async (offer) => {
    setBusyOfferId(offer.id); setError(''); setNotice('');
    try {
      const bookingId = await acceptServiceOffer(offer.id);
      setAcceptedOfferId(offer.id);
      setAcceptedBookingId(bookingId);
      setResult((current) => current ? { ...current, offers: current.offers.map((item) => ({ ...item, status: item.id === offer.id ? 'accepted' : 'rejected' })) } : current);
      setNotice('پیشنهاد انتخاب شد. اکنون زمان مراجعه را رزرو کنید.');
    } catch (err) {
      setError(err?.message || 'پذیرش پیشنهاد انجام نشد. ممکن است درخواست قبلاً تعیین تکلیف شده باشد.');
    } finally { setBusyOfferId(null); }
  };

  const bookTime = async (time) => {
    if (!result?.requestId || !acceptedOfferId) return;
    setScheduleBusy(true); setError(''); setNotice('');
    try {
      await scheduleServiceBooking(result.requestId, time);
      setScheduledTime(time);
      setNotice('زمان مراجعه با موفقیت رزرو شد.');
    } catch (err) {
      setError(err?.message || 'رزرو زمان مراجعه انجام نشد.');
    } finally { setScheduleBusy(false); }
  };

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
      city: `${city}، ${province}`,
      vehicle: `${vehicleMake} ${vehicleModel}`,
      vehicle_year: el.year.value,
      service: el.service.value,
      time_pref: el.time.value,
      description: [
        el.description.value,
        locationAddress ? `نشانی محل خودرو: ${locationAddress}` : '',
        mapPoint ? `مختصات محل خودرو: ${mapPoint.lat.toFixed(6)}, ${mapPoint.lng.toFixed(6)}` : '',
      ].filter(Boolean).join('\\n'),
    };
    try {
      const res = await createRequest(payload);
      setResult(res);
      setAcceptedOfferId(null); setAcceptedBookingId(null); setScheduledTime(''); setNotice('');
    } catch (err) {
      setError(err?.message || 'ثبت درخواست انجام نشد. دوباره تلاش کنید.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wrap">
      <div className="request-visual"><SectionVisual type="driver" /></div>
      <h1 className="page-title">ثبت درخواست <em>سرویس</em></h1>
      <p className="page-sub">اطلاعات خودرو و مشکل را ثبت کنید، پیشنهاد تعمیرکاران را مقایسه کنید و زمان مراجعه را رزرو کنید.</p>
      {!isSupabaseConfigured && <div className="empty" role="status">حالت نمایشی فعال است؛ درخواست و پیشنهادهای نمونه به پایگاه داده ارسال نمی‌شوند.</div>}

      <div className="status">
        {steps.map((s, i) => (
          <div key={s} className={i === 0 ? 'done' : i === 1 && result ? 'now' : i === 2 && acceptedOfferId ? 'now' : i === 3 && scheduledTime ? 'done' : ''}>{s}</div>
        ))}
      </div>

      <div className="grid">
        <div className="panel">
          <h2>مشخصات <em>درخواست</em></h2>
          <form onSubmit={submit}>
            <div className="two">
              <div>
                <label>استان</label>
                <select name="province" value={province} onChange={(e) => {
                  const nextProvince = e.target.value;
                  setProvince(nextProvince);
                  setCity(citiesByProvince[nextProvince]?.[0] || '');
                  setResult(null);
                }}>
                  {provinces.map((p) => <option key={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label>شهر</label>
                <select name="city" value={city} onChange={(e) => { setCity(e.target.value); setResult(null); }}>
                  {(citiesByProvince[province] || []).map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="two">
              <div>
                <label>برند / سازنده خودرو</label>
                <select name="vehicleMake" value={vehicleMake} onChange={(e) => {
                  const nextMake = e.target.value;
                  setVehicleMake(nextMake);
                  setVehicleModel(vehicleCatalog[nextMake]?.[0] || '');
                }}>
                  {Object.keys(vehicleCatalog).map((make) => <option key={make} value={make}>{make}</option>)}
                </select>
              </div>
              <div>
                <label>مدل خودرو</label>
                <select name="vehicle" value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)}>
                  {(vehicleCatalog[vehicleMake] || []).map((model) => <option key={model} value={model}>{model}</option>)}
                </select>
              </div>
            </div>
            <label>سال ساخت</label>
            <input name="year" defaultValue="۱۴۰۲" />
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
            <label>نشانی محل خودرو</label>
            <input value={locationAddress} onChange={(e) => setLocationAddress(e.target.value)} placeholder="خیابان، کوچه، پلاک یا نشانی نزدیک" />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
              <button className="btn btn-o" type="button" onClick={locateMe}>ثبت موقعیت فعلی من</button>
              {mapPoint && <a className="btn btn-ghost" href={`https://www.google.com/maps?q=${mapPoint.lat},${mapPoint.lng}`} target="_blank" rel="noreferrer">مشاهده در Google Maps</a>}
            </div>
            {locationError && <p className="form-error" role="alert">{locationError}</p>}
            {mapPoint ? (
              <>
                <div style={{ marginTop: 12, border: '1px solid var(--line)', borderRadius: 10, overflow: 'hidden' }}>
                  <iframe title="نقشه محل خودرو" width="100%" height="260" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://maps.google.com/maps?q=${mapPoint.lat},${mapPoint.lng}&z=16&output=embed`} style={{ border: 0, display: 'block' }} />
                </div>
                <p className="tiny-note" dir="ltr">{mapPoint.lat.toFixed(6)}, {mapPoint.lng.toFixed(6)}</p>
              </>
            ) : (
              <div className="map" style={{ height: 190, marginTop: 12 }}>
                موقعیت خود را ثبت کنید تا نقشه گوگل و مختصات محل خودرو نمایش داده شود.
              </div>
            )}
            <label>توضیح مشکل</label>
            <textarea name="description" placeholder="مثلاً: موتور در دور آرام لرزش دارد و چراغ چک روشن شده..." />
            <p className="tiny-note">بارگذاری عکس در این نسخه هنوز فعال نیست.</p>
            {error && <p className="form-error" role="alert">{error}</p>}
            {notice && <p className="note" role="status">{notice}</p>}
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
              <p>درخواست شما ثبت شد؛ منتظر پیشنهاد تعمیرکاران هستیم. این بخش به‌صورت خودکار هر چند ثانیه به‌روزرسانی می‌شود.</p>
              {result.requestId && <p className="tiny-note">کد پیگیری: <b dir="ltr">{result.requestId}</b></p>}
            </div>
          ) : (
            <div className="panel">
              <h2>پیشنهادهای <em>قیمت</em> ({result.offers.length.toLocaleString('fa-IR')})</h2>
              {result.offers.filter((offer) => !acceptedOfferId || offer.id === acceptedOfferId).map(({ id, business, price, eta, status }, i) => (
                <div className="quote" key={id || business.id}>
                  <div className="top">
                    <div>
                      <div className="name">{business.name}</div>
                      <div className="meta">{business.city} · <span className="star">★ {business.rating.toLocaleString('fa-IR')}</span> · {typeLabel[business.type]}</div>
                    </div>
                    <div className="price">{toman(price)} تومان</div>
                  </div>
                  <div className="row2">
                    <span className={status === 'accepted' ? 'tag' : 'tag wait'}>{status === 'accepted' ? 'پذیرفته‌شده' : eta}</span>
                    {!acceptedOfferId && <button className="btn btn-o" type="button" disabled={Boolean(busyOfferId)} onClick={() => chooseOffer({ id, business, price, eta, status })}>{busyOfferId === id ? 'در حال ثبت…' : 'انتخاب و پذیرش'}</button>}
                  </div>
                </div>
              ))}
              {acceptedOfferId && !scheduledTime && (
                <div style={{ marginTop: 18 }}>
                  <h3>رزرو زمان مراجعه</h3>
                  <p className="tiny-note">شناسه رزرو: <b dir="ltr">{acceptedBookingId}</b></p>
                  <div className="chips">{timeSlots.map((time) => <button key={time} className="chip" type="button" disabled={scheduleBusy} onClick={() => bookTime(time)}>{time}</button>)}</div>
                </div>
              )}
              {scheduledTime && <p className="note" style={{ marginTop: 14 }}>زمان مراجعه رزرو شد: <b>{scheduledTime}</b></p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
