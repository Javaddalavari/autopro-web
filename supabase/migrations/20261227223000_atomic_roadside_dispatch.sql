-- Phase B2: atomic, server-authorized roadside dispatch.
CREATE OR REPLACE FUNCTION public.dispatch_roadside_request(
  p_request_id uuid,
  p_business_id uuid,
  p_actor_id uuid,
  p_fleet_unit_id uuid,
  p_assigned_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business public.businesses%ROWTYPE;
  v_request public.roadside_requests%ROWTYPE;
  v_fleet public.roadside_fleet%ROWTYPE;
  v_assignment_id uuid;
BEGIN
  IF p_actor_id IS NULL THEN RAISE EXCEPTION 'actor_required'; END IF;

  SELECT * INTO v_business FROM public.businesses WHERE id = p_business_id FOR UPDATE;
  IF NOT FOUND OR v_business.business_type::text <> 'roadside'
     OR v_business.verification_status::text <> 'verified'
     OR NOT v_business.is_active THEN
    RAISE EXCEPTION 'roadside_business_not_active';
  END IF;

  IF v_business.owner_id <> p_actor_id AND NOT EXISTS (
    SELECT 1 FROM public.business_members bm
    WHERE bm.business_id = p_business_id AND bm.user_id = p_actor_id
      AND bm.status = 'active' AND bm.member_role IN ('manager','operator','dispatcher')
  ) THEN RAISE EXCEPTION 'dispatch_permission_denied'; END IF;

  SELECT * INTO v_request FROM public.roadside_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND OR v_request.status <> 'requested' OR v_request.assigned_business_id IS NOT NULL THEN
    RAISE EXCEPTION 'roadside_request_not_available';
  END IF;

  IF p_fleet_unit_id IS NOT NULL THEN
    SELECT * INTO v_fleet FROM public.roadside_fleet
    WHERE id = p_fleet_unit_id AND business_id = p_business_id
      AND is_active = true AND vehicle_class = v_request.vehicle_class
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'fleet_unit_not_available'; END IF;
  END IF;

  IF p_assigned_user_id IS NOT NULL AND p_assigned_user_id <> v_business.owner_id
     AND NOT EXISTS (
       SELECT 1 FROM public.business_members bm
       WHERE bm.business_id = p_business_id AND bm.user_id = p_assigned_user_id
         AND bm.status = 'active' AND bm.member_role IN ('technician','operator','dispatcher')
     ) THEN RAISE EXCEPTION 'assigned_user_not_active_member'; END IF;

  UPDATE public.roadside_requests
  SET assigned_business_id = p_business_id, status = 'assigned', updated_at = now()
  WHERE id = p_request_id;

  INSERT INTO public.roadside_assignments
    (request_id,business_id,fleet_unit_id,assigned_user_id,assigned_by,status)
  VALUES (p_request_id,p_business_id,p_fleet_unit_id,p_assigned_user_id,p_actor_id,'assigned')
  RETURNING id INTO v_assignment_id;

  INSERT INTO public.roadside_request_events
    (request_id,actor_user_id,event_type,metadata)
  VALUES (p_request_id,p_actor_id,'assigned',
    jsonb_build_object('business_id',p_business_id,'assignment_id',v_assignment_id));

  RETURN v_assignment_id;
END;
$$;

REVOKE ALL ON FUNCTION public.dispatch_roadside_request(uuid,uuid,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dispatch_roadside_request(uuid,uuid,uuid,uuid,uuid) TO service_role;
