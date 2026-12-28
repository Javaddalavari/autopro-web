-- Seller fulfillment workflow: authenticated business owners/managers can advance paid orders.
create or replace function public.update_product_order_fulfillment(
  p_order_id uuid,
  p_status text,
  p_carrier text default null,
  p_tracking_code text default null,
  p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_business_id uuid;
  v_order_status text;
  v_shipment_status text;
  v_shipment_id uuid;
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if p_status not in ('processing', 'packed', 'shipped', 'delivered') then
    raise exception 'Unsupported fulfillment status';
  end if;

  select o.seller_business_id, o.status
    into v_business_id, v_order_status
  from public.product_orders o
  join public.businesses b on b.id = o.seller_business_id
  where o.id = p_order_id
    and (
      b.owner_id = v_actor
      or public.has_active_business_role(
        b.id,
        array['manager'::text, 'operator'::text, 'inventory_manager'::text]
      )
      or public.is_admin()
    )
  for update of o;

  if v_business_id is null then
    raise exception 'Order not found or seller is not authorized';
  end if;

  if p_status = 'processing' then
    if v_order_status <> 'paid' then
      raise exception 'Only paid orders can enter processing';
    end if;
    update public.product_orders
      set status = 'processing', updated_at = now()
      where id = p_order_id;

  elsif p_status = 'packed' then
    if v_order_status <> 'processing' then
      raise exception 'Only processing orders can be packed';
    end if;
    insert into public.product_shipments(order_id, status)
      values (p_order_id, 'packed')
      on conflict (order_id) do update
        set status = 'packed', updated_at = now()
      returning id into v_shipment_id;

  elsif p_status = 'shipped' then
    if v_order_status <> 'processing' then
      raise exception 'Only processing orders can be shipped';
    end if;
    if nullif(trim(coalesce(p_carrier, '')), '') is null
       or nullif(trim(coalesce(p_tracking_code, '')), '') is null then
      raise exception 'Carrier and tracking code are required before shipping';
    end if;
    select status into v_shipment_status
      from public.product_shipments
      where order_id = p_order_id
      for update;
    if v_shipment_status is distinct from 'packed' then
      raise exception 'Order must be packed before shipping';
    end if;
    update public.product_orders
      set status = 'shipped', updated_at = now()
      where id = p_order_id;
    update public.product_shipments
      set status = 'shipped',
          carrier = trim(p_carrier),
          tracking_code = trim(p_tracking_code),
          shipped_at = now(),
          updated_at = now()
      where order_id = p_order_id
      returning id into v_shipment_id;

  elsif p_status = 'delivered' then
    if v_order_status <> 'shipped' then
      raise exception 'Only shipped orders can be delivered';
    end if;
    select id, status into v_shipment_id, v_shipment_status
      from public.product_shipments
      where order_id = p_order_id
      for update;
    if v_shipment_id is null or v_shipment_status not in ('shipped', 'in_transit') then
      raise exception 'Shipment is not in a deliverable state';
    end if;
    update public.product_orders
      set status = 'delivered', updated_at = now()
      where id = p_order_id;
    update public.product_shipments
      set status = 'delivered', delivered_at = now(), updated_at = now()
      where id = v_shipment_id;
  end if;

  insert into public.product_order_events(order_id, actor_user_id, event_type, note)
    values (p_order_id, v_actor, p_status, nullif(trim(coalesce(p_note, '')), ''));

  return p_order_id;
end;
$function$;

revoke all on function public.update_product_order_fulfillment(uuid, text, text, text, text) from public, anon;
grant execute on function public.update_product_order_fulfillment(uuid, text, text, text, text) to authenticated;
