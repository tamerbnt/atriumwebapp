-- ============================================================================
-- Rollback: Phase 6 16-Category Enterprise CRM & End-to-End Auto-ID
-- ============================================================================

BEGIN;

ALTER TABLE public.pm_clients
  DROP COLUMN IF EXISTS tags,
  DROP COLUMN IF EXISTS retainer_monthly_dzd,
  DROP COLUMN IF EXISTS ai_number,
  DROP COLUMN IF EXISTS nis,
  DROP COLUMN IF EXISTS rc_number,
  DROP COLUMN IF EXISTS nif,
  DROP COLUMN IF EXISTS rfm_tier,
  DROP COLUMN IF EXISTS lifecycle_stage,
  DROP COLUMN IF EXISTS nfc_uid,
  DROP COLUMN IF EXISTS rfid_uid,
  DROP COLUMN IF EXISTS barcode_value,
  DROP COLUMN IF EXISTS card_token,
  DROP COLUMN IF EXISTS crm_party_id;

ALTER TABLE public.legal_clients
  DROP COLUMN IF EXISTS tags,
  DROP COLUMN IF EXISTS nis_number,
  DROP COLUMN IF EXISTS ai_number,
  DROP COLUMN IF EXISTS cnas_number,
  DROP COLUMN IF EXISTS conflict_check_status,
  DROP COLUMN IF EXISTS rfm_tier,
  DROP COLUMN IF EXISTS lifecycle_stage,
  DROP COLUMN IF EXISTS nfc_uid,
  DROP COLUMN IF EXISTS rfid_uid,
  DROP COLUMN IF EXISTS barcode_value,
  DROP COLUMN IF EXISTS card_token,
  DROP COLUMN IF EXISTS crm_party_id;

ALTER TABLE public.re_clients
  DROP COLUMN IF EXISTS tags,
  DROP COLUMN IF EXISTS financing_mode,
  DROP COLUMN IF EXISTS preferred_wilaya,
  DROP COLUMN IF EXISTS rfm_tier,
  DROP COLUMN IF EXISTS lifecycle_stage,
  DROP COLUMN IF EXISTS nfc_uid,
  DROP COLUMN IF EXISTS rfid_uid,
  DROP COLUMN IF EXISTS barcode_value,
  DROP COLUMN IF EXISTS card_token,
  DROP COLUMN IF EXISTS crm_party_id;

ALTER TABLE public.salon_clients
  DROP COLUMN IF EXISTS tags,
  DROP COLUMN IF EXISTS vip_tier,
  DROP COLUMN IF EXISTS preferred_stylist,
  DROP COLUMN IF EXISTS skin_type,
  DROP COLUMN IF EXISTS allergies,
  DROP COLUMN IF EXISTS rfm_tier,
  DROP COLUMN IF EXISTS lifecycle_stage,
  DROP COLUMN IF EXISTS nfc_uid,
  DROP COLUMN IF EXISTS rfid_uid,
  DROP COLUMN IF EXISTS barcode_value,
  DROP COLUMN IF EXISTS card_token,
  DROP COLUMN IF EXISTS crm_party_id;

ALTER TABLE public.pos_customers
  DROP COLUMN IF EXISTS tags,
  DROP COLUMN IF EXISTS wilaya_code,
  DROP COLUMN IF EXISTS tax_id,
  DROP COLUMN IF EXISTS credit_limit_dzd,
  DROP COLUMN IF EXISTS rfm_tier,
  DROP COLUMN IF EXISTS lifecycle_stage,
  DROP COLUMN IF EXISTS nfc_uid,
  DROP COLUMN IF EXISTS rfid_uid,
  DROP COLUMN IF EXISTS barcode_value,
  DROP COLUMN IF EXISTS card_token,
  DROP COLUMN IF EXISTS crm_party_id;

DROP TABLE IF EXISTS public.agri_clients;
DROP TABLE IF EXISTS public.contractor_clients;
DROP TABLE IF EXISTS public.mfg_clients;
DROP TABLE IF EXISTS public.logistics_clients;
DROP TABLE IF EXISTS public.garage_clients;
DROP TABLE IF EXISTS public.scan_audit_events;
DROP TABLE IF EXISTS public.crm_wallets;
DROP TABLE IF EXISTS public.crm_party_relationships;
DROP TABLE IF EXISTS public.crm_credentials;

ALTER TABLE public.crm_parties
  DROP COLUMN IF EXISTS card_token,
  DROP COLUMN IF EXISTS rfm_tier,
  DROP COLUMN IF EXISTS loyalty_points,
  DROP COLUMN IF EXISTS wallet_balance_centimes,
  DROP COLUMN IF EXISTS lost_reason,
  DROP COLUMN IF EXISTS acquisition_source,
  DROP COLUMN IF EXISTS lifecycle_stage;

COMMIT;
