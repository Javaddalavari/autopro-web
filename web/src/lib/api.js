import { businesses as demoBusinesses, timeSlots } from '../../../data.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

export async function getBusinesses() {
  if (!isSupabaseConfigured) return demoBusinesses;
  try {
    const { data, error } = await supabase
      .from('businesses')
      .select('*')
      .order('rating', { ascending: false });
    if (error) throw error;
    return data && data.length > 0 ? data : demoBusinesses;
  } catch (err) {
    console.warn('getBusinesses: Supabase inaccessible, using demo data', err);
    return demoBusinesses;
  }
}

export async function createRequest(payload) {
  if (!isSupabaseConfigured) {
    return { requestId: null, offers: demoOffers(payload), source: 'demo' };
  }
  try {
    const { data: userData } = await supabase.auth.getUser();
    const { data, error } = await supabase
      .from('requests')
      .insert({ ...payload, user_profile: userData?.user?.id ?? null })
      .select('id')
      .single();
    if (error) throw error;
    const offers = await getOffers(data.id);
    return { requestId: data.id, offers, source: 'supabase' };
  } catch (err) {
    console.warn('createRequest: Supabase insert failed, using demo offers', err);
    return { requestId: null, offers: demoOffers(payload), source: 'demo' };
  }
}

export async function getOffers(requestId) {
  if (!isSupabaseConfigured || !requestId) return [];
  try {
    const { data, error } = await supabase
      .from('offers')
      .select('*, businesses(id, name, type, city, rating, spec)')
      .eq('request_id', requestId)
      .order('price');
    if (error) throw error;
    return (data || []).map((row) => ({
      business: row.businesses,
      price: row.price,
      eta: row.eta,
      status: row.status,
    }));
  } catch (err) {
    console.warn('getOffers: Supabase inaccessible', err);
    return [];
  }
}

export async function submitBusinessSignup(payload) {
  if (!isSupabaseConfigured) return { ok: true, source: 'demo' };
  try {
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from('businesses').insert({
      name: payload.name,
      type: payload.type,
      city: payload.city,
      spec: payload.spec,
      addr: payload.addr,
      hours: payload.hours,
      verified: false,
      owner_profile: userData?.user?.id ?? null,
    });
    if (error) throw error;
    return { ok: true, source: 'supabase' };
  } catch (err) {
    console.warn('submitBusinessSignup: Supabase insert failed', err);
    return { ok: false, source: 'demo' };
  }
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
