import React from 'react';

const scenes = {
  workshop: {
    title: 'تعمیرگاه',
    body: 'تعمیر تخصصی و سرویس دوره‌ای',
    image: 'https://images.unsplash.com/photo-1792793178803-455e5a544867?auto=format&fit=crop&w=1100&q=85',
    alt: 'تعمیرکار در حال بررسی موتور خودرو در تعمیرگاه حرفه‌ای',
  },
  mobile: {
    title: 'تعمیرکار سیار',
    body: 'اعزام متخصص برای خدمات در محل',
    image: 'https://images.unsplash.com/photo-1763377278900-0ce8242c5005?auto=format&fit=crop&w=1100&q=85',
    alt: 'خودروی خدمات سیار تعمیر و تعویض لاستیک',
  },
  parts: {
    title: 'فروش قطعات',
    body: 'دسترسی به قطعات و لوازم یدکی',
    image: 'https://images.unsplash.com/photo-1777213003360-0419fd2fbfdf?auto=format&fit=crop&w=1100&q=85',
    alt: 'مجموعه‌ای از قطعات و چراغ‌های خودرو در فروشگاه قطعات',
  },
  roadside: {
    title: 'امداد خودرو',
    body: 'کمک‌رسانی و حمل خودرو',
    image: 'https://images.unsplash.com/photo-1730514784243-f0e7f09c9f50?auto=format&fit=crop&w=1100&q=85',
    alt: 'خودروی امداد در حال حمل یک خودرو در جاده',
  },
  driver: {
    title: 'رانندگان',
    body: 'ثبت درخواست و پیگیری خدمات',
    image: 'https://images.unsplash.com/photo-1642167177659-4ae9ff6eaec3?auto=format&fit=crop&w=1100&q=85',
    alt: 'نمای داخل خودرو و راننده پشت فرمان',
  },
};

export function SectionVisual({ type = 'workshop', compact = false }) {
  const item = scenes[type] || scenes.workshop;
  return (
    <div className={'section-visual' + (compact ? ' compact' : '')}>
      <img src={item.image} alt={item.alt} loading="lazy" decoding="async" />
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
