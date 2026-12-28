import React from 'react';

// Automotive photography: each service role receives a matching, distinct image.
const scenes = {
  workshop: {
    title: 'تعمیرگاه',
    body: 'تعمیر تخصصی و سرویس دوره‌ای',
    image: 'https://images.unsplash.com/photo-1792793178803-455e5a544867?auto=format&fit=crop&fm=jpg&q=85&w=1400',
    alt: 'تعمیرکار حرفه‌ای در حال کار روی موتور خودرو در تعمیرگاه مجهز',
  },
  shop: {
    title: 'تعمیرکاران و تعمیرگاه‌ها',
    body: 'معرفی متخصصان و مراکز تعمیر خودرو',
    image: 'https://images.unsplash.com/photo-1792793178803-455e5a544867?auto=format&fit=crop&fm=jpg&q=85&w=1400',
    alt: 'تعمیرکار خودرو با لباس کار در حال تعمیر موتور خودرو',
  },
  mobile: {
    title: 'تعمیرکار سیار',
    body: 'اعزام متخصص برای خدمات در محل',
    image: 'https://images.unsplash.com/photo-1753496065273-9637a3788b48?auto=format&fit=crop&fm=jpg&q=85&w=1400',
    alt: 'تکنسین خودرو در حال تعمیر و سرویس چرخ در محیط تعمیرگاهی',
  },
  parts: {
    title: 'فروش قطعات',
    body: 'دسترسی به قطعات و لوازم یدکی',
    image: 'https://images.unsplash.com/photo-1677230017871-f19937f21a8c?auto=format&fit=crop&fm=jpg&q=85&w=1400',
    alt: 'قطعات و تجهیزات فنی خودرو در حال بررسی و سرویس',
  },
  roadside: {
    title: 'امداد خودرو',
    body: 'کمک‌رسانی و حمل خودرو',
    image: 'https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=1400&q=85',
    alt: 'خودرو در محیط خدمات و تعمیرات جاده‌ای',
  },
  driver: {
    title: 'رانندگان',
    body: 'ثبت درخواست و پیگیری خدمات',
    image: 'https://file.carisyou.com/upload/2019/02/18/EDITOR_201902181122471480.jpg',
    alt: 'نمای داخل خودرو از دید راننده',
  },
};

const fallbackImage = scenes.workshop.image;

export function SectionVisual({ type = 'workshop', compact = false }) {
  const item = scenes[type] || scenes.workshop;
  return (
    <div className={'section-visual' + (compact ? ' compact' : '')}>
      <img
        src={item.image}
        alt={item.alt}
        loading="lazy"
        decoding="async"
        onError={(event) => {
          if (event.currentTarget.dataset.fallbackApplied) return;
          event.currentTarget.dataset.fallbackApplied = 'true';
          event.currentTarget.src = fallbackImage;
        }}
      />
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
