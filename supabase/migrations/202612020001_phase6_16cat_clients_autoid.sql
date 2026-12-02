-- ============================================================================
-- Atrium Phase 6 Migration: 16-Category Enterprise CRM & End-to-End Auto-ID
--   - Shared Auto-ID & CRM 360 tables: `crm_credentials`, `crm_party_relationships`,
--     `crm_wallets`, `scan_audit_events`
--   - New dedicated vertical client tables: `garage_clients`, `logistics_clients`,
--     `mfg_clients`, `contractor_clients`, `agri_clients`
--   - Parity CRM & Auto-ID columns on `crm_parties`, `pos_customers`,
--     `salon_clients`, `re_clients`, `legal_clients`, `pm_clients`
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. CRM Parties Enterprise Lifecycle, RFM & Wallet Enhancements
-- ----------------------------------------------------------------------------
ALTER TABLE public.crm_parties
  ADD COLUMN IF NOT EXISTS lifecycle_stage text NOT NULL DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS acquisition_source text,
  ADD COLUMN IF NOT EXISTS lost_reason text,
  ADD COLUMN IF NOT EXISTS wallet_balance_centimes bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS loyalty_points int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rfm_tier text NOT NULL DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS card_token text;

-- ----------------------------------------------------------------------------
-- 2. Auto-ID Credentials Vault (`crm_credentials`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  party_id uuid REFERENCES public.crm_parties(id) ON DELETE SET NULL,
  source_vertical text NOT NULL,
  entity_id text NOT NULL,
  credential_type text NOT NULL CHECK (credential_type IN ('qr', 'barcode_128', 'barcode_ean13', 'rfid_uid', 'nfc_uid')),
  credential_value text NOT NULL,
  label text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked', 'lost', 'expired')),
  issued_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoke_reason text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_credentials_active_uid
  ON public.crm_credentials (business_id, credential_type, credential_value)
  WHERE deleted_at IS NULL AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_crm_credentials_entity
  ON public.crm_credentials (business_id, entity_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.crm_credentials ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "crm_credentials_tenant_access" ON public.crm_credentials;
CREATE POLICY "crm_credentials_tenant_access"
  ON public.crm_credentials
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 3. B2B & Family Party Relationships (`crm_party_relationships`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_party_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  parent_party_id uuid NOT NULL REFERENCES public.crm_parties(id) ON DELETE CASCADE,
  child_party_id uuid NOT NULL REFERENCES public.crm_parties(id) ON DELETE CASCADE,
  relationship_kind text NOT NULL DEFAULT 'company_contact'
    CHECK (relationship_kind IN ('company_contact', 'family_head', 'dependent', 'fleet_driver', 'landlord_agent', 'guarantor', 'partner')),
  role_title text,
  notes text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_crm_party_rel_pair
  ON public.crm_party_relationships (business_id, parent_party_id, child_party_id, relationship_kind)
  WHERE deleted_at IS NULL;

ALTER TABLE public.crm_party_relationships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "crm_party_relationships_tenant_access" ON public.crm_party_relationships;
CREATE POLICY "crm_party_relationships_tenant_access"
  ON public.crm_party_relationships
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 4. Store Credit / Avoir & Loyalty Wallet Ledger (`crm_wallets`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crm_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  party_id uuid NOT NULL REFERENCES public.crm_parties(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('credit_add', 'credit_spend', 'points_earn', 'points_redeem', 'refund_avoir')),
  amount_centimes bigint NOT NULL DEFAULT 0,
  points_delta int NOT NULL DEFAULT 0,
  balance_after_centimes bigint NOT NULL DEFAULT 0,
  points_after int NOT NULL DEFAULT 0,
  reference_doc_id text,
  note text,
  created_by_staff_id uuid,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_crm_wallets_party
  ON public.crm_wallets (party_id, created_at DESC)
  WHERE deleted_at IS NULL;

ALTER TABLE public.crm_wallets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "crm_wallets_tenant_access" ON public.crm_wallets;
CREATE POLICY "crm_wallets_tenant_access"
  ON public.crm_wallets
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 5. Hardware Scan Audit Trail (`scan_audit_events`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.scan_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  scan_channel text NOT NULL CHECK (scan_channel IN ('hid_wedge', 'camera', 'web_nfc', 'web_serial', 'manual')),
  symbology text NOT NULL,
  raw_code text NOT NULL,
  resolved_entity_type text,
  resolved_entity_id text,
  resolved_label text,
  action_taken text,
  scanned_by_staff_id uuid,
  device_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_scan_audit_business_date
  ON public.scan_audit_events (business_id, created_at DESC)
  WHERE deleted_at IS NULL;

ALTER TABLE public.scan_audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "scan_audit_events_tenant_access" ON public.scan_audit_events;
CREATE POLICY "scan_audit_events_tenant_access"
  ON public.scan_audit_events
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 6. New Vertical Client Tables (Garage, Logistics, Manufacturing, BTP, Agri)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.garage_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  full_name text NOT NULL,
  client_role text NOT NULL DEFAULT 'Individual' CHECK (client_role IN ('Individual', 'CorporateFleet', 'Insurance')),
  phone text,
  email text,
  wilaya_code text,
  address text,
  nif text,
  rc text,
  nis text,
  ai text,
  driver_license_no text,
  insurance_company text,
  insurance_policy_no text,
  credit_limit_centimes bigint NOT NULL DEFAULT 0,
  balance_centimes bigint NOT NULL DEFAULT 0,
  crm_party_id uuid,
  card_token text,
  barcode_value text,
  rfid_uid text,
  nfc_uid text,
  lifecycle_stage text NOT NULL DEFAULT 'customer',
  rfm_tier text NOT NULL DEFAULT 'new',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.garage_clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "garage_clients_tenant_access" ON public.garage_clients;
CREATE POLICY "garage_clients_tenant_access"
  ON public.garage_clients FOR ALL TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.logistics_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  full_name text NOT NULL,
  client_role text NOT NULL DEFAULT 'Merchant' CHECK (client_role IN ('Merchant', 'Recipient', 'CorporateShipper')),
  phone text,
  email text,
  wilaya_code text,
  commune text,
  address text,
  store_url text,
  cod_fee_percent numeric(5,2) NOT NULL DEFAULT 1.5,
  return_fee_dzd numeric(12,2) NOT NULL DEFAULT 200,
  settlement_rib text,
  ccp_account text,
  cod_held_centimes bigint NOT NULL DEFAULT 0,
  crm_party_id uuid,
  card_token text,
  barcode_value text,
  rfid_uid text,
  nfc_uid text,
  lifecycle_stage text NOT NULL DEFAULT 'customer',
  rfm_tier text NOT NULL DEFAULT 'new',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.logistics_clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "logistics_clients_tenant_access" ON public.logistics_clients;
CREATE POLICY "logistics_clients_tenant_access"
  ON public.logistics_clients FOR ALL TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.mfg_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  full_name text NOT NULL,
  client_role text NOT NULL DEFAULT 'Distributor' CHECK (client_role IN ('Distributor', 'OEM', 'ExportBuyer', 'Subcontractor')),
  phone text,
  email text,
  wilaya_code text,
  address text,
  nif text,
  rc text,
  nis text,
  ai text,
  incoterm text DEFAULT 'EXW',
  quality_tier text DEFAULT 'Standard',
  credit_limit_centimes bigint NOT NULL DEFAULT 0,
  balance_centimes bigint NOT NULL DEFAULT 0,
  crm_party_id uuid,
  card_token text,
  barcode_value text,
  rfid_uid text,
  nfc_uid text,
  lifecycle_stage text NOT NULL DEFAULT 'customer',
  rfm_tier text NOT NULL DEFAULT 'new',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.mfg_clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "mfg_clients_tenant_access" ON public.mfg_clients;
CREATE POLICY "mfg_clients_tenant_access"
  ON public.mfg_clients FOR ALL TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.contractor_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  full_name text NOT NULL,
  client_role text NOT NULL DEFAULT 'MaitreOuvragePublic'
    CHECK (client_role IN ('MaitreOuvragePublic', 'PromoteurPrive', 'SousTraitant', 'ArchitecteBET')),
  phone text,
  email text,
  wilaya_code text,
  address text,
  nif text,
  rc text,
  nis text,
  ai text,
  agrement_number text,
  cnas_number text,
  cacobatph_number text,
  retention_rate_percent numeric(5,2) NOT NULL DEFAULT 5.0,
  balance_centimes bigint NOT NULL DEFAULT 0,
  crm_party_id uuid,
  card_token text,
  barcode_value text,
  rfid_uid text,
  nfc_uid text,
  lifecycle_stage text NOT NULL DEFAULT 'customer',
  rfm_tier text NOT NULL DEFAULT 'new',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.contractor_clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "contractor_clients_tenant_access" ON public.contractor_clients;
CREATE POLICY "contractor_clients_tenant_access"
  ON public.contractor_clients FOR ALL TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.agri_clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid,
  updated_by_staff_id uuid,
  device_id text,
  full_name text NOT NULL,
  client_role text NOT NULL DEFAULT 'Grossiste'
    CHECK (client_role IN ('Cooperative', 'Grossiste', 'Abattoir', 'Laiterie', 'Exportateur', 'FournisseurIntrants')),
  phone text,
  email text,
  wilaya_code text,
  address text,
  carte_fellah_no text,
  sanitary_agrement_no text,
  nif text,
  rc text,
  cold_storage_pref text,
  balance_centimes bigint NOT NULL DEFAULT 0,
  crm_party_id uuid,
  card_token text,
  barcode_value text,
  rfid_uid text,
  nfc_uid text,
  lifecycle_stage text NOT NULL DEFAULT 'customer',
  rfm_tier text NOT NULL DEFAULT 'new',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.agri_clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "agri_clients_tenant_access" ON public.agri_clients;
CREATE POLICY "agri_clients_tenant_access"
  ON public.agri_clients FOR ALL TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 7. Parity Auto-ID & CRM Columns on Existing Client Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.pos_customers
  ADD COLUMN IF NOT EXISTS crm_party_id uuid,
  ADD COLUMN IF NOT EXISTS card_token text,
  ADD COLUMN IF NOT EXISTS barcode_value text,
  ADD COLUMN IF NOT EXISTS rfid_uid text,
  ADD COLUMN IF NOT EXISTS nfc_uid text,
  ADD COLUMN IF NOT EXISTS lifecycle_stage text DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS rfm_tier text DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS credit_limit_dzd numeric(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tax_id text,
  ADD COLUMN IF NOT EXISTS wilaya_code text,
  ADD COLUMN IF NOT EXISTS tags jsonb DEFAULT '[]'::jsonb;

ALTER TABLE public.salon_clients
  ADD COLUMN IF NOT EXISTS crm_party_id uuid,
  ADD COLUMN IF NOT EXISTS card_token text,
  ADD COLUMN IF NOT EXISTS barcode_value text,
  ADD COLUMN IF NOT EXISTS rfid_uid text,
  ADD COLUMN IF NOT EXISTS nfc_uid text,
  ADD COLUMN IF NOT EXISTS lifecycle_stage text DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS rfm_tier text DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS allergies text,
  ADD COLUMN IF NOT EXISTS skin_type text,
  ADD COLUMN IF NOT EXISTS preferred_stylist text,
  ADD COLUMN IF NOT EXISTS vip_tier text DEFAULT 'Standard',
  ADD COLUMN IF NOT EXISTS tags jsonb DEFAULT '[]'::jsonb;

ALTER TABLE public.re_clients
  ADD COLUMN IF NOT EXISTS crm_party_id uuid,
  ADD COLUMN IF NOT EXISTS card_token text,
  ADD COLUMN IF NOT EXISTS barcode_value text,
  ADD COLUMN IF NOT EXISTS rfid_uid text,
  ADD COLUMN IF NOT EXISTS nfc_uid text,
  ADD COLUMN IF NOT EXISTS lifecycle_stage text DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS rfm_tier text DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS preferred_wilaya text,
  ADD COLUMN IF NOT EXISTS financing_mode text,
  ADD COLUMN IF NOT EXISTS tags jsonb DEFAULT '[]'::jsonb;

ALTER TABLE public.legal_clients
  ADD COLUMN IF NOT EXISTS crm_party_id uuid,
  ADD COLUMN IF NOT EXISTS card_token text,
  ADD COLUMN IF NOT EXISTS barcode_value text,
  ADD COLUMN IF NOT EXISTS rfid_uid text,
  ADD COLUMN IF NOT EXISTS nfc_uid text,
  ADD COLUMN IF NOT EXISTS lifecycle_stage text DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS rfm_tier text DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS conflict_check_status text DEFAULT 'clear',
  ADD COLUMN IF NOT EXISTS cnas_number text,
  ADD COLUMN IF NOT EXISTS ai_number text,
  ADD COLUMN IF NOT EXISTS nis_number text,
  ADD COLUMN IF NOT EXISTS tags jsonb DEFAULT '[]'::jsonb;

ALTER TABLE public.pm_clients
  ADD COLUMN IF NOT EXISTS crm_party_id uuid,
  ADD COLUMN IF NOT EXISTS card_token text,
  ADD COLUMN IF NOT EXISTS barcode_value text,
  ADD COLUMN IF NOT EXISTS rfid_uid text,
  ADD COLUMN IF NOT EXISTS nfc_uid text,
  ADD COLUMN IF NOT EXISTS lifecycle_stage text DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS rfm_tier text DEFAULT 'new',
  ADD COLUMN IF NOT EXISTS nif text,
  ADD COLUMN IF NOT EXISTS rc_number text,
  ADD COLUMN IF NOT EXISTS nis text,
  ADD COLUMN IF NOT EXISTS ai_number text,
  ADD COLUMN IF NOT EXISTS retainer_monthly_dzd numeric(14,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tags jsonb DEFAULT '[]'::jsonb;

COMMIT;
