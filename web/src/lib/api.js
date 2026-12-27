import { businesses as demoBusinesses, timeSlots } from '../../../data.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

export async function getBusinesses() {
  if (!isSupabaseConfigured) return demoBusinesses;
  const { data, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('verified', true)
    .order('rating', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function createRequest(payload) {
  if (!isSupabaseConfigured) {
    return { requestId: null, offers: demoOffers(payload), source: 'demo' };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData?.user) throw new Error('برای ثبت درخواست ابتدا وارد حساب شوید.');

  const { data, error } = await supabase
    .from('requests')
    .insert({ ...payload, user_profile: userData.user.id })
    .select('id')
    .single();
  if (error) throw error;

  const offers = await getOffers(data.id);
  return { requestId: data.id, offers, source: 'supabase' };
}

export async function getOffers(requestId) {
  if (!isSupabaseConfigured || !requestId) return [];
  const { data, error } = await supabase
    .from('offers')
    .select('*, businesses(id, name, type, city, rating, spec)')
    .eq('request_id', requestId)
    .order('price');
  if (error) throw error;
  return (data ?? []).map((row) => ({
    business: row.businesses,
    price: row.price,
    eta: row.eta,
    status: row.status,
  }));
}

export async function submitBusinessSignup(payload) {
  if (!isSupabaseConfigured) return { ok: true, source: 'demo' };

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData?.user) throw new Error('برای ثبت کسب‌وکار ابتدا وارد حساب شوید.');

  const { error } = await supabase.from('businesses').insert({
    name: payload.name,
    type: payload.type,
    city: payload.city,
    spec: payload.spec,
    addr: payload.addr,
    hours: payload.hours,
    verified: false,
    owner_profile: userData.user.id,
  });
  if (error) throw error;
  return { ok: true, source: 'supabase' };
}

function demoOffers({ city }) {
  return demoBusinesses
    .filter((b) => b.city === city)
    .slice(0, 3)
    .map((b, i) => ({
      business: b,
      price: b.price + (i === 0 ? 0 : 120000 * i),
      eta: timeSlots[(i + 1) % timeSlots.length],
      status: 'pending',
    }));
}


export async function getBusinessWorkspace() {
  if (!isSupabaseConfigured) {
    return { business: null, requests: [], source: 'demo' };
  }
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData?.user) throw new Error('برای مشاهده پنل ابتدا وارد حساب شوید.');

  const { data: businesses, error } = await supabase
    .from('businesses')
    .select('id, name, type, city, verified, spec')
    .eq('owner_profile', userData.user.id)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const business = businesses?.[0] ?? null;
  if (!business) return { business: null, requests: [], source: 'supabase' };
  if (!business.verified) return { business, requests: [], source: 'supabase' };

  const { data: requests, error: requestError } = await supabase
    .from('requests')
    .select('id, city, vehicle, vehicle_year, service, time_pref, description, created_at')
    .eq('city', business.city)
    .eq('status', 'open')
    .order('created_at', { ascending: false });
  if (requestError) throw requestError;
  return { business, requests: requests ?? [], source: 'supabase' };
}

export async function submitBusinessOffer({ businessId, requestId, price, eta }) {
  if (!isSupabaseConfigured) throw new Error('برای ثبت پیشنهاد باید اتصال پایگاه داده فعال باشد.');
  const latinPrice = String(price ?? '').replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit))).replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  const numericPrice = Number(latinPrice);
  if (!Number.isSafeInteger(numericPrice) || numericPrice <= 0) {
    throw new Error('مبلغ پیشنهادی باید عدد صحیح و بیشتر از صفر باشد.');
  }
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!userData?.user) throw new Error('برای ثبت پیشنهاد ابتدا وارد حساب شوید.');

  const { data: business, error: businessError } = await supabase
    .from('businesses')
    .select('id, verified')
    .eq('id', businessId)
    .eq('owner_profile', userData.user.id)
    .single();
  if (businessError) throw businessError;
  if (!business?.verified) throw new Error('ثبت پیشنهاد فقط برای کسب‌وکار تأییدشده فعال است.');

  const { error } = await supabase.from('offers').insert({
    business_id: businessId,
    request_id: requestId,
    price: numericPrice,
    eta: eta.trim(),
  });
  if (error) throw error;
  return { ok: true };
}
