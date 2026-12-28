CREATE OR REPLACE FUNCTION public.prepare_product_order_payment(p_buyer_id uuid,p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_order public.product_orders%ROWTYPE; v_invoice public.invoices%ROWTYPE;
  v_tx public.payment_transactions%ROWTYPE; v_amount_rial numeric(20,0);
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
  SELECT * INTO v_tx FROM public.payment_transactions
  WHERE invoice_id=v_invoice.id AND status IN ('created','pending')
  ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  IF FOUND THEN
    RETURN jsonb_build_object('transaction_id',v_tx.id,'invoice_id',v_invoice.id,'order_id',p_order_id,
      'status',v_tx.status,'amount',v_tx.amount,'amount_rial',v_tx.amount_rial,'currency',v_tx.currency);
  END IF;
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
