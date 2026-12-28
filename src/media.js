// تصاویر دسته‌بندی‌شده برای صفحات اپلیکیشن همراه مکانیک
export const photos = {
  hero: 'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=1400&q=85',
  driver: 'https://file.carisyou.com/upload/2019/02/18/EDITOR_201902181122471480.jpg',
  workshop: 'https://images.unsplash.com/photo-1727893119356-1702fe921cf9?auto=format&fit=crop&w=1100&q=85',
  mobile: 'https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=1000&q=85',
  parts: 'https://www.inhong.tw/archive/product/group/p1.jpg',
  roadside: 'https://www.ak-kurier.de/akkurier/www/upload/dpa_hjhuyul43u.jpeg',
  vehicle: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1100&q=85',
  service: 'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=1000&q=85',
  engine: 'https://sfvauto.s3-us-west-1.amazonaws.com/sfv/category/223_engines-and-engine-parts-iaSFcP7ORa.png',
  brakes: 'https://idealautoimportsgy.com/assets/Brake_system_components_81af3df2-C12Q7wiH.png',
  suspension: 'https://modernautoparts.co.za/cdn/shop/collections/b9afba60fb527c38167cae9386b9beab_da23fa4e-5534-46a6-9581-aa6aa0364d05_600x600_crop_center.jpg?v=1751901139',
  battery: 'https://img.evetech.co.za/repository/ez/top-reasons-your-car-won-t-start-battery-alternato-banner.webp',
  filters: 'https://ix-cdn.brightedge.com/images/27094/27094_64f064db089b431fb5edb0d696b3ee39_1539205525.jpeg',
  cooling: 'https://sfvauto.s3-us-west-1.amazonaws.com/sfv/category/127_engine-cooling-components-4EQdbHCBaH.png',
  tires: 'https://i5.walmartimages.com/asr/600ccdc3-d9c6-4eb5-b46c-3a9ec4a68b69.e919b2e5b6ed07062779241175f0be65.jpeg?odnBg=FFFFFF&odnHeight=612&odnWidth=612',
  exhaust: 'https://i.ebayimg.com/images/g/HtIAAeSwBf9pvk5c/s-l1200.webp',
};
export const businessPhoto = (type) => type === 'shop' ? photos.workshop : type === 'mobile' ? photos.mobile : type === 'roadside' ? photos.roadside : photos.parts;
