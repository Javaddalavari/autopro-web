import React from 'react';

const scenes = {
  workshop: {
    title: 'تعمیرگاه',
    body: 'تعمیر تخصصی و سرویس دوره‌ای',
    image: 'https://images.unsplash.com/photo-1727893119356-1702fe921cf9?auto=format&fit=crop&w=1100&q=85',
    alt: 'تعمیرکار در حال بررسی موتور خودرو در تعمیرگاه حرفه‌ای',
  },
  mobile: {
    title: 'تعمیرکار سیار',
    body: 'اعزام متخصص برای خدمات در محل',
    image: 'https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=1100&q=85',
    alt: 'خودروی خدمات سیار تعمیر و تعویض لاستیک',
  },
  parts: {
    title: 'فروش قطعات',
    body: 'دسترسی به قطعات و لوازم یدکی',
    image: 'https://www.inhong.tw/archive/product/group/p1.jpg',
    alt: 'مجموعه‌ای از قطعات و چراغ‌های خودرو در فروشگاه قطعات',
  },
  roadside: {
    title: 'امداد خودرو',
    body: 'کمک‌رسانی و حمل خودرو',
    image: 'https://www.ak-kurier.de/akkurier/www/upload/dpa_hjhuyul43u.jpeg',
    alt: 'خودروی امداد در حال حمل یک خودرو در جاده',
  },
  driver: {
    title: 'رانندگان',
    body: 'ثبت درخواست و پیگیری خدمات',
    image: 'https://file.carisyou.com/upload/2019/02/18/EDITOR_201902181122471480.jpg',
    alt: 'نمای داخل خودرو و راننده پشت فرمان',
  },
};

export function SectionVisual({ type = 'workshop', compact = false }) {
  const item = scenes[type] || scenes.workshop;
  return (
    <div className={'section-visual' + (compact ? ' compact' : '')}>
      <img src={item.image} alt={item.alt} loading="lazy" decoding="async" onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = "https://images.unsplash.com/photo-1727893119356-1702fe921cf9?auto=format&fit=crop&w=1100&q=85"; }} />
    </div>
  );
}

export function ServiceVisualCard({ type, href }) {
  const item = scenes[type] || scenes.workshop;
  return (
    <a className="service-visual-card" href={href}>
      <SectionVisual type={type} />
      <div className="service-visual-copy">
        <h3>{item.title}</h3>
        <p>{item.body}</p>
        <span>مشاهده بخش ←</span>
      </div>
    </a>
  );
}
