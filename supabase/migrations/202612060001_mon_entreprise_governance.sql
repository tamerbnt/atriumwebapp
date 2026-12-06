-- ============================================================================
-- Atrium Mon Entreprise Governance Migration
-- Adds Fiscal Calendar & Closure, Tokenized Document Numbering Series,
-- Extended Business Identity (email), and Multi-Template Customization.
-- ============================================================================

BEGIN;

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS email text;

ALTER TABLE public.business_configs
  ADD COLUMN IF NOT EXISTS fiscal_calendar jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS numbering_series jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS default_template_ids jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS currency_locked boolean NOT NULL DEFAULT false;

ALTER TABLE public.platform_print_templates
  ADD COLUMN IF NOT EXISTS template_name text,
  ADD COLUMN IF NOT EXISTS doc_type_key text,
  ADD COLUMN IF NOT EXISTS category_scope text DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS paper_format text DEFAULT 'a4',
  ADD COLUMN IF NOT EXISTS is_platform_default boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS layout_config jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.platform_print_templates
  DROP CONSTRAINT IF EXISTS platform_print_templates_doc_type_check;

ALTER TABLE public.platform_print_templates
  ADD CONSTRAINT platform_print_templates_doc_type_check
  CHECK (
    doc_type IN (
      'invoice',
      'quote',
      'receipt',
      'payslip',
      'credit_note',
      'report',
      'delivery_note',
      'return_note',
      'service_attestation',
      'purchase_order',
      'supplier_invoice',
      'supplier_return',
      'supplier_credit',
      'receipt_voucher',
      'expense',
      'vertical_doc'
    )
  );

DROP INDEX IF EXISTS public.uq_platform_print_templates_doc_active;
CREATE INDEX IF NOT EXISTS idx_platform_print_templates_biz_key
  ON public.platform_print_templates (business_id, doc_type_key, doc_type)
  WHERE deleted_at IS NULL;

COMMIT;
