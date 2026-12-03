-- ============================================================================
-- Atrium Migration: Category-Native Public Business Websites & Orders Inbox
-- Covers Phases W0-W3:
--   - Dedicated `public_site` isolation views & strict anon read-only grants
--   - platform_admins (governed suspension privilege)
--   - sites (draft/published/disabled/suspended lifecycle, slug history, 16 templates)
--   - site_domains, site_versions (immutable snapshots), site_assets, site_items
--   - site_catalog_items (auto-synced ERP prices/stock + visible updated_at)
--   - site_showcase (website-only showcase photos)
--   - site_settings (FR/AR/EN copy, form fields, payment/delivery/wilaya tariffs)
--   - site_submissions (Fatora-grade order/inquiry lifecycle, server rechecked totals, NO anon read)
--   - site_events_daily (views, shares, CTA clicks, UTM attribution)
--   - `site-assets` public-read Storage bucket with 3-segment tenant write RLS
--   - Additive `source` + `site_submission_id` attribution columns on ERP intake tables
-- ============================================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS public_site;

-- ----------------------------------------------------------------------------
-- 1. Platform Admins Registry (Governed Site Suspension)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id uuid PRIMARY KEY,
  email text,
  role text NOT NULL DEFAULT 'moderator' CHECK (role IN ('super_admin', 'moderator')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "platform_admins_self_read" ON public.platform_admins;
CREATE POLICY "platform_admins_self_read"
  ON public.platform_admins
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 2. Sites (`sites`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  context text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$'),
  slug_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'disabled', 'suspended')),
  suspension_reason text,
  suspended_at timestamptz,
  template_key text NOT NULL,
  trade_variant text,
  default_lang text NOT NULL DEFAULT 'fr' CHECK (default_lang IN ('fr', 'ar', 'en')),
  published_version_id uuid,
  draft_content jsonb NOT NULL DEFAULT '{}'::jsonb,
  draft_updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  plan_flags jsonb NOT NULL DEFAULT '{"allow_custom_domain":false,"max_showcase_items":12}'::jsonb,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_sites_business_active
  ON public.sites (business_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sites_status_slug
  ON public.sites (status, slug)
  WHERE deleted_at IS NULL;

ALTER TABLE public.sites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "sites_tenant_access" ON public.sites;
CREATE POLICY "sites_tenant_access"
  ON public.sites
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    OR EXISTS (SELECT 1 FROM public.platform_admins pa WHERE pa.user_id = auth.uid())
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    OR EXISTS (SELECT 1 FROM public.platform_admins pa WHERE pa.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "sites_public_published_read" ON public.sites;
CREATE POLICY "sites_public_published_read"
  ON public.sites
  FOR SELECT
  TO anon
  USING (deleted_at IS NULL AND status IN ('published', 'disabled', 'suspended'));

-- ----------------------------------------------------------------------------
-- 3. Site Versions (`site_versions` - Immutable Publish Snapshots)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  version_number int NOT NULL CHECK (version_number >= 1),
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  published_by_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (site_id, version_number)
);

ALTER TABLE public.site_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_versions_tenant_access" ON public.site_versions;
CREATE POLICY "site_versions_tenant_access"
  ON public.site_versions
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

DROP POLICY IF EXISTS "site_versions_public_published_read" ON public.site_versions;
CREATE POLICY "site_versions_public_published_read"
  ON public.site_versions
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.sites s
      WHERE s.id = site_versions.site_id
        AND s.published_version_id = site_versions.id
        AND s.status = 'published'
        AND s.deleted_at IS NULL
    )
  );

-- ----------------------------------------------------------------------------
-- 4. Site Domains, Assets, Items, Showcase & Settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  hostname text NOT NULL UNIQUE,
  is_primary boolean NOT NULL DEFAULT false,
  verification_token text NOT NULL,
  verified_at timestamptz,
  ssl_status text NOT NULL DEFAULT 'pending' CHECK (ssl_status IN ('pending', 'active', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.site_domains ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_domains_tenant_access" ON public.site_domains;
CREATE POLICY "site_domains_tenant_access"
  ON public.site_domains
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.site_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  asset_kind text NOT NULL CHECK (asset_kind IN ('logo', 'cover', 'gallery', 'showcase')),
  storage_path text NOT NULL,
  public_url text NOT NULL,
  width int,
  height int,
  mime_type text NOT NULL,
  bytes int NOT NULL CHECK (bytes > 0),
  alt_fr text,
  alt_ar text,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.site_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_assets_tenant_access" ON public.site_assets;
CREATE POLICY "site_assets_tenant_access"
  ON public.site_assets
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.site_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  source_table text NOT NULL,
  source_id text NOT NULL,
  is_visible boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  override_title_fr text,
  override_title_ar text,
  override_desc_fr text,
  override_desc_ar text,
  photo_url text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (site_id, source_table, source_id)
);

ALTER TABLE public.site_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_items_tenant_access" ON public.site_items;
CREATE POLICY "site_items_tenant_access"
  ON public.site_items
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- Auto-synced public catalog projection (live prices/stock + timestamp)
CREATE TABLE IF NOT EXISTS public.site_catalog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  source_table text NOT NULL,
  source_id text NOT NULL,
  item_kind text NOT NULL DEFAULT 'product'
    CHECK (item_kind IN ('product', 'plan', 'service', 'room', 'course', 'property', 'vehicle_service', 'practice_area', 'pack', 'route')),
  title_fr text NOT NULL,
  title_ar text NOT NULL,
  desc_fr text,
  desc_ar text,
  price_centimes bigint NOT NULL DEFAULT 0 CHECK (price_centimes >= 0),
  price_on_request boolean NOT NULL DEFAULT false,
  currency text NOT NULL DEFAULT 'DZD',
  stock_qty numeric(12,2),
  available boolean NOT NULL DEFAULT true,
  is_visible boolean NOT NULL DEFAULT true,
  photo_url text,
  badge_fr text,
  badge_ar text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  UNIQUE (site_id, source_table, source_id)
);

CREATE INDEX IF NOT EXISTS idx_site_catalog_items_public
  ON public.site_catalog_items (site_id, is_visible, sort_order)
  WHERE deleted_at IS NULL;

ALTER TABLE public.site_catalog_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_catalog_items_tenant_access" ON public.site_catalog_items;
CREATE POLICY "site_catalog_items_tenant_access"
  ON public.site_catalog_items
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

DROP POLICY IF EXISTS "site_catalog_items_public_read" ON public.site_catalog_items;
CREATE POLICY "site_catalog_items_public_read"
  ON public.site_catalog_items
  FOR SELECT
  TO anon
  USING (
    deleted_at IS NULL
    AND is_visible = true
    AND EXISTS (
      SELECT 1 FROM public.sites s
      WHERE s.id = site_catalog_items.site_id
        AND s.status = 'published'
        AND s.deleted_at IS NULL
    )
  );

-- Website-only Showcase / Photo Portfolio Items (`site_showcase`)
CREATE TABLE IF NOT EXISTS public.site_showcase (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  title_fr text NOT NULL,
  title_ar text NOT NULL,
  desc_fr text,
  desc_ar text,
  price_centimes bigint,
  photo_url text NOT NULL,
  tag text,
  is_visible boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 0,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.site_showcase ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_showcase_tenant_access" ON public.site_showcase;
CREATE POLICY "site_showcase_tenant_access"
  ON public.site_showcase
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

DROP POLICY IF EXISTS "site_showcase_public_read" ON public.site_showcase;
CREATE POLICY "site_showcase_public_read"
  ON public.site_showcase
  FOR SELECT
  TO anon
  USING (
    deleted_at IS NULL
    AND is_visible = true
    AND EXISTS (
      SELECT 1 FROM public.sites s
      WHERE s.id = site_showcase.site_id
        AND s.status = 'published'
        AND s.deleted_at IS NULL
    )
  );

-- Site Settings (`site_settings`)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  site_id uuid NOT NULL UNIQUE REFERENCES public.sites(id) ON DELETE CASCADE,
  languages jsonb NOT NULL DEFAULT '["fr","ar"]'::jsonb,
  whatsapp text,
  phone text,
  email text,
  address_fr text,
  address_ar text,
  wilaya_code int,
  form_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  payment_options jsonb NOT NULL DEFAULT '{"cod":true,"pickup_cash":true,"ccp_baridimob_info":false}'::jsonb,
  shipping_options jsonb NOT NULL DEFAULT '{"pickup":true,"local_delivery":true,"wilaya_courier":true}'::jsonb,
  wilaya_delivery_fees jsonb NOT NULL DEFAULT '{}'::jsonb,
  hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  after_submit_message jsonb NOT NULL DEFAULT '{"fr":"Merci ! Votre demande est enregistrée.","ar":"شكراً لكم! تم تسجيل طلبكم بنجاح."}'::jsonb,
  privacy_notice_fr text,
  privacy_notice_ar text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_settings_tenant_access" ON public.site_settings;
CREATE POLICY "site_settings_tenant_access"
  ON public.site_settings
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read"
  ON public.site_settings
  FOR SELECT
  TO anon
  USING (
    deleted_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.sites s
      WHERE s.id = site_settings.site_id
        AND s.status = 'published'
        AND s.deleted_at IS NULL
    )
  );

-- ----------------------------------------------------------------------------
-- 5. Submissions & Orders Inbox (`site_submissions`) - ZERO Anon Read!
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  reference_code text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('order', 'booking', 'inquiry', 'quote', 'membership_lead', 'callback')),
  status text NOT NULL DEFAULT 'new'
    CHECK (status IN ('new', 'confirmed', 'preparing', 'ready', 'dispatched', 'completed', 'cancelled', 'rejected', 'converted')),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_email text,
  wilaya_code int,
  commune text,
  delivery_mode text DEFAULT 'pickup' CHECK (delivery_mode IN ('pickup', 'local_delivery', 'wilaya_courier', 'none')),
  payment_method text DEFAULT 'cod' CHECK (payment_method IN ('cod', 'pickup_cash', 'ccp_baridimob_info', 'quote_only')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  computed_subtotal_centimes bigint NOT NULL DEFAULT 0 CHECK (computed_subtotal_centimes >= 0),
  delivery_fee_centimes bigint NOT NULL DEFAULT 0 CHECK (delivery_fee_centimes >= 0),
  computed_total_centimes bigint NOT NULL DEFAULT 0 CHECK (computed_total_centimes >= 0),
  price_rechecked_at timestamptz NOT NULL DEFAULT now(),
  stock_deducted_at timestamptz,
  converted_link_type text,
  converted_link_id text,
  consent_given_at timestamptz NOT NULL DEFAULT now(),
  utm_source text,
  utm_medium text,
  utm_campaign text,
  idempotency_key text UNIQUE,
  handled_by_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  notes text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_site_submissions_biz_status
  ON public.site_submissions (business_id, status, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_site_submissions_ref
  ON public.site_submissions (site_id, reference_code)
  WHERE deleted_at IS NULL;

ALTER TABLE public.site_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_submissions_tenant_access" ON public.site_submissions;
CREATE POLICY "site_submissions_tenant_access"
  ON public.site_submissions
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 6. Daily Analytics (`site_events_daily`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_events_daily (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES public.sites(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT (now() AT TIME ZONE 'Africa/Algiers')::date,
  views int NOT NULL DEFAULT 0,
  shares int NOT NULL DEFAULT 0,
  submissions int NOT NULL DEFAULT 0,
  whatsapp_clicks int NOT NULL DEFAULT 0,
  call_clicks int NOT NULL DEFAULT 0,
  utm_breakdown jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (site_id, day)
);

ALTER TABLE public.site_events_daily ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_events_daily_tenant_access" ON public.site_events_daily;
CREATE POLICY "site_events_daily_tenant_access"
  ON public.site_events_daily
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 7. Isolated `public_site` Read-Only Projection Views
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public_site.published_sites_v AS
SELECT
  s.id,
  s.slug,
  s.context,
  s.status,
  s.template_key,
  s.trade_variant,
  s.default_lang,
  s.published_at,
  sv.snapshot,
  st.languages,
  st.whatsapp,
  st.phone,
  st.email,
  st.address_fr,
  st.address_ar,
  st.wilaya_code,
  st.form_fields,
  st.payment_options,
  st.shipping_options,
  st.wilaya_delivery_fees,
  st.hours,
  st.after_submit_message,
  st.privacy_notice_fr,
  st.privacy_notice_ar
FROM public.sites s
LEFT JOIN public.site_versions sv ON sv.id = s.published_version_id
LEFT JOIN public.site_settings st ON st.site_id = s.id AND st.deleted_at IS NULL
WHERE s.deleted_at IS NULL
  AND s.status = 'published';

CREATE OR REPLACE VIEW public_site.published_catalog_v AS
SELECT
  c.id,
  c.site_id,
  c.source_table,
  c.source_id,
  c.item_kind,
  c.title_fr,
  c.title_ar,
  c.desc_fr,
  c.desc_ar,
  c.price_centimes,
  c.price_on_request,
  c.currency,
  c.available,
  c.photo_url,
  c.badge_fr,
  c.badge_ar,
  c.meta,
  c.sort_order,
  c.updated_at
FROM public.site_catalog_items c
JOIN public.sites s ON s.id = c.site_id
WHERE c.deleted_at IS NULL
  AND c.is_visible = true
  AND s.deleted_at IS NULL
  AND s.status = 'published';

CREATE OR REPLACE VIEW public_site.published_showcase_v AS
SELECT
  sh.id,
  sh.site_id,
  sh.title_fr,
  sh.title_ar,
  sh.desc_fr,
  sh.desc_ar,
  sh.price_centimes,
  sh.photo_url,
  sh.tag,
  sh.sort_order
FROM public.site_showcase sh
JOIN public.sites s ON s.id = sh.site_id
WHERE sh.deleted_at IS NULL
  AND sh.is_visible = true
  AND s.deleted_at IS NULL
  AND s.status = 'published';

GRANT USAGE ON SCHEMA public_site TO anon, authenticated;
GRANT SELECT ON public_site.published_sites_v TO anon, authenticated;
GRANT SELECT ON public_site.published_catalog_v TO anon, authenticated;
GRANT SELECT ON public_site.published_showcase_v TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. Storage Bucket `site-assets` (Public Read, Tenant 3-Segment Write)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'buckets') THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'site-assets',
      'site-assets',
      true,
      5242880,
      ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'storage' AND table_name = 'objects') THEN
    EXECUTE 'DROP POLICY IF EXISTS "site_assets_public_select" ON storage.objects';
    EXECUTE $sql$
      CREATE POLICY "site_assets_public_select"
        ON storage.objects
        FOR SELECT
        TO public
        USING (bucket_id = 'site-assets')
    $sql$;

    EXECUTE 'DROP POLICY IF EXISTS "site_assets_tenant_insert" ON storage.objects';
    EXECUTE $sql$
      CREATE POLICY "site_assets_tenant_insert"
        ON storage.objects
        FOR INSERT
        TO authenticated
        WITH CHECK (
          bucket_id = 'site-assets'
          AND split_part(name, '/', 1) = public.get_auth_account_id()::text
          AND split_part(name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          AND EXISTS (
            SELECT 1 FROM public.businesses b
            WHERE b.id = split_part(name, '/', 2)::uuid
              AND b.account_id = public.get_auth_account_id()
              AND b.is_active = true
          )
        )
    $sql$;

    EXECUTE 'DROP POLICY IF EXISTS "site_assets_tenant_delete" ON storage.objects';
    EXECUTE $sql$
      CREATE POLICY "site_assets_tenant_delete"
        ON storage.objects
        FOR DELETE
        TO authenticated
        USING (
          bucket_id = 'site-assets'
          AND split_part(name, '/', 1) = public.get_auth_account_id()::text
        )
    $sql$;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 9. Additive `source` + `site_submission_id` Columns on ERP Landing Tables
-- ----------------------------------------------------------------------------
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
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT ''erp''', v_tbl);
      EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS site_submission_id uuid', v_tbl);
    END IF;
  END LOOP;
END $$;

COMMIT;
