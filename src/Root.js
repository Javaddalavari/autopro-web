import React, { useEffect, useState } from 'react';
import { SafeAreaView, View, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { colors } from './theme';
import { supabase, isSupabaseConfigured } from './supabase';
import TabBar from './TabBar';

import LoginScreen from './screens/LoginScreen';
import RoleScreen from './screens/RoleScreen';
import HomeScreen from './screens/HomeScreen';
import DetailScreen from './screens/DetailScreen';
import RequestFormScreen from './screens/RequestFormScreen';
import RequestsScreen from './screens/RequestsScreen';
import VehiclesScreen from './screens/VehiclesScreen';
import VehicleDetailScreen from './screens/VehicleDetailScreen';
import ProfileScreen from './screens/ProfileScreen';
import NotificationsScreen from './screens/NotificationsScreen';
import ChatScreen from './screens/ChatScreen';
import InvoiceScreen from './screens/InvoiceScreen';
import SubscriptionScreen from './screens/SubscriptionScreen';
import BusinessScreen from './screens/BusinessScreen';
import SupportScreen from './screens/SupportScreen';
import AdminScreen from './screens/AdminScreen';
import RoadsideScreen from './screens/RoadsideScreen';
import RoadsideDriverScreen from './screens/RoadsideDriverScreen';

function mapServiceRequest(row, review, conversation, messages, userId) {
  const offers = (row.offers || []).map((offer) => ({
    id: offer.id,
    businessId: offer.business_id,
    name: offer.businesses?.name || 'ارائه‌دهنده خدمات',
    price: Number(offer.currency === 'IRR' ? offer.amount / 10 : offer.amount),
    description: offer.description || '',
    status: offer.status,
  }));
  const acceptedIndex = offers.findIndex((offer) => offer.id === row.accepted_offer_id);
  const statusLabels = {
    open: 'در انتظار',
    accepted: 'پذیرفته شد',
    scheduled: 'زمان‌بندی شد',
    in_progress: 'در حال انجام',
    completed: 'انجام شد',
    cancelled: 'لغو شد',
  };
  return {
    id: row.id,
    acceptedOfferId: row.accepted_offer_id,
    vehicle: row.vehicle_label,
    desc: row.description,
    time: row.preferred_time || '',
    offers,
    status: statusLabels[row.status] || row.status,
    pick: acceptedIndex >= 0 ? acceptedIndex : null,
    scheduledTime: row.preferred_time || '',
    rating: review ? { stars: review.rating, comment: review.comment || '' } : null,
    conversationId: conversation?.id || null,
    messages: (messages || []).map((message) => ({
      id: message.id,
      from: message.sender_id === userId ? 'me' : 'them',
      text: message.body,
      createdAt: message.created_at,
    })),
  };
}

async function fetchDriverRequests(userId) {
  const { data, error } = await supabase
    .from('service_requests')
    .select('id, vehicle_label, description, preferred_time, status, accepted_offer_id, created_at, offers(id, business_id, amount, currency, status, description, businesses(name))')
    .eq('driver_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = data || [];
  const requestIds = rows.map((row) => row.id);
  if (!requestIds.length) return [];

  const [reviewResult, conversationResult] = await Promise.all([
    supabase.from('reviews').select('request_id, rating, comment').eq('driver_id', userId).in('request_id', requestIds),
    supabase.from('conversations').select('id, request_id').in('request_id', requestIds),
  ]);
  if (reviewResult.error) throw reviewResult.error;
  if (conversationResult.error) throw conversationResult.error;

  const reviewsByRequest = new Map((reviewResult.data || []).map((review) => [review.request_id, review]));
  const conversationsByRequest = new Map((conversationResult.data || []).map((conversation) => [conversation.request_id, conversation]));
  const conversationIds = (conversationResult.data || []).map((conversation) => conversation.id);
  let messagesByConversation = new Map();
  if (conversationIds.length) {
    const { data: messages, error: messageError } = await supabase
      .from('messages')
      .select('id, conversation_id, sender_id, body, created_at')
      .in('conversation_id', conversationIds)
      .order('created_at', { ascending: true });
    if (messageError) throw messageError;
    messagesByConversation = (messages || []).reduce((map, message) => {
      const current = map.get(message.conversation_id) || [];
      current.push(message);
      map.set(message.conversation_id, current);
      return map;
    }, new Map());
  }

  return rows.map((row) => {
    const conversation = conversationsByRequest.get(row.id);
    return mapServiceRequest(
      row,
      reviewsByRequest.get(row.id),
      conversation,
      conversation ? messagesByConversation.get(conversation.id) : [],
      userId,
    );
  });
}

async function fetchDriverVehicles(userId) {
  const { data, error } = await supabase
    .from('vehicles')
    .select('id, make, model, vehicle_class, production_year')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((vehicle) => ({
    id: vehicle.id,
    name: [vehicle.make, vehicle.model, vehicle.production_year].filter(Boolean).join(' '),
    cls: vehicle.vehicle_class,
  }));
}

async function fetchBusinessWorkspace(userId, role) {
  const { data: businesses, error: businessError } = await supabase
    .from('businesses')
    .select('id, name, business_type, verification_status, is_active, city')
    .eq('owner_id', userId)
    .eq('business_type', role)
    .order('created_at', { ascending: true });
  if (businessError) throw businessError;
  const ownedBusinesses = businesses || [];
  const ids = ownedBusinesses.map((business) => business.id);
  if (!ids.length) return { businesses: [], listings: [], orders: [], serviceRequests: [] };

  const { data: listings, error: listingError } = await supabase
    .from('listings')
    .select('id, business_id, listing_type, title, description, price, currency, stock_quantity, part_number, authenticity_guaranteed, is_active, created_at')
    .in('business_id', ids)
    .order('created_at', { ascending: false });
  if (listingError) throw listingError;

  let orders = [];
  let serviceRequests = [];
  let activeServiceRequests = [];
  const { data: productOrders, error: productOrdersError } = await supabase
    .from('product_orders')
    .select('id, status, total, currency, recipient_name, recipient_phone, shipping_city, shipping_address, created_at, product_order_items(listing_title, quantity, unit_price, line_total), product_shipments(carrier, tracking_code, status)')
    .in('seller_business_id', ids)
    .order('created_at', { ascending: false })
    .limit(50);
  if (productOrdersError) throw productOrdersError;
  orders = productOrders || [];

  if (role !== 'parts') {
    const city = ownedBusinesses[0]?.city;
    if (city) {
      const { data, error } = await supabase
        .from('service_requests')
        .select('id, vehicle_label, description, city, preferred_time, created_at')
        .eq('city', city)
        .eq('status', 'open')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      serviceRequests = data || [];
    }
    const { data: bookings, error: bookingError } = await supabase
      .from('bookings')
      .select('request_id, status, scheduled_at')
      .in('business_id', ids)
      .in('status', ['accepted', 'scheduled', 'in_progress'])
      .order('updated_at', { ascending: false })
      .limit(50);
    if (bookingError) throw bookingError;
    const requestIds = (bookings || []).map((booking) => booking.request_id);
    if (requestIds.length) {
      const { data: assignedRequests, error: assignedError } = await supabase
        .from('service_requests')
        .select('id, vehicle_label, description, city, preferred_time, status, created_at')
        .in('id', requestIds)
        .order('created_at', { ascending: false });
      if (assignedError) throw assignedError;
      const bookingByRequest = new Map((bookings || []).map((booking) => [booking.request_id, booking]));
      activeServiceRequests = (assignedRequests || []).map((request) => ({
        ...request,
        bookingStatus: bookingByRequest.get(request.id)?.status,
        scheduledAt: bookingByRequest.get(request.id)?.scheduled_at,
      }));
    }
  }
  return { businesses: ownedBusinesses, listings: listings || [], orders, serviceRequests, activeServiceRequests };
}

async function fetchUserNotifications(userId) {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, title, body, read_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data || []).map((item) => ({ ...item, read: Boolean(item.read_at) }));
}

async function fetchSupportTickets(userId) {
  const { data, error } = await supabase
    .from('support_tickets')
    .select('id, category, message, status, admin_reply, replied_at, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}

async function fetchAdminWorkspace() {
  const [businessResult, profileResult, documentResult, subscriptionResult, listingResult, requestResult, ticketResult] = await Promise.all([
    supabase.from('businesses').select('id, owner_id, business_type, name, city, verification_status, is_active, created_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('profiles').select('id, phone, full_name, account_type, city, created_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('business_documents').select('id, business_id, document_type, status, reviewer_note, created_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('subscriptions').select('id, business_id, plan_code, amount, currency, status, starts_at, ends_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('listings').select('id, business_id, title, listing_type, price, currency, stock_quantity, is_active').order('created_at', { ascending: false }).limit(100),
    supabase.from('service_requests').select('id, driver_id, vehicle_label, city, description, status, created_at').order('created_at', { ascending: false }).limit(100),
    supabase.from('support_tickets').select('id, user_id, category, message, status, admin_reply, replied_at, created_at').order('created_at', { ascending: false }).limit(100),
  ]);
  for (const result of [businessResult, profileResult, documentResult, subscriptionResult, listingResult, requestResult, ticketResult]) {
    if (result.error) throw result.error;
  }
  const profilesById = new Map((profileResult.data || []).map((profile) => [profile.id, profile]));
  const businesses = (businessResult.data || []).map((business) => ({
    ...business,
    owner: profilesById.get(business.owner_id) || null,
  }));
  return {
    businesses,
    users: profileResult.data || [],
    documents: documentResult.data || [],
    subscriptions: subscriptionResult.data || [],
    listings: listingResult.data || [],
    requests: requestResult.data || [],
    tickets: ticketResult.data || [],
  };
}

async function fetchProfile(userId) {
  const { data, error } = await supabase
    .from('profiles')
    .select('account_type, onboarding_completed')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// مراحل: auth (ورود/انتخاب نقش) → app (اپ اصلی با تب‌بار)
// درون app، screen می‌تواند یکی از این‌ها باشد:
// 'tabs' | 'detail' | 'requestForm' | 'notifications' | 'chat' | 'vehicleDetail'
// | 'invoice' | 'subscription' | 'support' | 'admin'
export default function Root() {
  const [stage, setStage] = useState(isSupabaseConfigured ? 'loading' : 'login'); // loading | login | role | app
  const [phone, setPhone] = useState('');
  const [userId, setUserId] = useState(null);
  const [role, setRole] = useState(null);
  const [roleWarning, setRoleWarning] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminWorkspace, setAdminWorkspace] = useState(null);
  const [adminBusy, setAdminBusy] = useState(false);

  const [tab, setTab] = useState('home');
  const [screen, setScreen] = useState('tabs');
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedRequestIndex, setSelectedRequestIndex] = useState(null);
  const [selectedInvoiceReq, setSelectedInvoiceReq] = useState(null);

  const [city, setCity] = useState('تهران');
  const [vehicles, setVehicles] = useState([{ name: 'پژو ۲۰۶', cls: 'light' }]);
  const [requests, setRequests] = useState([]);
  const [requestBusy, setRequestBusy] = useState(false);
  const [lowData, setLowData] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [listings, setListings] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [businessOrders, setBusinessOrders] = useState([]);
  const [serviceRequests, setServiceRequests] = useState([]);
  const [activeServiceRequests, setActiveServiceRequests] = useState([]);
  const [businessBusy, setBusinessBusy] = useState(false);
  const [supportRequests, setSupportRequests] = useState([]);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      if (!isSupabaseConfigured) return;
      let session;
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        session = data.session;
      } catch {
        if (active) setStage('login');
        return;
      }
      if (!active) return;
      if (!session) {
        setStage('login');
        return;
      }
      const user = session.user;
      setUserId(user.id);
      setPhone(user.phone || '');
      try {
        const profile = await fetchProfile(user.id);
        if (!active) return;
        if (profile?.onboarding_completed === true && profile.account_type) {
          setRole(profile.account_type);
          setTab(profile.account_type === 'roadside' ? 'roadside' : 'home');
          setStage('app');
        } else {
          setRole(null);
          setStage('role');
        }
        setRoleWarning('');
      } catch {
        if (active) {
          setRole(null);
          setRoleWarning('دریافت پروفایل ناموفق بود؛ دوباره تلاش کنید.');
          setStage('role');
        }
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!isSupabaseConfigured || role !== 'driver' || !userId) return undefined;
    let active = true;
    Promise.all([fetchDriverRequests(userId), fetchDriverVehicles(userId)])
      .then(([requestRows, vehicleRows]) => {
        if (active) {
          setRequests(requestRows);
          setVehicles(vehicleRows);
        }
      })
      .catch((error) => {
        if (active) Alert.alert('دریافت اطلاعات حساب ناموفق بود', error?.message || 'اتصال را بررسی کنید.');
      });
    return () => { active = false; };
  }, [role, userId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId || !['parts', 'shop', 'mobile'].includes(role)) return undefined;
    let active = true;
    setBusinessBusy(true);
    fetchBusinessWorkspace(userId, role)
      .then((workspace) => {
        if (!active) return;
        setBusinesses(workspace.businesses);
        setListings(workspace.listings.map((item) => ({
          ...item,
          name: item.title,
          price: Number(item.price),
          stock: item.stock_quantity ?? 0,
          compat: item.part_number || '',
          genuine: item.authenticity_guaranteed,
        })));
        setBusinessOrders(workspace.orders);
        setServiceRequests(workspace.serviceRequests || []);
        setActiveServiceRequests(workspace.activeServiceRequests || []);
      })
      .catch((error) => {
        if (active) Alert.alert('بارگذاری پنل کسب‌وکار ناموفق بود', error?.message || 'دوباره تلاش کنید.');
      })
      .finally(() => { if (active) setBusinessBusy(false); });
    return () => { active = false; };
  }, [role, userId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      setIsAdmin(false);
      return undefined;
    }
    let active = true;
    supabase.rpc('is_admin')
      .then(({ data, error }) => {
        if (error) throw error;
        if (active) setIsAdmin(data === true);
      })
      .catch(() => { if (active) setIsAdmin(false); });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) return undefined;
    let active = true;
    fetchUserNotifications(userId)
      .then((rows) => { if (active) setNotifications(rows); })
      .catch((error) => {
        if (active) Alert.alert('دریافت اعلان‌ها ناموفق بود', error?.message || 'دوباره تلاش کنید.');
      });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (!isSupabaseConfigured || !userId) {
      setSupportRequests([]);
      return undefined;
    }
    let active = true;
    fetchSupportTickets(userId)
      .then((rows) => { if (active) setSupportRequests(rows); })
      .catch((error) => {
        if (active) Alert.alert('دریافت درخواست‌های پشتیبانی ناموفق بود', error?.message || 'دوباره تلاش کنید.');
      });
    return () => { active = false; };
  }, [userId]);

  useEffect(() => {
    if (!isAdmin || !userId) {
      setAdminWorkspace(null);
      return undefined;
    }
    let active = true;
    setAdminBusy(true);
    fetchAdminWorkspace()
      .then((workspace) => { if (active) setAdminWorkspace(workspace); })
      .catch((error) => {
        if (active) Alert.alert('بارگذاری پنل مدیریت ناموفق بود', error?.message || 'دسترسی مدیر را بررسی کنید.');
      })
      .finally(() => { if (active) setAdminBusy(false); });
    return () => { active = false; };
  }, [isAdmin, userId]);

  const logout = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    setStage('login');
    setRole(null);
    setPhone('');
    setUserId(null);
    setIsAdmin(false);
    setSupportRequests([]);
    setRoleWarning('');
    setTab('home');
    setScreen('tabs');
    setSelectedBusiness(null);
    setSelectedVehicle(null);
    setSelectedRequestIndex(null);
    setSelectedInvoiceReq(null);
    setCity('تهران');
    setVehicles([{ name: 'پژو ۲۰۶', cls: 'light' }]);
    setRequests([]);
    setLowData(false);
    setNotifications([]);
    setSubscription(null);
    setListings([]);
    setSupportRequests([]);
  };

  const handleVerified = async (p) => {
    setPhone(p);
    if (!isSupabaseConfigured) {
      setStage('role');
      return;
    }
    setStage('loading');
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw new Error('نشست کاربری یافت نشد.');
      const user = data.user;
      setUserId(user.id);
      setPhone(user.phone || p);
      const profile = await fetchProfile(user.id);
      if (profile?.onboarding_completed === true && profile.account_type) {
        setRole(profile.account_type);
        setTab(profile.account_type === 'roadside' ? 'roadside' : 'home');
        setStage('app');
      } else {
        setRole(null);
        setStage('role');
      }
      setRoleWarning('');
    } catch (e) {
      setRole(null);
      setRoleWarning(e?.message || 'دریافت پروفایل ناموفق بود.');
      setStage('role');
      throw e;
    }
  };

  const saveRole = async (r) => {
    if (!isSupabaseConfigured) {
      setRole(r);
      setTab(r === 'roadside' ? 'roadside' : 'home');
      setStage('app');
      return;
    }
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user || data.user.id !== userId) {
      throw new Error('نشست کاربری معتبر نیست. دوباره وارد شوید.');
    }
    const { error } = await supabase.rpc('set_my_account_type', { p_account_type: r });
    if (error) {
      throw new Error('ثبت نقش ناموفق بود. ' + (error.message || 'دوباره تلاش کنید.'));
    }
    setRole(r);
    setTab(r === 'roadside' ? 'roadside' : 'home');
    setRoleWarning('');
    setStage('app');
  };

  const refreshDriverRequests = async () => {
    if (!userId || !isSupabaseConfigured) return;
    const rows = await fetchDriverRequests(userId);
    setRequests(rows);
  };

  const refreshBusinessWorkspace = async () => {
    if (!userId || !isSupabaseConfigured || !['parts', 'shop', 'mobile'].includes(role)) return;
    const workspace = await fetchBusinessWorkspace(userId, role);
    setBusinesses(workspace.businesses);
    setListings(workspace.listings.map((item) => ({
      ...item,
      name: item.title,
      price: Number(item.price),
      stock: item.stock_quantity ?? 0,
      compat: item.part_number || '',
      genuine: item.authenticity_guaranteed,
    })));
    setBusinessOrders(workspace.orders);
    setServiceRequests(workspace.serviceRequests || []);
    setActiveServiceRequests(workspace.activeServiceRequests || []);
  };

  const createBusinessProfile = async ({ name, city: businessCity, phone: businessPhone, description }) => {
    if (!userId || !isSupabaseConfigured || !['parts', 'shop', 'mobile'].includes(role)) {
      throw new Error('نشست معتبر یا نقش کسب‌وکار یافت نشد.');
    }
    const { error } = await supabase.from('businesses').insert({
      owner_id: userId,
      business_type: role,
      name: name.trim(),
      city: businessCity.trim(),
      phone: businessPhone.trim() || null,
      description: description.trim() || null,
      verification_status: 'pending',
      is_active: false,
    });
    if (error) throw error;
    await refreshBusinessWorkspace();
  };

  const saveBusinessListing = async (item) => {
    if (!userId || !isSupabaseConfigured || !businesses.length) {
      throw new Error('ابتدا باید کسب‌وکار شما در سامانه ثبت شده باشد.');
    }
    const business = businesses[0];
    const payload = {
      business_id: business.id,
      listing_type: item.listingType || (role === 'parts' ? 'product' : 'service'),
      title: item.name.trim(),
      description: [item.category ? `دسته قطعه: ${item.category}` : '', item.description?.trim() || ''].filter(Boolean).join(' — ') || null,
      price: Number(item.price),
      currency: 'IRT',
      stock_quantity: (item.listingType === 'product' || role === 'parts') ? Number(item.stock) : null,
      part_number: (item.listingType === 'product' || role === 'parts') ? (item.compat?.trim() || null) : null,
      authenticity_guaranteed: (item.listingType === 'product' || role === 'parts') ? Boolean(item.genuine) : false,
      is_active: true,
    };
    if (item.id) {
      const { error } = await supabase.from('listings').update(payload).eq('id', item.id).eq('business_id', business.id);
      if (error) throw error;
    } else {
      const { error } = await supabase.from('listings').insert(payload);
      if (error) throw error;
    }
    await refreshBusinessWorkspace();
  };

  const refreshAdminWorkspace = async () => {
    if (!isAdmin) throw new Error('دسترسی مدیر تأیید نشده است.');
    setAdminWorkspace(await fetchAdminWorkspace());
  };

  const reviewBusiness = async (businessId, decision) => {
    if (!isAdmin) throw new Error('دسترسی مدیر تأیید نشده است.');
    const verified = decision === 'approve';
    const { error } = await supabase.from('businesses').update({
      verification_status: verified ? 'verified' : 'rejected',
      is_active: verified,
      verified_at: verified ? new Date().toISOString() : null,
      rejection_reason: verified ? null : 'مدارک یا اطلاعات نیازمند اصلاح است.',
    }).eq('id', businessId);
    if (error) throw error;
    await refreshAdminWorkspace();
  };

  const reviewBusinessDocument = async (documentId, decision) => {
    if (!isAdmin) throw new Error('دسترسی مدیر تأیید نشده است.');
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) throw new Error('نشست مدیر معتبر نیست.');
    const { error } = await supabase.from('business_documents').update({
      status: decision === 'approve' ? 'approved' : 'rejected',
      reviewer_note: decision === 'approve' ? null : 'مدرک نیازمند اصلاح است.',
      reviewed_by: userData.user.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', documentId);
    if (error) throw error;
    await refreshAdminWorkspace();
  };

  const replySupportTicket = async (ticketId, reply) => {
    if (!isAdmin) throw new Error('دسترسی مدیر تأیید نشده است.');
    const text = String(reply || '').trim();
    if (!text || text.length > 5000) throw new Error('پاسخ باید بین ۱ تا ۵۰۰۰ نویسه باشد.');
    const { error } = await supabase.from('support_tickets').update({
      admin_reply: text,
      replied_at: new Date().toISOString(),
      status: 'in_progress',
    }).eq('id', ticketId);
    if (error) throw error;
    await refreshAdminWorkspace();
  };

  const submitSupportTicket = async ({ cat, msg }) => {
    if (!userId || !isSupabaseConfigured) throw new Error('برای ارسال درخواست پشتیبانی باید وارد حساب شوید.');
    const { data, error } = await supabase
      .from('support_tickets')
      .insert({ user_id: userId, category: cat, message: msg.trim() })
      .select('id, category, message, status, admin_reply, replied_at, created_at')
      .single();
    if (error) throw error;
    setSupportRequests((current) => [data, ...current]);
    return data;
  };

  const updateProductOrderFulfillment = async ({ orderId, status, carrier, trackingCode }) => {
    if (!userId || !isSupabaseConfigured) throw new Error('نشست معتبر فروشنده یافت نشد.');
    const { error } = await supabase.rpc('update_product_order_fulfillment', {
      p_order_id: orderId,
      p_status: status,
      p_carrier: carrier || null,
      p_tracking_code: trackingCode || null,
      p_note: null,
    });
    if (error) throw error;
    await refreshBusinessWorkspace();
  };

  const submitServiceOffer = async ({ requestId, amount, description }) => {
    const business = businesses[0];
    if (!userId || !business || !['shop', 'mobile'].includes(role)) {
      throw new Error('کسب‌وکار تعمیراتی معتبر یافت نشد.');
    }
    const { error } = await supabase.from('offers').insert({
      request_id: requestId,
      business_id: business.id,
      provider_id: userId,
      amount: Number(amount),
      currency: 'IRT',
      description: description?.trim() || null,
      status: 'submitted',
    });
    if (error) throw error;
    await refreshBusinessWorkspace();
  };

  const completeProviderServiceRequest = async (requestId) => {
    if (!userId || !isSupabaseConfigured || !['shop', 'mobile'].includes(role)) {
      throw new Error('نشست معتبر تعمیرکار یافت نشد.');
    }
    const { data, error } = await supabase.rpc('provider_complete_service_request', {
      p_request_id: requestId,
    });
    if (error) throw error;
    if (data !== true) throw new Error('تکمیل درخواست تأیید نشد.');
    await refreshBusinessWorkspace();
  };

  const deleteBusinessListing = async (listingId) => {
    const business = businesses[0];
    if (!business) throw new Error('کسب‌وکار معتبری یافت نشد.');
    const { error } = await supabase.from('listings').delete().eq('id', listingId).eq('business_id', business.id);
    if (error) throw error;
    await refreshBusinessWorkspace();
  };

  const addVehicle = async (vehicle) => {
    if (!userId || !isSupabaseConfigured || role !== 'driver') {
      Alert.alert('نیاز به ورود', 'برای ذخیره خودرو باید با حساب راننده وارد شوید.');
      return;
    }
    try {
      const { error } = await supabase.from('vehicles').insert({
        owner_id: userId,
        model: vehicle.name,
        vehicle_class: vehicle.cls,
      });
      if (error) throw error;
      setVehicles(await fetchDriverVehicles(userId));
    } catch (error) {
      Alert.alert('ذخیره خودرو ناموفق بود', error?.message || 'دوباره تلاش کنید.');
    }
  };

  const submitRequest = async ({ vehicle, vehicleId, desc, photo, time, location }) => {
    if (!isSupabaseConfigured || !userId || role !== 'driver') {
      Alert.alert('نیاز به ورود', 'برای ثبت درخواست باید با حساب راننده وارد شوید.');
      return;
    }
    if (!desc?.trim()) {
      Alert.alert('توضیح لازم است', 'شرح مشکل خودرو را وارد کنید.');
      return;
    }
    setRequestBusy(true);
    try {
      const { error } = await supabase.from('service_requests').insert({
        driver_id: userId,
        vehicle_id: vehicleId || null,
        vehicle_label: vehicle.trim(),
        city,
        description: [desc.trim(), location ? `مختصات محل خودرو: ${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}` : ''].filter(Boolean).join('\\n'),
        preferred_time: time || null,
        status: 'open',
      });
      if (error) throw error;
      await refreshDriverRequests();
      if (photo) Alert.alert('درخواست ثبت شد', 'درخواست در سرور ذخیره شد. بارگذاری عکس در نسخه بعدی فعال می‌شود.');
      setScreen('tabs');
      setTab('requests');
    } catch (error) {
      Alert.alert('ثبت درخواست ناموفق بود', error?.message || 'اتصال را بررسی و دوباره تلاش کنید.');
    } finally {
      setRequestBusy(false);
    }
  };

  const acceptOffer = async (reqIndex, offerIndex) => {
    const request = requests[reqIndex];
    const offer = request?.offers?.[offerIndex];
    if (!offer?.id) return;
    try {
      const { error } = await supabase.rpc('accept_service_offer', { p_offer_id: offer.id });
      if (error) throw error;
      await refreshDriverRequests();
    } catch (error) {
      Alert.alert('پذیرش پیشنهاد ناموفق بود', error?.message || 'دوباره تلاش کنید.');
    }
  };

  const scheduleRequest = async (reqIndex, slot) => {
    const request = requests[reqIndex];
    if (!request?.id) return;
    try {
      const { error } = await supabase.rpc('schedule_service_booking', {
        p_request_id: request.id,
        p_preferred_time: slot,
      });
      if (error) throw error;
      await refreshDriverRequests();
    } catch (error) {
      Alert.alert('زمان‌بندی ناموفق بود', error?.message || 'دوباره تلاش کنید.');
    }
  };

  const rateRequest = async (reqIndex, stars, comment) => {
    const request = requests[reqIndex];
    const offer = request?.offers?.find((item) => item.id === request.acceptedOfferId)
      || request?.offers?.[request.pick];
    if (!request?.id || !offer?.businessId || !Number.isInteger(stars) || stars < 1 || stars > 5) return;
    try {
      const { error } = await supabase.from('reviews').insert({
        request_id: request.id,
        driver_id: userId,
        business_id: offer.businessId,
        rating: stars,
        comment: comment?.trim() || null,
      });
      if (error) throw error;
      await refreshDriverRequests();
    } catch (error) {
      Alert.alert('ثبت امتیاز ناموفق بود', error?.message || 'دوباره تلاش کنید.');
    }
  };

  const sendChatMessage = async (reqIndex, text) => {
    const request = requests[reqIndex];
    if (!request?.conversationId || !userId || !text?.trim()) {
      Alert.alert('گفت‌وگو در دسترس نیست', 'پس از پذیرش پیشنهاد، گفت‌وگو فعال می‌شود.');
      return;
    }
    try {
      const { error } = await supabase.from('messages').insert({
        conversation_id: request.conversationId,
        sender_id: userId,
        body: text.trim(),
      });
      if (error) throw error;
      await refreshDriverRequests();
    } catch (error) {
      Alert.alert('ارسال پیام ناموفق بود', error?.message || 'دوباره تلاش کنید.');
    }
  };

  const openNotifications = () => setScreen('notifications');
  const markNotificationRead = async (id) => {
    if (!userId) return;
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', userId);
    if (error) {
      Alert.alert('به‌روزرسانی اعلان ناموفق بود', error.message || 'دوباره تلاش کنید.');
      return;
    }
    setNotifications((prev) => prev.map((item) => (item.id === id ? { ...item, read: true } : item)));
  };

  const activateSubscription = (plan) => {
    setSubscription({ ...plan, until: 'یک ماه دیگر (نمونهٔ آزمایشی)' });
  };

  let body;
  if (stage === 'loading') {
    body = (
      <View style={s.loading}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  } else if (stage === 'login') {
    body = <LoginScreen onVerified={handleVerified} />;
  } else if (stage === 'role') {
    body = <RoleScreen onPick={saveRole} warning={roleWarning} />;
  } else if (screen === 'detail') {
    body = (
      <DetailScreen
        business={selectedBusiness}
        onBack={() => setScreen('tabs')}
        onRequest={() => setScreen('requestForm')}
      />
    );
  } else if (screen === 'requestForm') {
    body = (
      <RequestFormScreen
        business={selectedBusiness}
        vehicles={vehicles}
        onBack={() => setScreen('detail')}
        onSubmit={submitRequest}
      />
    );
  } else if (screen === 'notifications') {
    body = (
      <NotificationsScreen
        notifications={notifications}
        onBack={() => setScreen('tabs')}
        onOpen={markNotificationRead}
      />
    );
  } else if (screen === 'chat') {
    body = (
      <ChatScreen
        request={requests[selectedRequestIndex]}
        onBack={() => setScreen('tabs')}
        onSend={(text) => sendChatMessage(selectedRequestIndex, text)}
      />
    );
  } else if (screen === 'vehicleDetail') {
    const history = requests.filter((r) => r.vehicle === selectedVehicle.name && r.status === 'انجام شد');
    body = (
      <VehicleDetailScreen
        vehicle={selectedVehicle}
        history={history}
        onBack={() => setScreen('tabs')}
        onOpenInvoice={(r) => { setSelectedInvoiceReq(r); setScreen('invoice'); }}
      />
    );
  } else if (screen === 'invoice') {
    body = <InvoiceScreen request={selectedInvoiceReq} onBack={() => setScreen('tabs')} />;
  } else if (screen === 'subscription') {
    body = (
      <SubscriptionScreen
        subscription={subscription}
        onBack={() => setScreen('tabs')}
        onActivate={activateSubscription}
      />
    );
  } else if (screen === 'support') {
    body = <SupportScreen onBack={() => setScreen('tabs')} onSubmit={submitSupportTicket} tickets={supportRequests} />;
  } else if (screen === 'admin' && isAdmin) {
    body = <AdminScreen workspace={adminWorkspace} loading={adminBusy} onRefresh={refreshAdminWorkspace} onReviewBusiness={reviewBusiness} onReviewDocument={reviewBusinessDocument} onReplyTicket={replySupportTicket} onBack={() => setScreen('tabs')} />;
  } else if (tab === 'roadside') {
    body = role === 'driver' ? <RoadsideDriverScreen /> : <RoadsideScreen />;
  } else if (tab === 'home') {
    body = (
      <HomeScreen
        role={role}
        city={city}
        setCity={setCity}
        unreadCount={unreadCount}
        onOpenNotifications={openNotifications}
        onOpenBusiness={(b) => { setSelectedBusiness(b); setScreen('detail'); }}
      />
    );
  } else if (tab === 'requests') {
    body = (
      <RequestsScreen
        requests={requests}
        onAccept={acceptOffer}
        onSchedule={scheduleRequest}
        onRate={rateRequest}
        onOpenChat={(i) => { setSelectedRequestIndex(i); setScreen('chat'); }}
        onOpenInvoice={(r) => { setSelectedInvoiceReq(r); setScreen('invoice'); }}
      />
    );
  } else if (tab === 'vehicles') {
    body = (
      <VehiclesScreen
        vehicles={vehicles}
        onAdd={addVehicle}
        onOpenVehicle={(v) => { setSelectedVehicle(v); setScreen('vehicleDetail'); }}
      />
    );
  } else if (tab === 'business') {
    body = (
      <BusinessScreen
        role={role}
        subscription={subscription}
        listings={listings}
        businesses={businesses}
        orders={businessOrders}
        serviceRequests={serviceRequests}
        activeServiceRequests={activeServiceRequests}
        loading={businessBusy}
        onAdd={saveBusinessListing}
        onUpdate={saveBusinessListing}
        onDelete={deleteBusinessListing}
        onCreateBusiness={createBusinessProfile}
        onSubmitOffer={submitServiceOffer}
        onCompleteServiceRequest={completeProviderServiceRequest}
        onOpenSubscription={() => setScreen('subscription')}
      />
    );
  } else {
    body = (
      <ProfileScreen
        phone={phone}
        role={role}
        lowData={lowData}
        setLowData={setLowData}
        subscription={subscription}
        onOpenSubscription={() => setScreen('subscription')}
        onOpenSupport={() => setScreen('support')}
        onOpenAdmin={isAdmin ? () => setScreen('admin') : undefined}
        onLogout={logout}
      />
    );
  }

  const showTabBar = stage === 'app' && screen === 'tabs';
  const tabs = role === 'driver'
    ? ['home', 'roadside', 'requests', 'vehicles', 'profile']
    : role === 'roadside'
      ? ['roadside', 'profile']
      : ['home', 'business', 'requests', 'profile'];

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.content}>{body}</View>
      {showTabBar && <TabBar active={tab} onChange={setTab} tabs={tabs} />}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, padding: 16 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
