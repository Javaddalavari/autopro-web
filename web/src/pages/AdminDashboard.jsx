import { useCallback, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';
import { toman } from '../format.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

const sections = [
  ['businesses', 'کسب‌وکارها'],
  ['documents', 'مدارک'],
  ['support', 'پشتیبانی'],
  ['subscriptions', 'اشتراک‌ها'],
  ['users', 'کاربران'],
  ['requests', 'درخواست‌ها'],
];
const roleLabels = { driver: 'راننده', shop: 'تعمیرگاه', mobile: 'تعمیرکار سیار', parts: 'فروشنده قطعات', roadside: 'امداد خودرو' };
const statusLabels = { pending: 'در انتظار بررسی', verified: 'تأییدشده', rejected: 'ردشده', suspended: 'تعلیق‌شده', open: 'باز', in_progress: 'در حال بررسی', closed: 'بسته‌شده', approved: 'تأییدشده', active: 'فعال', expired: 'منقضی', cancelled: 'لغوشده', failed: 'ناموفق', completed: 'تکمیل‌شده' };
const dateLabel = (value) => value ? new Date(value).toLocaleString('fa-IR') : '—';

export default function AdminDashboard() {
  const { authenticated, loading } = useSession();
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [workspace, setWorkspace] = useState(null);
  const [section, setSection] = useState('businesses');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});

  const load = useCallback(async () => {
    setError('');
    const { data: allowed, error: authError } = await supabase.rpc('is_admin');
    if (authError) throw authError;
    if (allowed !== true) {
      setAuthorized(false);
      setWorkspace(null);
      return;
    }
    setAuthorized(true);
    const [businesses, profiles, documents, tickets, subscriptions, requests] = await Promise.all([
      supabase.from('businesses').select('id,owner_id,business_type,name,city,phone,verification_status,is_active,created_at').order('created_at', { ascending: false }).limit(200),
      supabase.from('profiles').select('id,phone,full_name,account_type,city,created_at').order('created_at', { ascending: false }).limit(200),
      supabase.from('business_documents').select('id,business_id,document_type,status,reviewer_note,created_at').order('created_at', { ascending: false }).limit(200),
      supabase.from('support_tickets').select('id,user_id,category,message,status,admin_reply,replied_at,created_at,updated_at').order('created_at', { ascending: false }).limit(200),
      supabase.from('subscriptions').select('id,business_id,plan_code,amount,currency,status,starts_at,ends_at').order('created_at', { ascending: false }).limit(200),
      supabase.from('service_requests').select('id,driver_id,vehicle_label,city,description,status,created_at').order('created_at', { ascending: false }).limit(200),
    ]);
    for (const result of [businesses, profiles, documents, tickets, subscriptions, requests]) {
      if (result.error) throw result.error;
    }
    const userById = new Map((profiles.data || []).map((row) => [row.id, row]));
    const businessById = new Map((businesses.data || []).map((row) => [row.id, row]));
    setWorkspace({
      businesses: (businesses.data || []).map((row) => ({ ...row, owner: userById.get(row.owner_id) })),
      users: profiles.data || [],
      documents: (documents.data || []).map((row) => ({ ...row, business: businessById.get(row.business_id) })),
      tickets: (tickets.data || []).map((row) => ({ ...row, user: userById.get(row.user_id) })),
      subscriptions: (subscriptions.data || []).map((row) => ({ ...row, business: businessById.get(row.business_id) })),
      requests: (requests.data || []).map((row) => ({ ...row, driver: userById.get(row.driver_id) })),
    });
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!authenticated || !isSupabaseConfigured) {
      setAuthorized(false);
      setChecking(false);
      return;
    }
    let active = true;
    setChecking(true);
    load().catch((err) => { if (active) setError(err?.message || 'بارگذاری پنل مدیریت ناموفق بود.'); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [authenticated, loading, load]);

  const runAction = async (id, action, successMessage) => {
    if (!authorized || busyId) return;
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      await action();
      await load();
      setNotice(successMessage);
    } catch (err) {
      setError(err?.message || 'عملیات انجام نشد. دسترسی و اتصال را بررسی کنید.');
    } finally {
      setBusyId('');
    }
  };

  const reviewBusiness = (business, approve) => runAction(business.id, async () => {
    const { error: updateError } = await supabase.from('businesses').update({
      verification_status: approve ? 'verified' : 'rejected',
      is_active: approve,
      verified_at: approve ? new Date().toISOString() : null,
      rejection_reason: approve ? null : 'اطلاعات یا مدارک نیازمند اصلاح است.',
    }).eq('id', business.id);
    if (updateError) throw updateError;
  }, approve ? 'کسب‌وکار تأیید شد.' : 'کسب‌وکار رد شد.');

  const reviewDocument = (document, approve) => runAction(document.id, async () => {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) throw new Error('نشست مدیر معتبر نیست.');
    const { error: updateError } = await supabase.from('business_documents').update({
      status: approve ? 'approved' : 'rejected',
      reviewer_note: approve ? null : 'مدرک نیازمند اصلاح است.',
      reviewed_by: userData.user.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', document.id);
    if (updateError) throw updateError;
  }, approve ? 'مدرک تأیید شد.' : 'مدرک رد شد.');

  const replyToTicket = (ticket) => runAction(ticket.id, async () => {
    const reply = String(replyDrafts[ticket.id] || '').trim();
    if (!reply) throw new Error('متن پاسخ را وارد کنید.');
    if (reply.length > 5000) throw new Error('پاسخ نباید بیشتر از ۵۰۰۰ نویسه باشد.');
    const { error: updateError } = await supabase.from('support_tickets').update({
      admin_reply: reply,
      replied_at: new Date().toISOString(),
      status: 'in_progress',
    }).eq('id', ticket.id);
    if (updateError) throw updateError;
    setReplyDrafts((old) => ({ ...old, [ticket.id]: '' }));
  }, 'پاسخ برای کاربر ثبت شد.');

  const updateTicket = (ticket, status) => runAction(ticket.id, async () => {
    const { error: updateError } = await supabase.from('support_tickets').update({ status }).eq('id', ticket.id);
    if (updateError) throw updateError;
  }, 'وضعیت درخواست پشتیبانی تغییر کرد.');

  if (loading || checking) return <div className="wrap" style={{ padding: '60px 0' }}>در حال بررسی دسترسی مدیر…</div>;
  if (!authenticated) return <div className="wrap" style={{ padding: '60px 0' }}><div className="empty-panel"><h2>ورود مدیر</h2><p>برای مشاهده پنل مدیریت ابتدا وارد حساب شوید.</p><a className="btn btn-o" href="#/login">ورود</a></div></div>;
  if (!isSupabaseConfigured) return <div className="wrap"><div className="empty">اتصال پایگاه داده تنظیم نشده است.</div></div>;
  if (!authorized) return <div className="wrap" style={{ padding: '60px 0' }}><div className="empty-panel"><h2>دسترسی محدود است</h2><p>این حساب مجوز مدیریت سامانه را ندارد.</p><a className="btn btn-ghost" href="#/">بازگشت به سایت</a></div></div>;

  const data = workspace || { businesses: [], documents: [], tickets: [], subscriptions: [], users: [], requests: [] };
  const counts = [
    ['کسب‌وکارهای در انتظار', data.businesses.filter((x) => x.verification_status === 'pending').length],
    ['مدارک در انتظار', data.documents.filter((x) => x.status === 'pending').length],
    ['تیکت‌های باز', data.tickets.filter((x) => x.status !== 'closed').length],
    ['کاربران ثبت‌شده', data.users.length],
  ];

  return <div className="wrap admin-wrap">
    <div className="dashboard-visual"><SectionVisual type="workshop" /></div>
    <div className="admin-heading"><div><h1 className="page-title">پنل <em>مدیریت سامانه</em></h1><p className="page-sub">مدیریت کسب‌وکارها، مدارک، پشتیبانی و کاربران با کنترل دسترسی سمت سرور.</p></div><button className="btn btn-ghost" type="button" disabled={Boolean(busyId)} onClick={() => runAction('refresh', async () => {}, 'اطلاعات به‌روزرسانی شد.')}>به‌روزرسانی</button></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="note" role="status">{notice}</p>}
    <div className="admin-stats">{counts.map(([label, value]) => <div className="admin-stat" key={label}><b>{value.toLocaleString('fa-IR')}</b><span>{label}</span></div>)}</div>
    <div className="admin-tabs" role="tablist">{sections.map(([key, label]) => <button type="button" key={key} className={section === key ? 'active' : ''} onClick={() => setSection(key)}>{label}</button>)}</div>

    {section === 'businesses' && <section className="admin-list">{data.businesses.length ? data.businesses.map((item) => <article className="panel" key={item.id}>
      <div className="admin-item-head"><h2>{item.name}</h2><span className={item.verification_status === 'verified' ? 'tag' : 'tag wait'}>{statusLabels[item.verification_status] || item.verification_status}</span></div>
      <p>{roleLabels[item.business_type] || item.business_type} · {item.city} · {item.phone || 'شماره ثبت نشده'}</p>
      <p className="tiny-note">مالک: {item.owner?.full_name || 'بدون نام'} · {item.owner?.phone || '—'} · ثبت: {dateLabel(item.created_at)}</p>
      {item.verification_status === 'pending' && <div className="admin-actions"><button className="btn btn-o" disabled={Boolean(busyId)} onClick={() => reviewBusiness(item, true)}>تأیید کسب‌وکار</button><button className="btn btn-ghost" disabled={Boolean(busyId)} onClick={() => reviewBusiness(item, false)}>رد درخواست</button></div>}
    </article>) : <div className="empty">کسب‌وکاری ثبت نشده است.</div>}</section>}

    {section === 'documents' && <section className="admin-list">{data.documents.length ? data.documents.map((item) => <article className="panel" key={item.id}>
      <div className="admin-item-head"><h2>{item.document_type}</h2><span className={item.status === 'approved' ? 'tag' : 'tag wait'}>{statusLabels[item.status] || item.status}</span></div>
      <p>{item.business?.name || 'کسب‌وکار نامشخص'} · {item.business?.city || '—'}</p>
      <p className="tiny-note">ثبت: {dateLabel(item.created_at)}{item.reviewer_note ? ' · یادداشت: ' + item.reviewer_note : ''}</p>
      <p className="tiny-note">نمایش فایل غیرفعال است: در پروژه آزمایشی هنوز فضای ذخیره‌سازی مدارک پیکربندی نشده است.</p>
      {item.status === 'pending' && <div className="admin-actions"><button className="btn btn-o" disabled={Boolean(busyId)} onClick={() => reviewDocument(item, true)}>تأیید مدرک</button><button className="btn btn-ghost" disabled={Boolean(busyId)} onClick={() => reviewDocument(item, false)}>رد مدرک</button></div>}
    </article>) : <div className="empty">مدرکی برای بررسی وجود ندارد.</div>}</section>}

    {section === 'support' && <section className="admin-list">{data.tickets.length ? data.tickets.map((item) => <article className="panel" key={item.id}>
      <div className="admin-item-head"><h2>{item.category}</h2><span className={item.status === 'closed' ? 'tag' : 'tag wait'}>{statusLabels[item.status] || item.status}</span></div>
      <p>{item.message}</p><p className="tiny-note">کاربر: {item.user?.full_name || 'بدون نام'} · {item.user?.phone || '—'} · {dateLabel(item.created_at)}</p>
      {item.admin_reply && <div className="admin-reply"><b>آخرین پاسخ ثبت‌شده</b><p>{item.admin_reply}</p><span>{dateLabel(item.replied_at)}</span></div>}
      {item.status !== 'closed' && <>
        <label htmlFor={'ticket-reply-' + item.id}>پاسخ به کاربر</label>
        <textarea id={'ticket-reply-' + item.id} value={replyDrafts[item.id] || ''} maxLength={5000} onChange={(event) => setReplyDrafts((old) => ({ ...old, [item.id]: event.target.value }))} placeholder="پاسخ روشن و محترمانه برای کاربر بنویسید…" />
        <div className="admin-actions"><button className="btn btn-o" disabled={Boolean(busyId) || !(replyDrafts[item.id] || '').trim()} onClick={() => replyToTicket(item)}>ارسال پاسخ</button></div>
        <div className="admin-actions"><button className="btn btn-o" disabled={Boolean(busyId)} onClick={() => updateTicket(item, 'in_progress')}>شروع بررسی</button><button className="btn btn-ghost" disabled={Boolean(busyId)} onClick={() => updateTicket(item, 'closed')}>بستن تیکت</button></div>
      </>}
      {item.status === 'in_progress' && <div className="admin-actions"><button className="btn btn-ghost" disabled={Boolean(busyId)} onClick={() => updateTicket(item, 'open')}>بازگشت به صف</button></div>}
    </article>) : <div className="empty">درخواست پشتیبانی وجود ندارد.</div>}</section>}

    {section === 'subscriptions' && <section className="admin-list">{data.subscriptions.length ? data.subscriptions.map((item) => <article className="panel" key={item.id}>
      <div className="admin-item-head"><h2>{item.business?.name || 'کسب‌وکار' } · {item.plan_code}</h2><span className="tag wait">{statusLabels[item.status] || item.status}</span></div>
      <p>{toman(Number(item.amount))} {item.currency} · شروع: {dateLabel(item.starts_at)} · پایان: {dateLabel(item.ends_at)}</p>
    </article>) : <div className="empty">اشتراکی ثبت نشده است.</div>}</section>}

    {section === 'users' && <section className="admin-list">{data.users.length ? data.users.map((item) => <article className="panel" key={item.id}>
      <div className="admin-item-head"><h2>{item.full_name || 'کاربر بدون نام'}</h2><span className="tag">{roleLabels[item.account_type] || item.account_type}</span></div><p>{item.phone || 'شماره ثبت نشده'} · {item.city || 'شهر ثبت نشده'}</p><p className="tiny-note">ثبت‌نام: {dateLabel(item.created_at)}</p>
    </article>) : <div className="empty">کاربری ثبت نشده است.</div>}</section>}

    {section === 'requests' && <section className="admin-list">{data.requests.length ? data.requests.map((item) => <article className="panel" key={item.id}>
      <div className="admin-item-head"><h2>{item.vehicle_label}</h2><span className="tag wait">{statusLabels[item.status] || item.status}</span></div><p>{item.city} · {item.driver?.full_name || item.driver?.phone || 'راننده'} · {dateLabel(item.created_at)}</p><p>{item.description}</p>
    </article>) : <div className="empty">درخواستی ثبت نشده است.</div>}</section>}
  </div>;
}
