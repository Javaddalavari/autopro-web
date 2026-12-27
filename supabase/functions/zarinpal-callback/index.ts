import { createClient } from 'jsr:@supabase/supabase-js@2';

function resultResponse(status: string, invoiceId?: string, refId?: string) {
  const appReturn = Deno.env.get('APP_PAYMENT_RETURN_URL');
  if (appReturn) {
    try {
      const target = new URL(appReturn);
      target.searchParams.set('payment_status', status);
      if (invoiceId) target.searchParams.set('invoice_id', invoiceId);
      if (refId) target.searchParams.set('reference_id', refId);
      return Response.redirect(target.toString(), 303);
    } catch { /* safe JSON fallback */ }
  }
  return new Response(JSON.stringify({ payment_status: status, invoice_id: invoiceId ?? null, reference_id: refId ?? null }), {
    status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const merchantId = Deno.env.get('ZARINPAL_MERCHANT_ID');
  const gatewayEnabled = Deno.env.get('ZARINPAL_ENABLED') === 'true';
  if (!url || !serviceKey) return new Response('Payment service not configured', { status: 503 });
  if (!gatewayEnabled || !merchantId) return new Response('Payment gateway disabled', { status: 503 });

  const params = new URL(req.url).searchParams;
  const authority = params.get('Authority');
  const status = params.get('Status');
  if (!authority || authority.length > 64) return resultResponse('invalid_callback');

  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: payment, error } = await db.from('payment_transactions')
    .select('id,invoice_id,amount,amount_rial,currency,status,provider_ref_id')
    .eq('authority', authority)
    .maybeSingle();
  if (error || !payment) return resultResponse('payment_not_found');

  let refId = payment.provider_ref_id ?? '';
  if (payment.status !== 'paid') {
    if (status !== 'OK') {
      await db.from('payment_transactions').update({
        status: 'cancelled',
        callback_status: String(status ?? 'missing').slice(0, 32),
        updated_at: new Date().toISOString(),
      }).eq('id', payment.id).eq('status', 'pending');
      return resultResponse('cancelled', payment.invoice_id);
    }

    try {
      const response = await fetch('https://payment.zarinpal.com/pg/v4/payment/verify.json', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ merchant_id: merchantId, amount: Number(payment.amount_rial), authority }),
        signal: AbortSignal.timeout(12000),
      });
      const verified = await response.json();
      const code = Number(verified?.data?.code);
      if (!response.ok || (code !== 100 && code !== 101)) {
        await db.from('payment_transactions').update({
          status: 'failed',
          gateway_code: Number.isFinite(code) ? code : null,
          gateway_message: String(verified?.errors?.message ?? verified?.data?.message ?? 'verification_failed').slice(0, 500),
          verify_payload: { code, errors: verified?.errors ?? null },
          callback_status: 'OK',
          updated_at: new Date().toISOString(),
        }).eq('id', payment.id).eq('status', 'pending');
        return resultResponse('verification_failed', payment.invoice_id);
      }
      refId = String(verified?.data?.ref_id ?? '');
      if (!refId) return resultResponse('verification_incomplete', payment.invoice_id);

      const { error: txError } = await db.from('payment_transactions').update({
        status: 'paid',
        provider_ref_id: refId,
        gateway_code: code,
        gateway_message: code === 101 ? 'Already verified' : 'Verified',
        callback_status: 'OK',
        verify_payload: { code, ref_id: refId },
        paid_at: new Date().toISOString(),
        verified_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq('id', payment.id).in('status', ['pending','created']);
      if (txError) {
        console.error('payment transaction update failed', txError.message);
        return resultResponse('recording_failed', payment.invoice_id);
      }
    } catch (error) {
      console.error('ZarinPal verification request failed', error instanceof Error ? error.message : 'unknown');
      return resultResponse('verification_unavailable', payment.invoice_id);
    }
  }
  if (!refId) return resultResponse('paid_reconciliation_required', payment.invoice_id);

  const { data: invoice, error: invoiceReadError } = await db.from('invoices')
    .select('id,status,product_order_id,roadside_request_id')
    .eq('id', payment.invoice_id)
    .maybeSingle();
  if (invoiceReadError || !invoice) return resultResponse('paid_reconciliation_required', payment.invoice_id, refId);

  if (invoice.status === 'unpaid') {
    const { error: invoiceUpdateError } = await db.from('invoices')
      .update({ status: 'paid' }).eq('id', payment.invoice_id).eq('status', 'unpaid');
    if (invoiceUpdateError) {
      console.error('invoice update failed', invoiceUpdateError.message);
      return resultResponse('paid_reconciliation_required', payment.invoice_id, refId);
    }
  }

  if (invoice.roadside_request_id) {
    return resultResponse('paid_roadside_reconciliation_required', payment.invoice_id, refId);
  }

  if (invoice.product_order_id) {
    const { data: order, error: orderError } = await db.from('product_orders')
      .select('id,status,inventory_released_at')
      .eq('id', invoice.product_order_id)
      .maybeSingle();
    if (orderError || !order) return resultResponse('paid_reconciliation_required', payment.invoice_id, refId);

    if (order.status !== 'paid' && order.status !== 'processing' && order.status !== 'shipped' && order.status !== 'delivered') {
      const { data: confirmed, error: confirmError } = await db.rpc('confirm_product_order_payment_atomic', {
        p_order_id: invoice.product_order_id,
      });
      if (confirmError) {
        console.error('product order confirmation failed', confirmError.message);
        return resultResponse('paid_order_confirmation_pending', payment.invoice_id, refId);
      }
      if (confirmed !== true) {
        await db.rpc('release_expired_product_order_reservations');
        const { data: priorEvent } = await db.from('product_order_events')
          .select('id')
          .eq('order_id', invoice.product_order_id)
          .eq('event_type', 'note')
          .contains('metadata', { payment_transaction_id: payment.id })
          .limit(1)
          .maybeSingle();
        if (!priorEvent) {
          await db.from('product_order_events').insert({
            order_id: invoice.product_order_id,
            actor_user_id: null,
            event_type: 'note',
            note: 'Payment was verified after inventory reservation expired; manual refund is required.',
            metadata: { payment_transaction_id: payment.id, reference_id: refId, reason: 'reservation_expired' },
          });
        }
        return resultResponse('paid_refund_required', payment.invoice_id, refId);
      }
    }
  }

  const { data: allocated, error: allocationError } = await db.rpc('allocate_verified_payment', {
    p_payment_transaction_id: payment.id,
  });
  if (allocationError) {
    console.error('commission allocation pending', allocationError.message);
    return resultResponse('paid_allocation_pending', payment.invoice_id, refId);
  }
  return resultResponse(allocated ? 'success' : 'paid_allocation_pending', payment.invoice_id, refId);
});
