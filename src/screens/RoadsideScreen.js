import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { AppText, Button, Card, Chip, Tag, Photo } from '../ui';
import { photos } from '../media';
import { colors, font, fa } from '../theme';
import { supabase, isSupabaseConfigured } from '../supabase';

const STATUS_LABELS = {
  requested: 'در انتظار تخصیص',
  assigned: 'تخصیص داده‌شده',
  accepted: 'پذیرفته‌شده',
  en_route: 'نیرو در مسیر',
  arrived: 'نیرو رسید',
  in_progress: 'در حال انجام',
  completed: 'تکمیل‌شده',
  cancelled: 'لغوشده',
};

const SERVICE_LABELS = {
  towing: 'یدک‌کش',
  battery: 'باتری',
  tire: 'پنچرگیری',
  fuel_delivery: 'سوخت‌رسانی',
  lockout: 'بازکردن در خودرو',
  roadside_repair: 'تعمیر در محل',
  other: 'سایر خدمات',
};

export default function RoadsideScreen({ allowRegistration = true }) {
  const [business, setBusiness] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [canManageFleet, setCanManageFleet] = useState(false);
  const [canManageTeam, setCanManageTeam] = useState(false);
  const [isBusinessOwner, setIsBusinessOwner] = useState(false);
  const [teamMembers, setTeamMembers] = useState([]);
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteRole, setInviteRole] = useState('technician');
  const [notice, setNotice] = useState('');
  const [fleet, setFleet] = useState([]);
  const [requests, setRequests] = useState([]);
  const [openRequests, setOpenRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('تهران');
  const [address, setAddress] = useState('');
  const [unitCode, setUnitCode] = useState('');
  const [unitLabel, setUnitLabel] = useState('');
  const [vehicleClass, setVehicleClass] = useState('light');

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError('اتصال به پایگاه داده تنظیم نشده است. این پنل در حالت نمایشی غیرفعال است.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData?.user) throw new Error('نشست کاربری معتبر نیست. دوباره وارد شوید.');

      const userId = authData.user.id;
      setCurrentUserId(userId);
      const [ownerResult, memberResult] = await Promise.all([
        supabase.from('businesses').select('id').eq('owner_id', userId).eq('business_type', 'roadside'),
        supabase.from('business_members').select('business_id,member_role').eq('user_id', userId).eq('status', 'active'),
      ]);
      if (ownerResult.error) throw ownerResult.error;
      if (memberResult.error) throw memberResult.error;

      const ownerIds = (ownerResult.data ?? []).map((item) => item.id);
      const memberRows = memberResult.data ?? [];
      const businessIds = [...new Set([...ownerIds, ...memberRows.map((item) => item.business_id)])];
      if (!businessIds.length) {
        setBusiness(null);
        setCanManageFleet(false);
        setCanManageTeam(false);
        setIsBusinessOwner(false);
        setTeamMembers([]);
        setFleet([]);
        setRequests([]);
        setOpenRequests([]);
        return;
      }

      const { data: ownedBusiness, error: businessError } = await supabase
        .from('businesses')
        .select('id,owner_id,name,phone,city,address,verification_status,is_active,business_type')
        .in('id', businessIds)
        .eq('business_type', 'roadside')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (businessError) throw businessError;
      setBusiness(ownedBusiness ?? null);
      const memberRole = memberRows.find((item) => item.business_id === ownedBusiness?.id)?.member_role;
      const isOwner = ownedBusiness?.owner_id === userId;
      setIsBusinessOwner(isOwner);
      setCanManageFleet(isOwner || ['manager', 'operator', 'dispatcher'].includes(memberRole));
      setCanManageTeam(isOwner || memberRole === 'manager');

      if (!ownedBusiness) {
        setTeamMembers([]);
        setFleet([]);
        setRequests([]);
        setOpenRequests([]);
        return;
      }

      const [fleetResult, requestResult, openResult, teamResult] = await Promise.all([
        supabase
          .from('roadside_fleet')
          .select('id,unit_code,vehicle_label,vehicle_class,plate_number,is_active')
          .eq('business_id', ownedBusiness.id)
          .order('created_at', { ascending: false }),
        supabase
          .from('roadside_requests')
          .select('id,vehicle_label,vehicle_class,service_type,city,description,status,priority,created_at')
          .eq('assigned_business_id', ownedBusiness.id)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('roadside_requests')
          .select('id,vehicle_label,vehicle_class,service_type,city,description,status,priority,created_at')
          .eq('status', 'requested')
          .eq('city', ownedBusiness.city)
          .is('assigned_business_id', null)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('business_members')
          .select('id,user_id,member_role,status,created_at')
          .eq('business_id', ownedBusiness.id)
          .order('created_at', { ascending: false }),
      ]);
      if (fleetResult.error) throw fleetResult.error;
      if (requestResult.error) throw requestResult.error;
      if (openResult.error) throw openResult.error;
      if (teamResult.error) throw teamResult.error;
      setTeamMembers(teamResult.data ?? []);

      const assignedRows = requestResult.data ?? [];
      const assignedIds = assignedRows.map((item) => item.id);
      let locationMap = {};
      if (assignedIds.length) {
        const { data: locations, error: locationError } = await supabase
          .from('roadside_request_locations')
          .select('request_id,pickup_address')
          .in('request_id', assignedIds);
        if (locationError) throw locationError;
        locationMap = Object.fromEntries((locations ?? []).map((item) => [item.request_id, item.pickup_address]));
      }
      let assignmentMap = {};
      if (assignedIds.length) {
        const { data: assignmentRows, error: assignmentError } = await supabase
          .from('roadside_assignments')
          .select('id,request_id,status,assigned_user_id')
          .in('request_id', assignedIds);
        if (assignmentError) throw assignmentError;
        assignmentMap = Object.fromEntries((assignmentRows ?? []).map((item) => [item.request_id, item]));
      }
      setFleet(fleetResult.data ?? []);
      setRequests(assignedRows.map((item) => ({
        ...item,
        pickup_address: locationMap[item.id] || 'نشانی در دسترس نیست',
        assignment_id: assignmentMap[item.id]?.id ?? null,
        assignment_status: assignmentMap[item.id]?.status ?? null,
        assigned_user_id: assignmentMap[item.id]?.assigned_user_id ?? null,
      })));
      setOpenRequests(openResult.data ?? []);
    } catch (e) {
      setError(e?.message || 'دریافت اطلاعات پنل امداد خودرو ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const createBusiness = async () => {
    if (!isSupabaseConfigured || !supabase) { setError('اتصال به پایگاه داده برقرار نیست.'); return; }
    if (!businessName.trim() || !city.trim()) {
      setError('نام کسب‌وکار و شهر را وارد کنید.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData?.user) throw new Error('نشست کاربری معتبر نیست.');
      const { error: insertError } = await supabase.from('businesses').insert({
        owner_id: authData.user.id,
        business_type: 'roadside',
        name: businessName.trim(),
        phone: phone.trim() || authData.user.phone || null,
        city: city.trim(),
        address: address.trim() || null,
      });
      if (insertError) throw insertError;
      setBusinessName('');
      setPhone('');
      setAddress('');
      await load();
    } catch (e) {
      setError(e?.message || 'ثبت کسب‌وکار امداد خودرو ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const dispatchRequest = async (requestId) => {
    if (!business?.id || !canManageFleet || !supabase) return;
    setSaving(true);
    setError('');
    try {
      const { error: invokeError } = await supabase.functions.invoke('assign-roadside-request', {
        body: { request_id: requestId, business_id: business.id },
      });
      if (invokeError) throw invokeError;
      await load();
    } catch (e) {
      setError(e?.message || 'تخصیص درخواست ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const updateAssignment = async (assignmentId, status) => {
    if (!assignmentId || !supabase) return;
    setSaving(true);
    setError('');
    try {
      const { error: invokeError } = await supabase.functions.invoke('update-roadside-assignment', {
        body: { assignment_id: assignmentId, status },
      });
      if (invokeError) throw invokeError;
      await load();
    } catch (e) {
      setError(e?.message || 'به‌روزرسانی وضعیت مأموریت ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const inviteMember = async () => {
    if (!business?.id || !canManageTeam || !invitePhone.trim() || !supabase) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { error: inviteError } = await supabase.functions.invoke('create-business-invitation', {
        body: { business_id: business.id, phone: invitePhone.trim(), member_role: inviteRole },
      });
      if (inviteError) throw inviteError;
      setInvitePhone('');
      setNotice('اگر حسابی با این شماره وجود داشته باشد، دعوت ارسال می‌شود.');
      await load();
    } catch (e) {
      setError(e?.message || 'ارسال دعوت عضویت ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  const addFleetUnit = async () => {
    if (!isSupabaseConfigured || !supabase || !business?.id || !canManageFleet) return;
    if (!unitCode.trim() || !unitLabel.trim()) {
      setError('کد ناوگان و مشخصات خودرو را وارد کنید.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const { error: insertError } = await supabase.from('roadside_fleet').insert({
        business_id: business.id,
        unit_code: unitCode.trim(),
        vehicle_label: unitLabel.trim(),
        vehicle_class: vehicleClass,
      });
      if (insertError) throw insertError;
      setUnitCode('');
      setUnitLabel('');
      await load();
    } catch (e) {
      setError(e?.message || 'ثبت خودروی ناوگان ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <View style={s.center}><ActivityIndicator color={colors.gold} /></View>;
  }

  return (
    <ScrollView
      contentContainerStyle={{ paddingBottom: 24 }}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.gold} />}
    >
      <Photo uri={photos.roadside} style={{ width: '100%', height: 135, borderRadius: 12, marginBottom: 12 }} />
      <AppText bold style={s.heading}>پنل امداد خودرو</AppText>
      <AppText style={s.subheading}>مدیریت کسب‌وکار، ناوگان و مأموریت‌های تخصیص‌یافته</AppText>

      {!!error && (
        <Card style={{ borderColor: '#9b5555' }}>
          <AppText style={{ color: '#f0a0a0', fontSize: 13 }}>{error}</AppText>
        </Card>
      )}

      {!business ? (allowRegistration ? (
        <Card>
          <AppText bold style={s.sectionTitle}>ثبت کسب‌وکار امداد خودرو</AppText>
          <AppText style={s.help}>پس از ثبت، مدارک کسب‌وکار باید توسط مدیریت بررسی و تأیید شود.</AppText>
          <TextInput value={businessName} onChangeText={setBusinessName} placeholder="نام شرکت یا واحد امداد" placeholderTextColor={colors.muted} style={s.input} />
          <TextInput value={phone} onChangeText={setPhone} placeholder="شماره تماس" keyboardType="phone-pad" placeholderTextColor={colors.muted} style={s.input} />
          <TextInput value={city} onChangeText={setCity} placeholder="شهر" placeholderTextColor={colors.muted} style={s.input} />
          <TextInput value={address} onChangeText={setAddress} placeholder="نشانی دفتر یا پایگاه (اختیاری)" placeholderTextColor={colors.muted} style={s.input} />
          <Button title={saving ? 'در حال ثبت...' : 'ثبت کسب‌وکار'} disabled={saving} onPress={createBusiness} />
        </Card>
      ) : (
        <Card><AppText style={s.empty}>این حساب هنوز عضو هیچ کسب‌وکار امداد خودروی فعالی نیست.</AppText></Card>
      )) : (
        <>
          <Card>
            <View style={s.row}>
              <AppText bold style={{ fontSize: 16 }}>{business.name}</AppText>
              <Tag>{business.verification_status === 'verified' ? 'تأییدشده' : 'در انتظار تأیید'}</Tag>
            </View>
            <AppText style={s.help}>{business.city}{business.address ? ' — ' + business.address : ''}</AppText>
            {business.verification_status !== 'verified' && (
              <AppText style={{ color: colors.gold2, fontSize: 12, marginTop: 8 }}>
                تا تأیید مدارک، کسب‌وکار در بازار عمومی فعال نمی‌شود.
              </AppText>
            )}
          </Card>

          <Card>
            <View style={s.row}>
              <AppText bold style={s.sectionTitle}>اعضای تیم</AppText>
              <Tag>{fa(teamMembers.length)} عضو</Tag>
            </View>
            {teamMembers.map((member) => (
              <View key={member.id} style={s.listItem}>
                <View style={{ flex: 1 }}>
                  <AppText bold>{member.user_id.slice(0, 8)}…{member.user_id.slice(-4)}</AppText>
                  <AppText style={s.help}>{member.member_role}</AppText>
                </View>
                <Tag>{member.status === 'active' ? 'فعال' : member.status === 'invited' ? 'دعوت‌شده' : member.status}</Tag>
              </View>
            ))}
            {!teamMembers.length && <AppText style={s.empty}>هنوز عضوی ثبت نشده است.</AppText>}
            {canManageTeam ? (
              <>
                <TextInput value={invitePhone} onChangeText={setInvitePhone} placeholder="شماره موبایل عضو جدید" keyboardType="phone-pad" placeholderTextColor={colors.muted} style={s.input} />
                <View style={s.wrap}>
                  {[
                    ['operator','اپراتور'],
                    ['technician','تعمیرکار/امدادگر'],
                    ['dispatcher','مسئول اعزام'],
                    ['inventory_manager','مسئول انبار'],
                    ['finance_viewer','مشاهده‌گر مالی'],
                    ...(isBusinessOwner ? [['manager','مدیر']]:[]),
                  ].map(([key,label]) => (
                    <Chip key={key} title={label} active={inviteRole===key} onPress={()=>setInviteRole(key)} />
                  ))}
                </View>
                <Button title={saving ? 'در حال ارسال...' : 'ارسال دعوت عضویت'} disabled={saving || !invitePhone.trim()} onPress={inviteMember} />
              </>
            ) : (
              <AppText style={s.help}>مدیریت اعضا فقط برای مالک یا مدیر کسب‌وکار فعال است.</AppText>
            )}
            {!!notice && <AppText style={{ color: colors.gold2, fontSize: 12, marginTop: 8 }}>{notice}</AppText>}
          </Card>

          <Card>
            <AppText bold style={s.sectionTitle}>ناوگان امداد</AppText>
            <AppText style={s.help}>خودروهای عملیاتی و واحدهای اعزام را ثبت کنید.</AppText>
            {fleet.map((unit) => (
              <View key={unit.id} style={s.listItem}>
                <View style={{ flex: 1 }}>
                  <AppText bold>{unit.vehicle_label}</AppText>
                  <AppText style={s.help}>کد: {unit.unit_code} — {unit.vehicle_class === 'heavy' ? 'سنگین' : 'سبک'}</AppText>
                </View>
                <Tag>{unit.is_active ? 'فعال' : 'غیرفعال'}</Tag>
              </View>
            ))}
            {!fleet.length && <AppText style={s.empty}>هنوز خودرویی به ناوگان اضافه نشده است.</AppText>}
            {canManageFleet ? (
              <>
                <TextInput value={unitCode} onChangeText={setUnitCode} placeholder="کد ناوگان، مانند TOW-01" placeholderTextColor={colors.muted} style={s.input} />
                <TextInput value={unitLabel} onChangeText={setUnitLabel} placeholder="نوع خودرو، مانند یدک‌کش سبک" placeholderTextColor={colors.muted} style={s.input} />
                <View style={s.row}>
                  <Chip title="سبک" active={vehicleClass === 'light'} onPress={() => setVehicleClass('light')} />
                  <Chip title="سنگین" active={vehicleClass === 'heavy'} onPress={() => setVehicleClass('heavy')} />
                </View>
                <Button title={saving ? 'در حال ثبت...' : 'افزودن به ناوگان'} disabled={saving} onPress={addFleetUnit} />
              </>
            ) : (
              <AppText style={s.help}>دسترسی این عضو فقط برای مشاهدهٔ ناوگان است.</AppText>
            )}
          </Card>

          <Card>
            <View style={s.row}>
              <AppText bold style={s.sectionTitle}>درخواست‌های جدید شهر شما</AppText>
              <Tag>{fa(openRequests.length)} مورد</Tag>
            </View>
            {!openRequests.length && <AppText style={s.empty}>درخواست جدیدی در شهر شما موجود نیست یا کسب‌وکار هنوز تأیید نشده است.</AppText>}
            {openRequests.map((item) => (
              <View key={item.id} style={s.requestItem}>
                <View style={s.row}>
                  <AppText bold>{SERVICE_LABELS[item.service_type] || SERVICE_LABELS.other}</AppText>
                  <Tag>{item.vehicle_class === 'heavy' ? 'سنگین' : 'سبک'}</Tag>
                </View>
                <AppText style={s.help}>{item.vehicle_label} — {item.city}</AppText>
                {!!item.description && <AppText style={s.help}>{item.description}</AppText>}
                {item.priority === 'urgent' && <AppText style={{ color: '#f0a05a', fontSize: 12 }}>اولویت فوری</AppText>}
                {canManageFleet && <Button title={saving ? 'در حال تخصیص...' : 'پذیرش و تخصیص'} disabled={saving || business.verification_status !== 'verified' || !business.is_active} onPress={() => dispatchRequest(item.id)} />}
              </View>
            ))}
          </Card>

          <Card>
            <View style={s.row}>
              <AppText bold style={s.sectionTitle}>مأموریت‌های تخصیص‌یافته</AppText>
              <Tag>{fa(requests.length)} مورد</Tag>
            </View>
            {requests.map((item) => (
              <View key={item.id} style={s.requestItem}>
                <View style={s.row}>
                  <AppText bold>{SERVICE_LABELS[item.service_type] || SERVICE_LABELS.other}</AppText>
                  <Tag>{STATUS_LABELS[item.status] || item.status}</Tag>
                </View>
                <AppText style={s.help}>{item.vehicle_label} — {item.vehicle_class === 'heavy' ? 'سنگین' : 'سبک'} — {item.city}</AppText>
                <AppText style={s.help}>{item.pickup_address}</AppText>
                {item.priority === 'urgent' && <AppText style={{ color: '#f0a05a', fontSize: 12 }}>اولویت فوری</AppText>}
                {item.assignment_id && (
                  <View style={s.row}>
                    {item.assignment_status === 'assigned' && (canManageFleet || item.assigned_user_id === currentUserId) && (
                      <>
                        <Button title="پذیرفتن مأموریت" disabled={saving} onPress={() => updateAssignment(item.assignment_id, 'accepted')} />
                        <Button title="رد مأموریت" disabled={saving} onPress={() => updateAssignment(item.assignment_id, 'declined')} />
                      </>
                    )}
                    {item.assignment_status === 'accepted' && (canManageFleet || item.assigned_user_id === currentUserId) && (
                      <Button title="حرکت به محل" disabled={saving} onPress={() => updateAssignment(item.assignment_id, 'en_route')} />
                    )}
                    {item.assignment_status === 'en_route' && (canManageFleet || item.assigned_user_id === currentUserId) && (
                      <Button title="ثبت رسیدن" disabled={saving} onPress={() => updateAssignment(item.assignment_id, 'arrived')} />
                    )}
                    {item.assignment_status === 'arrived' && (canManageFleet || item.assigned_user_id === currentUserId) && (
                      <Button title="شروع عملیات" disabled={saving} onPress={() => updateAssignment(item.assignment_id, 'in_progress')} />
                    )}
                    {item.assignment_status === 'in_progress' && (canManageFleet || item.assigned_user_id === currentUserId) && (
                      <Button title="اتمام عملیات" disabled={saving} onPress={() => updateAssignment(item.assignment_id, 'completed')} />
                    )}
                  </View>
                )}
              </View>
            ))}
            {!requests.length && (
              <AppText style={s.empty}>فعلاً مأموریتی به این کسب‌وکار تخصیص داده نشده است.</AppText>
            )}
            <AppText style={s.help}>تغییر وضعیت مأموریت و تخصیص نیرو از مسیر امن سرور انجام می‌شود و در این نسخه هنوز فعال نشده است.</AppText>
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heading: { fontSize: 21, marginBottom: 4 },
  subheading: { color: colors.muted, fontSize: 12, marginBottom: 12 },
  sectionTitle: { fontSize: 16, marginBottom: 8 },
  help: { color: colors.muted, fontSize: 12, marginBottom: 8 },
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 14, fontSize: 13 },
  input: {
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
  row: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  listItem: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  requestItem: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 3 },
  wrap: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 4 },
});
