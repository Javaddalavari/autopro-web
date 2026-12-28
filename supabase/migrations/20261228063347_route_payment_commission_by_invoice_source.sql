CREATE OR REPLACE FUNCTION public.allocate_verified_payment(p_payment_transaction_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_payment public.payment_transactions%ROWTYPE;
  v_business_id uuid;
  v_service_type text;
  v_rate integer;
  v_fee numeric(20,0);
  v_provider_net numeric(20,0);
BEGIN
  SELECT * INTO v_payment FROM public.payment_transactions
  WHERE id=p_payment_transaction_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'payment_not_found'; END IF;
  IF v_payment.status<>'paid' THEN RAISE EXCEPTION 'payment_not_verified'; END IF;
  IF v_payment.allocation_status='allocated' THEN RETURN true; END IF;

  SELECT i.business_id,
    CASE WHEN i.product_order_id IS NOT NULL THEN 'parts_marketplace'
         WHEN i.roadside_request_id IS NOT NULL THEN 'roadside_marketplace'
         ELSE 'repair_marketplace' END
  INTO v_business_id,v_service_type
  FROM public.invoices i WHERE i.id=v_payment.invoice_id;
  IF v_business_id IS NULL THEN RAISE EXCEPTION 'invoice_business_not_found'; END IF;

  SELECT s.rate_bps INTO v_rate
  FROM public.platform_commission_settings s
  WHERE s.service_type=v_service_type AND s.currency=v_payment.currency
    AND s.is_active=true AND s.effective_from<=now()
  ORDER BY s.effective_from DESC LIMIT 1;
  IF v_rate IS NULL THEN
    UPDATE public.payment_transactions SET allocation_status='pending_policy',updated_at=now()
    WHERE id=p_payment_transaction_id;
    RETURN false;
  END IF;

  v_fee:=round(v_payment.amount*v_rate/10000.0);
  v_provider_net:=v_payment.amount-v_fee;

  INSERT INTO public.financial_ledger(payment_transaction_id,invoice_id,business_id,entry_type,direction,amount,currency)
  VALUES(v_payment.id,v_payment.invoice_id,v_business_id,'gross_collection','debit',v_payment.amount,v_payment.currency)
  ON CONFLICT(payment_transaction_id,entry_type) DO NOTHING;
  IF v_fee>0 THEN
    INSERT INTO public.financial_ledger(payment_transaction_id,invoice_id,business_id,entry_type,direction,amount,currency)
    VALUES(v_payment.id,v_payment.invoice_id,v_business_id,'platform_commission','credit',v_fee,v_payment.currency)
    ON CONFLICT(payment_transaction_id,entry_type) DO NOTHING;
  END IF;
  IF v_provider_net>0 THEN
    INSERT INTO public.financial_ledger(payment_transaction_id,invoice_id,business_id,entry_type,direction,amount,currency)
    VALUES(v_payment.id,v_payment.invoice_id,v_business_id,'provider_payable','credit',v_provider_net,v_payment.currency)
    ON CONFLICT(payment_transaction_id,entry_type) DO NOTHING;
  END IF;

  UPDATE public.payment_transactions
  SET fee_rate_bps=v_rate,platform_fee=v_fee,provider_net=v_provider_net,
      allocation_status='allocated',updated_at=now()
  WHERE id=p_payment_transaction_id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.allocate_verified_payment(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.allocate_verified_payment(uuid) TO service_role;
