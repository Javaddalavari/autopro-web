import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AppText, Button, Card, Chip } from '../ui';
import { colors } from '../theme';
import { roleLabel } from '../data';
import { supabase, isSupabaseConfigured } from '../supabase';

const memberRoleLabel = {
  manager: 'مدیر',
  operator: 'اپراتور',
  technician: 'تعمیرکار / امدادگر',
  dispatcher: 'مسئول اعزام',
  inventory_manager: 'مسئول انبار',
  finance_viewer: 'مشاهده‌گر مالی',
};

function BusinessInvitations() {
  const [items,setItems] = useState([]);
  const [loading,setLoading] = useState(true);
  const [busyId,setBusyId] = useState(null);
  const [error,setError] = useState('');

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) { setLoading(false); return; }
    setLoading(true);
    setError('');
    try {
      const {data:authData,error:authError} = await supabase.auth.getUser();
      if (authError || !authData?.user) throw new Error('نشست کاربری معتبر نیست.');
      const {data,error:queryError} = await supabase.from('business_members')
        .select('id,business_id,member_role,created_at')
        .eq('user_id',authData.user.id)
        .eq('status','invited')
        .order('created_at',{ascending:false});
      if (queryError) throw queryError;
      setItems(data ?? []);
    } catch(e) {
      setError(e?.message || 'دریافت دعوت‌ها ناموفق بود.');
    } finally {
      setLoading(false);
    }
  },[]);

  useEffect(()=>{ load(); },[load]);

  const accept = async (membershipId) => {
    if (!supabase) return;
    setBusyId(membershipId);
    setError('');
    try {
      const {error:invokeError} = await supabase.functions.invoke('accept-business-invitation', {
        body: { membership_id: membershipId },
      });
      if (invokeError) throw invokeError;
      await load();
    } catch(e) {
      setError(e?.message || 'پذیرش دعوت ناموفق بود.');
    } finally {
      setBusyId(null);
    }
  };

  if (!isSupabaseConfigured) return null;
  return (
    <Card>
      <AppText bold style={{marginBottom:8}}>دعوت‌های کسب‌وکار</AppText>
      {loading ? <ActivityIndicator color={colors.gold}/> : null}
      {!loading && !items.length && <AppText style={{color:colors.muted,fontSize:12}}>دعوت فعالی ندارید.</AppText>}
      {items.map(item=>(
        <View key={item.id} style={{paddingVertical:8,borderTopWidth:1,borderTopColor:colors.line}}>
          <AppText bold>{memberRoleLabel[item.member_role] || item.member_role}</AppText>
          <AppText style={{color:colors.muted,fontSize:11}}>شناسه کسب‌وکار: {item.business_id.slice(0,8)}…</AppText>
          <Button title={busyId===item.id?'در حال پذیرش...':'پذیرفتن دعوت'} disabled={!!busyId} onPress={()=>accept(item.id)}/>
        </View>
      ))}
      {!!error && <AppText style={{color:'#e08b8b',fontSize:12,marginTop:8}}>{error}</AppText>}
    </Card>
  );
}

export default function ProfileScreen({
  phone, role, lowData, setLowData, subscription,
  onOpenSubscription, onOpenSupport, onOpenAdmin, onLogout,
}) {
  return (
    <View>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>پروفایل</AppText>
      <Card>
        <AppText style={{ color: colors.muted, fontSize: 13 }}>شماره</AppText>
        <AppText style={{ marginBottom: 8 }}>{phone}</AppText>
        <AppText style={{ color: colors.muted, fontSize: 13 }}>نوع حساب</AppText>
        <AppText>{roleLabel[role]}</AppText>
      </Card>

      <BusinessInvitations />

      <Card style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText>حالت کم‌مصرف اینترنت</AppText>
        <Chip title={lowData ? 'روشن' : 'خاموش'} active={lowData} onPress={() => setLowData(!lowData)} />
      </Card>

      {role !== 'driver' && (
        <Card onPress={onOpenSubscription}>
          <AppText bold style={{ marginBottom: 6 }}>اشتراک ماهانه</AppText>
          <AppText style={{ color: subscription ? colors.ok : colors.muted }}>
            {subscription ? `«${subscription.name}» فعال` : 'فعال نیست — برای مدیریت لمس کنید'}
          </AppText>
        </Card>
      )}

      <Card onPress={onOpenSupport}>
        <AppText bold style={{ marginBottom: 6 }}>پشتیبانی و گزارش تخلف</AppText>
        <AppText style={{ color: colors.muted }}>برای ارسال پیام به تیم همراه مکانیک لمس کنید.</AppText>
      </Card>

      {onOpenAdmin ? <Button title="ورود به پنل مدیریت" variant="ghost" style={{ marginBottom: 12 }} onPress={onOpenAdmin} /> : null}
      <Button title="خروج" variant="ghost" onPress={onLogout} />
    </View>
  );
}
