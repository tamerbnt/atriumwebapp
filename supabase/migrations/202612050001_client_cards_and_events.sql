-- ============================================================================
-- Atrium Branded Client Cards Migration (`card`, `card_event`, `business_configs.card_branding`)
-- Supports 32-template QR / Code128C / NFC client cards with hashed tokens,
-- key rotation, OKLCH brand hex audit, and scan/print event log.
-- ============================================================================

BEGIN;

ALTER TABLE public.business_configs
  ADD COLUMN IF NOT EXISTS card_branding jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.card (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  client_id text NOT NULL,
  client_name text NOT NULL,
  vertical text NOT NULL DEFAULT 'membership_session',
  template_key text NOT NULL,
  template_version int NOT NULL DEFAULT 1,
  brand_hex text NOT NULL DEFAULT '#E8643F',
  brand_effective_hex text NOT NULL DEFAULT '#E8643F',
  logo_asset_id text,
  logo_url text,
  logo_has_transparency boolean NOT NULL DEFAULT false,
  logo_engraved boolean NOT NULL DEFAULT false,
  display_name text NOT NULL,
  kind_label text,
  card_number text NOT NULL,
  token_hash text NOT NULL,
  rotation int NOT NULL DEFAULT 1,
  nfc_uid text,
  nfc_fitted boolean NOT NULL DEFAULT false,
  nfc_ndef_written_at timestamptz,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('draft', 'active', 'suspended', 'lost', 'revoked', 'expired')),
  valid_until timestamptz,
  print_batch_id text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  activated_at timestamptz,
  revoked_at timestamptz,
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_card_business_number
  ON public.card (business_id, card_number)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_card_token_hash
  ON public.card (token_hash)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_card_active_nfc_uid
  ON public.card (business_id, nfc_uid)
  WHERE deleted_at IS NULL AND nfc_uid IS NOT NULL AND status = 'active';

CREATE INDEX IF NOT EXISTS idx_card_business_client
  ON public.card (business_id, client_id, created_at DESC)
  WHERE deleted_at IS NULL;

ALTER TABLE public.card ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "card_tenant_access" ON public.card;
CREATE POLICY "card_tenant_access"
  ON public.card
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.card_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  card_id uuid NOT NULL REFERENCES public.card(id) ON DELETE CASCADE,
  type text NOT NULL
    CHECK (type IN ('issued', 'printed', 'scanned_qr', 'scanned_barcode', 'scanned_nfc', 'revoked', 'reissued')),
  actor_id text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_card_event_card_at
  ON public.card_event (card_id, at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_card_event_business_at
  ON public.card_event (business_id, at DESC)
  WHERE deleted_at IS NULL;

ALTER TABLE public.card_event ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "card_event_tenant_access" ON public.card_event;
CREATE POLICY "card_event_tenant_access"
  ON public.card_event
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

COMMIT;
