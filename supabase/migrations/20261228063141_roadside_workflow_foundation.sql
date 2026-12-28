-- Phase B1: roadside request, fleet, assignment and event foundations.
-- Applied and structurally verified on isolated Supabase TEST project first.

CREATE OR REPLACE FUNCTION public.has_active_business_role(
  p_business_id uuid,
  p_allowed_roles text[] DEFAULT ARRAY['manager','operator','technician','dispatcher','inventory_manager','finance_viewer']::text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.business_members bm
    WHERE bm.business_id = p_business_id
      AND bm.user_id = (SELECT auth.uid())
      AND bm.status = 'active'
      AND bm.member_role = ANY (p_allowed_roles)
  );
$$;
REVOKE ALL ON FUNCTION public.has_active_business_role(uuid,text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_active_business_role(uuid,text[]) TO authenticated;

CREATE TABLE IF NOT EXISTS public.roadside_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  vehicle_label text NOT NULL,
  vehicle_class text NOT NULL CHECK (vehicle_class IN ('light','heavy')),
  service_type text NOT NULL CHECK (service_type IN ('towing','battery','tire','fuel_delivery','lockout','roadside_repair','other')),
  city text NOT NULL,
  pickup_address text NOT NULL,
  pickup_latitude double precision,
  pickup_longitude double precision,
  destination_address text,
  description text,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','assigned','accepted','en_route','arrived','in_progress','completed','cancelled')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal','urgent')),
  assigned_business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roadside_requests_latitude_range CHECK (pickup_latitude IS NULL OR pickup_latitude BETWEEN -90 AND 90),
  CONSTRAINT roadside_requests_longitude_range CHECK (pickup_longitude IS NULL OR pickup_longitude BETWEEN -180 AND 180)
);
CREATE INDEX IF NOT EXISTS roadside_requests_driver_created_idx ON public.roadside_requests (driver_id, created_at DESC);
CREATE INDEX IF NOT EXISTS roadside_requests_city_status_idx ON public.roadside_requests (city, status, created_at DESC);
CREATE INDEX IF NOT EXISTS roadside_requests_business_status_idx ON public.roadside_requests (assigned_business_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.roadside_fleet (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  unit_code text NOT NULL,
  vehicle_label text NOT NULL,
  vehicle_class text NOT NULL CHECK (vehicle_class IN ('light','heavy')),
  plate_number text,
  capacity_note text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roadside_fleet_business_unit_unique UNIQUE (business_id, unit_code)
);
CREATE INDEX IF NOT EXISTS roadside_fleet_business_active_idx ON public.roadside_fleet (business_id, is_active);

CREATE TABLE IF NOT EXISTS public.roadside_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.roadside_requests(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE RESTRICT,
  fleet_unit_id uuid REFERENCES public.roadside_fleet(id) ON DELETE SET NULL,
  assigned_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned','accepted','declined','en_route','arrived','in_progress','completed','cancelled')),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS roadside_assignments_request_idx ON public.roadside_assignments (request_id, created_at DESC);
CREATE INDEX IF NOT EXISTS roadside_assignments_user_status_idx ON public.roadside_assignments (assigned_user_id, status);

CREATE TABLE IF NOT EXISTS public.roadside_request_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.roadside_requests(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL CHECK (event_type IN ('created','assigned','accepted','declined','en_route','arrived','work_started','completed','cancelled','note')),
  note text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS roadside_request_events_request_created_idx ON public.roadside_request_events (request_id, created_at);

ALTER TABLE public.roadside_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadside_fleet ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadside_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadside_request_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.roadside_requests, public.roadside_fleet, public.roadside_assignments, public.roadside_request_events FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.roadside_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.roadside_fleet TO authenticated;
GRANT SELECT ON TABLE public.roadside_assignments, public.roadside_request_events TO authenticated;

DROP POLICY IF EXISTS roadside_requests_select_participants ON public.roadside_requests;
CREATE POLICY roadside_requests_select_participants ON public.roadside_requests FOR SELECT TO authenticated
USING (
  driver_id = (SELECT auth.uid()) OR public.is_admin()
  OR (assigned_business_id IS NOT NULL AND (public.owns_business(assigned_business_id) OR public.has_active_business_role(assigned_business_id)))
);

DROP POLICY IF EXISTS roadside_requests_insert_driver ON public.roadside_requests;
CREATE POLICY roadside_requests_insert_driver ON public.roadside_requests FOR INSERT TO authenticated
WITH CHECK (
  driver_id = (SELECT auth.uid()) AND status = 'requested' AND assigned_business_id IS NULL
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND p.account_type::text = 'driver')
  AND (vehicle_id IS NULL OR EXISTS (SELECT 1 FROM public.vehicles v WHERE v.id = vehicle_id AND v.owner_id = (SELECT auth.uid())))
);

DROP POLICY IF EXISTS roadside_fleet_select_business ON public.roadside_fleet;
CREATE POLICY roadside_fleet_select_business ON public.roadside_fleet FOR SELECT TO authenticated
USING (public.is_admin() OR public.owns_business(business_id) OR public.has_active_business_role(business_id));

DROP POLICY IF EXISTS roadside_fleet_insert_manager ON public.roadside_fleet;
CREATE POLICY roadside_fleet_insert_manager ON public.roadside_fleet FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.business_type::text = 'roadside')
  AND (public.owns_business(business_id) OR public.has_active_business_role(business_id, ARRAY['manager','operator','dispatcher']::text[]) OR public.is_admin())
);

DROP POLICY IF EXISTS roadside_fleet_update_manager ON public.roadside_fleet;
CREATE POLICY roadside_fleet_update_manager ON public.roadside_fleet FOR UPDATE TO authenticated
USING (public.owns_business(business_id) OR public.has_active_business_role(business_id, ARRAY['manager','operator','dispatcher']::text[]) OR public.is_admin())
WITH CHECK (
  EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.business_type::text = 'roadside')
  AND (public.owns_business(business_id) OR public.has_active_business_role(business_id, ARRAY['manager','operator','dispatcher']::text[]) OR public.is_admin())
);

DROP POLICY IF EXISTS roadside_fleet_delete_manager ON public.roadside_fleet;
CREATE POLICY roadside_fleet_delete_manager ON public.roadside_fleet FOR DELETE TO authenticated
USING (public.owns_business(business_id) OR public.has_active_business_role(business_id, ARRAY['manager','operator','dispatcher']::text[]) OR public.is_admin());

DROP POLICY IF EXISTS roadside_assignments_select_participants ON public.roadside_assignments;
CREATE POLICY roadside_assignments_select_participants ON public.roadside_assignments FOR SELECT TO authenticated
USING (
  assigned_user_id = (SELECT auth.uid()) OR public.is_admin() OR public.owns_business(business_id)
  OR public.has_active_business_role(business_id)
  OR EXISTS (SELECT 1 FROM public.roadside_requests rr WHERE rr.id = request_id AND rr.driver_id = (SELECT auth.uid()))
);

DROP POLICY IF EXISTS roadside_events_select_participants ON public.roadside_request_events;
CREATE POLICY roadside_events_select_participants ON public.roadside_request_events FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM public.roadside_requests rr WHERE rr.id = request_id AND (
    rr.driver_id = (SELECT auth.uid()) OR public.is_admin()
    OR (rr.assigned_business_id IS NOT NULL AND (public.owns_business(rr.assigned_business_id) OR public.has_active_business_role(rr.assigned_business_id)))
  ))
);
