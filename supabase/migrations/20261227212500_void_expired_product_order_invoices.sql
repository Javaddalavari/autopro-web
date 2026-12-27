-- Void unpaid product invoices when their stock reservation expires.
CREATE OR REPLACE FUNCTION public.release_expired_product_order_reservations()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE r record; v_released integer:=0;
BEGIN
  FOR r IN
    SELECT o.id FROM public.product_orders o
    WHERE o.status='pending_payment' AND o.inventory_released_at IS NULL
      AND o.reservation_expires_at<=now()
    ORDER BY o.reservation_expires_at FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.listings l
    SET stock_quantity=l.stock_quantity+x.quantity,updated_at=now()
    FROM (
      SELECT i.listing_id,sum(i.quantity)::integer AS quantity
      FROM public.product_order_items i
      WHERE i.order_id=r.id AND i.listing_id IS NOT NULL
      GROUP BY i.listing_id
    ) x
    WHERE l.id=x.listing_id AND l.stock_quantity IS NOT NULL;

    UPDATE public.product_orders SET status='cancelled',inventory_released_at=now(),updated_at=now()
    WHERE id=r.id AND status='pending_payment' AND inventory_released_at IS NULL;
    IF FOUND THEN
      UPDATE public.invoices SET status='void'
      WHERE product_order_id=r.id AND status='unpaid';
      INSERT INTO public.product_order_events(order_id,actor_user_id,event_type,note,metadata)
      VALUES(r.id,NULL,'cancelled','Payment reservation expired; inventory released and invoice voided',
        jsonb_build_object('reason','reservation_expired'));
      v_released:=v_released+1;
    END IF;
  END LOOP;
  RETURN v_released;
END;
$$;
REVOKE ALL ON FUNCTION public.release_expired_product_order_reservations() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_product_order_reservations() TO service_role;
