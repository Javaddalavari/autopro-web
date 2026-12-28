import React, { useState } from 'react';
import { View, ScrollView, ActivityIndicator, Alert, TextInput } from 'react-native';
import { AppText, Button, Card, Chip, Tag, Photo } from '../ui';
import { photos } from '../media';
import { colors, fa } from '../theme';

const SECTIONS = [
  ['businesses', 'کسب‌وکارها'],
  ['docs', 'مدارک'],
  ['users', 'کاربران'],
  ['subs', 'اشتراک‌ها'],
  ['ads', 'آگهی‌ها'],
  ['requests', 'درخواست‌ها'],
  ['support', 'پشتیبانی'],
];

const roleLabels = { driver: 'راننده', shop: 'تعمیرگاه', mobile: 'تعمیرکار سیار', parts: 'فروشنده قطعات', roadside: 'امداد خودرو' };
const statusLabels = {
  pending: 'در انتظار بررسی', verified: 'تأییدشده', rejected: 'ردشده', suspended: 'تعلیق‌شده',
  approved: 'تأییدشده', active: 'فعال', expired: 'منقضی', cancelled: 'لغوشده',
  open: 'باز', accepted: 'پذیرفته‌شده', scheduled: 'زمان‌بندی‌شده',
  in_progress: 'در حال انجام', completed: 'تکمیل‌شده', shipped: 'ارسال‌شده',
  delivered: 'تحویل‌شده', pending_payment: 'در انتظار پرداخت',
};

function runReview(title, message, action) {
  Alert.alert(title, message, [
    { text: 'انصراف', style: 'cancel' },
    { text: 'تأیید عملیات', onPress: action },
  ]);
}

export default function AdminScreen({ workspace, loading, onRefresh, onReviewBusiness, onReviewDocument, onReplyTicket, onBack }) {
  const [section, setSection] = useState('businesses');
  const [replyDrafts, setReplyDrafts] = useState({});
  const data = workspace || {
    businesses: [], users: [], documents: [], subscriptions: [], listings: [], requests: [], tickets: [],
  };

  const renderBusiness = (item) => (
    <Card key={item.id}>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}>
        <AppText bold>{item.name}</AppText>
        <Tag>{statusLabels[item.verification_status] || item.verification_status}</Tag>
      </View>
      <AppText style={{ color: colors.muted, marginTop: 5 }}>
        {roleLabels[item.business_type] || item.business_type} — {item.city}
      </AppText>
      <AppText style={{ color: colors.muted, marginTop: 4 }}>
        {item.owner?.full_name || 'نام ثبت نشده'} — {item.owner?.phone || 'شماره ثبت نشده'}
      </AppText>
      {item.verification_status === 'pending' ? (
        <View style={{ flexDirection: 'row-reverse', gap: 8, marginTop: 10 }}>
          <Button title="تأیید کسب‌وکار" style={{ flex: 1 }} onPress={() => runReview('تأیید کسب‌وکار', 'پس از تأیید، آگهی‌های این کسب‌وکار می‌توانند عمومی شوند.', async () => {
            try { await onReviewBusiness(item.id, 'approve'); }
            catch (error) { Alert.alert('عملیات ناموفق', error?.message || 'دوباره تلاش کنید.'); }
          })} />
          <Button title="رد" variant="ghost" style={{ flex: 1 }} onPress={() => runReview('رد کسب‌وکار', 'وضعیت کسب‌وکار رد شود؟', async () => {
            try { await onReviewBusiness(item.id, 'reject'); }
            catch (error) { Alert.alert('عملیات ناموفق', error?.message || 'دوباره تلاش کنید.'); }
          })} />
        </View>
      ) : null}
    </Card>
  );

  const renderDocument = (item) => (
    <Card key={item.id}>
      <AppText bold>{item.document_type}</AppText>
      <AppText style={{ color: colors.muted, marginTop: 4 }}>شناسه کسب‌وکار: {String(item.business_id).slice(0, 8)}</AppText>
      <Tag>{statusLabels[item.status] || item.status}</Tag>
      {item.status === 'pending' ? (
        <View style={{ flexDirection: 'row-reverse', gap: 8, marginTop: 10 }}>
          <Button title="تأیید مدرک" style={{ flex: 1 }} onPress={() => runReview('تأیید مدرک', 'مدرک تأیید شود؟', async () => {
            try { await onReviewDocument(item.id, 'approve'); }
            catch (error) { Alert.alert('عملیات ناموفق', error?.message || 'دوباره تلاش کنید.'); }
          })} />
          <Button title="رد مدرک" variant="ghost" style={{ flex: 1 }} onPress={() => runReview('رد مدرک', 'مدرک رد شود؟', async () => {
            try { await onReviewDocument(item.id, 'reject'); }
            catch (error) { Alert.alert('عملیات ناموفق', error?.message || 'دوباره تلاش کنید.'); }
          })} />
        </View>
      ) : null}
    </Card>
  );

  const renderContent = () => {
    if (!workspace) return <AppText style={{ color: colors.muted }}>اطلاعات پنل مدیریت هنوز بارگذاری نشده است.</AppText>;
    if (section === 'businesses') return data.businesses.length ? data.businesses.map(renderBusiness) : <AppText style={{ color: colors.muted }}>کسب‌وکاری ثبت نشده است.</AppText>;
    if (section === 'docs') return data.documents.length ? data.documents.map(renderDocument) : <AppText style={{ color: colors.muted }}>مدرکی برای بررسی وجود ندارد.</AppText>;
    if (section === 'users') return data.users.map((item) => (
      <Card key={item.id}>
        <AppText bold>{item.full_name || 'کاربر بدون نام'}</AppText>
        <AppText style={{ color: colors.muted, marginTop: 4 }}>{item.phone || 'بدون شماره'} — {roleLabels[item.account_type] || item.account_type}</AppText>
        <AppText style={{ color: colors.muted, fontSize: 12 }}>{item.city || 'شهر ثبت نشده'}</AppText>
      </Card>
    ));
    if (section === 'subs') return data.subscriptions.length ? data.subscriptions.map((item) => (
      <Card key={item.id}>
        <AppText bold>{item.plan_code}</AppText>
        <AppText style={{ color: colors.gold2, marginTop: 4 }}>{fa(item.amount)} {item.currency}</AppText>
        <Tag>{statusLabels[item.status] || item.status}</Tag>
      </Card>
    )) : <AppText style={{ color: colors.muted }}>اشتراکی ثبت نشده است.</AppText>;
    if (section === 'ads') return data.listings.length ? data.listings.map((item) => (
      <Card key={item.id}>
        <AppText bold>{item.title}</AppText>
        <AppText style={{ color: colors.muted, marginTop: 4 }}>{item.listing_type === 'product' ? 'کالا' : 'خدمت'} — {fa(item.price)} {item.currency}</AppText>
        <Tag>{item.is_active ? 'فعال' : 'غیرفعال'}</Tag>
      </Card>
    )) : <AppText style={{ color: colors.muted }}>آگهی‌ای ثبت نشده است.</AppText>;
    if (section === 'requests') return data.requests.length ? data.requests.map((item) => (
      <Card key={item.id}>
        <AppText bold>{item.vehicle_label}</AppText>
        <AppText style={{ color: colors.muted, marginTop: 4 }}>{item.city} — {statusLabels[item.status] || item.status}</AppText>
        <AppText style={{ marginTop: 5 }}>{item.description}</AppText>
      </Card>
    )) : <AppText style={{ color: colors.muted }}>درخواستی ثبت نشده است.</AppText>;
    return data.tickets.length ? data.tickets.map((item) => (
      <Card key={item.id}>
        <AppText bold>{item.category}</AppText>
        <AppText style={{ marginTop: 5 }}>{item.message}</AppText>
        <Tag>{statusLabels[item.status] || item.status}</Tag>
        {item.admin_reply ? (
          <View style={{ marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: colors.surface }}>
            <AppText bold style={{ color: colors.gold2, fontSize: 12 }}>پاسخ ثبت‌شده</AppText>
            <AppText style={{ marginTop: 4 }}>{item.admin_reply}</AppText>
          </View>
        ) : null}
        {item.status !== 'closed' ? (
          <View style={{ marginTop: 10 }}>
            <TextInput
              value={replyDrafts[item.id] || ''}
              onChangeText={(value) => setReplyDrafts((old) => ({ ...old, [item.id]: value }))}
              multiline
              maxLength={5000}
              placeholder="پاسخ برای کاربر…"
              placeholderTextColor={colors.muted}
              style={{ minHeight: 82, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 10, color: colors.text, textAlign: 'right', textAlignVertical: 'top' }}
            />
            <Button title="ارسال پاسخ" disabled={!(replyDrafts[item.id] || '').trim()} onPress={async () => {
              try {
                await onReplyTicket(item.id, replyDrafts[item.id]);
                setReplyDrafts((old) => ({ ...old, [item.id]: '' }));
              } catch (error) {
                Alert.alert('ارسال پاسخ ناموفق بود', error?.message || 'دوباره تلاش کنید.');
              }
            }} />
          </View>
        ) : null}
      </Card>
    )) : <AppText style={{ color: colors.muted }}>درخواست پشتیبانی وجود ندارد.</AppText>;
  };

  return (
    <View style={{ flex: 1 }}>
      <Photo uri={photos.workshop} style={{ width: "100%", height: 120, borderRadius: 12, marginBottom: 10 }} />
      <AppText onPress={onBack} style={{ color: colors.gold2, marginBottom: 10 }}>بازگشت</AppText>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <AppText bold style={{ fontSize: 18 }}>پنل مدیریت</AppText>
        <Button title="به‌روزرسانی" size="small" variant="ghost" onPress={async () => {
          try { await onRefresh(); }
          catch (error) { Alert.alert('به‌روزرسانی ناموفق', error?.message || 'دوباره تلاش کنید.'); }
        }} />
      </View>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', marginBottom: 10 }}>
        {SECTIONS.map(([key, label]) => <Chip key={key} title={label} active={section === key} onPress={() => setSection(key)} />)}
      </View>
      {loading ? <ActivityIndicator color={colors.gold} style={{ marginBottom: 8 }} /> : null}
      <ScrollView>
        {renderContent()}
      </ScrollView>
    </View>
  );
}
