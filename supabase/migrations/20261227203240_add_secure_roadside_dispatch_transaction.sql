CREATE OR REPLACE FUNCTION public.assign_roadside_request(
  p_request_id uuid,
  p_business_id uuid,
  p_actor_id uuid,
  p_is_admin boolean DEFAULT false,
  p_fleet_unit_id uuid DEFAULT NULL,
  p_assigned_user_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_request public.roadside_requests%ROWTYPE;
  v_business public.businesses%ROWTYPE;
  v_assignment_id uuid;
BEGIN
  IF p_actor_id IS NULL THEN RAISE EXCEPTION 'actor_required'; END IF;

  SELECT * INTO v_request
  FROM public.roadside_requests
  WHERE id = p_request_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'request_not_found'; END IF;
  IF v_request.status <> 'requested' OR v_request.assigned_business_id IS NOT NULL THEN
    RAISE EXCEPTION 'request_not_available';
  END IF;

  SELECT * INTO v_business FROM public.businesses WHERE id = p_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'business_not_found'; END IF;
  IF v_business.business_type::text <> 'roadside'
     OR v_business.verification_status::text <> 'verified'
     OR v_business.is_active IS NOT TRUE THEN
    RAISE EXCEPTION 'roadside_business_not_eligible';
  END IF;

  IF NOT COALESCE(p_is_admin, false)
     AND v_business.owner_id <> p_actor_id
     AND NOT EXISTS (
       SELECT 1 FROM public.business_members bm
       WHERE bm.business_id = p_business_id
         AND bm.user_id = p_actor_id
         AND bm.status = 'active'
         AND bm.member_role = ANY(ARRAY['manager','operator','dispatcher']::text[])
     ) THEN
    RAISE EXCEPTION 'dispatch_forbidden';
  END IF;

  IF p_fleet_unit_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.roadside_fleet rf
    WHERE rf.id = p_fleet_unit_id
      AND rf.business_id = p_business_id
      AND rf.is_active = true
  ) THEN
    RAISE EXCEPTION 'invalid_fleet_unit';
  END IF;

  IF p_assigned_user_id IS NOT NULL
     AND p_assigned_user_id <> v_business.owner_id
     AND NOT EXISTS (
       SELECT 1 FROM public.business_members bm
       WHERE bm.business_id = p_business_id
         AND bm.user_id = p_assigned_user_id
         AND bm.status = 'active'
         AND bm.member_role = ANY(ARRAY['manager','operator','technician','dispatcher']::text[])
     ) THEN
    RAISE EXCEPTION 'assigned_user_not_active_member';
  END IF;

  INSERT INTO public.roadside_assignments(
    request_id,business_id,fleet_unit_id,assigned_user_id,assigned_by,status
  ) VALUES (
    p_request_id,p_business_id,p_fleet_unit_id,p_assigned_user_id,p_actor_id,'assigned'
  ) RETURNING id INTO v_assignment_id;

  UPDATE public.roadside_requests
  SET status='assigned', assigned_business_id=p_business_id, updated_at=now()
  WHERE id=p_request_id;

  INSERT INTO public.roadside_request_events(request_id,actor_user_id,event_type,metadata)
  VALUES (
    p_request_id,p_actor_id,'assigned',
    jsonb_build_object('business_id',p_business_id,'assignment_id',v_assignment_id)
  );
  RETURN v_assignment_id;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_roadside_request(uuid,uuid,uuid,boolean,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_roadside_request(uuid,uuid,uuid,boolean,uuid,uuid) TO service_role;
