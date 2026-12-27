import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const merchantId = Deno.env.get('ZARINPAL_MERCHANT_ID');
  const gatewayEnabled = Deno.env.get('ZARINPAL_ENABLED') === 'true';
  if (!url || !serviceKey) return json({ error: 'server_not_configured' }, 503);
  if (!gatewayEnabled || !merchantId) return json({ error: 'payment_gateway_disabled' }, 503);

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'authentication_required' }, 401);
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await db.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user) return json({ error: 'invalid_session' }, 401);

  let payload: { invoice_id?: string };
  try { payload = await req.json(); } catch { return json({ error: 'invalid_body' }, 400); }
  const invoiceId = payload.invoice_id ?? '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(invoiceId)) {
    return json({ error: 'invalid_invoice_id' }, 400);
  }

  const { data: invoice, error: invoiceError } = await db.from('invoices')
    .select('id,driver_id,business_id,total,currency,status,product_order_id,roadside_request_id')
    .eq('id', invoiceId).maybeSingle();
  if (invoiceError || !invoice) return json({ error: 'invoice_not_found' }, 404);
  if (invoice.driver_id !== user.id) return json({ error: 'forbidden' }, 403);
  if (invoice.status !== 'unpaid') return json({ error: 'invoice_not_payable' }, 409);
  if (invoice.roadside_request_id) return json({ error: 'roadside_payment_not_enabled' }, 409);

  let amount = Number(invoice.total);
  let amountRial = invoice.currency === 'IRT' ? amount * 10 : amount;
  let paymentId: string | null = null;
  let existingAuthority: string | null = null;

  if (invoice.product_order_id) {
    const { data: order, error: orderError } = await db.from('product_orders')
      .select('id,status,reservation_expires_at,inventory_released_at')
      .eq('id', invoice.product_order_id).maybeSingle();
    if (orderError || !order || order.status !== 'pending_payment' ||
        order.inventory_released_at !== null || !order.reservation_expires_at ||
        new Date(order.reservation_expires_at).getTime() <= Date.now()) {
      return json({ error: 'product_order_reservation_expired' }, 409);
    }
    const extendedExpiry = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const { data: reserved, error: reserveError } = await db.from('product_orders')
      .update({ reservation_expires_at: extendedExpiry, updated_at: new Date().toISOString() })
      .eq('id', order.id).eq('status', 'pending_payment').is('inventory_released_at', null)
      .select('id').maybeSingle();
    if (reserveError || !reserved) return json({ error: 'product_order_reservation_expired' }, 409);

    const { data: prepared, error: prepareError } = await db.rpc('prepare_product_order_payment', {
      p_buyer_id: user.id,
      p_order_id: invoice.product_order_id,
    });
    if (prepareError || !prepared?.transaction_id) {
      console.error('product order payment preparation failed', prepareError?.message ?? 'empty_result');
      return json({ error: 'product_order_payment_preparation_failed' }, 409);
    }
    paymentId = prepared.transaction_id;
    amount = Number(prepared.amount);
    amountRial = Number(prepared.amount_rial);
    const { data: existing } = await db.from('payment_transactions')
      .select('id,authority,status').eq('id', paymentId).maybeSingle();
    if (existing?.authority && existing.status === 'pending') {
      return json({
        payment_transaction_id: existing.id,
        authority: existing.authority,
        payment_url: 'https://www.zarinpal.com/pg/StartPay/' + encodeURIComponent(existing.authority),
        reused: true,
      });
    }
  } else {
    const { data: existing } = await db.from('payment_transactions')
      .select('id,authority,status').eq('invoice_id', invoiceId)
      .in('status', ['created','pending']).order('created_at', { ascending: false })
      .limit(1).maybeSingle();
    if (existing?.authority && existing.status === 'pending') {
      return json({
        payment_transaction_id: existing.id,
        authority: existing.authority,
        payment_url: 'https://www.zarinpal.com/pg/StartPay/' + encodeURIComponent(existing.authority),
        reused: true,
      });
    }
    if (existing?.id) {
      paymentId = existing.id;
    } else {
      const { data: payment, error: insertError } = await db.from('payment_transactions').insert({
        invoice_id: invoice.id, provider: 'zarinpal', amount, currency: invoice.currency,
        amount_rial: amountRial, status: 'created',
        request_payload: { invoice_id: invoice.id, currency: 'IRR', amount: amountRial },
      }).select('id').single();
      if (insertError || !payment) return json({ error: 'payment_record_create_failed' }, 500);
      paymentId = payment.id;
    }
  }

  if (!paymentId || !Number.isSafeInteger(amount) || amount <= 0 ||
      !Number.isSafeInteger(amountRial) || amountRial < 10000 ||
      (invoice.currency !== 'IRT' && invoice.currency !== 'IRR')) {
    return json({ error: 'invalid_invoice_amount' }, 409);
  }

  const { data: profile } = await db.from('profiles').select('phone').eq('id', user.id).maybeSingle();
  const callbackUrl = url.replace(/\/$/, '') + '/functions/v1/zarinpal-callback';
  try {
    const response = await fetch('https://payment.zarinpal.com/pg/v4/payment/request.json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        merchant_id: merchantId, amount: amountRial, currency: 'IRR',
        description: 'Hamrah Mechanic invoice ' + invoice.id,
        callback_url: callbackUrl,
        metadata: { mobile: profile?.phone ?? undefined, order_id: invoice.id },
      }),
      signal: AbortSignal.timeout(12000),
    });
    const result = await response.json();
    const code = Number(result?.data?.code);
    const authority = result?.data?.authority;
    if (!response.ok || code !== 100 || typeof authority !== 'string' || !authority) {
      await db.from('payment_transactions').update({
        status: 'failed', gateway_code: Number.isFinite(code) ? code : null,
        gateway_message: String(result?.errors?.message ?? result?.data?.message ?? 'payment_request_failed').slice(0, 500),
        request_payload: { invoice_id: invoice.id, currency: 'IRR', amount: amountRial, response: result },
        updated_at: new Date().toISOString(),
      }).eq('id', paymentId);
      return json({ error: 'gateway_request_failed', code: Number.isFinite(code) ? code : null }, 502);
    }
    const { error: updateError } = await db.from('payment_transactions').update({
      authority, status: 'pending', gateway_code: code,
      gateway_message: String(result?.data?.message ?? 'Success').slice(0, 200),
      updated_at: new Date().toISOString(),
    }).eq('id', paymentId);
    if (updateError) return json({ error: 'payment_state_save_failed' }, 500);
    return json({
      payment_transaction_id: paymentId, authority,
      payment_url: 'https://www.zarinpal.com/pg/StartPay/' + encodeURIComponent(authority),
      reused: false,
    });
  } catch (error) {
    console.error('ZarinPal request failed', error instanceof Error ? error.message : 'unknown');
    await db.from('payment_transactions').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', paymentId);
    return json({ error: 'gateway_unreachable' }, 502);
  }
});
