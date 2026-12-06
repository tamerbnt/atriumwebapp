-- ============================================================================
-- Atrium Additive Migration: Organization Governance, Category-Aware Document
-- Template Engine, Fiscal Calendar & Closure, and Multi-Series Numbering
-- Covers:
--   1. public.businesses.email additive contact field
--   2. public.business_configs: fiscal_calendar, numbering_series,
--      default_template_ids, currency_locked
--   3. public.document_numbering_series (per-business 28 core + vertical series)
--      with tenant isolation RLS, unique active index, updated_at & version triggers
--   4. public.platform_print_templates: expanded doc_type CHECK, multi-template
--      per business, structured template studio columns
--   5. storage.buckets `'platform-attachments'` safety upsert + tenant RLS check
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Businesses: email field
-- ----------------------------------------------------------------------------
ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS email text;

-- ----------------------------------------------------------------------------
-- 2. Business Configs: Fiscal Calendar, Numbering Series & Template Defaults
-- ----------------------------------------------------------------------------
ALTER TABLE public.business_configs
  ADD COLUMN IF NOT EXISTS fiscal_calendar jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS numbering_series jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS default_template_ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS currency_locked boolean NOT NULL DEFAULT false;

-- ----------------------------------------------------------------------------
-- 3. Document Numbering Series (`public.document_numbering_series`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.document_numbering_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  doc_type_key text NOT NULL,
  domain text NOT NULL DEFAULT 'sales'
    CHECK (domain IN ('sales', 'purchases', 'treasury', 'stock', 'expenses', 'vertical', 'custom')),
  category_scope text NOT NULL DEFAULT 'all',
  label_en text NOT NULL DEFAULT '',
  label_fr text NOT NULL DEFAULT '',
  label_ar text NOT NULL DEFAULT '',
  pattern text NOT NULL DEFAULT '{prefix}-{year}-{number:5}',
  prefix text NOT NULL,
  digits int NOT NULL DEFAULT 5 CHECK (digits >= 2 AND digits <= 8),
  next_number bigint NOT NULL DEFAULT 1 CHECK (next_number >= 1),
  reset_cadence text NOT NULL DEFAULT 'annual'
    CHECK (reset_cadence IN ('never', 'annual', 'fiscal_year', 'monthly')),
  last_period_key text,
  used_count bigint NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  last_issued_at timestamptz,
  version bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_document_numbering_series_biz_key_active
  ON public.document_numbering_series (business_id, doc_type_key)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_document_numbering_series_account_biz
  ON public.document_numbering_series (account_id, business_id, domain)
  WHERE deleted_at IS NULL;

ALTER TABLE public.document_numbering_series ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "document_numbering_series_tenant_access" ON public.document_numbering_series;
CREATE POLICY "document_numbering_series_tenant_access"
  ON public.document_numbering_series
  FOR ALL
  TO authenticated
  USING (
    account_id = (SELECT public.get_auth_account_id())
    AND business_id IN (
      SELECT id FROM public.businesses WHERE account_id = (SELECT public.get_auth_account_id())
    )
    AND deleted_at IS NULL
  )
  WITH CHECK (
    account_id = (SELECT public.get_auth_account_id())
    AND business_id IN (
      SELECT id FROM public.businesses WHERE account_id = (SELECT public.get_auth_account_id())
    )
  );

DROP TRIGGER IF EXISTS trg_document_numbering_series_updated_at ON public.document_numbering_series;
CREATE TRIGGER trg_document_numbering_series_updated_at
  BEFORE UPDATE ON public.document_numbering_series
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

DROP TRIGGER IF EXISTS trg_document_numbering_series_version ON public.document_numbering_series;
CREATE TRIGGER trg_document_numbering_series_version
  BEFORE UPDATE ON public.document_numbering_series
  FOR EACH ROW EXECUTE FUNCTION public.fn_enforce_optimistic_version();

-- ----------------------------------------------------------------------------
-- 4. Platform Print Templates (`public.platform_print_templates`) Extensions
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_con record;
BEGIN
  IF to_regclass('public.platform_print_templates') IS NOT NULL THEN
    FOR v_con IN
      SELECT conname
      FROM pg_constraint
      WHERE conrelid = 'public.platform_print_templates'::regclass
        AND contype = 'c'
        AND pg_get_constraintdef(oid) LIKE '%doc_type%'
    LOOP
      EXECUTE format('ALTER TABLE public.platform_print_templates DROP CONSTRAINT IF EXISTS %I', v_con.conname);
    END LOOP;
  END IF;
END $$;

ALTER TABLE public.platform_print_templates
  ADD CONSTRAINT chk_platform_print_templates_doc_type
  CHECK (
    doc_type IN (
      'invoice',
      'quote',
      'delivery_note',
      'return_note',
      'credit_note',
      'service_attestation',
      'purchase_order',
      'supplier_invoice',
      'supplier_return',
      'supplier_credit',
      'receipt_voucher',
      'expense',
      'receipt',
      'payslip',
      'report',
      'order',
      'vertical_doc'
    )
  );

DROP INDEX IF EXISTS public.uq_platform_print_templates_doc_active;

ALTER TABLE public.platform_print_templates
  ADD COLUMN IF NOT EXISTS template_name text,
  ADD COLUMN IF NOT EXISTS doc_type_key text,
  ADD COLUMN IF NOT EXISTS category_scope text NOT NULL DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS paper_format text NOT NULL DEFAULT 'a4'
    CHECK (paper_format IN ('a4', 'a5', '80mm', '58mm')),
  ADD COLUMN IF NOT EXISTS is_platform_default boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS visible_legal_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS visible_columns jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS show_timbre_fiscal boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_retenue_garantie boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS show_amount_in_words boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS watermark_text text,
  ADD COLUMN IF NOT EXISTS signature_left_label text,
  ADD COLUMN IF NOT EXISTS signature_right_label text,
  ADD COLUMN IF NOT EXISTS layout_config jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_platform_print_templates_biz_key_active
  ON public.platform_print_templates (business_id, COALESCE(doc_type_key, doc_type))
  WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 5. Ensure `'platform-attachments'` Storage Bucket Exists Safely
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'platform-attachments',
      'platform-attachments',
      false,
      26214400,
      ARRAY[
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/webp',
        'image/tiff',
        'image/svg+xml',
        'application/postscript',
        'application/illustrator',
        'text/csv',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ]
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;

COMMIT;
