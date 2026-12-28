CREATE UNIQUE INDEX IF NOT EXISTS invoice_items_invoice_product_order_item_unique_idx
  ON public.invoice_items(invoice_id,product_order_item_id)
  WHERE product_order_item_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.create_product_order_invoice_atomic(p_order_id uuid,p_buyer_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_order public.product_orders%ROWTYPE; v_invoice_id uuid; v_item_count integer;
  v_existing_item_count integer; v_item record;
BEGIN
  SELECT * INTO v_order FROM public.product_orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.buyer_id<>p_buyer_id THEN RAISE EXCEPTION 'order_not_found_or_forbidden'; END IF;
  IF v_order.status<>'pending_payment' OR v_order.inventory_released_at IS NOT NULL
     OR v_order.reservation_expires_at IS NULL OR v_order.reservation_expires_at<=now() THEN
    RAISE EXCEPTION 'order_reservation_expired_or_unavailable';
  END IF;
  SELECT id INTO v_invoice_id FROM public.invoices WHERE product_order_id=p_order_id;
  IF v_invoice_id IS NULL THEN
    SELECT count(*) INTO v_item_count FROM public.product_order_items WHERE order_id=p_order_id;
    IF v_item_count=0 THEN RAISE EXCEPTION 'order_items_missing'; END IF;
    INSERT INTO public.invoices(request_id,product_order_id,roadside_request_id,driver_id,business_id,subtotal,platform_fee,total,currency,status)
    VALUES(NULL,p_order_id,NULL,p_buyer_id,v_order.seller_business_id,v_order.subtotal,v_order.platform_fee,v_order.total,v_order.currency,'unpaid')
    RETURNING id INTO v_invoice_id;
  END IF;
  SELECT count(*) INTO v_existing_item_count FROM public.invoice_items WHERE invoice_id=v_invoice_id;
  IF v_existing_item_count=0 THEN
    FOR v_item IN SELECT i.id,i.listing_title,i.quantity,i.unit_price,i.line_total,i.currency
      FROM public.product_order_items i WHERE i.order_id=p_order_id ORDER BY i.id
    LOOP
      INSERT INTO public.invoice_items(invoice_id,product_order_item_id,description,quantity,unit_price,line_total,currency)
      VALUES(v_invoice_id,v_item.id,v_item.listing_title,v_item.quantity,v_item.unit_price,v_item.line_total,v_item.currency)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;
  SELECT count(*) INTO v_existing_item_count FROM public.invoice_items WHERE invoice_id=v_invoice_id;
  IF v_existing_item_count=0 THEN RAISE EXCEPTION 'invoice_items_not_created'; END IF;
  RETURN v_invoice_id;
END;
$$;
REVOKE ALL ON FUNCTION public.create_product_order_invoice_atomic(uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.create_product_order_invoice_atomic(uuid,uuid) TO service_role;
