import React, { useState } from 'react';
import { View, TextInput, FlatList, Alert, StyleSheet, Switch, ActivityIndicator } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { AppText, Button, Card, Tag, Photo } from '../ui';
import { photos } from '../media';
import { colors, fa, font } from '../theme';

const isParts = (role) => role === 'parts';

function ProductOrderCard({ order, onUpdate }) {
  const [carrier, setCarrier] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [saving, setSaving] = useState(false);
  const shipment = order.product_shipments?.[0];
  let nextStatus = null;
  let actionLabel = '';
  if (order.status === 'paid') {
    nextStatus = 'processing';
    actionLabel = 'شروع آماده‌سازی';
  } else if (order.status === 'processing' && shipment?.status === 'packed') {
    nextStatus = 'shipped';
    actionLabel = 'ثبت ارسال سفارش';
  } else if (order.status === 'processing') {
    nextStatus = 'packed';
    actionLabel = 'ثبت بسته‌بندی';
  } else if (order.status === 'shipped') {
    nextStatus = 'delivered';
    actionLabel = 'ثبت تحویل سفارش';
  }

  const update = async () => {
    if (nextStatus === 'shipped' && (!carrier.trim() || !trackingCode.trim())) {
      Alert.alert('اطلاعات ارسال ناقص', 'نام شرکت حمل و کد رهگیری را وارد کنید.');
      return;
    }
    setSaving(true);
    try {
      await onUpdate({
        orderId: order.id,
        status: nextStatus,
        carrier,
        trackingCode,
      });
      Alert.alert('وضعیت سفارش ثبت شد', 'تغییر وضعیت در پایگاه داده ذخیره شد.');
    } catch (error) {
      Alert.alert('تغییر وضعیت ناموفق بود', error?.message || 'دوباره تلاش کنید.');
    } finally { setSaving(false); }
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
        <AppText bold>سفارش {String(order.id).slice(0, 8)}</AppText>
        <Tag>{statusLabel(order.status)}</Tag>
      </View>
      <AppText style={{ color: colors.gold2, marginTop: 6 }}>{fa(order.total)} {order.currency}</AppText>
      <AppText style={{ color: colors.muted, marginTop: 4 }}>{order.recipient_name} — {order.shipping_city}</AppText>
      {(order.product_order_items || []).map((line, index) => (
        <AppText key={index} style={{ color: colors.muted, marginTop: 4 }}>
          {line.listing_title} × {fa(line.quantity)}
        </AppText>
      ))}
      {shipment ? (
        <AppText style={{ color: colors.muted, marginTop: 6 }}>
          وضعیت ارسال: {statusLabel(shipment.status)} {shipment.tracking_code ? `— کد ${shipment.tracking_code}` : ''}
        </AppText>
      ) : null}
      {nextStatus === 'shipped' ? (
        <View style={{ marginTop: 8 }}>
          <TextInput value={carrier} onChangeText={setCarrier} placeholder="شرکت حمل‌ونقل" placeholderTextColor={colors.muted} style={s.input} />
          <TextInput value={trackingCode} onChangeText={setTrackingCode} placeholder="کد رهگیری مرسوله" placeholderTextColor={colors.muted} style={s.input} />
        </View>
      ) : null}
      {nextStatus ? (
        <Button title={saving ? 'در حال ثبت...' : actionLabel} disabled={saving} style={{ marginTop: 8 }} onPress={update} />
      ) : null}
    </Card>
  );
}

function ServiceRequestCard({ request, onSubmit }) {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!amount.trim() || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      Alert.alert('قیمت نامعتبر', 'مبلغ پیشنهادی را به تومان وارد کنید.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ requestId: request.id, amount: Number(amount), description });
      setAmount('');
      setDescription('');
      Alert.alert('پیشنهاد ثبت شد', 'پیشنهاد شما برای راننده ارسال شد.');
    } catch (error) {
      Alert.alert('ثبت پیشنهاد ناموفق بود', error?.message || 'وضعیت کسب‌وکار و اتصال را بررسی کنید.');
    } finally { setSaving(false); }
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
        <AppText bold>{request.vehicle_label}</AppText>
        <Tag>درخواست جدید</Tag>
      </View>
      <AppText style={{ color: colors.muted, marginTop: 6 }}>{request.city} — {request.preferred_time || 'زمان دلخواه ثبت نشده'}</AppText>
      <AppText style={{ marginTop: 8, lineHeight: 22 }}>{request.description}</AppText>
      <TextInput value={amount} onChangeText={setAmount} placeholder="مبلغ پیشنهادی به تومان" placeholderTextColor={colors.muted} keyboardType="number-pad" style={[s.input, { marginTop: 10 }]} />
      <TextInput value={description} onChangeText={setDescription} placeholder="توضیح پیشنهاد (اختیاری)" placeholderTextColor={colors.muted} multiline style={s.input} />
      <Button title={saving ? 'در حال ارسال...' : 'ارسال پیشنهاد قیمت'} disabled={saving} onPress={submit} />
    </Card>
  );
}

const statusLabel = (status) => ({
  pending_payment: 'در انتظار پرداخت',
  paid: 'پرداخت‌شده',
  processing: 'در حال آماده‌سازی',
  shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده',
  cancelled: 'لغوشده',
  refunded: 'مستردشده',
}[status] || status || 'نامشخص');

export default function BusinessScreen({
  role, subscription, listings, businesses = [], orders = [], serviceRequests = [], activeServiceRequests = [], loading = false,
  onAdd, onUpdate, onDelete, onCreateBusiness, onSubmitOffer, onCompleteServiceRequest, onUpdateOrder, onOpenSubscription,
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [compat, setCompat] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [genuine, setGenuine] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [businessCity, setBusinessCity] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [businessDescription, setBusinessDescription] = useState('');
  const [creatingBusiness, setCreatingBusiness] = useState(false);
  const [productForm, setProductForm] = useState({ id: null, name: '', category: 'موتور و متعلقات', description: '', price: '', stock: '1', compat: '', genuine: false });
  const [savingProduct, setSavingProduct] = useState(false);

  const parts = isParts(role);
  const itemLabel = parts ? 'قطعه' : 'خدمت';
  const business = businesses[0];
  const productListings = listings.filter((item) => item.listing_type === 'product');
  const serviceListings = listings.filter((item) => item.listing_type !== 'product');
  const productCategories = ['موتور و متعلقات', 'گیربکس و کلاچ', 'سیستم ترمز', 'جلوبندی و تعلیق', 'برق و الکترونیک', 'باتری و دینام', 'فیلتر روغن، هوا و کابین', 'سیستم خنک‌کننده', 'سوخت‌رسانی و انژکتور', 'بدنه و چراغ‌ها', 'لاستیک و رینگ', 'روغن و روانکارها', 'اگزوز و کاتالیزور', 'تسمه و زنجیر', 'سنسورها و ECU', 'لوازم مصرفی و سرویس'];

  const resetProductForm = () => setProductForm({ id: null, name: '', category: productCategories[0], description: '', price: '', stock: '1', compat: '', genuine: false });
  const saveProduct = async () => {
    if (!productForm.name.trim() || !Number.isFinite(Number(productForm.price)) || Number(productForm.price) <= 0 || !Number.isInteger(Number(productForm.stock)) || Number(productForm.stock) < 0) {
      Alert.alert('اطلاعات قطعه ناقص است', 'نام، قیمت معتبر و موجودی صحیح را وارد کنید.');
      return;
    }
    setSavingProduct(true);
    try {
      const payload = { ...productForm, listingType: 'product' };
      if (productForm.id) await onUpdate(payload); else await onAdd(payload);
      resetProductForm();
      Alert.alert('قطعه ثبت شد', 'اطلاعات قطعه در بازار مشترک ذخیره شد.');
    } catch (error) {
      Alert.alert('ثبت قطعه ناموفق بود', error?.message || 'اتصال و دسترسی کسب‌وکار را بررسی کنید.');
    } finally { setSavingProduct(false); }
  };

  const resetForm = () => {
    setName(''); setDescription(''); setCompat(''); setPrice('');
    setStock(''); setGenuine(false); setEditingId(null);
  };

  const save = async () => {
    if (!name.trim() || !price.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) {
      Alert.alert('اطلاعات ناقص', 'نام و قیمت معتبر و بزرگ‌تر از صفر وارد کنید.');
      return;
    }
    if (parts && (!stock.trim() || !Number.isInteger(Number(stock)) || Number(stock) < 0)) {
      Alert.alert('موجودی نامعتبر', 'موجودی باید یک عدد صحیح صفر یا بیشتر باشد.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        id: editingId,
        name: name.trim(),
        description: description.trim(),
        compat: compat.trim(),
        price: Number(price),
        stock: Number(stock) || 0,
        genuine,
      };
      if (editingId) await onUpdate(payload);
      else await onAdd(payload);
      resetForm();
      Alert.alert('ذخیره شد', editingId ? 'اطلاعات آگهی به‌روزرسانی شد.' : 'آگهی در پایگاه داده ثبت شد.');
    } catch (error) {
      Alert.alert('ذخیره ناموفق بود', error?.message || 'اتصال و دسترسی کسب‌وکار را بررسی کنید.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setName(item.name || item.title || '');
    setDescription(item.description || '');
    setCompat(item.compat || item.part_number || '');
    setPrice(String(item.price ?? ''));
    setStock(String(item.stock ?? item.stock_quantity ?? 0));
    setGenuine(Boolean(item.genuine ?? item.authenticity_guaranteed));
  };

  const confirmDelete = (item) => Alert.alert(
    'حذف آگهی',
    `آیا «${item.name || item.title}» حذف شود؟`,
    [
      { text: 'انصراف', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        try { await onDelete(item.id); }
        catch (error) { Alert.alert('حذف ناموفق بود', error?.message || 'دوباره تلاش کنید.'); }
      } },
    ],
  );

  const header = (
    <View>
      <AppText bold style={{ fontSize: 18, marginBottom: 10 }}>پنل کسب‌وکار</AppText>
      {!business ? (
        <Card>
          <AppText bold>ثبت کسب‌وکار</AppText>
          <AppText style={{ color: colors.muted, marginTop: 6, marginBottom: 10, lineHeight: 22 }}>
            اطلاعات کسب‌وکار را ثبت کنید. پس از بررسی مدیریت، امکان نمایش عمومی کالاها و خدمات فعال می‌شود.
          </AppText>
          <TextInput value={businessName} onChangeText={setBusinessName} placeholder="نام کسب‌وکار" placeholderTextColor={colors.muted} style={s.input} />
          <TextInput value={businessCity} onChangeText={setBusinessCity} placeholder="شهر" placeholderTextColor={colors.muted} style={s.input} />
          <TextInput value={businessPhone} onChangeText={setBusinessPhone} placeholder="شماره تماس (اختیاری)" placeholderTextColor={colors.muted} keyboardType="phone-pad" style={s.input} />
          <TextInput value={businessDescription} onChangeText={setBusinessDescription} placeholder="توضیحات (اختیاری)" placeholderTextColor={colors.muted} multiline style={[s.input, { minHeight: 70 }]} />
          <Button title={creatingBusiness ? 'در حال ثبت...' : 'ثبت برای بررسی مدیریت'} disabled={creatingBusiness} onPress={async () => {
            if (!businessName.trim() || !businessCity.trim()) {
              Alert.alert('اطلاعات ناقص', 'نام کسب‌وکار و شهر را وارد کنید.');
              return;
            }
            setCreatingBusiness(true);
            try {
              await onCreateBusiness({ name: businessName, city: businessCity, phone: businessPhone, description: businessDescription });
              setBusinessName(''); setBusinessCity(''); setBusinessPhone(''); setBusinessDescription('');
              Alert.alert('ثبت شد', 'درخواست ثبت کسب‌وکار برای بررسی ارسال شد.');
            } catch (error) {
              Alert.alert('ثبت ناموفق بود', error?.message || 'اطلاعات را بررسی و دوباره تلاش کنید.');
            } finally { setCreatingBusiness(false); }
          }} />
        </Card>
      ) : (
        <Card>
          <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText bold>{business.name}</AppText>
            <Tag>{business.verification_status === 'verified' && business.is_active ? 'تأییدشده' : 'در انتظار تأیید'}</Tag>
          </View>
          <AppText style={{ color: colors.muted, marginTop: 6 }}>{business.city || ''}</AppText>
          {business.verification_status !== 'verified' || !business.is_active ? (
            <AppText style={{ color: colors.gold2, marginTop: 8, fontSize: 12 }}>
              آگهی‌ها تا تأیید کسب‌وکار برای عموم نمایش داده نمی‌شوند.
            </AppText>
          ) : null}
        </Card>
      )}

      <Card style={!subscription && { borderColor: colors.gold }}>
        <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <AppText style={{ color: colors.muted, fontSize: 13 }}>اشتراک ماهانه</AppText>
            <AppText bold style={{ color: subscription ? colors.ok : colors.gold2, marginTop: 4 }}>
              {subscription ? `«${subscription.name}» فعال` : 'فعال نیست'}
            </AppText>
          </View>
          <Button title="مدیریت اشتراک" variant="ghost" style={{ width: 140 }} onPress={onOpenSubscription} />
        </View>
      </Card>

      {!parts && business?.verification_status === 'verified' && business?.is_active ? (
        <Card>
          <AppText bold style={{ marginBottom: 8 }}>فروش قطعات یدکی در کنار خدمات تعمیر</AppText>
          <AppText style={{ color: colors.muted, marginBottom: 8, lineHeight: 21 }}>تعمیرگاه و تعمیرکار سیار می‌توانند قطعات خود را در همان بازار مشترک همراه مکانیک عرضه کنند.</AppText>
          {productListings.map((item) => (
            <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 8 }}>
              <AppText bold>{item.title || item.name}</AppText>
              <AppText style={{ color: colors.muted, marginTop: 4 }}>{fa(item.price)} تومان · موجودی: {fa(item.stock_quantity ?? item.stock ?? 0)}</AppText>
              <View style={{ flexDirection: 'row-reverse', gap: 8, marginTop: 6 }}>
                <Button title="ویرایش" variant="ghost" style={{ flex: 1 }} onPress={() => setProductForm({ id: item.id, name: item.title || item.name || '', category: productCategories.find((category) => (item.description || '').includes(category)) || productCategories[0], description: item.description || '', price: String(item.price ?? ''), stock: String(item.stock_quantity ?? item.stock ?? 0), compat: item.part_number || item.compat || '', genuine: Boolean(item.authenticity_guaranteed ?? item.genuine) })} />
                <Button title="حذف" variant="ghost" style={{ flex: 1 }} onPress={() => Alert.alert('حذف قطعه', 'این قطعه از بازار حذف شود؟', [{ text: 'انصراف', style: 'cancel' }, { text: 'حذف', style: 'destructive', onPress: () => onDelete(item.id).catch((error) => Alert.alert('حذف ناموفق', error?.message || 'دوباره تلاش کنید.')) }])} />
              </View>
            </View>
          ))}
          <TextInput value={productForm.name} onChangeText={(value) => setProductForm((old) => ({ ...old, name: value }))} placeholder="نام قطعه، مثلاً لنت ترمز جلو" placeholderTextColor={colors.muted} style={s.input} />
          <Picker selectedValue={productForm.category} onValueChange={(value) => setProductForm((old) => ({ ...old, category: value }))} style={{ color: colors.text, marginBottom: 8 }}>{productCategories.map((category) => <Picker.Item key={category} label={category} value={category} />)}</Picker>
          <TextInput value={productForm.description} onChangeText={(value) => setProductForm((old) => ({ ...old, description: value }))} placeholder="توضیحات و مدل‌های سازگار" placeholderTextColor={colors.muted} multiline style={[s.input, { minHeight: 70 }]} />
          <TextInput value={productForm.price} onChangeText={(value) => setProductForm((old) => ({ ...old, price: value.replace(/[^0-9]/g, '') }))} placeholder="قیمت به تومان" placeholderTextColor={colors.muted} keyboardType="number-pad" style={s.input} />
          <TextInput value={productForm.stock} onChangeText={(value) => setProductForm((old) => ({ ...old, stock: value.replace(/[^0-9]/g, '') }))} placeholder="موجودی" placeholderTextColor={colors.muted} keyboardType="number-pad" style={s.input} />
          <TextInput value={productForm.compat} onChangeText={(value) => setProductForm((old) => ({ ...old, compat: value }))} placeholder="کد فنی (اختیاری)" placeholderTextColor={colors.muted} style={s.input} />
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 10 }}><AppText style={{ marginLeft: 8 }}>تضمین اصالت کالا</AppText><Switch value={productForm.genuine} onValueChange={(value) => setProductForm((old) => ({ ...old, genuine: value }))} trackColor={{ true: colors.gold }} /></View>
          <Button title={savingProduct ? 'در حال ذخیره...' : productForm.id ? 'ذخیره تغییرات قطعه' : 'ثبت قطعه در بازار'} disabled={savingProduct} onPress={saveProduct} />
          {productForm.id ? <Button title="لغو ویرایش قطعه" variant="ghost" onPress={resetProductForm} /> : null}
        </Card>
      ) : null}
      <AppText bold style={{ marginTop: 8, marginBottom: 8 }}>
        {parts ? 'کالاها و موجودی ثبت‌شده' : 'خدمات ثبت‌شده'}
      </AppText>
      {!parts ? (
        <View>
          <AppText bold style={{ marginTop: 8, marginBottom: 8 }}>درخواست‌های در حال اجرا</AppText>
          {activeServiceRequests.length === 0 ? (
            <AppText style={{ color: colors.muted, marginBottom: 10 }}>درخواست پذیرفته‌شده‌ای برای این کسب‌وکار وجود ندارد.</AppText>
          ) : activeServiceRequests.map((request) => (
            <Card key={request.id}>
              <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText bold>{request.vehicle_label}</AppText>
                <Tag>{({ accepted: 'پذیرفته‌شده', scheduled: 'زمان‌بندی‌شده', in_progress: 'در حال انجام' })[request.bookingStatus] || request.bookingStatus}</Tag>
              </View>
              <AppText style={{ color: colors.muted, marginTop: 6 }}>{request.city} — {request.preferred_time || 'زمان دلخواه ثبت نشده'}</AppText>
              <AppText style={{ marginTop: 8, lineHeight: 22 }}>{request.description}</AppText>
              <Button title="ثبت اتمام خدمت" variant="ghost" style={{ marginTop: 10 }} onPress={() => Alert.alert(
                'تأیید اتمام خدمت',
                'آیا خدمت این درخواست واقعاً انجام شده است؟',
                [
                  { text: 'بازگشت', style: 'cancel' },
                  { text: 'تأیید و تکمیل', onPress: async () => {
                    try {
                      await onCompleteServiceRequest(request.id);
                      Alert.alert('ثبت شد', 'وضعیت درخواست به انجام‌شده تغییر کرد.');
                    } catch (error) {
                      Alert.alert('تکمیل ناموفق بود', error?.message || 'دسترسی و وضعیت درخواست را بررسی کنید.');
                    }
                  } },
                ],
              )} />
            </Card>
          ))}
          <AppText bold style={{ marginTop: 8, marginBottom: 8 }}>درخواست‌های جدید شهر شما</AppText>
          {business?.verification_status !== 'verified' || !business?.is_active ? (
            <AppText style={{ color: colors.muted, marginBottom: 10 }}>پس از تأیید کسب‌وکار، درخواست‌های شهر در این بخش نمایش داده می‌شوند.</AppText>
          ) : serviceRequests.length === 0 ? (
            <AppText style={{ color: colors.muted, marginBottom: 10 }}>در حال حاضر درخواست بازی برای شهر شما وجود ندارد.</AppText>
          ) : serviceRequests.map((request) => (
            <ServiceRequestCard key={request.id} request={request} onSubmit={onSubmitOffer} />
          ))}
        </View>
      ) : null}
    </View>
  );

  const footer = (
    <View>
      {(parts || orders.length > 0) ? (
        <View>
          <AppText bold style={{ marginTop: 12, marginBottom: 8 }}>سفارش‌های دریافتی قطعات</AppText>
          {orders.length === 0 ? (
            <Card><AppText style={{ color: colors.muted }}>هنوز سفارشی برای این کسب‌وکار ثبت نشده است.</AppText></Card>
          ) : orders.map((order) => (
            <ProductOrderCard key={order.id} order={order} onUpdate={onUpdateOrder} />
          ))}
        </View>
      ) : null}

      {business ? (
        <Card>
          <AppText bold style={{ marginBottom: 10 }}>{editingId ? 'ویرایش آگهی' : `افزودن ${itemLabel}`}</AppText>
          <TextInput value={name} onChangeText={setName} placeholder={parts ? 'نام قطعه، مثلاً لنت ترمز جلو' : 'نام خدمت، مثلاً تعویض روغن'} placeholderTextColor={colors.muted} style={s.input} />
          <TextInput value={description} onChangeText={setDescription} placeholder="توضیحات (اختیاری)" placeholderTextColor={colors.muted} multiline style={[s.input, { minHeight: 70 }]} />
          {parts ? (
            <TextInput value={compat} onChangeText={setCompat} placeholder="شماره فنی یا سازگاری خودرو" placeholderTextColor={colors.muted} style={s.input} />
          ) : null}
          <TextInput value={price} onChangeText={setPrice} placeholder="قیمت به تومان" placeholderTextColor={colors.muted} keyboardType="number-pad" style={s.input} />
          {parts ? (
            <TextInput value={stock} onChangeText={setStock} placeholder="موجودی" placeholderTextColor={colors.muted} keyboardType="number-pad" style={s.input} />
          ) : null}
          {parts ? (
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 12 }}>
              <AppText style={{ marginLeft: 8 }}>اصالت کالا تضمین می‌شود</AppText>
              <Switch value={genuine} onValueChange={setGenuine} trackColor={{ true: colors.gold }} />
            </View>
          ) : null}
          <Button title={saving ? 'در حال ذخیره...' : editingId ? 'ذخیره تغییرات' : 'ثبت در سامانه'} disabled={saving} onPress={save} />
          {editingId ? <Button title="لغو ویرایش" variant="ghost" onPress={resetForm} /> : null}
        </Card>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Photo uri={role === "parts" ? photos.parts : role === "roadside" ? photos.roadside : photos.workshop} style={{ width: "100%", height: 130, borderRadius: 12, marginBottom: 10 }} />
      {loading ? <ActivityIndicator color={colors.gold} style={{ marginBottom: 8 }} /> : null}
      <FlatList
        data={parts ? productListings : serviceListings}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        ListEmptyComponent={<AppText style={{ color: colors.muted, textAlign: 'center', paddingVertical: 10 }}>هنوز {itemLabel}ی ثبت نکرده‌اید.</AppText>}
        renderItem={({ item }) => (
          <Card style={{ padding: 10 }}>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12 }}>
              <Photo uri={parts ? photos.engine : photos.service} style={{ width: 88, height: 78, borderRadius: 9 }} />
              <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
              <AppText bold>{item.name || item.title}</AppText>
              {parts && item.genuine && <Tag>اصالت تضمین‌شده</Tag>}
            </View>
            {parts && item.compat ? <AppText style={{ color: colors.muted, marginTop: 4, fontSize: 13 }}>سازگاری: {item.compat}</AppText> : null}
            {item.description ? <AppText style={{ color: colors.muted, marginTop: 4 }}>{item.description}</AppText> : null}
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 6 }}>
              <AppText style={{ color: colors.gold2 }}>{fa(item.price)} تومان</AppText>
              {parts ? <AppText style={{ color: colors.muted }}>موجودی: {fa(item.stock)}</AppText> : null}
            </View>
            <View style={{ flexDirection: 'row-reverse', gap: 8, marginTop: 10 }}>
              <Button title="ویرایش" variant="ghost" style={{ flex: 1 }} onPress={() => startEdit(item)} />
              <Button title="حذف" variant="ghost" style={{ flex: 1 }} onPress={() => confirmDelete(item)} />
            </View>
              </View>
            </View>
          </Card>
        )}
        ListFooterComponent={footer}
      />
    </View>
  );
}

const s = StyleSheet.create({
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    color: colors.text,
    fontFamily: font.regular,
    textAlign: 'right',
  },
});
