-- ============================================================================
-- Paired Rollback for 202612050001_org_governance_templates_numbering.sql
-- ============================================================================

BEGIN;

DROP INDEX IF EXISTS public.idx_platform_print_templates_biz_key_active;

ALTER TABLE public.platform_print_templates
  DROP COLUMN IF EXISTS layout_config,
  DROP COLUMN IF EXISTS signature_right_label,
  DROP COLUMN IF EXISTS signature_left_label,
  DROP COLUMN IF EXISTS watermark_text,
  DROP COLUMN IF EXISTS show_amount_in_words,
  DROP COLUMN IF EXISTS show_retenue_garantie,
  DROP COLUMN IF EXISTS show_timbre_fiscal,
  DROP COLUMN IF EXISTS visible_columns,
  DROP COLUMN IF EXISTS visible_legal_ids,
  DROP COLUMN IF EXISTS is_default,
  DROP COLUMN IF EXISTS is_platform_default,
  DROP COLUMN IF EXISTS paper_format,
  DROP COLUMN IF EXISTS category_scope,
  DROP COLUMN IF EXISTS doc_type_key,
  DROP COLUMN IF EXISTS template_name;

ALTER TABLE public.platform_print_templates
  DROP CONSTRAINT IF EXISTS chk_platform_print_templates_doc_type;

ALTER TABLE public.platform_print_templates
  ADD CONSTRAINT platform_print_templates_doc_type_check
  CHECK (doc_type IN ('invoice', 'quote', 'receipt', 'payslip', 'credit_note', 'report'));

CREATE UNIQUE INDEX IF NOT EXISTS uq_platform_print_templates_doc_active
  ON public.platform_print_templates (business_id, doc_type)
  WHERE deleted_at IS NULL;

DROP TRIGGER IF EXISTS trg_document_numbering_series_version ON public.document_numbering_series;
DROP TRIGGER IF EXISTS trg_document_numbering_series_updated_at ON public.document_numbering_series;
DROP POLICY IF EXISTS "document_numbering_series_tenant_access" ON public.document_numbering_series;
DROP INDEX IF EXISTS public.idx_document_numbering_series_account_biz;
DROP INDEX IF EXISTS public.uq_document_numbering_series_biz_key_active;
DROP TABLE IF EXISTS public.document_numbering_series;

ALTER TABLE public.business_configs
  DROP COLUMN IF EXISTS currency_locked,
  DROP COLUMN IF EXISTS default_template_ids,
  DROP COLUMN IF EXISTS numbering_series,
  DROP COLUMN IF EXISTS fiscal_calendar;

ALTER TABLE public.businesses
  DROP COLUMN IF EXISTS email;

COMMIT;
