import { useEffect, useState } from 'react';
import { getDriverWorkspace } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';
import { toman } from '../format.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

export default function DriverDashboard() {
  const { authenticated, loading } = useSession();
  const [workspace, setWorkspace] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (loading || !authenticated || !isSupabaseConfigured) return;
    let active = true;
    getDriverWorkspace()
      .then((data) => { if (active) setWorkspace(data); })
      .catch((err) => { if (active) setError(err?.message || 'دریافت اطلاعات راننده ناموفق بود.'); });
    return () => { active = false; };
  }, [loading, authenticated]);

  if (loading) return <div className="wrap" style={{ padding: '60px 0' }}>در حال بررسی ورود…</div>;
  if (!authenticated) return <div className="wrap" style={{ padding: '60px 0' }}><div className="empty-panel"><h2>پنل راننده</h2><p>برای مشاهده خودروها و سوابق خود وارد شوید.</p><a className="btn btn-o" href="#/login">ورود</a></div></div>;
  if (!isSupabaseConfigured) return <div className="wrap" style={{ padding: '60px 0' }}><div className="empty">اتصال پایگاه داده تنظیم نشده است.</div></div>;

  return (
    <div className="wrap">
      <div className="dashboard-visual"><SectionVisual type="driver" /></div>
      <h1 className="page-title">پنل <em>راننده</em></h1>
      <p className="page-sub">خودروها، درخواست‌های تعمیر، امداد و سفارش‌های قطعات شما در یک حساب نمایش داده می‌شوند.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!workspace ? <div className="empty">در حال دریافت اطلاعات…</div> : (
        <>
          <section>
            <h2>خودروهای <em>من</em></h2>
            {workspace.vehicles.length === 0 ? <div className="empty">هنوز خودرویی ثبت نکرده‌اید.</div> : <div className="cards">
              {workspace.vehicles.map((v) => <article className="panel" key={v.id}><b>{v.make || ''} {v.model}</b><p>{v.production_year || 'سال ساخت ثبت نشده'} · {v.vehicle_class === 'heavy' ? 'سنگین' : 'سبک'}</p><p className="tiny-note">{v.plate_number || 'پلاک ثبت نشده'}</p></article>)}
            </div>}
          </section>
          <section>
            <h2>درخواست‌های <em>تعمیر</em></h2>
            {workspace.serviceRequests.length === 0 ? <div className="empty">درخواستی ثبت نشده است.</div> : workspace.serviceRequests.map((r) => <article className="panel" key={r.id} style={{ marginBottom: 12 }}><div className="top"><b>{r.vehicle_label}</b><span className="tag wait">{r.status}</span></div><p>{r.city} · {r.preferred_time || 'زمان نامشخص'}</p><p>{r.description}</p></article>)}
            <a className="btn btn-o" href="#/request">ثبت درخواست تعمیر</a>
          </section>
          <section>
            <h2>درخواست‌های <em>امداد</em></h2>
            {workspace.roadsideRequests.length === 0 ? <div className="empty">درخواست امدادی ثبت نشده است.</div> : workspace.roadsideRequests.map((r) => <article className="panel" key={r.id} style={{ marginBottom: 12 }}><div className="top"><b>{r.vehicle_label}</b><span className="tag wait">{r.status}</span></div><p>{r.city} · {r.service_type} · {r.priority === 'urgent' ? 'فوری' : 'عادی'}</p><p>{r.description || 'توضیحی ثبت نشده است.'}</p></article>)}
          </section>
          <section>
            <h2>سفارش‌های <em>قطعات</em></h2>
            {workspace.productOrders.length === 0 ? <div className="empty">سفارشی ثبت نشده است.</div> : workspace.productOrders.map((o) => { const shipment = o.product_shipments?.[0]; const labels = { pending_payment: 'در انتظار پرداخت', paid: 'پرداخت‌شده', processing: 'در حال آماده‌سازی', shipped: 'ارسال‌شده', delivered: 'تحویل‌شده', cancelled: 'لغوشده', refunded: 'مستردشده' }; return <article className="panel" key={o.id} style={{ marginBottom: 12 }}><div className="top"><b dir="ltr">{o.id.slice(0, 8)}</b><span className="tag wait">{labels[o.status] || o.status}</span></div><p>{toman(Number(o.total))} {o.currency === 'IRR' ? 'ریال' : 'تومان'} · {o.shipping_city}</p>{(o.product_order_items || []).map((item, index) => <p className="tiny-note" key={index}>{item.listing_title} × {item.quantity}</p>)}{shipment?.tracking_code && <p className="tiny-note">شرکت حمل: {shipment.carrier || '—'} · کد رهگیری: <b dir="ltr">{shipment.tracking_code}</b></p>}</article>; })}
          </section>
        </>
      )}
    </div>
  );
}
