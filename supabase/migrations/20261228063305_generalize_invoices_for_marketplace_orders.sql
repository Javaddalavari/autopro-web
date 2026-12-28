-- Phase F1: generalize invoices across service, roadside, and product orders.
ALTER TABLE public.invoices ALTER COLUMN request_id DROP NOT NULL;
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS product_order_id uuid REFERENCES public.product_orders(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS roadside_request_id uuid REFERENCES public.roadside_requests(id) ON DELETE RESTRICT;
ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_request_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS invoices_request_id_unique_idx ON public.invoices (request_id) WHERE request_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_product_order_id_unique_idx ON public.invoices (product_order_id) WHERE product_order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS invoices_roadside_request_id_unique_idx ON public.invoices (roadside_request_id) WHERE roadside_request_id IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.invoices'::regclass AND conname='invoices_exactly_one_source_check') THEN
    ALTER TABLE public.invoices ADD CONSTRAINT invoices_exactly_one_source_check
      CHECK (num_nonnulls(request_id,product_order_id,roadside_request_id)=1);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  product_order_item_id uuid REFERENCES public.product_order_items(id) ON DELETE SET NULL,
  description text NOT NULL,
  quantity numeric(12,3) NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(14,2) NOT NULL CHECK (line_total = round(quantity * unit_price, 2)),
  currency text NOT NULL CHECK (currency IN ('IRR','IRT')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS invoice_items_invoice_idx ON public.invoice_items (invoice_id);
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.invoice_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.invoice_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.invoice_items TO service_role;

DROP POLICY IF EXISTS invoices_select_participants ON public.invoices;
CREATE POLICY invoices_select_participants ON public.invoices FOR SELECT TO authenticated
USING (
  driver_id = (SELECT auth.uid()) OR public.is_admin() OR public.owns_business(business_id)
  OR public.has_active_business_role(business_id, ARRAY['manager','finance_viewer']::text[])
);

DROP POLICY IF EXISTS invoice_items_select_participants ON public.invoice_items;
CREATE POLICY invoice_items_select_participants ON public.invoice_items FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.invoices i WHERE i.id=invoice_id AND (
    i.driver_id = (SELECT auth.uid()) OR public.is_admin() OR public.owns_business(i.business_id)
    OR public.has_active_business_role(i.business_id, ARRAY['manager','finance_viewer']::text[])
  ))
);

DROP POLICY IF EXISTS payment_transactions_select_participants ON public.payment_transactions;
CREATE POLICY payment_transactions_select_participants ON public.payment_transactions FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.invoices i WHERE i.id=payment_transactions.invoice_id AND (
    i.driver_id = (SELECT auth.uid()) OR public.is_admin() OR public.owns_business(i.business_id)
    OR public.has_active_business_role(i.business_id, ARRAY['manager','finance_viewer']::text[])
  ))
);
