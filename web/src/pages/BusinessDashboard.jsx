import { useCallback, useEffect, useState } from 'react';
import { typeLabel } from '../../../data.js';
import { completeProviderServiceRequest, createBusinessProductListing, dispatchRoadsideRequest, getBusinessWorkspace, submitBusinessOffer, updateRoadsideAssignmentStatus, updateProductOrderFulfillment } from '../lib/api.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';
import { toman } from '../format.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

const productCategories = ['موتور و متعلقات', 'گیربکس و کلاچ', 'سیستم ترمز', 'جلوبندی و تعلیق', 'برق و الکترونیک', 'باتری و دینام', 'فیلتر روغن، هوا و کابین', 'سیستم خنک‌کننده', 'سوخت‌رسانی و انژکتور', 'بدنه و چراغ‌ها', 'لاستیک و رینگ', 'روغن و روانکارها', 'اگزوز و کاتالیزور', 'تسمه و زنجیر', 'سنسورها و ECU', 'لوازم مصرفی و سرویس'];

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
  const [shippingDetails, setShippingDetails] = useState({});
  const [productDraft, setProductDraft] = useState({ title: '', category: productCategories[0], description: '', price: '', stockQuantity: '1', partNumber: '', brand: '', authenticityGuaranteed: false });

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

  const runRoadsideAction = async ({ requestId, assignmentId, nextStatus }) => {
    if (!workspace?.business) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (requestId) {
        await dispatchRoadsideRequest({ businessId: workspace.business.id, requestId });
        setNotice('درخواست امداد به این مرکز تخصیص داده شد.');
      } else {
        await updateRoadsideAssignmentStatus({ assignmentId, nextStatus });
        setNotice('وضعیت مأموریت به‌روزرسانی شد.');
      }
      await load(workspace.business.id);
    } catch (err) {
      setError(err?.message || 'عملیات امداد انجام نشد.');
    } finally {
      setBusy(false);
    }
  };

  const runProviderCompletion = async (requestId) => {
    setBusy(true); setError(''); setNotice('');
    try {
      await completeProviderServiceRequest(requestId);
      setNotice('خدمت با موفقیت تکمیل شد.');
      await load(workspace?.business?.id);
    } catch (err) {
      setError(err?.message || 'ثبت اتمام خدمت ناموفق بود.');
    } finally { setBusy(false); }
  };

  const runOrderAction = async ({ orderId, status, carrier = '', trackingCode = '' }) => {
    setBusy(true); setError(''); setNotice('');
    try {
      await updateProductOrderFulfillment({ orderId, status, carrier, trackingCode });
      setNotice('وضعیت سفارش با موفقیت به‌روزرسانی شد.');
      await load(workspace?.business?.id);
    } catch (err) {
      setError(err?.message || 'به‌روزرسانی سفارش انجام نشد.');
    } finally { setBusy(false); }
  };

  const createProduct = async (event) => {
    event.preventDefault();
    if (!workspace?.business || workspace.business.memberRole !== 'owner') return;
    setBusy(true); setError(''); setNotice('');
    try {
      await createBusinessProductListing({ businessId: workspace.business.id, ...productDraft });
      setNotice('قطعه ثبت شد و پس از تأیید فعال‌بودن کسب‌وکار در بازار قطعات نمایش داده می‌شود.');
      setProductDraft({ title: '', category: productCategories[0], description: '', price: '', stockQuantity: '1', partNumber: '', brand: '', authenticityGuaranteed: false });
      await load(workspace.business.id);
    } catch (err) {
      setError(err?.message || 'ثبت قطعه انجام نشد.');
    } finally { setBusy(false); }
  };

  const roadsideNextStep = {
    assigned: { status: 'accepted', label: 'پذیرش مأموریت' },
    accepted: { status: 'en_route', label: 'حرکت به‌سمت مشتری' },
    en_route: { status: 'arrived', label: 'رسیدن به محل' },
    arrived: { status: 'in_progress', label: 'شروع عملیات' },
    in_progress: { status: 'completed', label: 'اتمام مأموریت' },
  };
  const roadsideStatusLabels = {
    assigned: 'تخصیص‌یافته',
    accepted: 'پذیرفته‌شده',
    en_route: 'در مسیر',
    arrived: 'رسیده به محل',
    in_progress: 'در حال انجام',
    completed: 'تکمیل‌شده',
    declined: 'ردشده',
    cancelled: 'لغوشده',
  };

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
      <div className="dashboard-visual"><SectionVisual type={workspace?.business?.type === "parts" ? "parts" : workspace?.business?.type === "roadside" ? "roadside" : "workshop"} /></div>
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
          <h2>درخواست‌های پذیرفته‌شده <em>و در حال انجام</em></h2>
          {(workspace.activeServiceRequests || []).length === 0 ? <div className="empty">درخواست فعال و پذیرفته‌شده‌ای ندارید.</div> : workspace.activeServiceRequests.map((request) => (
            <article className="panel" key={request.id} style={{ marginBottom: 14 }}>
              <div className="top"><b>{request.vehicle_label}</b><span className="tag wait">{({ accepted: 'پذیرفته‌شده', scheduled: 'زمان‌بندی‌شده', in_progress: 'در حال انجام' })[request.bookingStatus] || request.bookingStatus}</span></div>
              <p>{request.city} · {request.preferred_time || 'زمان مراجعه تعیین نشده'}</p>
              <p>{request.description}</p>
              {business.memberRole === 'owner' && <button className="submit" type="button" disabled={busy} onClick={() => runProviderCompletion(request.id)}>ثبت اتمام خدمت</button>}
              {business.memberRole !== 'owner' && <p className="tiny-note">ثبت اتمام خدمت در حال حاضر فقط برای مالک کسب‌وکار فعال است.</p>}
            </article>
          ))}
          <h2 style={{ marginTop: 24 }}>درخواست‌های تعمیر <em>جدید شهر شما</em></h2>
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

      {isVerified && ['parts', 'shop', 'mobile'].includes(business.type) && (
        <section>
          <h2>فروش قطعات و <em>مدیریت موجودی</em></h2>
          {business.memberRole === 'owner' && <form className="panel" onSubmit={createProduct} style={{ marginBottom: 18 }}>
            <h3>افزودن قطعه به بازار همراه مکانیک</h3>
            <p className="tiny-note">تعمیرگاه و تعمیرکار سیار هم می‌توانند قطعات و لوازم یدکی خود را کنار خدمات تعمیر عرضه کنند.</p>
            <label htmlFor="product-title">نام قطعه</label>
            <input id="product-title" required maxLength="180" value={productDraft.title} onChange={(e) => setProductDraft((old) => ({ ...old, title: e.target.value }))} placeholder="مثلاً لنت ترمز جلو پژو ۲۰۶" />
            <div className="two">
              <div><label htmlFor="product-category">دسته‌بندی قطعه</label><select id="product-category" value={productDraft.category} onChange={(e) => setProductDraft((old) => ({ ...old, category: e.target.value }))}>{productCategories.map((category) => <option key={category} value={category}>{category}</option>)}</select></div>
              <div><label htmlFor="product-brand">برند</label><input id="product-brand" maxLength="100" value={productDraft.brand} onChange={(e) => setProductDraft((old) => ({ ...old, brand: e.target.value }))} placeholder="نام برند" /></div>
            </div>
            <label htmlFor="product-description">توضیحات و سازگاری خودرو</label>
            <textarea id="product-description" maxLength="1800" value={productDraft.description} onChange={(e) => setProductDraft((old) => ({ ...old, description: e.target.value }))} placeholder="مدل‌های سازگار، وضعیت و مشخصات قطعه" />
            <div className="two">
              <div><label htmlFor="product-price">قیمت (تومان)</label><input id="product-price" required inputMode="numeric" value={productDraft.price} onChange={(e) => setProductDraft((old) => ({ ...old, price: e.target.value.replace(/[^0-9۰-۹٠-٩]/g, '') }))} /></div>
              <div><label htmlFor="product-stock">موجودی</label><input id="product-stock" required type="number" min="0" step="1" value={productDraft.stockQuantity} onChange={(e) => setProductDraft((old) => ({ ...old, stockQuantity: e.target.value }))} /></div>
            </div>
            <label htmlFor="product-part-number">کد فنی (اختیاری)</label><input id="product-part-number" maxLength="100" value={productDraft.partNumber} onChange={(e) => setProductDraft((old) => ({ ...old, partNumber: e.target.value }))} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '12px 0' }}><input type="checkbox" checked={productDraft.authenticityGuaranteed} onChange={(e) => setProductDraft((old) => ({ ...old, authenticityGuaranteed: e.target.checked }))} /> تضمین اصالت کالا</label>
            <button className="submit" type="submit" disabled={busy}>{busy ? 'در حال ثبت…' : 'ثبت قطعه در بازار'}</button>
          </form>}
          {business.memberRole !== 'owner' && <p className="tiny-note">ثبت و ویرایش قطعات در حال حاضر برای مالک فضای کسب‌وکار فعال است.</p>}
          {workspace.listings.filter((item) => item.listing_type === 'product').length === 0 ? <div className="empty">هنوز قطعه‌ای برای این کسب‌وکار ثبت نشده است.</div> : workspace.listings.filter((item) => item.listing_type === 'product').map((item) => (
            <article className="panel" key={item.id} style={{ marginBottom: 12 }}>
              <div className="top"><b>{item.title}</b><span className={item.is_active ? 'verified' : 'tag wait'}>{item.is_active ? 'فعال' : 'غیرفعال'}</span></div>
              <p>{toman(Number(item.price))} {item.currency === 'IRR' ? 'ریال' : 'تومان'} · موجودی: {item.stock_quantity ?? 'نامحدود'}</p>
              {item.part_number && <p className="tiny-note">کد فنی: {item.part_number}</p>}
              {item.brand && <p className="tiny-note">برند: {item.brand}</p>}
            </article>
          ))}
          <h2 style={{ marginTop: 28 }}>سفارش‌های <em>دریافتی</em></h2>
          {(workspace.orders || []).length === 0 ? <div className="empty">هنوز سفارشی برای این فروشگاه ثبت نشده است.</div> : workspace.orders.map((order) => {
            const shipment = order.product_shipments?.[0] || null;
            const details = shippingDetails[order.id] || { carrier: '', trackingCode: '' };
            const labels = { pending_payment: 'در انتظار پرداخت', paid: 'پرداخت‌شده', processing: 'در حال آماده‌سازی', shipped: 'ارسال‌شده', delivered: 'تحویل‌شده', cancelled: 'لغوشده', refunded: 'مستردشده' };
            return (
              <article className="panel" key={order.id} style={{ marginBottom: 14 }}>
                <div className="top"><b dir="ltr">{order.id.slice(0, 8)}</b><span className="tag wait">{labels[order.status] || order.status}</span></div>
                <p><b>مبلغ:</b> {toman(Number(order.total))} {order.currency === 'IRR' ? 'ریال' : 'تومان'} · {order.shipping_city}</p>
                <p><b>تحویل‌گیرنده:</b> {order.recipient_name} · <span dir="ltr">{order.recipient_phone}</span></p>
                <p><b>نشانی:</b> {order.shipping_address}</p>
                {(order.product_order_items || []).map((item, index) => <p key={index} className="tiny-note">{item.listing_title} × {item.quantity} — {toman(Number(item.line_total))} {order.currency === 'IRR' ? 'ریال' : 'تومان'}</p>)}
                {order.status === 'paid' && <button className="submit" type="button" disabled={busy} onClick={() => runOrderAction({ orderId: order.id, status: 'processing' })}>شروع آماده‌سازی سفارش</button>}
                {order.status === 'processing' && shipment?.status !== 'packed' && <button className="submit" type="button" disabled={busy} onClick={() => runOrderAction({ orderId: order.id, status: 'packed' })}>تأیید بسته‌بندی</button>}
                {order.status === 'processing' && shipment?.status === 'packed' && <>
                  <div className="two">
                    <div><label htmlFor={'carrier-' + order.id}>شرکت حمل‌ونقل</label><input id={'carrier-' + order.id} value={details.carrier} onChange={(e) => setShippingDetails((old) => ({ ...old, [order.id]: { ...details, carrier: e.target.value } }))} placeholder="مثلاً پست یا تیپاکس" /></div>
                    <div><label htmlFor={'tracking-' + order.id}>کد رهگیری</label><input id={'tracking-' + order.id} value={details.trackingCode} onChange={(e) => setShippingDetails((old) => ({ ...old, [order.id]: { ...details, trackingCode: e.target.value } }))} /></div>
                  </div>
                  <button className="submit" type="button" disabled={busy || !details.carrier.trim() || !details.trackingCode.trim()} onClick={() => runOrderAction({ orderId: order.id, status: 'shipped', carrier: details.carrier, trackingCode: details.trackingCode })}>ثبت ارسال و کد رهگیری</button>
                </>}
                {order.status === 'shipped' && <><p className="tiny-note">حمل: {shipment?.carrier || '—'} · کد رهگیری: <b dir="ltr">{shipment?.tracking_code || '—'}</b></p><button className="submit" type="button" disabled={busy} onClick={() => runOrderAction({ orderId: order.id, status: 'delivered' })}>تأیید تحویل سفارش</button></>}
                {order.status === 'delivered' && <p className="tiny-note">این سفارش تحویل‌شده ثبت شده است.</p>}
              </article>
            );
          })}
        </section>
      )}

      {isVerified && business.type === 'roadside' && (
        <section>
          <h2>درخواست‌های امداد <em>آماده تخصیص</em></h2>
          {workspace.roadsideRequests.length === 0 ? <div className="empty">درخواست امداد بازی برای تخصیص وجود ندارد.</div> : workspace.roadsideRequests.map((request) => (
            <article className="panel" key={request.id} style={{ marginBottom: 12 }}>
              <div className="top"><b>{request.vehicle_label}</b><span className="tag wait">{request.priority === 'urgent' ? 'فوری' : 'عادی'}</span></div>
              <p>{request.city} · {request.service_type}</p>
              <p>{request.description || 'توضیحی ثبت نشده است.'}</p>
              <button className="submit" type="button" disabled={busy} onClick={() => runRoadsideAction({ requestId: request.id })}>تخصیص به مرکز امداد</button>
            </article>
          ))}
          <h2>مأموریت‌های <em>مرکز</em></h2>
          {(workspace.roadsideAssignments || []).length === 0 ? <div className="empty">هنوز مأموریتی به این مرکز تخصیص داده نشده است.</div> : workspace.roadsideAssignments.map((assignment) => {
            const next = roadsideNextStep[assignment.status];
            return (
              <article className="panel" key={assignment.id} style={{ marginBottom: 12 }}>
                <div className="top">
                  <b>{assignment.request?.vehicle_label || 'درخواست امداد'}</b>
                  <span className="tag wait">{roadsideStatusLabels[assignment.status] || assignment.status}</span>
                </div>
                <p>{assignment.request?.city || business.city} · {assignment.request?.service_type || 'نوع خدمت نامشخص'}</p>
                <p>{assignment.request?.description || 'توضیحی ثبت نشده است.'}</p>
                {next && <button className="submit" type="button" disabled={busy} onClick={() => runRoadsideAction({ assignmentId: assignment.id, nextStatus: next.status })}>{next.label}</button>}
                {assignment.status === 'assigned' && (
                  <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => runRoadsideAction({ assignmentId: assignment.id, nextStatus: 'declined' })}>رد مأموریت</button>
                )}
              </article>
            );
          })}
          <p className="tiny-note">اطلاعات محل دقیق مشتری فقط پس از تخصیص و از مسیرهای مجاز دسترسی قابل دریافت است.</p>
        </section>
      )}
      <p className="tiny-note">تمام عملیات حساس باید از مسیرهای مجاز سرور و سیاست‌های RLS عبور کنند؛ نمایش این پنل به‌تنهایی مجوز انجام عملیات نیست.</p>
    </div>
  );
}
