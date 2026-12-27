-- Phase E1: separate exact pickup data from provider-visible request cards.
CREATE TABLE IF NOT EXISTS public.roadside_request_locations (
  request_id uuid PRIMARY KEY REFERENCES public.roadside_requests(id) ON DELETE CASCADE,
  driver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  pickup_address text NOT NULL,
  pickup_latitude double precision,
  pickup_longitude double precision,
  destination_address text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT roadside_locations_latitude_range CHECK (pickup_latitude IS NULL OR pickup_latitude BETWEEN -90 AND 90),
  CONSTRAINT roadside_locations_longitude_range CHECK (pickup_longitude IS NULL OR pickup_longitude BETWEEN -180 AND 180)
);

INSERT INTO public.roadside_request_locations (
  request_id,driver_id,pickup_address,pickup_latitude,pickup_longitude,destination_address
)
SELECT id,driver_id,pickup_address,pickup_latitude,pickup_longitude,destination_address
FROM public.roadside_requests
ON CONFLICT (request_id) DO NOTHING;

ALTER TABLE public.roadside_requests
  DROP COLUMN IF EXISTS pickup_address,
  DROP COLUMN IF EXISTS pickup_latitude,
  DROP COLUMN IF EXISTS pickup_longitude,
  DROP COLUMN IF EXISTS destination_address;

ALTER TABLE public.roadside_request_locations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.roadside_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT (id,vehicle_label,vehicle_class,service_type,city,description,status,priority,assigned_business_id,requested_at,completed_at,created_at,updated_at)
  ON TABLE public.roadside_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.roadside_requests TO service_role;

REVOKE ALL ON TABLE public.roadside_request_locations FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.roadside_request_locations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.roadside_request_locations TO service_role;

DROP POLICY IF EXISTS roadside_requests_select_participants ON public.roadside_requests;
CREATE POLICY roadside_requests_select_participants
  ON public.roadside_requests FOR SELECT TO authenticated
  USING (
    driver_id = (SELECT auth.uid())
    OR public.is_admin()
    OR (
      assigned_business_id IS NOT NULL
      AND (public.owns_business(assigned_business_id) OR public.has_active_business_role(assigned_business_id))
    )
    OR (
      status = 'requested' AND assigned_business_id IS NULL
      AND EXISTS (
        SELECT 1 FROM public.businesses b
        WHERE b.business_type::text = 'roadside'
          AND b.verification_status::text = 'verified'
          AND b.is_active = true AND b.city = roadside_requests.city
          AND (b.owner_id = (SELECT auth.uid()) OR public.has_active_business_role(b.id))
      )
    )
  );

DROP POLICY IF EXISTS roadside_request_locations_select_participants ON public.roadside_request_locations;
CREATE POLICY roadside_request_locations_select_participants
  ON public.roadside_request_locations FOR SELECT TO authenticated
  USING (
    driver_id = (SELECT auth.uid()) OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.roadside_requests rr
      WHERE rr.id = request_id AND rr.assigned_business_id IS NOT NULL
        AND (public.owns_business(rr.assigned_business_id) OR public.has_active_business_role(rr.assigned_business_id))
    )
  );

DROP POLICY IF EXISTS roadside_assignments_select_participants ON public.roadside_assignments;
CREATE POLICY roadside_assignments_select_participants
  ON public.roadside_assignments FOR SELECT TO authenticated
  USING (
    assigned_user_id = (SELECT auth.uid()) OR public.is_admin()
    OR public.owns_business(business_id) OR public.has_active_business_role(business_id)
    OR EXISTS (
      SELECT 1 FROM public.roadside_request_locations loc
      WHERE loc.request_id = roadside_assignments.request_id AND loc.driver_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS roadside_events_select_participants ON public.roadside_request_events;
CREATE POLICY roadside_events_select_participants
  ON public.roadside_request_events FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.roadside_requests rr
      JOIN public.roadside_request_locations loc ON loc.request_id = rr.id
      WHERE rr.id = roadside_request_events.request_id
        AND (
          loc.driver_id = (SELECT auth.uid()) OR public.is_admin()
          OR (rr.assigned_business_id IS NOT NULL AND
              (public.owns_business(rr.assigned_business_id) OR public.has_active_business_role(rr.assigned_business_id)))
        )
    )
  );

CREATE OR REPLACE FUNCTION public.create_roadside_request(
  p_driver_id uuid,p_vehicle_id uuid,p_vehicle_label text,p_vehicle_class text,
  p_service_type text,p_city text,p_pickup_address text,p_description text,
  p_priority text,p_pickup_latitude double precision,p_pickup_longitude double precision,
  p_destination_address text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_request_id uuid;
BEGIN
  IF p_driver_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = p_driver_id AND p.account_type::text = 'driver'
  ) THEN RAISE EXCEPTION 'driver_account_required'; END IF;
  IF p_vehicle_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.vehicles v WHERE v.id = p_vehicle_id AND v.owner_id = p_driver_id
  ) THEN RAISE EXCEPTION 'vehicle_not_owned_by_driver'; END IF;
  IF p_vehicle_label IS NULL OR length(trim(p_vehicle_label)) < 2 OR length(p_vehicle_label) > 120
     OR p_vehicle_class NOT IN ('light','heavy')
     OR p_service_type NOT IN ('towing','battery','tire','fuel_delivery','lockout','roadside_repair','other')
     OR p_city IS NULL OR length(trim(p_city)) < 2 OR length(p_city) > 100
     OR p_pickup_address IS NULL OR length(trim(p_pickup_address)) < 5 OR length(p_pickup_address) > 1000
     OR p_priority NOT IN ('normal','urgent') THEN RAISE EXCEPTION 'invalid_roadside_request'; END IF;

  INSERT INTO public.roadside_requests (
    driver_id,vehicle_id,vehicle_label,vehicle_class,service_type,city,description,status,priority,assigned_business_id
  ) VALUES (
    p_driver_id,p_vehicle_id,trim(p_vehicle_label),p_vehicle_class,p_service_type,trim(p_city),
    nullif(trim(p_description),''),'requested',p_priority,NULL
  ) RETURNING id INTO v_request_id;

  INSERT INTO public.roadside_request_locations (
    request_id,driver_id,pickup_address,pickup_latitude,pickup_longitude,destination_address
  ) VALUES (
    v_request_id,p_driver_id,trim(p_pickup_address),p_pickup_latitude,p_pickup_longitude,
    nullif(trim(p_destination_address),'')
  );
  INSERT INTO public.roadside_request_events (request_id,actor_user_id,event_type)
  VALUES (v_request_id,p_driver_id,'created');
  RETURN v_request_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_roadside_request(uuid,uuid,text,text,text,text,text,text,text,double precision,double precision,text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_roadside_request(uuid,uuid,text,text,text,text,text,text,text,double precision,double precision,text)
  TO service_role;
