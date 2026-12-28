import React from 'react';

// Distinct, role-matched automotive photography for every public service area.
const scenes = {
  workshop: {
    title: 'تعمیرگاه',
    body: 'تعمیر تخصصی و سرویس دوره‌ای',
    image: 'https://bestmotors.co.in/assets/images/car-service-main.webp',
    alt: 'نمای عریض تعمیرگاه مدرن با خودروی روی جک و تعمیرکاران متخصص',
  },
  shop: {
    title: 'تعمیرکاران و تعمیرگاه‌ها',
    body: 'معرفی متخصصان و مراکز تعمیر خودرو',
    image: 'https://autowerksrepairs.com/cdn/shop/files/please-dont-include-any-signs-or-logos.png?v=1767724346&width=1800',
    alt: 'تعمیرکار متخصص در حال سرویس موتور خودرو در کارگاه مجهز',
  },
  mobile: {
    title: 'تعمیرکار سیار',
    body: 'اعزام متخصص برای خدمات در محل',
    image: 'https://i.postimg.cc/k4mnrnys/Chat-GPT-Image-24-abryl-2026-02-36-25-m.png',
    alt: 'تعمیرکار سیار در حال سرویس خودرو در محل با تجهیزات همراه',
  },
  parts: {
    title: 'فروش قطعات',
    body: 'دسترسی به قطعات و لوازم یدکی',
    image: 'https://cdn-images.motor.es/image/m/1320w/fotos-noticias/2026/04/stellantis-ebay-2026113530-1775661526_1.jpg',
    alt: 'انبار تخصصی قطعات یدکی خودرو با قفسه‌بندی منظم',
  },
  roadside: {
    title: 'امداد خودرو',
    body: 'کمک‌رسانی و حمل خودرو',
    image: 'https://intercar.co/public/img/services/towing/flatbed-loading.png',
    alt: 'خودروی امدادبر در حال حمل ایمن یک خودرو روی جاده',
  },
  driver: {
    title: 'رانندگان',
    body: 'ثبت درخواست و پیگیری خدمات',
    image: 'https://www.segurosmundial.com.co/media/hombre_manejando.webp',
    alt: 'راننده پشت فرمان خودروی مدرن در حال رانندگی',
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
        referrerPolicy="no-referrer"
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
