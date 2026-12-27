CREATE OR REPLACE FUNCTION public.update_roadside_assignment_status(
  p_assignment_id uuid,
  p_actor_id uuid,
  p_is_admin boolean,
  p_next_status text,
  p_note text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_assignment public.roadside_assignments%ROWTYPE;
  v_request public.roadside_requests%ROWTYPE;
  v_business public.businesses%ROWTYPE;
  v_event text;
BEGIN
  IF p_actor_id IS NULL THEN RAISE EXCEPTION 'actor_required'; END IF;
  IF p_next_status NOT IN ('accepted','declined','en_route','arrived','in_progress','completed','cancelled') THEN
    RAISE EXCEPTION 'invalid_transition';
  END IF;
  SELECT * INTO v_assignment FROM public.roadside_assignments
  WHERE id=p_assignment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'assignment_not_found'; END IF;
  SELECT * INTO v_request FROM public.roadside_requests
  WHERE id=v_assignment.request_id FOR UPDATE;
  SELECT * INTO v_business FROM public.businesses WHERE id=v_assignment.business_id;

  IF NOT COALESCE(p_is_admin,false)
     AND p_actor_id <> v_assignment.assigned_user_id
     AND p_actor_id <> v_business.owner_id
     AND NOT EXISTS (
       SELECT 1 FROM public.business_members bm
       WHERE bm.business_id=v_assignment.business_id AND bm.user_id=p_actor_id
         AND bm.status='active'
         AND bm.member_role=ANY(ARRAY['manager','operator','dispatcher']::text[])
     ) THEN RAISE EXCEPTION 'assignment_update_forbidden'; END IF;

  IF v_assignment.status='assigned' AND p_next_status NOT IN ('accepted','declined','cancelled') THEN
    RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status='accepted' AND p_next_status <> 'en_route' THEN
    RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status='en_route' AND p_next_status <> 'arrived' THEN
    RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status='arrived' AND p_next_status <> 'in_progress' THEN
    RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status='in_progress' AND p_next_status <> 'completed' THEN
    RAISE EXCEPTION 'invalid_transition';
  ELSIF v_assignment.status IN ('declined','completed','cancelled') THEN
    RAISE EXCEPTION 'assignment_terminal';
  END IF;

  IF p_next_status='cancelled' AND NOT COALESCE(p_is_admin,false)
     AND p_actor_id <> v_business.owner_id
     AND NOT EXISTS (
       SELECT 1 FROM public.business_members bm
       WHERE bm.business_id=v_assignment.business_id AND bm.user_id=p_actor_id
         AND bm.status='active' AND bm.member_role IN ('manager','dispatcher')
     ) THEN RAISE EXCEPTION 'cancellation_forbidden'; END IF;

  UPDATE public.roadside_assignments
  SET status=p_next_status,
      accepted_at=CASE WHEN p_next_status='accepted' THEN now() ELSE accepted_at END,
      completed_at=CASE WHEN p_next_status='completed' THEN now() ELSE completed_at END,
      updated_at=now()
  WHERE id=p_assignment_id;

  IF p_next_status='declined' THEN
    UPDATE public.roadside_requests SET status='requested',assigned_business_id=NULL,updated_at=now()
    WHERE id=v_request.id AND status='assigned';
    v_event := 'declined';
  ELSIF p_next_status='accepted' THEN
    UPDATE public.roadside_requests SET status='accepted',updated_at=now() WHERE id=v_request.id;
    v_event := 'accepted';
  ELSIF p_next_status='en_route' THEN
    UPDATE public.roadside_requests SET status='en_route',updated_at=now() WHERE id=v_request.id;
    v_event := 'en_route';
  ELSIF p_next_status='arrived' THEN
    v_event := 'arrived';
  ELSIF p_next_status='in_progress' THEN
    UPDATE public.roadside_requests SET status='in_progress',updated_at=now() WHERE id=v_request.id;
    v_event := 'work_started';
  ELSIF p_next_status='completed' THEN
    UPDATE public.roadside_requests SET status='completed',completed_at=now(),updated_at=now() WHERE id=v_request.id;
    v_event := 'completed';
  ELSE
    UPDATE public.roadside_requests SET status='cancelled',updated_at=now() WHERE id=v_request.id;
    v_event := 'cancelled';
  END IF;

  INSERT INTO public.roadside_request_events(request_id,actor_user_id,event_type,note,metadata)
  VALUES(v_request.id,p_actor_id,v_event,nullif(left(coalesce(p_note,''),500),''),
    jsonb_build_object('assignment_id',p_assignment_id,'status',p_next_status));
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.update_roadside_assignment_status(uuid,uuid,boolean,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_roadside_assignment_status(uuid,uuid,boolean,text,text) TO service_role;
