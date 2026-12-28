-- The create-service-invoice Edge Function uses the service_role client.
-- Keep end-user access read-only while allowing this trusted server workflow to
-- read, create, and reconcile invoice records.
GRANT SELECT, INSERT, UPDATE ON TABLE public.invoices TO service_role;
