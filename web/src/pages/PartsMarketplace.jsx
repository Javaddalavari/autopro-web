import { useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

const money = (value) => Number(value || 0).toLocaleString('fa-IR');
const currencyLabel = (currency) => currency === 'IRR' ? 'ریال' : 'تومان';

const partCategories = [
  'موتور و متعلقات', 'گیربکس و کلاچ', 'سیستم ترمز', 'جلوبندی و تعلیق',
  'برق و الکترونیک', 'باتری و دینام', 'فیلتر روغن، هوا و کابین', 'سیستم خنک‌کننده',
  'سوخت‌رسانی و انژکتور', 'بدنه و چراغ‌ها', 'لاستیک و رینگ', 'روغن و روانکارها',
  'اگزوز و کاتالیزور', 'تسمه و زنجیر', 'سنسورها و ECU', 'لوازم مصرفی و سرویس'
];

export default function PartsMarketplace() {
  const { authenticated, loading: sessionLoading } = useSession();
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [order, setOrder] = useState(null);
  const [shipping, setShipping] = useState({ recipient_name: '', recipient_phone: '', shipping_city: 'تهران', shipping_address: '', postal_code: '', buyer_note: '' });

  useEffect(() => {
    let active = true;
    if (!isSupabaseConfigured) {
      setError('اتصال پایگاه داده تنظیم نشده است؛ بازار قطعات فقط با داده واقعی فعال می‌شود.');
      setLoading(false);
      return undefined;
    }
    supabase.from('listings')
      .select('id,business_id,title,description,price,currency,stock_quantity,part_number,authenticity_guaranteed,businesses!inner(name,city,verification_status,is_active)')
      .eq('listing_type', 'product')
      .eq('is_active', true)
      .eq('businesses.verification_status', 'verified')
      .eq('businesses.is_active', true)
      .gt('stock_quantity', 0)
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) setError(queryError.message || 'دریافت قطعات ناموفق بود.');
        else setProducts(data || []);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const sellerIds = [...new Set(cart.map((item) => item.business_id))];
  const cartTotal = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), [cart]);
  const cartCurrency = cart[0]?.currency || 'IRT';

  const addToCart = (product) => {
    setError('');
    setNotice('');
    if (cart.length && (cart[0].business_id !== product.business_id || cart[0].currency !== product.currency)) {
      setError('هر سفارش باید از یک فروشنده و با یک واحد پولی باشد. سبد را ثبت کنید یا خالی کنید و سپس فروشنده دیگری انتخاب کنید.');
      return;
    }
    setCart((old) => {
      const found = old.find((item) => item.id === product.id);
      if (found) return old.map((item) => item.id === product.id
        ? { ...item, quantity: Math.min(item.quantity + 1, Number(product.stock_quantity)) }
        : item);
      return [...old, { ...product, quantity: 1 }];
    });
  };

  const setQuantity = (id, value) => {
    const product = products.find((item) => item.id === id);
    const quantity = Math.max(1, Math.min(Number(value) || 1, Number(product?.stock_quantity || 1)));
    setCart((old) => old.map((item) => item.id === id ? { ...item, quantity } : item));
  };

  const submitOrder = async (event) => {
    event.preventDefault();
    if (!authenticated) {
      setError('برای ثبت سفارش ابتدا وارد حساب راننده شوید.');
      return;
    }
    if (!cart.length || sellerIds.length !== 1) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('create-product-order', {
        body: {
          items: cart.map((item) => ({ listing_id: item.id, quantity: item.quantity })),
          ...shipping,
        },
      });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(data.error);
      setOrder(data?.order || null);
      setCart([]);
      setNotice('سفارش و فاکتور با موفقیت ایجاد شد. موجودی برای مدت محدود رزرو شده است؛ پرداخت آنلاین هنوز در این نسخه فعال نیست.');
    } catch (err) {
      setError(err?.message || 'ثبت سفارش انجام نشد. موجودی و اطلاعات ارسال را بررسی کنید.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap">
      <h1 className="page-title">بازار <em>قطعات خودرو</em></h1>
      <p className="page-sub">قطعات را از فروشگاه‌های تأییدشده انتخاب کنید. قیمت و موجودی نهایی هنگام ثبت سفارش در سرور کنترل می‌شود.</p>
      <div className="parts-intro"><SectionVisual type="parts" /><div><h2>دسته‌بندی قطعات یدکی خودرو</h2><p>از قطعات موتوری تا بدنه، برق و لوازم مصرفی؛ دسته موردنظر خود را پیدا کنید.</p></div></div>
      <div className="parts-category-grid">{partCategories.map((name) => <div className="parts-category" key={name}><span className="parts-category-mark">⚙</span>{name}</div>)}</div>
      {!isSupabaseConfigured && <div className="empty">برای استفاده از بازار قطعات، اتصال امن Supabase باید تنظیم شود.</div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <div className="note" role="status">{notice}</div>}
      {order && (
        <div className="panel" style={{ marginBottom: 20 }}>
          <h2>سفارش <em>ثبت شد</em></h2>
          <p>کد سفارش: <b dir="ltr">{order.order_id}</b></p>
          <p>مبلغ: {money(order.total)} {currencyLabel(order.currency)}</p>
          <p className="tiny-note">وضعیت: در انتظار پرداخت — پرداخت اینترنتی هنوز فعال نشده است.</p>
        </div>
      )}

      <section style={{ paddingTop: 10 }}>
        <div className="sec-head"><h2>قطعات <em>موجود</em></h2><span className="muted-note">{products.length.toLocaleString('fa-IR')} کالا</span></div>
        {loading ? <div className="empty">در حال دریافت فهرست قطعات…</div> : products.length === 0 ? (
          <div className="empty">در حال حاضر قطعه فعال و موجودی در فروشگاه‌های تأییدشده ثبت نشده است.</div>
        ) : (
          <div className="cards">
            {products.map((product) => (
              <article className="card" key={product.id}>
                <span className="type">{product.businesses?.name || 'فروشگاه قطعات'}</span>
                <h3>{product.title}</h3>
                <p className="spec">{product.businesses?.city || ''}{product.part_number ? ' · کد فنی: ' + product.part_number : ''}</p>
                {product.description && <p style={{ marginTop: 8, fontSize: 13 }}>{product.description}</p>}
                {product.authenticity_guaranteed && <p className="tiny-note">✓ اصالت کالا توسط فروشنده تضمین شده است.</p>}
                <div className="meta"><span>موجودی: {money(product.stock_quantity)}</span><span className="price"><b>{money(product.price)} {currencyLabel(product.currency)}</b></span></div>
                <button className="submit" type="button" onClick={() => addToCart(product)}>افزودن به سبد</button>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="panel">
          <div className="sec-head"><h2>سبد <em>خرید</em></h2><span className="muted-note">{cart.length.toLocaleString('fa-IR')} قلم</span></div>
          {cart.length === 0 ? <p className="muted-note">هنوز کالایی به سبد اضافه نشده است.</p> : (
            <>
              {cart.map((item) => (
                <div className="row" key={item.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                  <div><b>{item.title}</b><div className="tiny-note">{money(item.price)} {currencyLabel(item.currency)}</div></div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input aria-label={'تعداد ' + item.title} type="number" min="1" max={item.stock_quantity} value={item.quantity} onChange={(e) => setQuantity(item.id, e.target.value)} style={{ width: 76 }} />
                    <button className="btn btn-ghost" type="button" onClick={() => setCart((old) => old.filter((row) => row.id !== item.id))}>حذف</button>
                  </div>
                </div>
              ))}
              <p style={{ marginTop: 14 }}><b>جمع کالاها: {money(cartTotal)} {currencyLabel(cartCurrency)}</b></p>
              <p className="tiny-note">هر سفارش فقط از یک فروشنده و یک واحد پولی پذیرفته می‌شود.</p>
              {!authenticated && !sessionLoading && <p className="note">برای ثبت نهایی سفارش باید وارد حساب شوید. <a href="#/login">ورود به حساب</a></p>}
              <form onSubmit={submitOrder} style={{ marginTop: 18 }}>
                <h3 style={{ marginBottom: 12 }}>اطلاعات تحویل سفارش</h3>
                <div className="two">
                  <div><label>نام تحویل‌گیرنده</label><input required minLength="2" maxLength="160" value={shipping.recipient_name} onChange={(e) => setShipping((s) => ({ ...s, recipient_name: e.target.value }))} /></div>
                  <div><label>شماره تماس</label><input required minLength="8" maxLength="32" value={shipping.recipient_phone} onChange={(e) => setShipping((s) => ({ ...s, recipient_phone: e.target.value }))} /></div>
                </div>
                <label>شهر</label><input required minLength="2" maxLength="120" value={shipping.shipping_city} onChange={(e) => setShipping((s) => ({ ...s, shipping_city: e.target.value }))} />
                <label>نشانی کامل</label><textarea required minLength="8" maxLength="1000" value={shipping.shipping_address} onChange={(e) => setShipping((s) => ({ ...s, shipping_address: e.target.value }))} />
                <label>کد پستی (اختیاری)</label><input maxLength="20" value={shipping.postal_code} onChange={(e) => setShipping((s) => ({ ...s, postal_code: e.target.value }))} />
                <label>توضیح برای فروشنده (اختیاری)</label><textarea maxLength="500" value={shipping.buyer_note} onChange={(e) => setShipping((s) => ({ ...s, buyer_note: e.target.value }))} />
                <button className="submit" type="submit" disabled={busy || !authenticated || sessionLoading}>{busy ? 'در حال ثبت سفارش…' : 'ثبت سفارش و رزرو موجودی'}</button>
                <p className="tiny-note">با ثبت سفارش، موجودی به‌صورت موقت رزرو می‌شود. این دکمه پرداخت انجام نمی‌دهد.</p>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
