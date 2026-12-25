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
