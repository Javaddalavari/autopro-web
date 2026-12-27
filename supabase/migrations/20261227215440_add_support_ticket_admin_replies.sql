alter table public.support_tickets
  add column if not exists admin_reply text,
  add column if not exists replied_at timestamptz;

comment on column public.support_tickets.admin_reply is
  'Response visible to the ticket owner; writes are restricted by the support admin RLS policy.';

comment on column public.support_tickets.replied_at is
  'Timestamp when an administrator last responded.';
