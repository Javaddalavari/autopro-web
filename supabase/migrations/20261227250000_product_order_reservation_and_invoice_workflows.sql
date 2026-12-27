-- Product-order inventory reservation, invoice creation, and automatic expiry.
ALTER TABLE public.product_orders
  ADD COLUMN IF NOT EXISTS reservation_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS inventory_released_at timestamptz;

CREATE OR REPLACE FUNCTION public.create_product_order_atomic(
  p_buyer_id uuid,p_items jsonb,p_recipient_name text,p_recipient_phone text,
  p_shipping_city text,p_shipping_address text,p_postal_code text DEFAULT NULL,p_buyer_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_item_count integer; v_distinct_count integer; v_business_id uuid;
  v_currency text; v_subtotal numeric(14,2); v_platform_fee numeric(14,2);
  v_rate_bps integer; v_order_id uuid; v_expires_at timestamptz;
BEGIN
  IF p_buyer_id IS NULL THEN RAISE EXCEPTION 'buyer_required' USING errcode='22023'; END IF;
  IF jsonb_typeof(p_items)<>'array' THEN RAISE EXCEPTION 'items_must_be_array' USING errcode='22023'; END IF;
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

  IF EXISTS(
    SELECT 1 FROM public.listings l
    JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id
    JOIN public.businesses b ON b.id=l.business_id
    WHERE l.listing_type::text<>'product' OR NOT l.is_active OR l.stock_quantity IS NULL
      OR l.stock_quantity<x.quantity OR b.business_type::text<>'parts'
      OR b.verification_status::text<>'verified' OR NOT b.is_active
  ) THEN RAISE EXCEPTION 'listing_unavailable_or_insufficient_stock' USING errcode='P0001'; END IF;

  SELECT min(l.business_id::text)::uuid,min(l.currency),sum(l.price*x.quantity)::numeric(14,2)
  INTO v_business_id,v_currency,v_subtotal
  FROM public.listings l
  JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id;

  IF EXISTS(SELECT 1 FROM public.listings l
    JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id
    WHERE l.business_id<>v_business_id OR l.currency<>v_currency) THEN
    RAISE EXCEPTION 'one_seller_and_currency_per_order' USING errcode='22023';
  END IF;

  SELECT s.rate_bps INTO v_rate_bps
  FROM public.platform_commission_settings s
  WHERE s.service_type='parts_marketplace' AND s.currency=v_currency
    AND s.is_active=true AND s.effective_from<=now()
  ORDER BY s.effective_from DESC LIMIT 1 FOR SHARE;
  IF v_rate_bps IS NULL THEN RAISE EXCEPTION 'parts_commission_not_configured' USING errcode='P0001'; END IF;

  v_platform_fee:=round(v_subtotal*v_rate_bps/10000.0,2);
  v_expires_at:=now()+interval '30 minutes';

  INSERT INTO public.product_orders(
    buyer_id,seller_business_id,status,subtotal,shipping_fee,platform_fee,total,currency,
    recipient_name,recipient_phone,shipping_city,shipping_address,postal_code,buyer_note,reservation_expires_at
  ) VALUES (
    p_buyer_id,v_business_id,'pending_payment',v_subtotal,0,v_platform_fee,v_subtotal,v_currency,
    trim(p_recipient_name),trim(p_recipient_phone),trim(p_shipping_city),trim(p_shipping_address),
    nullif(trim(coalesce(p_postal_code,'')),''),nullif(trim(coalesce(p_buyer_note,'')),''),v_expires_at
  ) RETURNING id INTO v_order_id;

  INSERT INTO public.product_order_items(order_id,listing_id,listing_title,part_number,quantity,unit_price,line_total,currency)
  SELECT v_order_id,l.id,l.title,l.part_number,x.quantity,l.price,l.price*x.quantity,l.currency
  FROM public.listings l
  JOIN jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) ON x.listing_id=l.id;

  UPDATE public.listings l SET stock_quantity=l.stock_quantity-x.quantity,updated_at=now()
  FROM jsonb_to_recordset(p_items) AS x(listing_id uuid,quantity integer) WHERE l.id=x.listing_id;

  INSERT INTO public.product_order_events(order_id,actor_user_id,event_type,note,metadata)
  VALUES(v_order_id,p_buyer_id,'created','Order created; inventory reserved for 30 minutes',
    jsonb_build_object('commission_rate_bps',v_rate_bps,'inventory_reserved',true));

  RETURN jsonb_build_object('order_id',v_order_id,'status','pending_payment','subtotal',v_subtotal,
    'shipping_fee',0,'platform_fee',v_platform_fee,'total',v_subtotal,'currency',v_currency,
    'commission_rate_bps',v_rate_bps,'reservation_expires_at',v_expires_at);
END;
$$;
REVOKE ALL ON FUNCTION public.create_product_order_atomic(uuid,jsonb,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_product_order_atomic(uuid,jsonb,text,text,text,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.release_expired_product_order_reservations()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE r record; v_released integer:=0;
BEGIN
  FOR r IN
    SELECT o.id FROM public.product_orders o
    WHERE o.status='pending_payment' AND o.inventory_released_at IS NULL
      AND o.reservation_expires_at<=now()
    ORDER BY o.reservation_expires_at FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.listings l SET stock_quantity=l.stock_quantity+x.quantity,updated_at=now()
    FROM (
      SELECT i.listing_id,sum(i.quantity)::integer quantity
      FROM public.product_order_items i
      WHERE i.order_id=r.id AND i.listing_id IS NOT NULL GROUP BY i.listing_id
    ) x
    WHERE l.id=x.listing_id AND l.stock_quantity IS NOT NULL;

    UPDATE public.product_orders SET status='cancelled',inventory_released_at=now(),updated_at=now()
    WHERE id=r.id AND status='pending_payment' AND inventory_released_at IS NULL;

    IF FOUND THEN
      INSERT INTO public.product_order_events(order_id,actor_user_id,event_type,note,metadata)
      VALUES(r.id,NULL,'cancelled','Payment reservation expired; inventory released',
        jsonb_build_object('reason','reservation_expired'));
      v_released:=v_released+1;
    END IF;
  END LOOP;
  RETURN v_released;
END;
$$;
REVOKE ALL ON FUNCTION public.release_expired_product_order_reservations() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_product_order_reservations() TO service_role;

CREATE OR REPLACE FUNCTION public.create_product_order_invoice_atomic(p_order_id uuid,p_buyer_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_order public.product_orders%ROWTYPE; v_invoice_id uuid; v_item_count integer;
BEGIN
  SELECT * INTO v_order FROM public.product_orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.buyer_id<>p_buyer_id THEN RAISE EXCEPTION 'order_not_found_or_forbidden'; END IF;
  IF v_order.status<>'pending_payment' OR v_order.inventory_released_at IS NOT NULL
     OR v_order.reservation_expires_at IS NULL OR v_order.reservation_expires_at<=now() THEN
    RAISE EXCEPTION 'order_reservation_expired_or_unavailable';
  END IF;
  SELECT id INTO v_invoice_id FROM public.invoices WHERE product_order_id=p_order_id;
  IF v_invoice_id IS NOT NULL THEN RETURN v_invoice_id; END IF;
  SELECT count(*) INTO v_item_count FROM public.product_order_items WHERE order_id=p_order_id;
  IF v_item_count=0 THEN RAISE EXCEPTION 'order_items_missing'; END IF;

  INSERT INTO public.invoices(request_id,product_order_id,roadside_request_id,driver_id,business_id,subtotal,platform_fee,total,currency,status)
  VALUES(NULL,p_order_id,NULL,p_buyer_id,v_order.seller_business_id,v_order.subtotal,v_order.platform_fee,v_order.total,v_order.currency,'unpaid')
  RETURNING id INTO v_invoice_id;

  INSERT INTO public.invoice_items(invoice_id,product_order_item_id,description,quantity,unit_price,line_total,currency)
  SELECT v_invoice_id,i.id,i.listing_title,i.quantity,i.unit_price,i.line_total,i.currency
  FROM public.product_order_items i WHERE i.order_id=p_order_id;
  RETURN v_invoice_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_product_order_invoice_atomic(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_product_order_invoice_atomic(uuid,uuid) TO service_role;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname='release-expired-product-order-reservations') THEN
    PERFORM cron.schedule('release-expired-product-order-reservations','* * * * *',
      'SELECT public.release_expired_product_order_reservations();');
  END IF;
END
$$;
