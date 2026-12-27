import { useCallback, useEffect, useState } from 'react';
import { getBusinessWorkspace, submitBusinessOffer } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';

export default function BusinessDashboard() {
  const { authenticated, loading } = useSession();
  const [workspace, setWorkspace] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [prices, setPrices] = useState({});
  const [etas, setEtas] = useState({});

  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      setWorkspace(await getBusinessWorkspace());
    } catch (err) {
      setError(err?.message || 'دریافت اطلاعات پنل کسب‌وکار ناموفق بود.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!loading && authenticated && isSupabaseConfigured) load();
  }, [loading, authenticated, load]);

  const sendOffer = async (requestId) => {
    if (!workspace?.business) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await submitBusinessOffer({
        businessId: workspace.business.id,
        requestId,
        price: prices[requestId],
        eta: etas[requestId] || 'پس از هماهنگی',
      });
      setNotice('پیشنهاد شما ثبت شد.');
      await load();
    } catch (err) {
      setError(err?.message || 'ثبت پیشنهاد انجام نشد.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="wrap" style={{ padding: '60px 0' }}>در حال بررسی ورود…</div>;
  if (!authenticated) return <div className="wrap" style={{ padding: '60px 0' }}><div className="empty-panel"><h2>ورود به پنل کسب‌وکار</h2><p>برای مشاهده درخواست‌ها ابتدا وارد حساب شوید.</p><a className="btn btn-o" href="#/login">ورود / ثبت‌نام</a></div></div>;
  if (!isSupabaseConfigured) return <div className="wrap" style={{ padding: '60px 0' }}><div className="empty">اتصال پایگاه داده تنظیم نشده است؛ پنل کسب‌وکار در حالت نمایشی قابل استفاده نیست.</div></div>;

  return (
    <div className="wrap">
      <h1 className="page-title">پنل <em>کسب‌وکار</em></h1>
      <p className="page-sub">درخواست‌های باز شهر خود را ببینید و برای آن‌ها پیشنهاد قیمت ارسال کنید.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="note" role="status">{notice}</p>}
      {busy && !workspace && <div className="empty">در حال دریافت اطلاعات…</div>}
      {workspace?.business && (
        <div className="panel" style={{ marginBottom: 20 }}>
          <h2>{workspace.business.name}</h2>
          <p className="muted-note">{workspace.business.city} · {workspace.business.spec || 'تخصص ثبت نشده'}</p>
          {workspace.business.verified
            ? <span className="verified">کسب‌وکار تأیید شده</span>
            : <p className="tiny-note">حساب کسب‌وکار در انتظار تأیید مدیریت است. تا پیش از تأیید، درخواست‌های مشتریان و ثبت پیشنهاد قیمت در دسترس نیست.</p>}
        </div>
      )}
      {workspace && !workspace.business && (
        <div className="empty-panel">
          <h2>هنوز کسب‌وکاری ثبت نکرده‌اید</h2>
          <p>ابتدا اطلاعات اولیهٔ تعمیرگاه یا فروشگاه خود را ثبت کنید.</p>
          <a className="btn btn-o" href="#/signup">ثبت کسب‌وکار</a>
        </div>
      )}
      {workspace?.business?.verified && (
        <section>
          <h2>درخواست‌های باز <em>شهر شما</em></h2>
          {workspace.requests.length === 0 ? (
            <div className="empty">در حال حاضر درخواست بازی در شهر شما وجود ندارد.</div>
          ) : workspace.requests.map((request) => (
            <article className="panel" key={request.id} style={{ marginBottom: 14 }}>
              <div className="top">
                <b>{request.vehicle || 'خودرو ثبت نشده'} {request.vehicle_year ? '· ' + request.vehicle_year : ''}</b>
                <span className="tiny-note">{request.city}</span>
              </div>
              <p><b>خدمت:</b> {request.service || 'مشخص نشده'}</p>
              <p><b>زمان ترجیحی:</b> {request.time_pref || 'تعیین نشده'}</p>
              <p>{request.description || 'توضیحی ثبت نشده است.'}</p>
              <div className="two">
                <div>
                  <label htmlFor={'price-' + request.id}>مبلغ پیشنهادی (تومان)</label>
                  <input id={'price-' + request.id} inputMode="numeric" value={prices[request.id] || ''} onChange={(e) => setPrices((old) => ({ ...old, [request.id]: e.target.value.replace(/[^0-9۰-۹٠-٩]/g, '') }))} placeholder="مثلاً ۸۵۰۰۰۰" />
                </div>
                <div>
                  <label htmlFor={'eta-' + request.id}>زمان انجام / مراجعه</label>
                  <input id={'eta-' + request.id} value={etas[request.id] || ''} onChange={(e) => setEtas((old) => ({ ...old, [request.id]: e.target.value }))} placeholder="مثلاً فردا ساعت ۱۰" />
                </div>
              </div>
              <button className="submit" type="button" disabled={busy} onClick={() => sendOffer(request.id)}>ثبت پیشنهاد قیمت</button>
            </article>
          ))}
        </section>
      )}
      <p className="tiny-note">ثبت پیشنهاد تابع تأیید کسب‌وکار و سیاست‌های امنیتی پایگاه داده است. انتخاب پیشنهاد، رزرو و پرداخت آنلاین هنوز فعال نشده‌اند.</p>
    </div>
  );
}
