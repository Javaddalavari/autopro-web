CREATE OR REPLACE FUNCTION public.confirm_product_order_payment_atomic(p_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_order public.product_orders%ROWTYPE;
BEGIN
  SELECT * INTO v_order FROM public.product_orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND OR v_order.status<>'pending_payment'
     OR v_order.inventory_released_at IS NOT NULL
     OR v_order.reservation_expires_at IS NULL
     OR v_order.reservation_expires_at<=now() THEN
    RETURN false;
  END IF;
  UPDATE public.product_orders SET status='paid',updated_at=now() WHERE id=p_order_id;
  INSERT INTO public.product_order_events(order_id,actor_user_id,event_type,note,metadata)
  VALUES(p_order_id,NULL,'payment_confirmed','Payment verified and order confirmed',
    jsonb_build_object('reservation_confirmed',true));
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_product_order_payment_atomic(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_product_order_payment_atomic(uuid) TO service_role;
