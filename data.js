import iranLocations from './data/iran-locations.json';

export const provinces = iranLocations.provinces;
export const citiesByProvince = iranLocations.citiesByProvince;
export const cities = [...new Set(Object.values(citiesByProvince).flat())].sort((a, b) => a.localeCompare(b, 'fa'));

export const typeLabel = { shop: 'تعمیرگاه', mobile: 'تعمیرکار سیار', parts: 'فروشندهٔ قطعات', roadside: 'امداد خودرو' };
export const roleLabel = { driver: 'راننده', shop: 'تعمیرگاه', mobile: 'تعمیرکار سیار', parts: 'فروشندهٔ قطعات', roadside: 'امداد خودرو' };
export const cities = ['تهران', 'مشهد', 'اصفهان', 'شیراز', 'تبریز'];

export const cityCenters = {
  'تهران': { lat: 35.6892, lng: 51.3890 },
  'مشهد': { lat: 36.2970, lng: 59.6062 },
  'اصفهان': { lat: 32.6539, lng: 51.6660 },
  'شیراز': { lat: 29.5918, lng: 52.5837 },
  'تبریز': { lat: 38.0800, lng: 46.2919 },
};

// افست ثابت و قطعی برای هر کسب‌وکار، تا روی نقشه نزدیک مرکز شهر خودش اما پخش‌شده نشان داده شود.
const offset = (id) => ({ dLat: ((id * 37) % 21 - 10) / 220, dLng: ((id * 53) % 21 - 10) / 220 });

export const businesses = [
  { id: 1, name: 'تعمیرگاه مرکزی نوین', type: 'shop', city: 'تهران', cls: 'light', spec: 'موتور و گیربکس', addr: 'خیابان آزادی، نرسیده به میدان آزادی', hours: '۸ تا ۱۹', price: 450000, rating: 4.7, phone: '02112345678' },
  { id: 2, name: 'امداد خودرو آرمان', type: 'mobile', city: 'تهران', cls: 'light', spec: 'یدک‌کش، باتری، پنچرگیری', addr: 'سیار، سراسر تهران', hours: '۲۴ ساعته', price: 300000, rating: 4.5, phone: '09120000001' },
  { id: 3, name: 'لوازم یدکی پارس‌قطعه', type: 'parts', city: 'تهران', cls: 'light', spec: 'قطعات پژو و سمند', addr: 'جمهوری، کوچهٔ لوازم یدکی', hours: '۹ تا ۲۰', price: 1850000, rating: 4.3, phone: '02187654321' },
  { id: 4, name: 'تعمیرگاه سنگین راه‌آهن', type: 'shop', city: 'تهران', cls: 'heavy', spec: 'کامیون و اتوبوس', addr: 'جادهٔ ساوه، کیلومتر ۱۲', hours: '۷ تا ۱۸', price: 1200000, rating: 4.6, phone: '02155550000' },
  { id: 5, name: 'تعمیرگاه رضوی', type: 'shop', city: 'مشهد', cls: 'light', spec: 'برق و انژکتور', addr: 'بلوار وکیل‌آباد', hours: '۸ تا ۱۸', price: 380000, rating: 4.4, phone: '05133334444' },
  { id: 6, name: 'امداد سیار توس', type: 'mobile', city: 'مشهد', cls: 'heavy', spec: 'جرثقیل و یدک‌کش سنگین', addr: 'سیار، مشهد و حومه', hours: '۲۴ ساعته', price: 900000, rating: 4.2, phone: '09150000002' },
  { id: 7, name: 'قطعات نقش جهان', type: 'parts', city: 'اصفهان', cls: 'light', spec: 'قطعات خودروهای وارداتی', addr: 'خیابان چهارباغ بالا', hours: '۹ تا ۲۱', price: 2400000, rating: 4.8, phone: '03132221111' },
  { id: 8, name: 'تعمیرگاه زاینده‌رود', type: 'shop', city: 'اصفهان', cls: 'light', spec: 'جلوبندی و ترمز', addr: 'خیابان مصلی', hours: '۸ تا ۱۹', price: 420000, rating: 4.5, phone: '03136667777' },
  { id: 9, name: 'سیار باتری شیراز', type: 'mobile', city: 'شیراز', cls: 'light', spec: 'باتری و استارت', addr: 'سیار، شیراز', hours: '۸ تا ۲۴', price: 250000, rating: 4.6, phone: '09170000003' },
  { id: 10, name: 'تعمیرگاه تبریز موتور', type: 'shop', city: 'تبریز', cls: 'light', spec: 'موتور و تنظیم', addr: 'خیابان امام', hours: '۸ تا ۱۸', price: 400000, rating: 4.4, phone: '04135556666' },
];

// مختصات نمایشی هر کسب‌وکار برای نقشه؛ از مرکز شهر + افست قطعی ساخته می‌شود (دادهٔ آزمایشی، نه موقعیت واقعی).
export function latLngOf(b) {
  const center = cityCenters[b.city] || cityCenters['تهران'];
  const o = offset(b.id);
  return { latitude: center.lat + o.dLat, longitude: center.lng + o.dLng };
}

export const timeSlots = ['امروز', 'فردا صبح', 'فردا بعدازظهر', 'هر زمان'];

export const supportCategories = ['مشکل فنی اپ', 'گزارش تخلف کسب‌وکار', 'مشکل پرداخت یا اشتراک', 'سایر'];

export const subscriptionPlans = [
  { id: 'basic', name: 'پایهٔ ماهانه', price: 490000, perks: ['نمایش در نتایج جست‌وجو', 'دریافت درخواست نامحدود'] },
  { id: 'pro', name: 'حرفه‌ای ماهانه', price: 890000, perks: ['اولویت نمایش در نتایج', 'نشان تأیید ویژه', 'آمار بازدید کسب‌وکار'] },
];

export function sampleNotifications() {
  return [
    { id: 1, title: 'پیشنهاد قیمت جدید', body: 'یک تعمیرگاه برای درخواست شما پیشنهاد قیمت ثبت کرد.', read: false },
    { id: 2, title: 'یادآوری سرویس دوره‌ای', body: 'خودروی پژو ۲۰۶ شما به سرویس دوره‌ای نزدیک شده است.', read: false },
    { id: 3, title: 'خوش‌آمدید به همراه مکانیک', body: 'حساب شما با موفقیت ساخته شد.', read: true },
  ];
}
