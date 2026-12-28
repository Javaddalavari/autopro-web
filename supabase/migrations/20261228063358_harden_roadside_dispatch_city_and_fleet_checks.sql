-- Require city match and vehicle-class-compatible fleet unit; synchronize arrival status.
CREATE OR REPLACE FUNCTION public.assign_roadside_request(
  p_request_id uuid,p_business_id uuid,p_actor_id uuid,p_is_admin boolean DEFAULT false,
  p_fleet_unit_id uuid DEFAULT NULL,p_assigned_user_id uuid DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_request public.roadside_requests%ROWTYPE; v_business public.businesses%ROWTYPE; v_assignment_id uuid;
BEGIN
  IF p_actor_id IS NULL THEN RAISE EXCEPTION 'actor_required'; END IF;
  SELECT * INTO v_request FROM public.roadside_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'request_not_found'; END IF;
  IF v_request.status<>'requested' OR v_request.assigned_business_id IS NOT NULL THEN RAISE EXCEPTION 'request_not_available'; END IF;
  SELECT * INTO v_business FROM public.businesses WHERE id=p_business_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'business_not_found'; END IF;
  IF v_business.business_type::text<>'roadside' OR v_business.verification_status::text<>'verified' OR v_business.is_active IS NOT TRUE THEN
    RAISE EXCEPTION 'roadside_business_not_eligible';
  END IF;
  IF lower(trim(coalesce(v_request.city,'')))<>lower(trim(coalesce(v_business.city,''))) THEN RAISE EXCEPTION 'request_outside_business_city'; END IF;
  IF NOT COALESCE(p_is_admin,false) AND v_business.owner_id<>p_actor_id AND NOT EXISTS (
    SELECT 1 FROM public.business_members bm WHERE bm.business_id=p_business_id AND bm.user_id=p_actor_id
      AND bm.status='active' AND bm.member_role=ANY(ARRAY['manager','operator','dispatcher']::text[])
  ) THEN RAISE EXCEPTION 'dispatch_forbidden'; END IF;
  IF p_fleet_unit_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.roadside_fleet rf WHERE rf.id=p_fleet_unit_id AND rf.business_id=p_business_id
      AND rf.is_active=true AND rf.vehicle_class=v_request.vehicle_class
  ) THEN RAISE EXCEPTION 'invalid_fleet_unit'; END IF;
  IF p_assigned_user_id IS NOT NULL AND p_assigned_user_id<>v_business.owner_id AND NOT EXISTS (
    SELECT 1 FROM public.business_members bm WHERE bm.business_id=p_business_id AND bm.user_id=p_assigned_user_id
      AND bm.status='active' AND bm.member_role=ANY(ARRAY['manager','operator','technician','dispatcher']::text[])
  ) THEN RAISE EXCEPTION 'assigned_user_not_active_member'; END IF;
  INSERT INTO public.roadside_assignments(request_id,business_id,fleet_unit_id,assigned_user_id,assigned_by,status)
  VALUES(p_request_id,p_business_id,p_fleet_unit_id,p_assigned_user_id,p_actor_id,'assigned') RETURNING id INTO v_assignment_id;
  UPDATE public.roadside_requests SET status='assigned',assigned_business_id=p_business_id,updated_at=now() WHERE id=p_request_id;
  INSERT INTO public.roadside_request_events(request_id,actor_user_id,event_type,metadata)
  VALUES(p_request_id,p_actor_id,'assigned',jsonb_build_object('business_id',p_business_id,'assignment_id',v_assignment_id));
  RETURN v_assignment_id;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_roadside_request(uuid,uuid,uuid,boolean,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.assign_roadside_request(uuid,uuid,uuid,boolean,uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.update_roadside_assignment_status(
  p_assignment_id uuid,p_actor_id uuid,p_is_admin boolean,p_next_status text,p_note text DEFAULT NULL
)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_assignment public.roadside_assignments%ROWTYPE; v_request public.roadside_requests%ROWTYPE;
  v_business public.businesses%ROWTYPE; v_event text;
BEGIN
  IF p_actor_id IS NULL THEN RAISE EXCEPTION 'actor_required'; END IF;
  IF p_next_status NOT IN ('accepted','declined','en_route','arrived','in_progress','completed','cancelled') THEN RAISE EXCEPTION 'invalid_transition'; END IF;
  SELECT * INTO v_assignment FROM public.roadside_assignments WHERE id=p_assignment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'assignment_not_found'; END IF;
  SELECT * INTO v_request FROM public.roadside_requests WHERE id=v_assignment.request_id FOR UPDATE;
  SELECT * INTO v_business FROM public.businesses WHERE id=v_assignment.business_id;
  IF NOT COALESCE(p_is_admin,false) AND p_actor_id<>v_assignment.assigned_user_id AND p_actor_id<>v_business.owner_id
     AND NOT EXISTS (SELECT 1 FROM public.business_members bm WHERE bm.business_id=v_assignment.business_id
       AND bm.user_id=p_actor_id AND bm.status='active' AND bm.member_role=ANY(ARRAY['manager','operator','dispatcher']::text[])) THEN
    RAISE EXCEPTION 'assignment_update_forbidden';
  END IF;
  IF v_assignment.status='assigned' AND p_next_status NOT IN ('accepted','declined','cancelled') THEN RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status='accepted' AND p_next_status<>'en_route' THEN RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status='en_route' AND p_next_status<>'arrived' THEN RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status='arrived' AND p_next_status<>'in_progress' THEN RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status='in_progress' AND p_next_status<>'completed' THEN RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status IN ('declined','completed','cancelled') THEN RAISE EXCEPTION 'assignment_terminal';
  END IF;
  IF p_next_status='cancelled' AND NOT COALESCE(p_is_admin,false) AND p_actor_id<>v_business.owner_id
     AND NOT EXISTS (SELECT 1 FROM public.business_members bm WHERE bm.business_id=v_assignment.business_id
       AND bm.user_id=p_actor_id AND bm.status='active' AND bm.member_role IN ('manager','dispatcher')) THEN
    RAISE EXCEPTION 'cancellation_forbidden';
  END IF;
  UPDATE public.roadside_assignments SET status=p_next_status,
    accepted_at=CASE WHEN p_next_status='accepted' THEN now() ELSE accepted_at END,
    completed_at=CASE WHEN p_next_status='completed' THEN now() ELSE completed_at END,updated_at=now()
  WHERE id=p_assignment_id;
  IF p_next_status='declined' THEN
    UPDATE public.roadside_requests SET status='requested',assigned_business_id=NULL,updated_at=now() WHERE id=v_request.id; v_event:='declined';
  ELSIF p_next_status='accepted' THEN
    UPDATE public.roadside_requests SET status='accepted',updated_at=now() WHERE id=v_request.id; v_event:='accepted';
  ELSIF p_next_status='en_route' THEN
    UPDATE public.roadside_requests SET status='en_route',updated_at=now() WHERE id=v_request.id; v_event:='en_route';
  ELSIF p_next_status='arrived' THEN
    UPDATE public.roadside_requests SET status='arrived',updated_at=now() WHERE id=v_request.id; v_event:='arrived';
  ELSIF p_next_status='in_progress' THEN
    UPDATE public.roadside_requests SET status='in_progress',updated_at=now() WHERE id=v_request.id; v_event:='work_started';
  ELSIF p_next_status='completed' THEN
    UPDATE public.roadside_requests SET status='completed',completed_at=now(),updated_at=now() WHERE id=v_request.id; v_event:='completed';
  ELSE
    UPDATE public.roadside_requests SET status='cancelled',updated_at=now() WHERE id=v_request.id; v_event:='cancelled';
  END IF;
  INSERT INTO public.roadside_request_events(request_id,actor_user_id,event_type,note,metadata)
  VALUES(v_request.id,p_actor_id,v_event,nullif(left(coalesce(p_note,''),500),''),jsonb_build_object('assignment_id',p_assignment_id,'status',p_next_status));
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.update_roadside_assignment_status(uuid,uuid,boolean,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.update_roadside_assignment_status(uuid,uuid,boolean,text,text) TO service_role;
