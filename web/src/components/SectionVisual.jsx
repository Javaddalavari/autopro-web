import React from 'react';

const scenes = {
  workshop: { title: 'تعمیرگاه', body: 'تعمیر تخصصی و سرویس دوره‌ای', accent: '#0f5665', icon: 'workshop' },
  mobile: { title: 'تعمیرکار سیار', body: 'اعزام متخصص برای خدمات در محل', accent: '#397b8a', icon: 'mobile' },
  parts: { title: 'فروش قطعات', body: 'دسترسی به قطعات و لوازم یدکی', accent: '#6c8790', icon: 'parts' },
  roadside: { title: 'امداد خودرو', body: 'کمک‌رسانی و حمل خودرو', accent: '#245b6b', icon: 'roadside' },
  driver: { title: 'رانندگان', body: 'ثبت درخواست و پیگیری خدمات', accent: '#4d7882', icon: 'driver' },
};

export function SectionVisual({ type = 'workshop', compact = false }) {
  const item = scenes[type] || scenes.workshop;
  return (
    <div className={'section-visual' + (compact ? ' compact' : '')} role="img" aria-label={item.title}>
      <svg viewBox="0 0 360 190" aria-hidden="true">
        <defs>
          <linearGradient id={'visual-bg-' + type} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#edf4f5" />
            <stop offset="1" stopColor="#d8e5e8" />
          </linearGradient>
        </defs>
        <rect width="360" height="190" rx="18" fill={'url(#visual-bg-' + type + ')'} />
        <circle cx="290" cy="35" r="52" fill={item.accent} opacity=".08" />
        <path d="M0 151 Q90 128 180 151 T360 145 V190 H0Z" fill="#c6d6da" opacity=".65" />
        {type === 'parts' ? <>
          <rect x="74" y="34" width="212" height="112" rx="8" fill="#fff" stroke="#9eb4ba" strokeWidth="3"/>
          {[58,91,124].map((y) => <g key={y}><path d={'M88 '+y+' H272'} stroke="#9eb4ba" strokeWidth="5"/><rect x="101" y={y-20} width="26" height="18" rx="4" fill={item.accent}/><rect x="138" y={y-24} width="34" height="22" rx="4" fill="#91aab1"/><circle cx="207" cy={y-10} r="12" fill="#d0a45b"/><rect x="232" y={y-21} width="25" height="19" rx="4" fill={item.accent}/></g>)}
        </> : type === 'roadside' || type === 'driver' ? <>
          <path d="M42 138 L66 98 Q73 88 91 88 H245 Q261 88 270 104 L293 138Z" fill={item.accent}/>
          <path d="M100 92 H164 V119 H82Z M174 92 H242 Q252 94 259 119 H174Z" fill="#d9e8eb"/>
          <circle cx="101" cy="139" r="19" fill="#243a40"/><circle cx="101" cy="139" r="8" fill="#dce6e8"/>
          <circle cx="251" cy="139" r="19" fill="#243a40"/><circle cx="251" cy="139" r="8" fill="#dce6e8"/>
          {type === 'roadside' && <><rect x="46" y="46" width="90" height="14" rx="7" fill="#fff"/><path d="M57 53 H125" stroke="#d3a85e" strokeWidth="6" strokeLinecap="round"/></>}
          {type === 'driver' && <><rect x="276" y="48" width="34" height="54" rx="7" fill="#fff" stroke={item.accent} strokeWidth="4"/><rect x="282" y="56" width="22" height="34" rx="3" fill="#b9d1d6"/></>}
        </> : <>
          <rect x="54" y="45" width="252" height="98" rx="8" fill="#fff" stroke="#a9bec3" strokeWidth="3"/>
          <path d="M68 57 H292 M68 128 H292" stroke="#b9cbd0" strokeWidth="5"/>
          <path d="M92 121 L112 87 Q118 78 132 78 H235 Q250 78 258 92 L276 121Z" fill={item.accent}/>
          <path d="M135 82 H181 V108 H117Z M190 82 H231 Q241 83 250 108 H190Z" fill="#dbe9eb"/>
          <circle cx="133" cy="123" r="15" fill="#243a40"/><circle cx="133" cy="123" r="6" fill="#dce6e8"/>
          <circle cx="244" cy="123" r="15" fill="#243a40"/><circle cx="244" cy="123" r="6" fill="#dce6e8"/>
          {type === 'mobile' && <><path d="M45 151 L66 119" stroke="#d0a45b" strokeWidth="7" strokeLinecap="round"/><circle cx="48" cy="155" r="10" fill="#d0a45b"/></>}
        </>}
        <path d="M24 24 H82" stroke={item.accent} strokeWidth="5" strokeLinecap="round" opacity=".35"/>
      </svg>
    </div>
  );
}

export function ServiceVisualCard({ type, href }) {
  const item = scenes[type] || scenes.workshop;
  return (
    <a className="service-visual-card" href={href}>
      <SectionVisual type={type} />
      <div className="service-visual-copy"><h3>{item.title}</h3><p>{item.body}</p><span>مشاهده بخش ←</span></div>
    </a>
  );
}
