-- Harden SECURITY DEFINER roadside RPCs against caller-supplied identity/admin flags.
-- Keep the old signatures for API compatibility, but trust only auth.uid() and is_admin().

ALTER FUNCTION public.create_roadside_request(
  uuid, uuid, text, text, text, text, text, text, text, double precision, double precision, text
) RENAME TO create_roadside_request_untrusted_actor;

ALTER FUNCTION public.assign_roadside_request(uuid, uuid, uuid, boolean, uuid, uuid)
  RENAME TO assign_roadside_request_untrusted_actor;

ALTER FUNCTION public.dispatch_roadside_request(uuid, uuid, uuid, uuid, uuid)
  RENAME TO dispatch_roadside_request_untrusted_actor;

ALTER FUNCTION public.update_roadside_assignment_status(uuid, uuid, boolean, text, text)
  RENAME TO update_roadside_assignment_status_untrusted_actor;

REVOKE EXECUTE ON FUNCTION public.create_roadside_request_untrusted_actor(
  uuid, uuid, text, text, text, text, text, text, text, double precision, double precision, text
) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.assign_roadside_request_untrusted_actor(uuid, uuid, uuid, boolean, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.dispatch_roadside_request_untrusted_actor(uuid, uuid, uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_roadside_assignment_status_untrusted_actor(uuid, uuid, boolean, text, text)
  FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.create_roadside_request(
  p_driver_id uuid,
  p_vehicle_id uuid,
  p_vehicle_label text,
  p_vehicle_class text,
  p_service_type text,
  p_city text,
  p_pickup_address text,
  p_description text,
  p_priority text,
  p_pickup_latitude double precision,
  p_pickup_longitude double precision,
  p_destination_address text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_driver_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'actor_mismatch';
  END IF;
  RETURN public.create_roadside_request_untrusted_actor(
    auth.uid(), p_vehicle_id, p_vehicle_label, p_vehicle_class, p_service_type,
    p_city, p_pickup_address, p_description, p_priority,
    p_pickup_latitude, p_pickup_longitude, p_destination_address
  );
END;
$$;

CREATE FUNCTION public.assign_roadside_request(
  p_request_id uuid,
  p_business_id uuid,
  p_actor_id uuid,
  p_is_admin boolean DEFAULT false,
  p_fleet_unit_id uuid DEFAULT NULL,
  p_assigned_user_id uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_actor_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'actor_mismatch';
  END IF;
  RETURN public.assign_roadside_request_untrusted_actor(
    p_request_id, p_business_id, auth.uid(), public.is_admin(),
    p_fleet_unit_id, p_assigned_user_id
  );
END;
$$;

CREATE FUNCTION public.dispatch_roadside_request(
  p_request_id uuid,
  p_business_id uuid,
  p_actor_id uuid,
  p_fleet_unit_id uuid,
  p_assigned_user_id uuid
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_actor_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'actor_mismatch';
  END IF;
  RETURN public.dispatch_roadside_request_untrusted_actor(
    p_request_id, p_business_id, auth.uid(), p_fleet_unit_id, p_assigned_user_id
  );
END;
$$;

CREATE FUNCTION public.update_roadside_assignment_status(
  p_assignment_id uuid,
  p_actor_id uuid,
  p_is_admin boolean,
  p_next_status text,
  p_note text DEFAULT NULL
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR p_actor_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'actor_mismatch';
  END IF;
  RETURN public.update_roadside_assignment_status_untrusted_actor(
    p_assignment_id, auth.uid(), public.is_admin(), p_next_status, p_note
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_roadside_request(
  uuid, uuid, text, text, text, text, text, text, text, double precision, double precision, text
) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.assign_roadside_request(uuid, uuid, uuid, boolean, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.dispatch_roadside_request(uuid, uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.update_roadside_assignment_status(uuid, uuid, boolean, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_roadside_request(
  uuid, uuid, text, text, text, text, text, text, text, double precision, double precision, text
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_roadside_request(uuid, uuid, uuid, boolean, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_roadside_request(uuid, uuid, uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_roadside_assignment_status(uuid, uuid, boolean, text, text) TO authenticated;
