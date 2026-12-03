-- ============================================================================
-- Rollback: Atrium Migration — Category-Native Public Business Websites
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_tbl text;
  v_tables text[] := ARRAY[
    'gym_registration_leads',
    'salon_appointments',
    'rental_bookings',
    'edu_admissions',
    'freelance_proposals',
    'medical_appointments',
    're_leads',
    're_visits',
    'crm_parties',
    'pos_parked_orders',
    'trading_commercial_docs'
  ];
BEGIN
  FOREACH v_tbl IN ARRAY v_tables LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = v_tbl) THEN
      EXECUTE format('ALTER TABLE public.%I DROP COLUMN IF EXISTS site_submission_id', v_tbl);
      EXECUTE format('ALTER TABLE public.%I DROP COLUMN IF EXISTS source', v_tbl);
    END IF;
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'objects') THEN
    EXECUTE 'DROP POLICY IF EXISTS "site_assets_tenant_delete" ON storage.objects';
    EXECUTE 'DROP POLICY IF EXISTS "site_assets_tenant_insert" ON storage.objects';
    EXECUTE 'DROP POLICY IF EXISTS "site_assets_public_select" ON storage.objects';
  END IF;
END $$;

DROP VIEW IF EXISTS public_site.published_showcase_v;
DROP VIEW IF EXISTS public_site.published_catalog_v;
DROP VIEW IF EXISTS public_site.published_sites_v;
DROP SCHEMA IF EXISTS public_site;

DROP TABLE IF EXISTS public.site_events_daily;
DROP TABLE IF EXISTS public.site_submissions;
DROP TABLE IF EXISTS public.site_settings;
DROP TABLE IF EXISTS public.site_showcase;
DROP TABLE IF EXISTS public.site_catalog_items;
DROP TABLE IF EXISTS public.site_items;
DROP TABLE IF EXISTS public.site_assets;
DROP TABLE IF EXISTS public.site_domains;
DROP TABLE IF EXISTS public.site_versions;
DROP TABLE IF EXISTS public.sites;

COMMIT;
