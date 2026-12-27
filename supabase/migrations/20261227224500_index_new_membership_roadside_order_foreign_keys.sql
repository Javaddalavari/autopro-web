-- Cover foreign keys introduced by the membership, roadside and product-order workflows.
create index if not exists business_members_invited_by_idx
  on public.business_members (invited_by) where invited_by is not null;
create index if not exists product_order_events_actor_user_id_idx
  on public.product_order_events (actor_user_id) where actor_user_id is not null;
create index if not exists product_order_items_listing_id_idx
  on public.product_order_items (listing_id) where listing_id is not null;
create index if not exists roadside_assignments_assigned_by_idx
  on public.roadside_assignments (assigned_by) where assigned_by is not null;
create index if not exists roadside_assignments_business_id_idx
  on public.roadside_assignments (business_id);
create index if not exists roadside_assignments_fleet_unit_id_idx
  on public.roadside_assignments (fleet_unit_id) where fleet_unit_id is not null;
create index if not exists roadside_request_events_actor_user_id_idx
  on public.roadside_request_events (actor_user_id) where actor_user_id is not null;
create index if not exists roadside_requests_vehicle_id_idx
  on public.roadside_requests (vehicle_id) where vehicle_id is not null;
