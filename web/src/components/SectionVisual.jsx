import React from 'react';

// Curated automotive photography for the main service categories.
const scenes = {
  workshop: {
    title: 'تعمیرگاه',
    body: 'تعمیر تخصصی و سرویس دوره‌ای',
    image: 'https://satsetflow.com/bengkel-mobil.webp',
    alt: 'تعمیرکار در حال بررسی موتور خودرو در تعمیرگاه مدرن',
  },
  mobile: {
    title: 'تعمیرکار سیار',
    body: 'اعزام متخصص برای خدمات در محل',
    image: 'https://slevomat.sgcdn.cz/images/t/2000/1e/96/019d23e3-ba6c-7132-9461-8a509e27961e-r6ajwvxpmm.webp',
    alt: 'تکنسین در حال سرویس چرخ خودرو در محیط تعمیرگاهی',
  },
  parts: {
    title: 'فروش قطعات',
    body: 'دسترسی به قطعات و لوازم یدکی',
    image: 'https://images.squarespace-cdn.com/content/v1/5fc11205e5c7695ca99c9a91/1609434273812-XMXR85T34VFBKDME2FH5/iStock-1034249292.jpg',
    alt: 'مجموعه قطعات خودرو شامل دیسک ترمز، باتری، فیلتر و تایر',
  },
  roadside: {
    title: 'امداد خودرو',
    body: 'کمک‌رسانی و حمل خودرو',
    image: 'https://immagini.alvolante.it/sites/default/files/styles/image_gallery_big/public/news_anteprima/2017/04/assistenza-stradale-europ-assistance.jpg',
    alt: 'تکنسین امداد خودرو در حال بررسی خودروی متوقف‌شده در جاده',
  },
  driver: {
    title: 'رانندگان',
    body: 'ثبت درخواست و پیگیری خدمات',
    image: 'https://jfgconduite.com/images/posts/cours-de-conduite-pas-cher.webp',
    alt: 'نمای داخل خودروی مدرن از دید راننده و فرمان خودرو',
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
