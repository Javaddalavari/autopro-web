create or replace function public.update_roadside_assignment_status(
  p_assignment_id uuid,p_actor_id uuid,p_is_admin boolean,p_next_status text,p_note text default null
)
returns boolean language plpgsql security definer set search_path = ''
as $function$
declare
  v_assignment public.roadside_assignments%rowtype;
  v_request public.roadside_requests%rowtype;
  v_business public.businesses%rowtype;
  v_event text;
begin
  if p_actor_id is null then raise exception 'actor_required'; end if;
  if p_next_status not in ('accepted','declined','en_route','arrived','in_progress','completed','cancelled') then raise exception 'invalid_transition'; end if;
  select * into v_assignment from public.roadside_assignments where id=p_assignment_id for update;
  if not found then raise exception 'assignment_not_found'; end if;
  select * into v_request from public.roadside_requests where id=v_assignment.request_id for update;
  select * into v_business from public.businesses where id=v_assignment.business_id;
  if not coalesce(p_is_admin,false) and p_actor_id<>v_assignment.assigned_user_id and p_actor_id<>v_business.owner_id
     and not exists(select 1 from public.business_members bm where bm.business_id=v_assignment.business_id and bm.user_id=p_actor_id and bm.status='active' and bm.member_role=any(array['manager','operator','dispatcher']::text[]))
     then raise exception 'assignment_update_forbidden'; end if;
  if v_assignment.status='assigned' and p_next_status not in ('accepted','declined','cancelled') then raise exception 'invalid_transition';
  elsif v_assignment.status='accepted' and p_next_status<>'en_route' then raise exception 'invalid_transition';
  elsif v_assignment.status='en_route' and p_next_status<>'arrived' then raise exception 'invalid_transition';
  elsif v_assignment.status='arrived' and p_next_status<>'in_progress' then raise exception 'invalid_transition';
  elsif v_assignment.status='in_progress' and p_next_status<>'completed' then raise exception 'invalid_transition';
  elsif v_assignment.status in ('declined','completed','cancelled') then raise exception 'assignment_terminal'; end if;
  if p_next_status='cancelled' and not coalesce(p_is_admin,false) and p_actor_id<>v_business.owner_id
     and not exists(select 1 from public.business_members bm where bm.business_id=v_assignment.business_id and bm.user_id=p_actor_id and bm.status='active' and bm.member_role in ('manager','dispatcher'))
     then raise exception 'cancellation_forbidden'; end if;
  update public.roadside_assignments set status=p_next_status,
    accepted_at=case when p_next_status='accepted' then now() else accepted_at end,
    completed_at=case when p_next_status='completed' then now() else completed_at end,updated_at=now()
  where id=p_assignment_id;
  if p_next_status='declined' then
    update public.roadside_requests set status='requested',assigned_business_id=null,updated_at=now() where id=v_request.id and status='assigned';
    v_event:='declined';
  elsif p_next_status='accepted' then update public.roadside_requests set status='accepted',updated_at=now() where id=v_request.id; v_event:='accepted';
  elsif p_next_status='en_route' then update public.roadside_requests set status='en_route',updated_at=now() where id=v_request.id; v_event:='en_route';
  elsif p_next_status='arrived' then v_event:='arrived';
  elsif p_next_status='in_progress' then update public.roadside_requests set status='in_progress',updated_at=now() where id=v_request.id; v_event:='work_started';
  elsif p_next_status='completed' then update public.roadside_requests set status='completed',completed_at=now(),updated_at=now() where id=v_request.id; v_event:='completed';
  else update public.roadside_requests set status='cancelled',updated_at=now() where id=v_request.id; v_event:='cancelled'; end if;
  insert into public.roadside_request_events(request_id,actor_user_id,event_type,note,metadata)
  values(v_request.id,p_actor_id,v_event,nullif(left(coalesce(p_note,''),500),''),jsonb_build_object('assignment_id',p_assignment_id,'status',p_next_status));
  return true;
end;
$function$;
revoke all on function public.update_roadside_assignment_status(uuid,uuid,boolean,text,text) from public;
revoke all on function public.update_roadside_assignment_status(uuid,uuid,boolean,text,text) from anon,authenticated;
grant execute on function public.update_roadside_assignment_status(uuid,uuid,boolean,text,text) to service_role;
