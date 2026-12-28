-- Phase C1: seller-scoped product orders and fulfillment records.
-- Client roles receive read-only access; creation/payment/fulfillment mutations must use trusted server workflows.

CREATE TABLE IF NOT EXISTS public.product_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  seller_business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment','paid','processing','shipped','delivered','cancelled','refunded')),
  subtotal numeric(14,2) NOT NULL CHECK (subtotal >= 0),
  shipping_fee numeric(14,2) NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0),
  platform_fee numeric(14,2) NOT NULL DEFAULT 0 CHECK (platform_fee >= 0),
  total numeric(14,2) NOT NULL CHECK (total >= 0),
  currency text NOT NULL CHECK (currency IN ('IRR','IRT')),
  recipient_name text NOT NULL,
  recipient_phone text NOT NULL,
  shipping_city text NOT NULL,
  shipping_address text NOT NULL,
  postal_code text,
  buyer_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_orders_total_integrity CHECK (total = subtotal + shipping_fee)
);
CREATE INDEX IF NOT EXISTS product_orders_buyer_created_idx ON public.product_orders (buyer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS product_orders_seller_status_idx ON public.product_orders (seller_business_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.product_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.product_orders(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  listing_title text NOT NULL,
  part_number text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(14,2) NOT NULL CHECK (unit_price >= 0),
  line_total numeric(14,2) NOT NULL CHECK (line_total = quantity * unit_price),
  currency text NOT NULL CHECK (currency IN ('IRR','IRT')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS product_order_items_order_idx ON public.product_order_items (order_id);

CREATE TABLE IF NOT EXISTS public.product_shipments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.product_orders(id) ON DELETE CASCADE,
  carrier text,
  tracking_code text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','packed','shipped','in_transit','delivered','exception','returned')),
  shipped_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.product_orders(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('created','payment_confirmed','processing','packed','shipped','delivered','cancelled','refunded','note')),
  note text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS product_order_events_order_created_idx ON public.product_order_events (order_id, created_at);

ALTER TABLE public.product_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_order_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.product_orders, public.product_order_items, public.product_shipments, public.product_order_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.product_orders, public.product_order_items, public.product_shipments, public.product_order_events TO authenticated;

DROP POLICY IF EXISTS product_orders_select_buyer_seller ON public.product_orders;
CREATE POLICY product_orders_select_buyer_seller ON public.product_orders FOR SELECT TO authenticated
USING (buyer_id = (SELECT auth.uid()) OR public.is_admin() OR public.owns_business(seller_business_id) OR public.has_active_business_role(seller_business_id));

DROP POLICY IF EXISTS product_order_items_select_participants ON public.product_order_items;
CREATE POLICY product_order_items_select_participants ON public.product_order_items FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.product_orders o WHERE o.id = order_id AND (
  o.buyer_id = (SELECT auth.uid()) OR public.is_admin() OR public.owns_business(o.seller_business_id) OR public.has_active_business_role(o.seller_business_id)
)));

DROP POLICY IF EXISTS product_shipments_select_participants ON public.product_shipments;
CREATE POLICY product_shipments_select_participants ON public.product_shipments FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.product_orders o WHERE o.id = order_id AND (
  o.buyer_id = (SELECT auth.uid()) OR public.is_admin() OR public.owns_business(o.seller_business_id) OR public.has_active_business_role(o.seller_business_id)
)));

DROP POLICY IF EXISTS product_order_events_select_participants ON public.product_order_events;
CREATE POLICY product_order_events_select_participants ON public.product_order_events FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.product_orders o WHERE o.id = order_id AND (
  o.buyer_id = (SELECT auth.uid()) OR public.is_admin() OR public.owns_business(o.seller_business_id) OR public.has_active_business_role(o.seller_business_id)
)));
