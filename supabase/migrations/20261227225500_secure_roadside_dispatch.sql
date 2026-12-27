create or replace function public.assign_roadside_request(
  p_request_id uuid,
  p_business_id uuid,
  p_actor_id uuid,
  p_is_admin boolean default false,
  p_fleet_unit_id uuid default null,
  p_assigned_user_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_request public.roadside_requests%rowtype;
  v_business public.businesses%rowtype;
  v_assignment_id uuid;
begin
  if p_actor_id is null then raise exception 'actor_required'; end if;
  select * into v_request from public.roadside_requests where id=p_request_id for update;
  if not found then raise exception 'request_not_found'; end if;
  if v_request.status <> 'requested' or v_request.assigned_business_id is not null then
    raise exception 'request_not_available';
  end if;
  select * into v_business from public.businesses where id=p_business_id;
  if not found then raise exception 'business_not_found'; end if;
  if v_business.business_type::text <> 'roadside'
     or v_business.verification_status::text <> 'verified'
     or v_business.is_active is not true then
    raise exception 'roadside_business_not_eligible';
  end if;
  if not coalesce(p_is_admin,false)
     and v_business.owner_id <> p_actor_id
     and not exists (
       select 1 from public.business_members bm
       where bm.business_id=p_business_id and bm.user_id=p_actor_id
         and bm.status='active'
         and bm.member_role=any(array['manager','operator','dispatcher']::text[])
     ) then raise exception 'dispatch_forbidden'; end if;
  if p_fleet_unit_id is not null and not exists (
    select 1 from public.roadside_fleet rf
    where rf.id=p_fleet_unit_id and rf.business_id=p_business_id and rf.is_active=true
  ) then raise exception 'invalid_fleet_unit'; end if;
  if p_assigned_user_id is not null and p_assigned_user_id <> v_business.owner_id
     and not exists (
       select 1 from public.business_members bm
       where bm.business_id=p_business_id and bm.user_id=p_assigned_user_id
         and bm.status='active'
         and bm.member_role=any(array['manager','operator','technician','dispatcher']::text[])
     ) then raise exception 'assigned_user_not_active_member'; end if;
  insert into public.roadside_assignments(
    request_id,business_id,fleet_unit_id,assigned_user_id,assigned_by,status
  ) values (p_request_id,p_business_id,p_fleet_unit_id,p_assigned_user_id,p_actor_id,'assigned')
  returning id into v_assignment_id;
  update public.roadside_requests set status='assigned',assigned_business_id=p_business_id,updated_at=now()
  where id=p_request_id;
  insert into public.roadside_request_events(request_id,actor_user_id,event_type,metadata)
  values (p_request_id,p_actor_id,'assigned',jsonb_build_object('business_id',p_business_id,'assignment_id',v_assignment_id));
  return v_assignment_id;
end;
$function$;
revoke all on function public.assign_roadside_request(uuid,uuid,uuid,boolean,uuid,uuid) from public;
revoke all on function public.assign_roadside_request(uuid,uuid,uuid,boolean,uuid,uuid) from anon, authenticated;
grant execute on function public.assign_roadside_request(uuid,uuid,uuid,boolean,uuid,uuid) to service_role;
