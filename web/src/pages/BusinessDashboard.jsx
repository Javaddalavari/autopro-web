import { useCallback, useEffect, useState } from 'react';
import { typeLabel } from '../../../data.js';
import { getBusinessWorkspace, submitBusinessOffer } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';
import { toman } from '../format.js';

const memberLabels = {
  owner: 'مالک',
  manager: 'مدیر',
  operator: 'اپراتور',
  technician: 'تعمیرکار',
  dispatcher: 'اعزام‌گر',
  inventory_manager: 'مسئول انبار',
  finance_viewer: 'مشاهده‌گر مالی',
};

export default function BusinessDashboard() {
  const { authenticated, loading } = useSession();
  const [workspace, setWorkspace] = useState(null);
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [prices, setPrices] = useState({});
  const [etas, setEtas] = useState({});

  const load = useCallback(async (businessId = selectedBusinessId || null) => {
    setBusy(true);
    setError('');
    try {
      const next = await getBusinessWorkspace(businessId);
      setWorkspace(next);
      if (!selectedBusinessId && next.business?.id) setSelectedBusinessId(next.business.id);
    } catch (err) {
      setError(err?.message || 'دریافت اطلاعات پنل کسب‌وکار ناموفق بود.');
    } finally {
      setBusy(false);
    }
  }, [selectedBusinessId]);

  useEffect(() => {
    if (!loading && authenticated && isSupabaseConfigured) load();
  }, [loading, authenticated, load]);

  const sendOffer = async (requestId) => {
    if (!workspace?.business || workspace.business.memberRole !== 'owner') return;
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
      await load(workspace.business.id);
    } catch (err) {
      setError(err?.message || 'ثبت پیشنهاد انجام نشد.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="wrap" style={{ padding: '60px 0' }}>در حال بررسی ورود…</div>;
  if (!authenticated) return <div className="wrap" style={{ padding: '60px 0' }}><div className="empty-panel"><h2>ورود به پنل کسب‌وکار</h2><p>برای مشاهده پنل ابتدا وارد حساب شوید.</p><a className="btn btn-o" href="#/login">ورود / ثبت‌نام</a></div></div>;
  if (!isSupabaseConfigured) return <div className="wrap" style={{ padding: '60px 0' }}><div className="empty">اتصال پایگاه داده تنظیم نشده است؛ پنل در حالت نمایشی قابل استفاده نیست.</div></div>;

  const business = workspace?.business;
  const isVerified = business?.verified === true;

  return (
    <div className="wrap">
      <h1 className="page-title">پنل اختصاصی <em>کسب‌وکار</em></h1>
      <p className="page-sub">اطلاعات و عملیات هر کسب‌وکار بر اساس مالکیت و عضویت فعال از پایگاه داده دریافت می‌شود.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <p className="note" role="status">{notice}</p>}
      {workspace?.businesses?.length > 1 && (
        <div className="panel" style={{ marginBottom: 18 }}>
          <label htmlFor="business-workspace">انتخاب فضای کاری</label>
          <select id="business-workspace" value={business?.id || selectedBusinessId} onChange={(e) => { setSelectedBusinessId(e.target.value); load(e.target.value); }}>
            {workspace.businesses.map((item) => <option key={item.id} value={item.id}>{item.name} — {typeLabel[item.type] || item.type}</option>)}
          </select>
        </div>
      )}
      {busy && !workspace && <div className="empty">در حال دریافت اطلاعات…</div>}
      {business && (
        <div className="panel" style={{ marginBottom: 20 }}>
          <div className="top">
            <div>
              <h2>{business.name}</h2>
              <p className="muted-note">{typeLabel[business.type] || business.type} · {business.city} · {business.spec || 'تخصص ثبت نشده'}</p>
            </div>
            <span className={isVerified ? 'verified' : 'tag wait'}>{isVerified ? 'کسب‌وکار تأیید شده' : 'در انتظار تأیید مدیریت'}</span>
          </div>
          <p className="tiny-note">سطح دسترسی: {memberLabels[business.memberRole] || business.memberRole}</p>
          {!isVerified && <p className="tiny-note">تا زمان تأیید مدیریت، عملیات بازار و مشاهده درخواست‌های مشتریان فعال نیست.</p>}
        </div>
      )}
      {workspace && !business && (
        <div className="empty-panel">
          <h2>هنوز فضای کاری ندارید</h2>
          <p>برای ایجاد پنل، ابتدا نوع حساب را انتخاب و اطلاعات کسب‌وکار را ثبت کنید.</p>
          <a className="btn btn-o" href="#/signup">ثبت کسب‌وکار</a>
        </div>
      )}

      {isVerified && (business.type === 'shop' || business.type === 'mobile') && (
        <section>
          <h2>درخواست‌های تعمیر <em>شهر شما</em></h2>
          {workspace.requests.length === 0 ? <div className="empty">در حال حاضر درخواست بازی در شهر شما وجود ندارد.</div> : workspace.requests.map((request) => (
            <article className="panel" key={request.id} style={{ marginBottom: 14 }}>
              <div className="top"><b>{request.vehicle_label}</b><span className="tiny-note">{request.city}</span></div>
              <p><b>زمان ترجیحی:</b> {request.preferred_time || 'تعیین نشده'}</p>
              <p>{request.description}</p>
              {business.memberRole === 'owner' ? (
                <>
                  <div className="two">
                    <div><label htmlFor={'price-' + request.id}>مبلغ پیشنهادی (تومان)</label><input id={'price-' + request.id} inputMode="numeric" value={prices[request.id] || ''} onChange={(e) => setPrices((old) => ({ ...old, [request.id]: e.target.value.replace(/[^0-9۰-۹٠-٩]/g, '') }))} placeholder="مثلاً ۸۵۰۰۰۰" /></div>
                    <div><label htmlFor={'eta-' + request.id}>زمان انجام / مراجعه</label><input id={'eta-' + request.id} value={etas[request.id] || ''} onChange={(e) => setEtas((old) => ({ ...old, [request.id]: e.target.value }))} placeholder="مثلاً فردا ساعت ۱۰" /></div>
                  </div>
                  <button className="submit" type="button" disabled={busy} onClick={() => sendOffer(request.id)}>ثبت پیشنهاد قیمت</button>
                </>
              ) : <p className="tiny-note">ثبت پیشنهاد توسط اعضای غیرمالک تا تکمیل سیاست دسترسی اعضا محدود است.</p>}
            </article>
          ))}
        </section>
      )}

      {isVerified && business.type === 'parts' && (
        <section>
          <h2>مدیریت <em>قطعات و موجودی</em></h2>
          {workspace.listings.length === 0 ? <div className="empty">هنوز کالایی برای این فروشگاه ثبت نشده است.</div> : workspace.listings.map((item) => (
            <article className="panel" key={item.id} style={{ marginBottom: 12 }}>
              <div className="top"><b>{item.title}</b><span className={item.is_active ? 'verified' : 'tag wait'}>{item.is_active ? 'فعال' : 'غیرفعال'}</span></div>
              <p>{toman(Number(item.price))} {item.currency === 'IRR' ? 'ریال' : 'تومان'} · موجودی: {item.stock_quantity ?? 'نامحدود'}</p>
            </article>
          ))}
          <p className="tiny-note">ثبت، ویرایش و مدیریت سفارش‌ها به‌عنوان مرحله بعدی این پنل اضافه می‌شود؛ قیمت و موجودی سفارش‌ها فقط سمت سرور نهایی می‌شود.</p>
        </section>
      )}

      {isVerified && business.type === 'roadside' && (
        <section>
          <h2>درخواست‌های امداد <em>شهر شما</em></h2>
          {workspace.roadsideRequests.length === 0 ? <div className="empty">درخواست امداد بازی در شهر شما وجود ندارد.</div> : workspace.roadsideRequests.map((request) => (
            <article className="panel" key={request.id} style={{ marginBottom: 12 }}>
              <div className="top"><b>{request.vehicle_label}</b><span className="tag wait">{request.priority === 'urgent' ? 'فوری' : 'عادی'}</span></div>
              <p>{request.city} · {request.service_type}</p>
              <p>{request.description || 'توضیحی ثبت نشده است.'}</p>
              <p className="tiny-note">محل دقیق مشتری تا تخصیص مجاز، در این فهرست نمایش داده نمی‌شود.</p>
            </article>
          ))}
        </section>
      )}
      <p className="tiny-note">تمام عملیات حساس باید از مسیرهای مجاز سرور و سیاست‌های RLS عبور کنند؛ نمایش این پنل به‌تنهایی مجوز انجام عملیات نیست.</p>
    </div>
  );
}
