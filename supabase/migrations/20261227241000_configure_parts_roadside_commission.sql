-- Default marketplace commission agreed for the platform: 10% (1000 basis points).
-- Separate IRR/IRT settings preserve currency-specific policy.
INSERT INTO public.platform_commission_settings (service_type,rate_bps,currency,is_active,effective_from)
SELECT 'parts_marketplace',1000,'IRT',true,now()
WHERE NOT EXISTS (SELECT 1 FROM public.platform_commission_settings WHERE service_type='parts_marketplace' AND currency='IRT' AND is_active=true);
INSERT INTO public.platform_commission_settings (service_type,rate_bps,currency,is_active,effective_from)
SELECT 'parts_marketplace',1000,'IRR',true,now()+interval '1 second'
WHERE NOT EXISTS (SELECT 1 FROM public.platform_commission_settings WHERE service_type='parts_marketplace' AND currency='IRR' AND is_active=true);
INSERT INTO public.platform_commission_settings (service_type,rate_bps,currency,is_active,effective_from)
SELECT 'roadside_marketplace',1000,'IRT',true,now()+interval '2 seconds'
WHERE NOT EXISTS (SELECT 1 FROM public.platform_commission_settings WHERE service_type='roadside_marketplace' AND currency='IRT' AND is_active=true);
INSERT INTO public.platform_commission_settings (service_type,rate_bps,currency,is_active,effective_from)
SELECT 'roadside_marketplace',1000,'IRR',true,now()+interval '3 seconds'
WHERE NOT EXISTS (SELECT 1 FROM public.platform_commission_settings WHERE service_type='roadside_marketplace' AND currency='IRR' AND is_active=true);
