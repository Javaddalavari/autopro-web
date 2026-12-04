import React, { useEffect, useReducer, useState } from 'react';
import { SafeAreaView, View, StyleSheet, ActivityIndicator } from 'react-native';
import { colors } from './theme';
import { sampleNotifications } from './data';
import TabBar from './TabBar';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { shouldShowRoleScreen } from './lib/profile-state';
import {
  authSessionReducer,
  initialAuthSessionState,
  innerScreensBlocked,
  initialAuthWiring,
  sessionIdentityFromSession,
  applyGetSessionResult,
  applyGetSessionError,
  applyAuthEvent,
  shouldCommitRoleSave,
} from './lib/profile-session';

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

// مراحل: auth (ورود/انتخاب نقش) → app (اپ اصلی با تب‌بار)
// درون app، screen می‌تواند یکی از این‌ها باشد:
// 'tabs' | 'detail' | 'requestForm' | 'notifications' | 'chat' | 'vehicleDetail'
// | 'invoice' | 'subscription' | 'support' | 'admin'
export default function Root() {
  // undefined = session still loading, null = signed out, object = signed in
  const [session, setSession] = useState(undefined);
  const [phone, setPhone] = useState('');
  const loginSyncWarningRef = React.useRef(null);

  // First reliable point for session identity: the wiring ref is updated
  // synchronously inside the auth callbacks (decisions in pure helpers from
  // profile-session.ts) so neither the render gate nor saveRole can ever
  // observe a stale session user.
  const wiringRef = React.useRef(initialAuthWiring());

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setSession(null);
      return;
    }
    let disposed = false;
    const commitSession = (s) => {
      if (disposed) return;
      setSession(s);
      if (s) setPhone(String(s.user.email || '').split('@')[0]);
    };
    supabase.auth.getSession()
      .then(({ data }) => {
        if (disposed) return;
        const userId = sessionIdentityFromSession(data.session);
        const nextWiring = applyGetSessionResult(wiringRef.current, userId);
        if (!nextWiring) return;
        wiringRef.current = nextWiring;
        dispatchProfile({ type: 'auth_get_session_resolved', userId });
        commitSession(data.session);
      })
      .catch((e) => {
        if (disposed) return;
        const decision = applyGetSessionError(wiringRef.current, disposed);
        if (decision === 'signed_out') {
          setSession(null);
        }
        console.error(
          'getSession failed',
          e && e.message ? e.message : String(e),
        );
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      if (disposed) return;
      const userId = sessionIdentityFromSession(s);
      wiringRef.current = applyAuthEvent(wiringRef.current, userId);
      dispatchProfile({ type: 'auth_state_changed', userId });
      commitSession(s);
    });
    return () => {
      disposed = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Profile/role state machine: see src/lib/profile-session.ts. It is a
  // pure reducer so tests exercise exactly this wiring. The render gate
  // below (innerScreensBlocked / profileUserId check) is driven by the
  // current session.user.id, so no inner screen can appear before that
  // user's own profile has been fetched — even before this effect runs.
  const [ps, dispatchProfile] = useReducer(authSessionReducer, initialAuthSessionState);

  useEffect(() => {
    const userId = session?.user?.id ?? null;
    dispatchProfile({ type: 'session_user_changed', userId });
    if (!isSupabaseConfigured || !userId) return undefined;
    let cancelled = false;
    supabase
      .from('profiles')
      .select('account_type, onboarding_completed')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          dispatchProfile({
            type: 'profile_load_failed',
            userId,
            warning: 'خواندن پروفایل ناموفق بود. اگر ثبت نقش خطا داد، خارج و دوباره وارد شوید تا پروفایل بازیابی شود.',
          });
        } else {
          dispatchProfile({
            type: 'profile_loaded',
            userId,
            profile: data ?? null,
            warning: loginSyncWarningRef.current,
          });
        }
        loginSyncWarningRef.current = null;
      });
    return () => {
      cancelled = true;
    };
  }, [session?.user?.id]);

  const saveRole = async (r) => {
    if (isSupabaseConfigured && session?.user) {
      const initiatorId = session.user.id;
      const initiatorEpoch = ps.epoch;
      const { error } = await supabase.rpc('set_my_account_type', { p_account_type: r });
      if (error) {
        throw new Error('ثبت نقش ناموفق بود. ' + (error.message || 'دوباره تلاش کنید.'));
      }
      if (!shouldCommitRoleSave(wiringRef.current, initiatorId)) return;
      dispatchProfile({ type: 'role_saved', userId: initiatorId, epoch: initiatorEpoch, role: r });
    }
  };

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

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Render-time identity gate: compares the CURRENT session.user.id directly
  // with the reducer state, independent of useEffect execution. Between a
  // session change and the effect run, this still blocks inner screens and
  // the previous user's role.
  const sessionUserId = session?.user?.id ?? null;
  const innerGate = innerScreensBlocked(ps, sessionUserId);

  const logout = () => {
    if (isSupabaseConfigured) supabase.auth.signOut();
    setPhone('');
    setTab('home');
    setScreen('tabs');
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
  if (session === undefined) {
    body = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  } else if (!session) {
    body = <LoginScreen onVerified={(p, extra) => { setPhone(p); loginSyncWarningRef.current = extra?.profileSyncFailed ? 'پروفایل شما همگام نشد. اگر ثبت نقش خطا داد، خارج و دوباره وارد شوید تا پروفایل بازیابی شود.' : null; }} />;
  } else if (innerGate) {
    body = (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  } else if (shouldShowRoleScreen(false, ps.profile) || !ps.role) {
    body = <RoleScreen onPick={saveRole} warning={ps.roleWarning} />;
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
    body = <SupportScreen onBack={() => setScreen('tabs')} onSubmit={() => {}} />;
  } else if (screen === 'admin') {
    body = <AdminScreen requestsCount={requests.length} onBack={() => setScreen('tabs')} />;
  } else if (tab === 'home') {
    body = (
      <HomeScreen
        role={ps.role}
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
    body = (
      <BusinessScreen
        role={ps.role}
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
        role={ps.role}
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

  const showTabBar = !!session && !!ps.role && screen === 'tabs';
  const tabs = ps.role === 'driver'
    ? ['home', 'requests', 'vehicles', 'profile']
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
});
