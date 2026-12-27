-- Product orders now create invoices and prepare idempotent payment transactions.
-- Payment confirmation is finalized only after a trusted gateway verification.

CREATE OR REPLACE FUNCTION public.create_product_order_atomic(
  p_buyer_id uuid, p_items jsonb, p_recipient_name text, p_recipient_phone text,
  p_shipping_city text, p_shipping_address text, p_postal_code text DEFAULT NULL,
  p_buyer_note text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_item_count integer; v_distinct_count integer; v_business_id uuid;
  v_currency text; v_subtotal numeric(14,2); v_platform_fee numeric(14,2);
  v_rate_bps integer; v_order_id uuid; v_invoice_id uuid; v_expires_at timestamptz;
BEGIN
  IF p_buyer_id IS NULL THEN RAISE EXCEPTION 'buyer_required' USING errcode='22023'; END IF;
  IF jsonb_typeof(p_items) <> 'array' THEN RAISE EXCEPTION 'items_must_be_array' USING errcode='22023'; END IF;
  SELECT count(*),count(DISTINCT x.listing_id) INTO v_item_count,v_distinct_count
  FROM jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer);
  IF v_item_count<1 OR v_item_count>20 OR v_item_count<>v_distinct_count THEN
    RAISE EXCEPTION 'invalid_item_count_or_duplicate_listing' USING errcode='22023';
  END IF;
  IF EXISTS(SELECT 1 FROM jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer)
    WHERE x.listing_id IS NULL OR x.quantity IS NULL OR x.quantity<1 OR x.quantity>1000) THEN
    RAISE EXCEPTION 'invalid_item_quantity' USING errcode='22023';
  END IF;
  IF coalesce(length(trim(p_recipient_name)),0)<2 OR coalesce(length(trim(p_recipient_phone)),0)<8
    OR coalesce(length(trim(p_shipping_city)),0)<2 OR coalesce(length(trim(p_shipping_address)),0)<8 THEN
    RAISE EXCEPTION 'invalid_shipping_details' USING errcode='22023';
  END IF;
  PERFORM l.id FROM public.listings l
  JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id
  ORDER BY l.id FOR UPDATE OF l;
  IF (SELECT count(*) FROM public.listings l
    JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id)<>v_item_count THEN
    RAISE EXCEPTION 'listing_not_found' USING errcode='P0002';
  END IF;
  IF EXISTS(SELECT 1 FROM public.listings l
    JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id
    JOIN public.businesses b ON b.id=l.business_id
    WHERE l.listing_type::text<>'product' OR NOT l.is_active OR l.stock_quantity IS NULL
      OR l.stock_quantity<x.quantity OR b.business_type::text<>'parts'
      OR b.verification_status::text<>'verified' OR NOT b.is_active) THEN
    RAISE EXCEPTION 'listing_unavailable_or_insufficient_stock' USING errcode='P0001';
  END IF;
  SELECT (array_agg(l.business_id))[1],min(l.currency),sum(l.price*x.quantity)::numeric(14,2)
  INTO v_business_id,v_currency,v_subtotal
  FROM public.listings l
  JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id;
  IF EXISTS(SELECT 1 FROM public.listings l
    JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id
    WHERE l.business_id<>v_business_id OR l.currency<>v_currency) THEN
    RAISE EXCEPTION 'one_seller_and_currency_per_order' USING errcode='22023';
  END IF;
  SELECT s.rate_bps INTO v_rate_bps FROM public.platform_commission_settings s
  WHERE s.service_type='parts_marketplace' AND s.currency=v_currency
    AND s.is_active=true AND s.effective_from<=now()
  ORDER BY s.effective_from DESC LIMIT 1 FOR SHARE;
  IF v_rate_bps IS NULL THEN RAISE EXCEPTION 'parts_commission_not_configured' USING errcode='P0001'; END IF;
  v_platform_fee:=round(v_subtotal*v_rate_bps/10000.0,2);
  v_expires_at:=now()+interval '30 minutes';
  INSERT INTO public.product_orders(
    buyer_id,seller_business_id,status,subtotal,shipping_fee,platform_fee,total,currency,
    recipient_name,recipient_phone,shipping_city,shipping_address,postal_code,buyer_note,reservation_expires_at
  ) VALUES(p_buyer_id,v_business_id,'pending_payment',v_subtotal,0,v_platform_fee,v_subtotal,v_currency,
    trim(p_recipient_name),trim(p_recipient_phone),trim(p_shipping_city),trim(p_shipping_address),
    nullif(trim(coalesce(p_postal_code,'')),''),nullif(trim(coalesce(p_buyer_note,'')),''),v_expires_at)
  RETURNING id INTO v_order_id;
  INSERT INTO public.product_order_items(order_id,listing_id,listing_title,part_number,quantity,unit_price,line_total,currency)
  SELECT v_order_id,l.id,l.title,l.part_number,x.quantity,l.price,l.price*x.quantity,l.currency
  FROM public.listings l
  JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id;
  UPDATE public.listings l SET stock_quantity=l.stock_quantity-x.quantity,updated_at=now()
  FROM jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) WHERE l.id=x.listing_id;
  INSERT INTO public.invoices(driver_id,business_id,subtotal,platform_fee,total,currency,status,product_order_id)
  VALUES(p_buyer_id,v_business_id,v_subtotal,v_platform_fee,v_subtotal,v_currency,'unpaid',v_order_id)
  RETURNING id INTO v_invoice_id;
  INSERT INTO public.product_order_events(order_id,actor_user_id,event_type,note,metadata)
  VALUES(v_order_id,p_buyer_id,'created','Order created; inventory reserved for 30 minutes',
    jsonb_build_object('commission_rate_bps',v_rate_bps,'inventory_reserved',true,'invoice_id',v_invoice_id));
  RETURN jsonb_build_object('order_id',v_order_id,'invoice_id',v_invoice_id,'status','pending_payment',
    'subtotal',v_subtotal,'shipping_fee',0,'platform_fee',v_platform_fee,'total',v_subtotal,
    'currency',v_currency,'commission_rate_bps',v_rate_bps,'reservation_expires_at',v_expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.create_product_order_atomic(uuid,jsonb,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_product_order_atomic(uuid,jsonb,text,text,text,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.prepare_product_order_payment(p_buyer_id uuid,p_order_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_order public.product_orders%rowtype; v_invoice public.invoices%rowtype;
  v_tx public.payment_transactions%rowtype; v_amount_rial numeric(20,0);
BEGIN
  IF p_buyer_id IS NULL OR p_order_id IS NULL THEN RAISE EXCEPTION 'invalid_request' USING errcode='22023'; END IF;
  SELECT * INTO v_order FROM public.product_orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.buyer_id<>p_buyer_id THEN RAISE EXCEPTION 'order_not_found' USING errcode='P0002'; END IF;
  IF v_order.status<>'pending_payment' OR v_order.inventory_released_at IS NOT NULL
    OR v_order.reservation_expires_at IS NULL OR v_order.reservation_expires_at<=now() THEN
    RAISE EXCEPTION 'order_reservation_expired_or_not_payable' USING errcode='P0001';
  END IF;
  SELECT * INTO v_invoice FROM public.invoices WHERE product_order_id=p_order_id FOR UPDATE;
  IF NOT FOUND OR v_invoice.status<>'unpaid' THEN RAISE EXCEPTION 'invoice_not_payable' USING errcode='P0001'; END IF;
  SELECT * INTO v_tx FROM public.payment_transactions WHERE invoice_id=v_invoice.id
    AND status IN ('created','pending') ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  IF FOUND THEN RETURN jsonb_build_object('transaction_id',v_tx.id,'invoice_id',v_invoice.id,
    'order_id',p_order_id,'status',v_tx.status,'amount',v_tx.amount,'amount_rial',v_tx.amount_rial,'currency',v_tx.currency); END IF;
  v_amount_rial:=CASE WHEN v_invoice.currency='IRT' THEN round(v_invoice.total*10,0) ELSE round(v_invoice.total,0) END;
  IF v_amount_rial<=0 THEN RAISE EXCEPTION 'invalid_payment_amount' USING errcode='22023'; END IF;
  INSERT INTO public.payment_transactions(invoice_id,provider,amount,currency,amount_rial,status,allocation_status,request_payload)
  VALUES(v_invoice.id,'zarinpal',v_invoice.total,v_invoice.currency,v_amount_rial,'created','pending_policy',
    jsonb_build_object('source','product_order','order_id',p_order_id,'invoice_id',v_invoice.id))
  RETURNING * INTO v_tx;
  RETURN jsonb_build_object('transaction_id',v_tx.id,'invoice_id',v_invoice.id,'order_id',p_order_id,
    'status',v_tx.status,'amount',v_tx.amount,'amount_rial',v_tx.amount_rial,'currency',v_tx.currency);
END;
$$;
REVOKE ALL ON FUNCTION public.prepare_product_order_payment(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.prepare_product_order_payment(uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.allocate_verified_payment(p_payment_transaction_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_payment public.payment_transactions%rowtype;
  v_invoice public.invoices%rowtype;
  v_service_type text;
  v_rate integer;
  v_fee numeric(20,2);
  v_provider_net numeric(20,2);
BEGIN
  SELECT * INTO v_payment FROM public.payment_transactions WHERE id=p_payment_transaction_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment_not_found'; END IF;
  IF v_payment.status<>'paid' THEN RAISE EXCEPTION 'payment_not_verified'; END IF;
  IF v_payment.allocation_status='allocated' THEN RETURN true; END IF;
  SELECT * INTO v_invoice FROM public.invoices WHERE id=v_payment.invoice_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'invoice_not_found'; END IF;
  IF v_invoice.product_order_id IS NOT NULL THEN v_service_type:='parts_marketplace';
  ELSIF v_invoice.roadside_request_id IS NOT NULL THEN v_service_type:='roadside_marketplace';
  ELSE v_service_type:='repair_marketplace'; END IF;
  SELECT s.rate_bps INTO v_rate FROM public.platform_commission_settings s
  WHERE s.service_type=v_service_type AND s.currency=v_payment.currency
    AND s.is_active=true AND s.effective_from<=v_invoice.created_at
  ORDER BY s.effective_from DESC LIMIT 1;
  IF v_rate IS NULL THEN
    UPDATE public.payment_transactions SET allocation_status='pending_policy',updated_at=now()
    WHERE id=p_payment_transaction_id;
    RETURN false;
  END IF;
  v_fee:=v_invoice.platform_fee;
  IF v_fee<0 OR v_fee>v_payment.amount THEN RAISE EXCEPTION 'invalid_invoice_commission_snapshot'; END IF;
  v_provider_net:=v_payment.amount-v_fee;
  INSERT INTO public.financial_ledger(payment_transaction_id,invoice_id,business_id,entry_type,direction,amount,currency)
  VALUES(v_payment.id,v_payment.invoice_id,v_invoice.business_id,'gross_collection','debit',v_payment.amount,v_payment.currency)
  ON CONFLICT(payment_transaction_id,entry_type) DO NOTHING;
  IF v_fee>0 THEN
    INSERT INTO public.financial_ledger(payment_transaction_id,invoice_id,business_id,entry_type,direction,amount,currency)
    VALUES(v_payment.id,v_payment.invoice_id,v_invoice.business_id,'platform_commission','credit',v_fee,v_payment.currency)
    ON CONFLICT(payment_transaction_id,entry_type) DO NOTHING;
  END IF;
  IF v_provider_net>0 THEN
    INSERT INTO public.financial_ledger(payment_transaction_id,invoice_id,business_id,entry_type,direction,amount,currency)
    VALUES(v_payment.id,v_payment.invoice_id,v_invoice.business_id,'provider_payable','credit',v_provider_net,v_payment.currency)
    ON CONFLICT(payment_transaction_id,entry_type) DO NOTHING;
  END IF;
  UPDATE public.payment_transactions SET fee_rate_bps=v_rate,platform_fee=v_fee,provider_net=v_provider_net,
    allocation_status='allocated',updated_at=now() WHERE id=p_payment_transaction_id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.allocate_verified_payment(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_verified_payment(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.finalize_product_order_payment(
  p_payment_transaction_id uuid,p_provider_ref_id text,p_gateway_code integer DEFAULT 100,
  p_verify_payload jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_order_id uuid; v_tx public.payment_transactions%rowtype;
  v_invoice public.invoices%rowtype; v_order public.product_orders%rowtype; v_allocated boolean;
BEGIN
  IF p_payment_transaction_id IS NULL OR coalesce(length(trim(p_provider_ref_id)),0)=0 THEN
    RAISE EXCEPTION 'invalid_gateway_confirmation' USING errcode='22023';
  END IF;
  SELECT i.product_order_id INTO v_order_id FROM public.payment_transactions t
    JOIN public.invoices i ON i.id=t.invoice_id WHERE t.id=p_payment_transaction_id;
  IF v_order_id IS NULL THEN RAISE EXCEPTION 'not_a_product_order_payment' USING errcode='22023'; END IF;
  SELECT * INTO v_order FROM public.product_orders WHERE id=v_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found' USING errcode='P0002'; END IF;
  SELECT * INTO v_invoice FROM public.invoices WHERE product_order_id=v_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'invoice_not_found' USING errcode='P0002'; END IF;
  SELECT * INTO v_tx FROM public.payment_transactions WHERE id=p_payment_transaction_id FOR UPDATE;
  IF NOT FOUND OR v_tx.invoice_id<>v_invoice.id THEN RAISE EXCEPTION 'payment_not_found' USING errcode='P0002'; END IF;
  IF v_tx.status='paid' THEN RETURN jsonb_build_object('status','already_processed','order_id',v_order.id,
    'order_status',v_order.status,'allocation_status',v_tx.allocation_status); END IF;
  IF v_tx.status NOT IN ('created','pending') THEN RAISE EXCEPTION 'payment_not_pending' USING errcode='P0001'; END IF;
  UPDATE public.payment_transactions SET status='paid',provider_ref_id=p_provider_ref_id,gateway_code=p_gateway_code,
    callback_status='verified',verify_payload=coalesce(p_verify_payload,'{}'::jsonb),
    paid_at=now(),verified_at=now(),updated_at=now() WHERE id=v_tx.id;
  UPDATE public.invoices SET status='paid' WHERE id=v_invoice.id;
  IF v_order.status<>'pending_payment' OR v_order.inventory_released_at IS NOT NULL
    OR v_order.reservation_expires_at IS NULL OR v_order.reservation_expires_at<=now() THEN
    UPDATE public.payment_transactions SET allocation_status='held',
      gateway_message='Payment verified after inventory reservation expired; refund review required',
      updated_at=now() WHERE id=v_tx.id;
    INSERT INTO public.product_order_events(order_id,actor_user_id,event_type,note,metadata)
    VALUES(v_order.id,NULL,'payment_confirmed','Payment arrived after reservation expired; manual refund review required',
      jsonb_build_object('payment_transaction_id',v_tx.id,'refund_review_required',true));
    RETURN jsonb_build_object('status','paid_refund_review_required','order_id',v_order.id,
      'order_status',v_order.status,'payment_transaction_id',v_tx.id);
  END IF;
  UPDATE public.product_orders SET status='paid',reservation_expires_at=NULL,updated_at=now() WHERE id=v_order.id;
  INSERT INTO public.product_order_events(order_id,actor_user_id,event_type,note,metadata)
  VALUES(v_order.id,NULL,'payment_confirmed','Payment verified and order confirmed',
    jsonb_build_object('payment_transaction_id',v_tx.id,'provider_ref_id',p_provider_ref_id));
  SELECT public.allocate_verified_payment(v_tx.id) INTO v_allocated;
  RETURN jsonb_build_object('status','paid','order_id',v_order.id,'payment_transaction_id',v_tx.id,
    'allocation_status',CASE WHEN v_allocated THEN 'allocated' ELSE 'pending_policy' END);
END;
$$;
REVOKE ALL ON FUNCTION public.finalize_product_order_payment(uuid,text,integer,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_product_order_payment(uuid,text,integer,jsonb) TO service_role;
