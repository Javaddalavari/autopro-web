import { businesses as demoBusinesses, timeSlots } from '../../../data.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

const BUSINESS_COLUMNS =
  'id,name,business_type,city,vehicle_class,specialties,address,opening_hours,phone,verification_status,is_active,owner_id';

function mapBusiness(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    type: row.business_type,
    city: row.city,
    cls: row.vehicle_class || 'both',
    spec: Array.isArray(row.specialties) ? row.specialties.join('، ') : '',
    addr: row.address || '',
    hours: row.opening_hours || '',
    phone: row.phone || null,
    rating: 0,
    price: 0,
    verified: row.verification_status === 'verified' && row.is_active === true,
    verificationStatus: row.verification_status,
    isActive: row.is_active,
    ownerId: row.owner_id,
  };
}

function latinDigits(value) {
  const fa = '۰۱۲۳۴۵۶۷۸۹';
  const ar = '٠١٢٣٤٥٦٧٨٩';
  return String(value ?? '').replace(/[۰-۹٠-٩]/g, (d) => {
    const i = fa.indexOf(d);
    return String(i >= 0 ? i : ar.indexOf(d));
  });
}

async function requireUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data?.user) throw new Error('برای ادامه ابتدا وارد حساب شوید.');
  return data.user;
}

export async function getBusinesses() {
  if (!isSupabaseConfigured) return demoBusinesses;
  const { data, error } = await supabase
    .from('businesses')
    .select(BUSINESS_COLUMNS)
    .eq('verification_status', 'verified')
    .eq('is_active', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map(mapBusiness);
}

export async function createRequest(payload) {
  if (!isSupabaseConfigured) {
    return { requestId: null, offers: demoOffers(payload), source: 'demo' };
  }

  const user = await requireUser();
  const vehicleLabel = [payload.vehicle, payload.vehicle_year ? `سال ${payload.vehicle_year}` : '']
    .filter(Boolean)
    .join(' · ')
    .slice(0, 160);
  const description = [
    payload.service ? `خدمت درخواستی: ${payload.service}` : '',
    payload.description || '',
  ].filter(Boolean).join('\n').slice(0, 5000);

  const { data, error } = await supabase
    .from('service_requests')
    .insert({
      driver_id: user.id,
      vehicle_label: vehicleLabel || 'خودرو ثبت نشده',
      city: payload.city,
      description: description || 'درخواست سرویس خودرو',
      preferred_time: payload.time_pref || null,
      status: 'open',
    })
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
    .select('id,amount,currency,description,estimated_minutes,status,businesses(id,name,business_type,city,specialties,phone,verification_status,is_active)')
    .eq('request_id', requestId)
    .order('amount', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    id: row.id,
    business: mapBusiness(row.businesses),
    price: Number(row.amount),
    currency: row.currency,
    eta: row.estimated_minutes
      ? `حدود ${row.estimated_minutes.toLocaleString('fa-IR')} دقیقه`
      : (row.description || 'زمان انجام پس از هماهنگی'),
    status: row.status,
  }));
}

export async function acceptServiceOffer(offerId) {
  if (!isSupabaseConfigured) throw new Error('اتصال پایگاه داده فعال نیست.');
  await requireUser();
  const { data, error } = await supabase.rpc('accept_service_offer', { p_offer_id: offerId });
  if (error) throw error;
  return data;
}

export async function scheduleServiceBooking(requestId, preferredTime) {
  if (!isSupabaseConfigured) throw new Error('اتصال پایگاه داده فعال نیست.');
  await requireUser();
  const { data, error } = await supabase.rpc('schedule_service_booking', {
    p_request_id: requestId, p_preferred_time: preferredTime,
  });
  if (error) throw error;
  return data;
}

export async function submitBusinessSignup(payload) {
  if (!isSupabaseConfigured) return { ok: true, source: 'demo' };
  const user = await requireUser();

  let { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('account_type,onboarding_completed')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) throw profileError;

  if (!profile) {
    const { data, error } = await supabase
      .from('profiles')
      .insert({ id: user.id })
      .select('account_type,onboarding_completed')
      .single();
    if (error) throw error;
    profile = data;
  }

  if (profile.account_type !== payload.type) {
    if (profile.onboarding_completed) {
      throw new Error('نوع حساب شما قبلاً نهایی شده است. برای ثبت این نوع کسب‌وکار باید از حساب/عضویت مناسب استفاده کنید.');
    }
    const { error } = await supabase.rpc('set_my_account_type', {
      p_account_type: payload.type,
    });
    if (error) throw error;
  }

  const { data, error } = await supabase
    .from('businesses')
    .insert({
      owner_id: user.id,
      business_type: payload.type,
      name: payload.name,
      city: payload.city,
      specialties: payload.spec ? [payload.spec] : [],
      address: payload.addr || null,
      opening_hours: payload.hours || null,
      phone: user.phone || null,
      vehicle_class: 'both',
      verification_status: 'pending',
      is_active: false,
    })
    .select('id')
    .single();
  if (error) throw error;
  return { ok: true, source: 'supabase', businessId: data.id };
}

export async function getBusinessWorkspace(selectedBusinessId = null) {
  if (!isSupabaseConfigured) {
    return { business: null, businesses: [], requests: [], listings: [], orders: [], roadsideRequests: [], roadsideAssignments: [], source: 'demo' };
  }
  const user = await requireUser();

  const { data: owned, error: ownedError } = await supabase
    .from('businesses')
    .select(BUSINESS_COLUMNS)
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false });
  if (ownedError) throw ownedError;

  const { data: memberships, error: membershipError } = await supabase
    .from('business_members')
    .select('business_id,member_role,status')
    .eq('user_id', user.id)
    .eq('status', 'active');
  if (membershipError) throw membershipError;

  const ids = [...new Set((memberships ?? []).map((m) => m.business_id))];
  let memberBusinesses = [];
  if (ids.length) {
    const { data, error } = await supabase
      .from('businesses')
      .select(BUSINESS_COLUMNS)
      .in('id', ids);
    if (error) throw error;
    memberBusinesses = data ?? [];
  }

  const byId = new Map();
  for (const b of [...(owned ?? []), ...memberBusinesses]) byId.set(b.id, b);
  const businesses = [...byId.values()].map((b) => ({
    ...mapBusiness(b),
    memberRole: memberships?.find((m) => m.business_id === b.id)?.member_role || 'owner',
  }));
  const business = businesses.find((item) => item.id === selectedBusinessId) || businesses[0] || null;
  if (!business) {
    return { business: null, businesses: [], requests: [], listings: [], orders: [], roadsideRequests: [], roadsideAssignments: [], source: 'supabase' };
  }
  if (!business.verified) {
    return { business, businesses, requests: [], listings: [], orders: [], roadsideRequests: [], roadsideAssignments: [], source: 'supabase' };
  }

  const { data: listings, error: listingError } = await supabase
    .from('listings')
    .select('id,title,description,price,currency,stock_quantity,part_number,brand,authenticity_guaranteed,listing_type,is_active,created_at')
    .eq('business_id', business.id)
    .order('created_at', { ascending: false });
  if (listingError) throw listingError;

  const { data: orders, error: orderError } = await supabase
    .from('product_orders')
    .select('id,status,total,currency,recipient_name,recipient_phone,shipping_city,shipping_address,postal_code,buyer_note,created_at,product_order_items(listing_title,quantity,unit_price,line_total),product_shipments(carrier,tracking_code,status)')
    .eq('seller_business_id', business.id)
    .order('created_at', { ascending: false })
    .limit(100);
  if (orderError) throw orderError;

  if (business.type === 'roadside') {
    const [requestsResult, assignmentsResult] = await Promise.all([
      supabase.from('roadside_requests')
        .select('id,city,vehicle_label,service_type,description,status,priority,created_at')
        .eq('city', business.city)
        .eq('status', 'requested')
        .order('created_at', { ascending: false }),
      supabase.from('roadside_assignments')
        .select('id,request_id,status,assigned_user_id,assigned_at')
        .eq('business_id', business.id)
        .order('assigned_at', { ascending: false }),
    ]);
    if (requestsResult.error) throw requestsResult.error;
    if (assignmentsResult.error) throw assignmentsResult.error;
    const assignmentRequestIds = (assignmentsResult.data ?? []).map((item) => item.request_id);
    let assignedRequests = [];
    if (assignmentRequestIds.length) {
      const { data, error } = await supabase.from('roadside_requests')
        .select('id,city,vehicle_label,service_type,description,status,priority,created_at')
        .in('id', assignmentRequestIds);
      if (error) throw error;
      assignedRequests = data ?? [];
    }
    const requestById = new Map(assignedRequests.map((item) => [item.id, item]));
    const roadsideAssignments = (assignmentsResult.data ?? []).map((item) => ({
      ...item,
      request: requestById.get(item.request_id) || null,
    }));
    return { business, businesses, requests: [], listings: [], orders: [], roadsideRequests: requestsResult.data ?? [], roadsideAssignments, source: 'supabase' };
  }

  if (business.type === 'parts') {
    return { business, businesses, requests: [], listings: listings ?? [], orders: orders ?? [], roadsideRequests: [], source: 'supabase' };
  }

  const { data, error } = await supabase
    .from('service_requests')
    .select('id,city,vehicle_label,description,preferred_time,created_at')
    .eq('city', business.city)
    .eq('status', 'open')
    .order('created_at', { ascending: false });
  if (error) throw error;
  const { data: bookings, error: bookingError } = await supabase
    .from('bookings')
    .select('request_id,status,scheduled_at')
    .eq('business_id', business.id)
    .in('status', ['accepted', 'scheduled', 'in_progress'])
    .order('updated_at', { ascending: false });
  if (bookingError) throw bookingError;
  const requestIds = (bookings || []).map((item) => item.request_id);
  let activeServiceRequests = [];
  if (requestIds.length) {
    const { data: activeRows, error: activeError } = await supabase
      .from('service_requests')
      .select('id,city,vehicle_label,description,preferred_time,status,created_at')
      .in('id', requestIds)
      .order('created_at', { ascending: false });
    if (activeError) throw activeError;
    const byRequest = new Map(bookings.map((item) => [item.request_id, item]));
    activeServiceRequests = (activeRows || []).map((item) => ({ ...item, bookingStatus: byRequest.get(item.id)?.status, scheduledAt: byRequest.get(item.id)?.scheduled_at }));
  }
  return { business, businesses, requests: data ?? [], activeServiceRequests, listings: listings ?? [], orders: orders ?? [], roadsideRequests: [], source: 'supabase' };
}

export async function completeProviderServiceRequest(requestId) {
  if (!isSupabaseConfigured) throw new Error('اتصال پایگاه داده فعال نیست.');
  await requireUser();
  const { data, error } = await supabase.rpc('provider_complete_service_request', { p_request_id: requestId });
  if (error) throw error;
  if (data !== true) throw new Error('تکمیل درخواست تأیید نشد.');
  return data;
}


export async function createBusinessProductListing({
  businessId, title, description, category, price, stockQuantity,
  partNumber = '', brand = '', authenticityGuaranteed = false,
}) {
  if (!isSupabaseConfigured) throw new Error('اتصال پایگاه داده فعال نیست.');
  await requireUser();
  const numericPrice = Number(latinDigits(price).replace(/[^0-9.]/g, ''));
  const numericStock = Number(latinDigits(stockQuantity).replace(/[^0-9]/g, ''));
  if (!businessId) throw new Error('فضای کسب‌وکار انتخاب نشده است.');
  if (!String(title || '').trim()) throw new Error('نام قطعه را وارد کنید.');
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) throw new Error('قیمت باید بیشتر از صفر باشد.');
  if (!Number.isInteger(numericStock) || numericStock < 0) throw new Error('موجودی باید عدد صفر یا بیشتر باشد.');
  const detail = [category ? `دسته قطعه: ${category}` : '', String(description || '').trim()]
    .filter(Boolean).join(' — ').slice(0, 2000);
  const { data, error } = await supabase.from('listings').insert({
    business_id: businessId,
    listing_type: 'product',
    title: String(title).trim().slice(0, 180),
    description: detail || null,
    price: numericPrice,
    currency: 'IRT',
    stock_quantity: numericStock,
    part_number: String(partNumber || '').trim().slice(0, 100) || null,
    brand: String(brand || '').trim().slice(0, 100) || null,
    authenticity_guaranteed: Boolean(authenticityGuaranteed),
    is_active: true,
  }).select('id').single();
  if (error) throw error;
  return data;
}

export async function updateProductOrderFulfillment({ orderId, status, carrier = '', trackingCode = '', note = '' }) {
  if (!isSupabaseConfigured) throw new Error('اتصال پایگاه داده فعال نیست.');
  await requireUser();
  const { data, error } = await supabase.rpc('update_product_order_fulfillment', {
    p_order_id: orderId, p_status: status, p_carrier: carrier || null,
    p_tracking_code: trackingCode || null, p_note: note || null,
  });
  if (error) throw error;
  return data;
}

export async function submitBusinessOffer({ businessId, requestId, price, eta }) {
  if (!isSupabaseConfigured) {
    throw new Error('برای ثبت پیشنهاد باید اتصال پایگاه داده فعال باشد.');
  }
  const user = await requireUser();
  const numericPrice = Number(latinDigits(price).replace(/[^0-9.]/g, ''));
  if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
    throw new Error('مبلغ پیشنهادی باید عددی بیشتر از صفر باشد.');
  }

  const { error } = await supabase.from('offers').insert({
    business_id: businessId,
    provider_id: user.id,
    request_id: requestId,
    amount: numericPrice,
    currency: 'IRT',
    description: String(eta || '').trim() || null,
  });
  if (error) throw error;
  return { ok: true };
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

export async function dispatchRoadsideRequest({ businessId, requestId }) {
  if (!isSupabaseConfigured) throw new Error('اتصال پایگاه داده فعال نیست.');
  await requireUser();
  const { data, error } = await supabase.functions.invoke('assign-roadside-request', {
    body: {
      request_id: requestId,
      business_id: businessId,
      fleet_unit_id: null,
      assigned_user_id: null,
    },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data?.assignment_id ?? null;
}

export async function updateRoadsideAssignmentStatus({ assignmentId, nextStatus, note = '' }) {
  if (!isSupabaseConfigured) throw new Error('اتصال پایگاه داده فعال نیست.');
  const user = await requireUser();
  const { data, error } = await supabase.rpc('update_roadside_assignment_status', {
    p_assignment_id: assignmentId,
    p_actor_id: user.id,
    p_is_admin: false,
    p_next_status: nextStatus,
    p_note: note || null,
  });
  if (error) throw error;
  return data;
}

export async function getDriverWorkspace() {
  if (!isSupabaseConfigured) {
    return { vehicles: [], serviceRequests: [], roadsideRequests: [], productOrders: [], source: 'demo' };
  }
  const user = await requireUser();
  const [vehicles, serviceRequests, roadsideRequests, productOrders] = await Promise.all([
    supabase.from('vehicles')
      .select('id,make,model,production_year,trim,vehicle_class,plate_number')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false }),
    supabase.from('service_requests')
      .select('id,vehicle_label,city,description,preferred_time,status,created_at')
      .eq('driver_id', user.id)
      .order('created_at', { ascending: false }),
    supabase.from('roadside_requests')
      .select('id,vehicle_label,city,service_type,description,status,priority,created_at')
      .eq('driver_id', user.id)
      .order('created_at', { ascending: false }),
    supabase.from('product_orders')
      .select('id,status,total,currency,shipping_city,created_at,product_order_items(listing_title,quantity,line_total),product_shipments(carrier,tracking_code,status)')
      .eq('buyer_id', user.id)
      .order('created_at', { ascending: false }),
  ]);
  for (const result of [vehicles, serviceRequests, roadsideRequests, productOrders]) {
    if (result.error) throw result.error;
  }
  return {
    vehicles: vehicles.data ?? [],
    serviceRequests: serviceRequests.data ?? [],
    roadsideRequests: roadsideRequests.data ?? [],
    productOrders: productOrders.data ?? [],
    source: 'supabase',
  };
}

export async function submitDriverSignup(payload) {
  if (!isSupabaseConfigured) return { ok: true, source: 'demo' };
  const user = await requireUser();

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('account_type,onboarding_completed')
    .eq('id', user.id)
    .maybeSingle();
  if (profileError) throw profileError;
  if (profile?.onboarding_completed) {
    throw new Error('نوع حساب شما قبلاً نهایی شده است. برای تغییر نقش با پشتیبانی تماس بگیرید.');
  }

  const { error: roleError } = await supabase.rpc('set_my_account_type', {
    p_account_type: 'driver',
  });
  if (roleError) throw roleError;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({
      full_name: payload.fullName || null,
      city: payload.city || null,
    })
    .eq('id', user.id);
  if (updateError) throw updateError;

  return { ok: true, source: 'supabase', role: 'driver' };
}
