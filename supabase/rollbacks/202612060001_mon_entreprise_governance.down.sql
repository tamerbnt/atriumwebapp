-- Rollback for 202612060001_mon_entreprise_governance.sql
BEGIN;

DROP INDEX IF EXISTS public.idx_platform_print_templates_biz_key;

ALTER TABLE public.platform_print_templates
  DROP CONSTRAINT IF EXISTS platform_print_templates_doc_type_check;

ALTER TABLE public.platform_print_templates
  DROP COLUMN IF EXISTS layout_config,
  DROP COLUMN IF EXISTS is_default,
  DROP COLUMN IF EXISTS is_platform_default,
  DROP COLUMN IF EXISTS paper_format,
  DROP COLUMN IF EXISTS category_scope,
  DROP COLUMN IF EXISTS doc_type_key,
  DROP COLUMN IF EXISTS template_name;

ALTER TABLE public.business_configs
  DROP COLUMN IF EXISTS currency_locked,
  DROP COLUMN IF EXISTS default_template_ids,
  DROP COLUMN IF EXISTS numbering_series,
  DROP COLUMN IF EXISTS fiscal_calendar;

ALTER TABLE public.businesses
  DROP COLUMN IF EXISTS email;

COMMIT;
