-- Release inventory reservations for unpaid product orders every minute.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname='release-expired-product-order-reservations'
  ) THEN
    PERFORM cron.schedule(
      'release-expired-product-order-reservations',
      '* * * * *',
      'select public.release_expired_product_order_reservations();'
    );
  END IF;
END;
$$;
