import { useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { useSession } from '../lib/useSession.js';
import { SectionVisual } from '../components/SectionVisual.jsx';

const money = (value) => Number(value || 0).toLocaleString('fa-IR');
const currencyLabel = (currency) => currency === 'IRR' ? 'ریال' : 'تومان';
const fallbackPartImage = 'https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=900&q=80';

function PartCategoryImage({ category, alt, className = '' }) {
  return (
    <img
      className={className}
      src={category.image}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={(event) => {
        event.currentTarget.onerror = null;
        event.currentTarget.src = fallbackPartImage;
      }}
    />
  );
}

const partCategories = [
  { slug: 'engine', name: 'موتور و متعلقات', keywords: ['موتور', 'پیستون', 'سیلندر', 'سوپاپ'], image: 'https://sfvauto.s3-us-west-1.amazonaws.com/sfv/category/223_engines-and-engine-parts-iaSFcP7ORa.png' },
  { slug: 'gearbox', name: 'گیربکس و کلاچ', keywords: ['گیربکس', 'کلاچ', 'صفحه کلاچ', 'دنده', 'پلوس'], image: 'https://media.euautoteile.de/360_photos/14356779/preview.jpg' },
  { slug: 'brakes', name: 'سیستم ترمز', keywords: ['ترمز', 'لنت', 'دیسک ترمز', 'کالیپر', 'بوستر ترمز', 'پمپ ترمز'], image: 'https://idealautoimportsgy.com/assets/Brake_system_components_81af3df2-C12Q7wiH.png' },
  { slug: 'suspension', name: 'جلوبندی و تعلیق', keywords: ['جلوبندی', 'کمک فنر', 'سیبک', 'طبق'], image: 'https://modernautoparts.co.za/cdn/shop/collections/b9afba60fb527c38167cae9386b9beab_da23fa4e-5534-46a6-9581-aa6aa0364d05_600x600_crop_center.jpg?v=1751901139' },
  { slug: 'electrical', name: 'برق و الکترونیک', keywords: ['برق', 'سیم کشی', 'چراغ', 'رله', 'فیوز'], image: 'https://ironvaultindustries.com/cdn/shop/collections/Electrical_6d7e76d4-7bab-4a92-8b6a-cf77b1715935.png?v=1779149483' },
  { slug: 'battery', name: 'باتری و دینام', keywords: ['باتری', 'دینام', 'استارت'], image: 'https://www.uazparts.com/cdn/shop/collections/electrical-instruments-2674084_1200x1200.png?v=1751533742' },
  { slug: 'filters', name: 'فیلتر روغن، هوا و کابین', keywords: ['فیلتر روغن', 'فیلتر هوا', 'فیلتر کابین', 'فیلتر سوخت', 'هوزینگ فیلتر'], image: 'https://cdn.autodoc.de/thumb?id=23880591&lng=en&m=0&n=0&rev=94077936' },
  { slug: 'cooling', name: 'سیستم خنک‌کننده', keywords: ['رادیاتور', 'واترپمپ', 'خنک', 'ترموستات'], image: 'https://kabliautoparts.com/cdn/shop/collections/Cooling_System.png?v=1762516126' },
  { slug: 'fuel', name: 'سوخت‌رسانی و انژکتور', keywords: ['سوخت', 'انژکتور', 'پمپ بنزین', 'سوزن'], image: 'https://www.hyundaispares.co.za/images/heroes/hero-fuel-system.webp' },
  { slug: 'body', name: 'بدنه و چراغ‌ها', keywords: ['بدنه', 'سپر', 'گلگیر', 'چراغ', 'آینه'], image: 'https://maracars.cl/cdn/shop/collections/CATEGORIA_CARROCERIAS.png?v=1774587176' },
  { slug: 'tires', name: 'لاستیک و رینگ', keywords: ['لاستیک', 'رینگ', 'تایر'], image: 'https://images.pexels.com/photos/12862492/pexels-photo-12862492.jpeg?cs=srgb&dl=pexels-juan-montes-92812630-12862492.jpg&fm=jpg' },
  { slug: 'lubricants', name: 'روغن و روانکارها', keywords: ['روغن موتور', 'روغن گیربکس', 'واسکازین', 'گریس', 'روغن ترمز'], image: 'https://homeandcleaning.co.uk/cdn/shop/files/AA10W-403x1L_126mmx68mm_Jul2025YELLOWblackbottle.jpg?v=1767620257&width=3334' },
  { slug: 'exhaust', name: 'اگزوز و کاتالیزور', keywords: ['اگزوز', 'کاتالیزور', 'منبع'], image: 'https://i.ebayimg.com/images/g/HtIAAeSwBf9pvk5c/s-l1200.webp' },
  { slug: 'belts', name: 'تسمه و زنجیر', keywords: ['تسمه', 'زنجیر', 'تایم'], image: 'https://cdn.euautoteile.de/uploads/custom-catalog/eu/categories/500x500/10116.png' },
  { slug: 'sensors', name: 'سنسورها و ECU', keywords: ['سنسور', 'ecu', 'کامپیوتر', 'ماژول'], image: 'https://usaautopartsexport.com/parts/sistema-electrico.png' },
  { slug: 'service', name: 'لوازم مصرفی و سرویس', keywords: ['مصرفی', 'شمع', 'وایر', 'سرویس'], image: 'https://cdn.pixabay.com/photo/2017/09/30/03/40/spark-plug-2801172_1280.jpg' },
];

const categoryDetails = {
 engine: { intro: 'قطعات اصلی تولید نیرو و عملکرد موتور؛ از اجزای داخلی تا متعلقات و آب‌بندی.', items: ['پیستون و رینگ','سرسیلندر و واشر','سوپاپ و میل‌سوپاپ','اویل‌پمپ','دسته‌موتور'] },
 gearbox: { intro: 'قطعات انتقال قدرت برای گیربکس دستی و اتوماتیک و مجموعه کلاچ.', items: ['دیسک و صفحه کلاچ','بلبرینگ کلاچ','دنده و ماهک','کیت تعمیر گیربکس','پلوس'] },
 brakes: { intro: 'قطعات سیستم ترمز برای کنترل و توقف ایمن خودرو.', items: ['لنت جلو و عقب','دیسک ترمز','کالیپر و سیلندر','پمپ ترمز','بوستر ترمز'] },
 suspension: { intro: 'اجزای فرمان‌پذیری، تعلیق و اتصال چرخ‌ها به بدنه خودرو.', items: ['کمک‌فنر','طبق و بوش','سیبک و قرقری','میل موج‌گیر','توپی چرخ'] },
 electrical: { intro: 'قطعات الکتریکی و الکترونیکی برای روشنایی، سیم‌کشی و مدارهای خودرو.', items: ['دسته‌سیم','چراغ جلو و عقب','فیوز و رله','کلید و سوئیچ','موتور برف‌پاک‌کن'] },
 battery: { intro: 'قطعات تأمین و شارژ انرژی الکتریکی خودرو.', items: ['باتری','دینام','استارت','آفتامات','کابل و بست باتری'] },
 filters: { intro: 'فیلترهای موردنیاز برای پاک‌سازی روغن، هوای ورودی موتور و هوای کابین.', items: ['فیلتر روغن','فیلتر هوا','فیلتر کابین','فیلتر سوخت','هوزینگ فیلتر'] },
 cooling: { intro: 'قطعات کنترل دمای موتور و گردش مایع خنک‌کننده.', items: ['رادیاتور','واترپمپ','ترموستات','فن و موتور فن','منبع انبساط'] },
 fuel: { intro: 'قطعات رساندن و پاشش دقیق سوخت در موتور.', items: ['پمپ بنزین','انژکتور','ریل سوخت','صافی بنزین','دریچه گاز'] },
 body: { intro: 'قطعات بدنه، روشنایی و اجزای ظاهری و محافظتی خودرو.', items: ['سپر','گلگیر','آینه جانبی','چراغ جلو','جلوپنجره'] },
 tires: { intro: 'لاستیک و رینگ متناسب با مشخصات فنی و اندازه استاندارد خودرو.', items: ['لاستیک','رینگ فولادی','رینگ آلومینیومی','والو','مهره چرخ'] },
 lubricants: { intro: 'روغن‌ها و روانکارهای موردنیاز موتور، گیربکس و بخش‌های متحرک.', items: ['روغن موتور','روغن گیربکس','واسکازین','گریس','روغن ترمز'] },
 exhaust: { intro: 'قطعات هدایت و کاهش آلایندگی گازهای خروجی موتور.', items: ['منیفولد دود','لوله اگزوز','کاتالیزور','منبع اگزوز','واشر و بست اگزوز'] },
 belts: { intro: 'تسمه‌ها و زنجیرهای انتقال حرکت در مجموعه‌های مختلف خودرو.', items: ['تسمه تایم','تسمه دینام','تسمه کولر','هرزگرد','سفت‌کن تسمه'] },
 sensors: { intro: 'حسگرها و واحدهای کنترل الکترونیکی برای پایش و مدیریت عملکرد خودرو.', items: ['ECU','سنسور اکسیژن','سنسور دور موتور','سنسور دما','سنسور فشار'] },
 service: { intro: 'لوازم مصرفی و قطعات دوره‌ای موردنیاز برای سرویس و نگهداری خودرو.', items: ['شمع موتور','وایر شمع','تیغه برف‌پاک‌کن','لامپ','ضدیخ'] }
};

async function functionErrorMessage(error) {
  if (error?.context && typeof error.context.json === 'function') {
    try {
      const payload = await error.context.json();
      if (payload?.error) return payload.error;
    } catch {
      // Use the generic SDK message below.
    }
  }
  return error?.message || 'ارتباط با سرویس سرور ناموفق بود.';
}

export default function PartsMarketplace() {
  const { authenticated, loading: sessionLoading } = useSession();
  const [products, setProducts] = useState([]);
  const [activeCategorySlug, setActiveCategorySlug] = useState(() => { const p = window.location.hash.replace(/^#/, '').split('/'); return p[2] === 'category' ? (p[3] || '') : ''; });
  const [activeProductId, setActiveProductId] = useState(() => { const p = window.location.hash.replace(/^#/, '').split('/'); return p[2] === 'product' ? decodeURIComponent(p[3] || '') : ''; });
  const [selectedSubpart, setSelectedSubpart] = useState('');
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [order, setOrder] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [shipping, setShipping] = useState({ recipient_name: '', recipient_phone: '', shipping_city: 'تهران', shipping_address: '', postal_code: '', buyer_note: '' });

  useEffect(() => {
    const syncCategory = () => {
      const p = window.location.hash.replace(/^#/, '').split('/');
      setActiveCategorySlug(p[2] === 'category' ? (p[3] || '') : '');
      setActiveProductId(p[2] === 'product' ? decodeURIComponent(p[3] || '') : '');
      setSelectedSubpart('');
    };
    window.addEventListener('hashchange', syncCategory);
    return () => window.removeEventListener('hashchange', syncCategory);
  }, []);

  const activeCategory = partCategories.find((category) => category.slug === activeCategorySlug) || null;
  const activeProduct = products.find((product) => String(product.id) === activeProductId) || null;
  const categoryProducts = activeCategory
    ? products.filter((product) => activeCategory.keywords.some((word) => (product.title + ' ' + (product.description || '') + ' ' + (product.part_number || '')).toLowerCase().includes(word.toLowerCase())))
    : products;
  const visibleProducts = selectedSubpart
    ? categoryProducts.filter((product) => {
        const searchable = (product.title + ' ' + (product.description || '') + ' ' + (product.part_number || '')).toLowerCase();
        const terms = selectedSubpart.split(/[،\s]+/).filter((term) => term.length > 1 && term !== 'و');
        return terms.some((term) => searchable.includes(term.toLowerCase()));
      })
    : categoryProducts;
  const productImage = (product) => {
    const text = (product.title + ' ' + (product.description || '')).toLowerCase();
    return (partCategories.find((category) => category.keywords.some((word) => text.includes(word.toLowerCase()))) || partCategories[0]).image;
  };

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
    setInvoice(null);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('create-product-order', {
        body: {
          items: cart.map((item) => ({ listing_id: item.id, quantity: item.quantity })),
          ...shipping,
        },
      });
      if (invokeError) throw new Error(await functionErrorMessage(invokeError));
      if (data?.error) throw new Error(data.error);
      if (!data?.order?.order_id) throw new Error('شناسه سفارش از سرور دریافت نشد.');
      setOrder(data.order);
      setCart([]);
      try {
        const { data: invoiceData, error: invoiceError } = await supabase.functions.invoke('create-product-order-invoice', {
          body: { order_id: data.order.order_id },
        });
        if (invoiceError) throw new Error(await functionErrorMessage(invoiceError));
        if (invoiceData?.error || !invoiceData?.invoice?.id) {
          throw new Error(invoiceData?.error || 'فاکتور از سرور دریافت نشد.');
        }
        setInvoice(invoiceData.invoice);
        setNotice('سفارش و فاکتور ثبت شد. موجودی برای مدت محدود رزرو شده است؛ برای پرداخت آنلاین، دکمه زیر را بزنید.');
      } catch (invoiceError) {
        setError('سفارش ثبت شد، اما ساخت فاکتور کامل نشد. می‌توانید دریافت فاکتور را دوباره امتحان کنید. ' + (invoiceError?.message || ''));
      }
    } catch (err) {
      setError(err?.message || 'ثبت سفارش انجام نشد. موجودی و اطلاعات ارسال را بررسی کنید.');
    } finally {
      setBusy(false);
    }
  };

  const retryInvoice = async () => {
    if (!order?.order_id) return;
    setPaymentBusy(true);
    setError('');
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('create-product-order-invoice', {
        body: { order_id: order.order_id },
      });
      if (invokeError) throw new Error(await functionErrorMessage(invokeError));
      if (data?.error || !data?.invoice?.id) throw new Error(data?.error || 'فاکتور از سرور دریافت نشد.');
      setInvoice(data.invoice);
      setNotice('فاکتور آماده شد. اکنون می‌توانید پرداخت را انجام دهید.');
    } catch (err) {
      setError(err?.message || 'ساخت فاکتور ناموفق بود.');
    } finally {
      setPaymentBusy(false);
    }
  };

  const startPayment = async () => {
    if (!invoice?.id) return;
    setPaymentBusy(true);
    setError('');
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('zarinpal-create-payment', {
        body: { invoice_id: invoice.id },
      });
      if (invokeError) throw new Error(await functionErrorMessage(invokeError));
      if (data?.error) throw new Error(data.error);
      if (!data?.payment_url) throw new Error('نشانی درگاه پرداخت از سرور دریافت نشد.');
      window.location.assign(data.payment_url);
    } catch (err) {
      const messages = {
        payment_gateway_disabled: 'درگاه پرداخت هنوز در تنظیمات سرور فعال نشده است.',
        server_not_configured: 'تنظیمات سرور پرداخت کامل نیست.',
        authentication_required: 'برای پرداخت دوباره وارد حساب شوید.',
        invoice_not_found: 'فاکتور پیدا نشد.',
        invoice_not_payable: 'این فاکتور دیگر قابل پرداخت نیست.',
        product_order_reservation_expired: 'مهلت رزرو موجودی تمام شده است؛ سفارش جدید ثبت کنید.',
      };
      const code = err?.message || '';
      setError(messages[code] || ('شروع پرداخت انجام نشد: ' + code));
    } finally {
      setPaymentBusy(false);
    }
  };

  return (
    <div className="wrap">
      <h1 className="page-title">بازار <em>قطعات خودرو</em></h1>
      <p className="page-sub">قطعات را از فروشگاه‌های تأییدشده انتخاب کنید. قیمت و موجودی نهایی هنگام ثبت سفارش در سرور کنترل می‌شود.</p>
      <div className="parts-intro"><SectionVisual type="parts" /><div><h2>دسته‌بندی قطعات یدکی خودرو</h2><p>از قطعات موتوری تا بدنه، برق و لوازم مصرفی؛ دسته موردنظر خود را پیدا کنید.</p></div></div>
      <div className="parts-category-grid" hidden={Boolean(activeCategory || activeProductId)}>{partCategories.map((category) => <a className="parts-category" key={category.slug} href={'#/parts-marketplace/category/' + category.slug}><PartCategoryImage category={category} alt={category.name} className="parts-category-image" /><span>{category.name}</span><small>ورود به صفحه دسته ←</small></a>)}</div>
      {activeCategory && !activeProductId && <section className="parts-category-detail" aria-labelledby="parts-category-title"><div className="parts-category-detail-image"><PartCategoryImage category={activeCategory} alt={activeCategory.name} className="parts-category-detail-image-fill" /></div><div className="parts-category-detail-copy"><span className="muted-note">راهنمای دسته‌بندی قطعات</span><h2 id="parts-category-title">{activeCategory.name}</h2><p>{categoryDetails[activeCategory.slug]?.intro}</p><h3>قطعات این گروه</h3><div className="parts-subpart-list">{(categoryDetails[activeCategory.slug]?.items || []).map((item) => <button key={item} type="button" className={selectedSubpart === item ? 'btn btn-o' : 'btn btn-ghost'} aria-pressed={selectedSubpart === item} onClick={() => setSelectedSubpart((current) => current === item ? '' : item)}>{item}</button>)}</div>
      {selectedSubpart && <p className="tiny-note">فیلتر فعال: {selectedSubpart} — <button type="button" className="btn btn-ghost" onClick={() => setSelectedSubpart('')}>نمایش همه قطعات این دسته</button></p>}<a className="btn btn-ghost" href="#/parts-marketplace">← بازگشت به همه دسته‌ها</a></div></section>}
      {!isSupabaseConfigured && <div className="empty">برای استفاده از بازار قطعات، اتصال امن Supabase باید تنظیم شود.</div>}
      {error && <p className="form-error" role="alert">{error}</p>}
      {notice && <div className="note" role="status">{notice}</div>}
      {order && (
        <div className="panel" style={{ marginBottom: 20 }}>
          <h2>سفارش <em>ثبت شد</em></h2>
          <p>کد سفارش: <b dir="ltr">{order.order_id}</b></p>
          <p>مبلغ: {money(order.total)} {currencyLabel(order.currency)}</p>
          <p className="tiny-note">وضعیت: در انتظار پرداخت · موجودی تا پایان مهلت رزرو نگه داشته می‌شود.</p>
          {invoice?.id ? (
            <button className="submit" type="button" disabled={paymentBusy} onClick={startPayment}>
              {paymentBusy ? 'در حال اتصال به درگاه…' : 'پرداخت آنلاین با زرین‌پال'}
            </button>
          ) : (
            <button className="submit" type="button" disabled={paymentBusy} onClick={retryInvoice}>
              {paymentBusy ? 'در حال آماده‌سازی فاکتور…' : 'آماده‌سازی فاکتور پرداخت'}
            </button>
          )}
          <p className="tiny-note">پرداخت فقط پس از انتخاب دکمه بالا آغاز می‌شود. در صورت غیرفعال‌بودن درگاه، تنظیمات سمت سرور باید تکمیل شود.</p>
        </div>
      )}

      {activeProduct && <section className="parts-product-detail" aria-labelledby="parts-product-title">
        <a className="btn btn-ghost" href={activeCategory ? '#/parts-marketplace/category/' + activeCategory.slug : '#/parts-marketplace'}>← بازگشت به فهرست قطعات</a>
        <div className="parts-product-detail-grid">
          <PartCategoryImage category={productCategory(activeProduct)} alt={activeProduct.title} className="parts-product-detail-image" />
          <div className="parts-product-detail-copy">
            <span className="type">{activeProduct.businesses?.name || 'فروشگاه قطعات'}</span>
            <h2 id="parts-product-title">{activeProduct.title}</h2>
            <p>{activeProduct.description || 'اطلاعات تکمیلی این قطعه توسط فروشنده ثبت نشده است.'}</p>
            {activeProduct.part_number && <p>کد فنی: <b dir="ltr">{activeProduct.part_number}</b></p>}
            <p>شهر فروشنده: {activeProduct.businesses?.city || 'ثبت نشده'}</p>
            <p>موجودی: {money(activeProduct.stock_quantity)}</p>
            {activeProduct.authenticity_guaranteed && <p className="tiny-note">✓ اصالت کالا توسط فروشنده تضمین شده است.</p>}
            <h3 className="price">{money(activeProduct.price)} {currencyLabel(activeProduct.currency)}</h3>
            <button className="submit" type="button" onClick={() => addToCart(activeProduct)}>افزودن به سبد خرید</button>
          </div>
        </div>
      </section>}
      <section style={{ paddingTop: 10 }} hidden={Boolean(activeProductId)}>
        <div className="sec-head"><h2>{activeCategory ? <>قطعات <em>{selectedSubpart || activeCategory.name}</em></> : <>قطعات <em>موجود</em></>}</h2><span className="muted-note">{visibleProducts.length.toLocaleString('fa-IR')} کالا</span></div>
        {loading ? <div className="empty">در حال دریافت فهرست قطعات…</div> : visibleProducts.length === 0 ? (
          <div className="empty">{activeCategory ? 'در این دسته هنوز کالای فعال و موجود ثبت نشده است.' : 'در حال حاضر قطعه فعال و موجودی در فروشگاه‌های تأییدشده ثبت نشده است.'}</div>
        ) : (
          <div className="cards">
            {visibleProducts.map((product) => (
              <article className="card parts-product-card" key={product.id}>
                <a className="parts-product-open" href={'#/parts-marketplace/product/' + encodeURIComponent(product.id)} aria-label={'مشاهده جزئیات ' + product.title}><PartCategoryImage category={productCategory(product)} alt={product.title} className="parts-product-image" /></a>
                <span className="type">{product.businesses?.name || 'فروشگاه قطعات'}</span>
                <h3><a href={'#/parts-marketplace/product/' + encodeURIComponent(product.id)}>{product.title}</a></h3>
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
