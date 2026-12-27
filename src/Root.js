import React, { useEffect, useState } from 'react';
import { SafeAreaView, View, StyleSheet, ActivityIndicator } from 'react-native';
import { colors } from './theme';
import { sampleNotifications } from './data';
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

  const [tab, setTab] = useState('home');
  const [screen, setScreen] = useState('tabs');
  const [selectedBusiness, setSelectedBusiness] = useState(null);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [selectedRequestIndex, setSelectedRequestIndex] = useState(null);
  const [selectedInvoiceReq, setSelectedInvoiceReq] = useState(null);

  const [city, setCity] = useState('تهران');
  const [vehicles, setVehicles] = useState([{ name: 'پژو ۲۰۶', cls: 'light' }]);
  const [requests, setRequests] = useState([]);
  const [lowData, setLowData] = useState(false);
  const [notifications, setNotifications] = useState(sampleNotifications());
  const [subscription, setSubscription] = useState(null);
  const [listings, setListings] = useState([]);
  const [, setSupportRequests] = useState([]);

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

  const logout = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    setStage('login');
    setRole(null);
    setPhone('');
    setUserId(null);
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
    setNotifications(sampleNotifications());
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

  const submitRequest = ({ vehicle, desc, photo, time }) => {
    const base = selectedBusiness.price;
    const offers = [
      { name: selectedBusiness.name, price: base },
      { name: 'پیشنهاد تعمیرگاه دوم', price: Math.round((base * 1.15) / 1000) * 1000 },
      { name: 'پیشنهاد تعمیرگاه سوم', price: Math.round((base * 0.92) / 1000) * 1000 },
    ];
    setRequests((prev) => [
      { vehicle, desc, photo: photo || null, time, offers, status: 'در انتظار', messages: [] },
      ...prev,
    ]);
    setScreen('tabs');
    setTab('requests');
  };

  const acceptOffer = (reqIndex, offerIndex) => {
    setRequests((prev) =>
      prev.map((r, i) => (i === reqIndex ? { ...r, status: 'پذیرفته شد', pick: offerIndex } : r))
    );
  };

  const scheduleRequest = (reqIndex, slot) => {
    setRequests((prev) =>
      prev.map((r, i) => (i === reqIndex ? { ...r, status: 'زمان‌بندی شد', scheduledTime: slot } : r))
    );
  };

  const completeRequest = (reqIndex) => {
    setRequests((prev) => prev.map((r, i) => (i === reqIndex ? { ...r, status: 'انجام شد' } : r)));
  };

  const rateRequest = (reqIndex, stars, comment) => {
    setRequests((prev) =>
      prev.map((r, i) => (i === reqIndex ? { ...r, rating: { stars, comment } } : r))
    );
  };

  const sendChatMessage = (reqIndex, text) => {
    setRequests((prev) =>
      prev.map((r, i) =>
        i === reqIndex ? { ...r, messages: [...(r.messages || []), { from: 'me', text }] } : r
      )
    );
  };

  const openNotifications = () => setScreen('notifications');
  const markNotificationRead = (id) =>
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));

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
    body = <SupportScreen onBack={() => setScreen('tabs')} onSubmit={(item) => setSupportRequests((prev) => [...prev, item])} />;
  } else if (screen === 'admin') {
    body = <AdminScreen requestsCount={requests.length} onBack={() => setScreen('tabs')} />;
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
        onComplete={completeRequest}
        onRate={rateRequest}
        onOpenChat={(i) => { setSelectedRequestIndex(i); setScreen('chat'); }}
        onOpenInvoice={(r) => { setSelectedInvoiceReq(r); setScreen('invoice'); }}
      />
    );
  } else if (tab === 'vehicles') {
    body = (
      <VehiclesScreen
        vehicles={vehicles}
        onAdd={(v) => setVehicles((p) => [...p, v])}
        onOpenVehicle={(v) => { setSelectedVehicle(v); setScreen('vehicleDetail'); }}
      />
    );
  } else if (tab === 'business') {
    body = role === 'driver' ? (
      <RoadsideScreen allowRegistration={false} />
    ) : (
      <BusinessScreen
        role={role}
        subscription={subscription}
        listings={listings}
        onAdd={(item) => setListings((p) => [...p, item])}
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
        onOpenAdmin={() => setScreen('admin')}
        onLogout={logout}
      />
    );
  }

  const showTabBar = stage === 'app' && screen === 'tabs';
  const tabs = role === 'driver'
    ? ['home', 'roadside', 'requests', 'vehicles', 'business', 'profile']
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
