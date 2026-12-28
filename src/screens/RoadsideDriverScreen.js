import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, TextInput, View, Linking } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { AppText, Button, Card, Chip, Tag, Photo } from '../ui';
import { photos } from '../media';
import { colors, font, fa } from '../theme';
import { supabase, isSupabaseConfigured } from '../supabase';

const SERVICES = [
  ['towing','یدک‌کش'],
  ['battery','باتری'],
  ['tire','پنچرگیری'],
  ['fuel_delivery','سوخت‌رسانی'],
  ['lockout','بازکردن در خودرو'],
  ['roadside_repair','تعمیر در محل'],
  ['other','سایر'],
];
const STATUS = {
  requested:'ثبت‌شده و در انتظار بررسی',
  assigned:'تخصیص به امدادگر',
  accepted:'پذیرفته‌شده',
  en_route:'امدادگر در مسیر',
  arrived:'امدادگر رسیده است',
  in_progress:'در حال انجام',
  completed:'تکمیل‌شده',
  cancelled:'لغوشده',
};

export default function RoadsideDriverScreen() {
  const [items,setItems] = useState([]);
  const [loading,setLoading] = useState(true);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [vehicleLabel,setVehicleLabel] = useState('');
  const [vehicleClass,setVehicleClass] = useState('light');
  const [serviceType,setServiceType] = useState('towing');
  const [city,setCity] = useState('تهران');
  const [pickupAddress,setPickupAddress] = useState('');
  const [description,setDescription] = useState('');
  const [priority,setPriority] = useState('normal');
  const [pickupPoint,setPickupPoint] = useState({latitude:35.6892,longitude:51.3890});
  const [pickupPointSelected,setPickupPointSelected] = useState(false);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError('اتصال به پایگاه داده تنظیم نشده است؛ ثبت درخواست واقعی غیرفعال است.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const {data:authData,error:authError} = await supabase.auth.getUser();
      if (authError || !authData?.user) throw new Error('نشست کاربری معتبر نیست.');
      const {data,error:queryError} = await supabase
        .from('roadside_requests')
        .select('id,vehicle_label,vehicle_class,service_type,city,status,priority,created_at')
        .eq('driver_id',authData.user.id)
        .order('created_at',{ascending:false})
        .limit(30);
      if (queryError) throw queryError;
      const requestRows = data ?? [];
      const ids = requestRows.map((item) => item.id);
      let locations = {};
      if (ids.length) {
        const {data:locationRows,error:locationError} = await supabase
          .from('roadside_request_locations')
          .select('request_id,pickup_address')
          .in('request_id',ids);
        if (locationError) throw locationError;
        locations = Object.fromEntries((locationRows ?? []).map((item) => [item.request_id,item.pickup_address]));
      }
      setItems(requestRows.map((item) => ({...item,pickup_address:locations[item.id] ?? 'نشانی در دسترس نیست'})));
    } catch(e) {
      setError(e?.message || 'دریافت درخواست‌های امداد ناموفق بود.');
    } finally {
      setLoading(false);
    }
  },[]);

  useEffect(()=>{ load(); },[load]);

  const submit = async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError('اتصال به پایگاه داده برقرار نیست.');
      return;
    }
    if (!vehicleLabel.trim() || !city.trim() || !pickupAddress.trim()) {
      setError('مشخصات خودرو، شهر و نشانی محل را کامل کنید.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const {data:authData,error:authError} = await supabase.auth.getUser();
      if (authError || !authData?.user) throw new Error('نشست کاربری معتبر نیست.');
      const {error:invokeError} = await supabase.functions.invoke('create-roadside-request', {
        body: {
          vehicle_label:vehicleLabel.trim(),
          vehicle_class:vehicleClass,
          service_type:serviceType,
          city:city.trim(),
          pickup_address:pickupAddress.trim(),
          pickup_latitude:pickupPointSelected ? pickupPoint.latitude : null,
          pickup_longitude:pickupPointSelected ? pickupPoint.longitude : null,
          description:description.trim() || null,
          priority,
        },
      });
      if (invokeError) throw invokeError;
      setVehicleLabel('');
      setPickupAddress('');
      setDescription('');
      setPriority('normal');
      await load();
    } catch(e) {
      setError(e?.message || 'ثبت درخواست امداد ناموفق بود.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <View style={s.center}><ActivityIndicator color={colors.gold}/></View>;

  return (
    <ScrollView contentContainerStyle={{paddingBottom:24}} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={colors.gold}/> }>
      <Photo uri={photos.roadside} style={{ width: "100%", height: 135, borderRadius: 12, marginBottom: 12 }} />
      <AppText bold style={s.heading}>امداد خودرو</AppText>
      <AppText style={s.sub}>ثبت درخواست امداد و پیگیری وضعیت اعزام</AppText>
      {!!error && <Card style={{borderColor:'#9b5555'}}><AppText style={{color:'#f0a0a0',fontSize:13}}>{error}</AppText></Card>}

      <Card>
        <AppText bold style={s.title}>ثبت درخواست جدید</AppText>
        <TextInput value={vehicleLabel} onChangeText={setVehicleLabel} placeholder="خودرو، مانند پژو ۲۰۶ یا کامیون ولوو" placeholderTextColor={colors.muted} style={s.input}/>
        <View style={s.row}>
          <Chip title="خودروی سبک" active={vehicleClass==='light'} onPress={()=>setVehicleClass('light')}/>
          <Chip title="خودروی سنگین" active={vehicleClass==='heavy'} onPress={()=>setVehicleClass('heavy')}/>
        </View>
        <AppText style={s.label}>نوع خدمت</AppText>
        <View style={s.wrap}>
          {SERVICES.map(([key,label])=><Chip key={key} title={label} active={serviceType===key} onPress={()=>setServiceType(key)}/>)}
        </View>
        <TextInput value={city} onChangeText={setCity} placeholder="شهر" placeholderTextColor={colors.muted} style={s.input}/>
        <TextInput value={pickupAddress} onChangeText={setPickupAddress} placeholder="نشانی دقیق محل خودرو" placeholderTextColor={colors.muted} style={s.input}/>
        <AppText style={s.label}>انتخاب نقطه دقیق روی نقشه گوگل</AppText>
        <MapView provider={PROVIDER_GOOGLE} style={{width:'100%',height:220,borderRadius:12,marginBottom:8}} initialRegion={{...pickupPoint,latitudeDelta:0.035,longitudeDelta:0.035}} onPress={(event)=>{setPickupPoint(event.nativeEvent.coordinate);setPickupPointSelected(true);}}>
          <Marker coordinate={pickupPoint} title="محل خرابی خودرو" draggable onDragEnd={(event)=>{setPickupPoint(event.nativeEvent.coordinate);setPickupPointSelected(true);}}/>
        </MapView>
        <AppText style={s.meta}>{pickupPointSelected ? `${pickupPoint.latitude.toFixed(5)}, ${pickupPoint.longitude.toFixed(5)}` : 'برای تعیین محل خرابی، نقشه را لمس کنید یا نشانگر را جابه‌جا کنید.'}</AppText>
        <Button title="بازکردن در Google Maps" variant="ghost" onPress={()=>Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${pickupPoint.latitude},${pickupPoint.longitude}`)} style={{marginBottom:10}}/>
        <TextInput value={description} onChangeText={setDescription} placeholder="توضیحات تکمیلی (اختیاری)" placeholderTextColor={colors.muted} multiline style={[s.input,{minHeight:72,textAlignVertical:'top'}]}/>
        <View style={s.row}>
          <Chip title="عادی" active={priority==='normal'} onPress={()=>setPriority('normal')}/>
          <Chip title="فوری" active={priority==='urgent'} onPress={()=>setPriority('urgent')}/>
        </View>
        <Button title={saving?'در حال ثبت...':'ثبت درخواست امداد'} disabled={saving} onPress={submit}/>
        <AppText style={s.privacy}>نشانی دقیق فقط برای راننده و طرف مجاز در فرآیند رسیدگی نمایش داده می‌شود.</AppText>
      </Card>

      <AppText bold style={s.title}>درخواست‌های من</AppText>
      {!items.length && <Card><AppText style={s.empty}>هنوز درخواست امدادی ثبت نکرده‌اید.</AppText></Card>}
      {items.map(item=>(
        <Card key={item.id}>
          <View style={s.row}>
            <AppText bold>{SERVICES.find(([key])=>key===item.service_type)?.[1] || 'امداد خودرو'}</AppText>
            <Tag>{STATUS[item.status] || item.status}</Tag>
          </View>
          <AppText style={s.meta}>{item.vehicle_label} — {item.vehicle_class==='heavy'?'سنگین':'سبک'} — {item.city}</AppText>
          <AppText style={s.meta}>{item.pickup_address}</AppText>
          {item.priority==='urgent' && <AppText style={{color:'#f0a05a',fontSize:12}}>اولویت فوری</AppText>}
          <AppText style={s.meta}>{new Date(item.created_at).toLocaleString('fa-IR')}</AppText>
        </Card>
      ))}
    </ScrollView>
  );
}

const s=StyleSheet.create({
  center:{flex:1,alignItems:'center',justifyContent:'center'},
  heading:{fontSize:21,marginBottom:4},
  sub:{color:colors.muted,fontSize:12,marginBottom:12},
  title:{fontSize:16,marginBottom:10},
  label:{color:colors.muted,fontSize:12,marginVertical:8},
  meta:{color:colors.muted,fontSize:12,marginTop:5},
  empty:{color:colors.muted,textAlign:'center',paddingVertical:12},
  privacy:{color:colors.muted,fontSize:11,marginTop:9},
  input:{backgroundColor:colors.surface2,borderWidth:1,borderColor:colors.line,borderRadius:10,padding:12,marginBottom:10,color:colors.text,fontFamily:font.regular,textAlign:'right'},
  row:{flexDirection:'row-reverse',justifyContent:'space-between',alignItems:'center',gap:8,marginVertical:7},
  wrap:{flexDirection:'row-reverse',flexWrap:'wrap',gap:4},
});
