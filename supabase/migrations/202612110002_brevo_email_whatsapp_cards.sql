-- ============================================================================
-- Migration: 202612110002_brevo_email_whatsapp_cards.sql
-- Covers:
--   1. Remove SMS consent/channel constraints & add phone_wa_digits on crm_parties
--   2. Owner-only Brevo Email Integrations (Vault + AES-GCM fallback), multi-business/branch assignments,
--      atomic 300/day shared quota RPC, audit log, and deferred email queue
--   3. Ownership transfer trigger for business email connections
--   4. Funnel analytics events & persistent card scan / 60-second double check-in guard logs
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. SMS Removal + WhatsApp International Phone Normalization on CRM Parties
-- ----------------------------------------------------------------------------
ALTER TABLE public.crm_parties
  ADD COLUMN IF NOT EXISTS phone_wa_digits text;

UPDATE public.crm_parties
SET phone_wa_digits = CASE
  WHEN regexp_replace(coalesce(phone_e164, ''), '\D', '', 'g') <> '' THEN
    regexp_replace(phone_e164, '\D', '', 'g')
  WHEN regexp_replace(coalesce(phone_raw, ''), '\D', '', 'g') ~ '^0[567]\d{8}$' THEN
    '213' || substr(regexp_replace(phone_raw, '\D', '', 'g'), 2)
  WHEN regexp_replace(coalesce(phone_raw, ''), '\D', '', 'g') ~ '^00\d{7,}$' THEN
    substr(regexp_replace(phone_raw, '\D', '', 'g'), 3)
  WHEN length(regexp_replace(coalesce(phone_raw, ''), '\D', '', 'g')) >= 8 THEN
    regexp_replace(phone_raw, '\D', '', 'g')
  ELSE NULL
END
WHERE phone_wa_digits IS NULL;

ALTER TABLE public.crm_parties
  DROP COLUMN IF EXISTS consent_sms;

UPDATE public.crm_follow_up_tasks
SET channel = 'whatsapp'
WHERE channel = 'sms';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.crm_follow_up_tasks'::regclass
      AND conname = 'crm_follow_up_tasks_channel_check'
  ) THEN
    ALTER TABLE public.crm_follow_up_tasks DROP CONSTRAINT crm_follow_up_tasks_channel_check;
  END IF;
END $$;

ALTER TABLE public.crm_follow_up_tasks
  ADD CONSTRAINT crm_follow_up_tasks_channel_check
  CHECK (channel IN ('in_app', 'whatsapp', 'email', 'call'));

UPDATE public.crm_message_templates
SET channel = 'whatsapp'
WHERE channel = 'sms';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.crm_message_templates'::regclass
      AND conname = 'crm_message_templates_channel_check'
  ) THEN
    ALTER TABLE public.crm_message_templates DROP CONSTRAINT crm_message_templates_channel_check;
  END IF;
END $$;

ALTER TABLE public.crm_message_templates
  ADD CONSTRAINT crm_message_templates_channel_check
  CHECK (channel IN ('whatsapp', 'email'));

UPDATE public.crm_communication_logs
SET channel = 'whatsapp'
WHERE channel = 'sms';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.crm_communication_logs'::regclass
      AND conname = 'crm_communication_logs_channel_check'
  ) THEN
    ALTER TABLE public.crm_communication_logs DROP CONSTRAINT crm_communication_logs_channel_check;
  END IF;
END $$;

ALTER TABLE public.crm_communication_logs
  ADD CONSTRAINT crm_communication_logs_channel_check
  CHECK (channel IN ('whatsapp', 'email'));

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.crm_communication_logs'::regclass
      AND conname = 'crm_communication_logs_status_check'
  ) THEN
    ALTER TABLE public.crm_communication_logs DROP CONSTRAINT crm_communication_logs_status_check;
  END IF;
END $$;

ALTER TABLE public.crm_communication_logs
  ADD CONSTRAINT crm_communication_logs_status_check
  CHECK (status IN ('queued', 'opened', 'sent', 'failed', 'blocked_opt_out'));

ALTER TABLE public.reward_policies
  ALTER COLUMN notification_channels
  SET DEFAULT '{"receipt":true,"qr":true,"whatsapp":false,"email":false}'::jsonb;

-- ----------------------------------------------------------------------------
-- 2. Brevo Email Connections (Owner-Only + Vault Reference + AES-GCM Fallback)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.email_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'brevo'
    CHECK (provider IN ('brevo')),
  status text NOT NULL DEFAULT 'not_connected'
    CHECK (status IN ('not_connected', 'connected', 'needs_attention', 'disconnected')),
  wizard_step int NOT NULL DEFAULT 1
    CHECK (wizard_step BETWEEN 1 AND 3),
  wizard_draft jsonb NOT NULL DEFAULT '{}'::jsonb,
  sender_name text,
  sender_email text,
  reply_to_email text,
  vault_secret_id uuid,
  encrypted_secret_fallback text,
  key_hint text,
  last_tested_at timestamptz,
  last_error_code text,
  last_error_at timestamptz,
  sent_today_count int NOT NULL DEFAULT 0,
  sent_today_date date NOT NULL DEFAULT (now() AT TIME ZONE 'UTC')::date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_connections_owner
  ON public.email_connections (user_id, provider, status);

ALTER TABLE public.email_connections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_connections_owner_only" ON public.email_connections;
CREATE POLICY "email_connections_owner_only"
  ON public.email_connections
  FOR ALL
  TO authenticated
  USING (
    auth.uid() = user_id
    AND auth.uid() = account_id
    AND EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id = auth.uid() AND a.is_active = true
    )
  )
  WITH CHECK (
    auth.uid() = user_id
    AND auth.uid() = account_id
    AND EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id = auth.uid() AND a.is_active = true
    )
  );

-- Owner global toggle ("use one connection for all my businesses/branches")
CREATE TABLE IF NOT EXISTS public.email_owner_settings (
  owner_user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  use_one_connection_for_all boolean NOT NULL DEFAULT false,
  default_connection_id uuid REFERENCES public.email_connections(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_owner_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_owner_settings_owner_only" ON public.email_owner_settings;
CREATE POLICY "email_owner_settings_owner_only"
  ON public.email_owner_settings
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_user_id)
  WITH CHECK (auth.uid() = owner_user_id);

-- Multi-business & multi-branch assignment mapping (preserved when global toggle switches ON)
CREATE TABLE IF NOT EXISTS public.business_email_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  connection_id uuid NOT NULL REFERENCES public.email_connections(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_business_email_assignment_biz_default
  ON public.business_email_assignments (business_id)
  WHERE branch_id IS NULL AND is_active = true;

CREATE UNIQUE INDEX IF NOT EXISTS uq_business_email_assignment_branch
  ON public.business_email_assignments (business_id, branch_id)
  WHERE branch_id IS NOT NULL AND is_active = true;

ALTER TABLE public.business_email_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "business_email_assignments_owner_only" ON public.business_email_assignments;
CREATE POLICY "business_email_assignments_owner_only"
  ON public.business_email_assignments
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_user_id AND auth.uid() = account_id)
  WITH CHECK (auth.uid() = owner_user_id AND auth.uid() = account_id);

-- Email Audit Log
CREATE TABLE IF NOT EXISTS public.email_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  connection_id uuid REFERENCES public.email_connections(id) ON DELETE SET NULL,
  party_id uuid REFERENCES public.crm_parties(id) ON DELETE SET NULL,
  sent_by_user_id uuid,
  sent_by_staff_id uuid,
  recipient_email text NOT NULL,
  subject text NOT NULL,
  template_key text,
  status text NOT NULL CHECK (status IN ('sent', 'failed', 'queued')),
  provider_message_id text,
  error_code text,
  error_summary text,
  error_reason text,
  is_test boolean NOT NULL DEFAULT false,
  has_qr_card boolean NOT NULL DEFAULT false,
  has_pdf_attachment boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_audit_logs
  ADD COLUMN IF NOT EXISTS template_key text,
  ADD COLUMN IF NOT EXISTS error_summary text,
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_email_audit_logs_biz_date
  ON public.email_audit_logs (business_id, created_at DESC);

ALTER TABLE public.email_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_audit_logs_tenant_read" ON public.email_audit_logs;
CREATE POLICY "email_audit_logs_tenant_read"
  ON public.email_audit_logs
  FOR SELECT
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()));

-- Automated reminder email next-day overflow queue
CREATE TABLE IF NOT EXISTS public.email_send_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  party_id uuid REFERENCES public.crm_parties(id) ON DELETE SET NULL,
  recipient_email text NOT NULL,
  subject text NOT NULL,
  html_body text NOT NULL,
  text_body text NOT NULL,
  card_token text,
  scheduled_for_date date NOT NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'processing', 'sent', 'failed')),
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 3 CHECK (max_attempts >= 1),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.email_send_queue
  ADD COLUMN IF NOT EXISTS max_attempts int NOT NULL DEFAULT 3;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.email_send_queue'::regclass
      AND conname = 'email_send_queue_status_check'
  ) THEN
    ALTER TABLE public.email_send_queue DROP CONSTRAINT email_send_queue_status_check;
  END IF;
END $$;

ALTER TABLE public.email_send_queue
  ADD CONSTRAINT email_send_queue_status_check
  CHECK (status IN ('queued', 'processing', 'sent', 'failed'));

CREATE INDEX IF NOT EXISTS idx_email_send_queue_due
  ON public.email_send_queue (scheduled_for_date, status, business_id);

ALTER TABLE public.email_send_queue ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "email_send_queue_owner_access" ON public.email_send_queue;
CREATE POLICY "email_send_queue_owner_access"
  ON public.email_send_queue
  FOR ALL
  TO authenticated
  USING (auth.uid() = owner_user_id)
  WITH CHECK (auth.uid() = owner_user_id);

-- ----------------------------------------------------------------------------
-- 3. Vault SECURITY DEFINER RPCs (service_role ONLY) + Atomic Quota + Transfer
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.atrium_vault_store_secret(
  p_name text,
  p_secret text,
  p_existing_secret_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_vault_id uuid;
BEGIN
  IF to_regclass('vault.secrets') IS NULL THEN
    RAISE EXCEPTION 'VAULT_UNAVAILABLE' USING ERRCODE = 'P0001';
  END IF;

  IF p_existing_secret_id IS NOT NULL THEN
    BEGIN
      EXECUTE 'SELECT vault.update_secret($1, $2, $3, $4)'
      USING p_existing_secret_id, p_secret, p_name, 'Atrium Brevo API Key';
      RETURN p_existing_secret_id;
    EXCEPTION WHEN OTHERS THEN
      v_vault_id := NULL;
    END;
  END IF;

  EXECUTE 'SELECT vault.create_secret($1, $2, $3)'
  INTO v_vault_id
  USING p_secret, p_name, 'Atrium Brevo API Key';

  RETURN v_vault_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.atrium_vault_read_secret(
  p_secret_id uuid
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_secret text;
BEGIN
  IF p_secret_id IS NULL OR to_regclass('vault.decrypted_secrets') IS NULL THEN
    RETURN NULL;
  END IF;

  EXECUTE 'SELECT decrypted_secret FROM vault.decrypted_secrets WHERE id = $1 LIMIT 1'
  INTO v_secret
  USING p_secret_id;

  RETURN v_secret;
END;
$$;

CREATE OR REPLACE FUNCTION public.atrium_vault_delete_secret(
  p_secret_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_secret_id IS NULL OR to_regclass('vault.secrets') IS NULL THEN
    RETURN false;
  END IF;

  EXECUTE 'DELETE FROM vault.secrets WHERE id = $1'
  USING p_secret_id;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.atrium_vault_store_secret(text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atrium_vault_store_secret(text, text, uuid) TO service_role;

REVOKE ALL ON FUNCTION public.atrium_vault_read_secret(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atrium_vault_read_secret(uuid) TO service_role;

REVOKE ALL ON FUNCTION public.atrium_vault_delete_secret(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atrium_vault_delete_secret(uuid) TO service_role;

-- Atomic shared 300/day counter across owner businesses
CREATE OR REPLACE FUNCTION public.atrium_consume_email_quota(
  p_connection_id uuid,
  p_daily_limit int DEFAULT 300,
  p_today date DEFAULT (now() AT TIME ZONE 'UTC')::date
)
RETURNS TABLE (allowed boolean, sent_today int, remaining int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.email_connections%ROWTYPE;
  v_next_count int;
BEGIN
  SELECT * INTO v_row
  FROM public.email_connections
  WHERE id = p_connection_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 0, 0;
    RETURN;
  END IF;

  IF v_row.sent_today_date IS DISTINCT FROM p_today THEN
    v_row.sent_today_count := 0;
  END IF;

  IF v_row.sent_today_count >= p_daily_limit THEN
    UPDATE public.email_connections
    SET sent_today_count = v_row.sent_today_count,
        sent_today_date = p_today,
        updated_at = now()
    WHERE id = p_connection_id;

    RETURN QUERY SELECT false, v_row.sent_today_count, 0;
    RETURN;
  END IF;

  v_next_count := v_row.sent_today_count + 1;
  UPDATE public.email_connections
  SET sent_today_count = v_next_count,
      sent_today_date = p_today,
      updated_at = now()
  WHERE id = p_connection_id;

  RETURN QUERY SELECT true, v_next_count, GREATEST(0, p_daily_limit - v_next_count);
END;
$$;

REVOKE ALL ON FUNCTION public.atrium_consume_email_quota(uuid, int, date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.atrium_consume_email_quota(uuid, int, date) TO service_role;

-- Ownership Transfer Trigger: keeps email connection & assignments attached to transferred business
CREATE OR REPLACE FUNCTION public.atrium_transfer_business_email_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_assignment RECORD;
  v_shared_elsewhere boolean;
  v_new_conn_id uuid;
BEGIN
  IF NEW.account_id IS DISTINCT FROM OLD.account_id AND NEW.account_id IS NOT NULL THEN
    FOR v_assignment IN
      SELECT * FROM public.business_email_assignments
      WHERE business_id = NEW.id AND is_active = true
    LOOP
      SELECT EXISTS (
        SELECT 1 FROM public.business_email_assignments other
        WHERE other.connection_id = v_assignment.connection_id
          AND other.business_id <> NEW.id
          AND other.is_active = true
      ) INTO v_shared_elsewhere;

      IF NOT v_shared_elsewhere THEN
        UPDATE public.email_connections
        SET user_id = NEW.account_id,
            account_id = NEW.account_id,
            updated_at = now()
        WHERE id = v_assignment.connection_id;

        UPDATE public.business_email_assignments
        SET owner_user_id = NEW.account_id,
            account_id = NEW.account_id,
            updated_at = now()
        WHERE id = v_assignment.id;
      ELSE
        INSERT INTO public.email_connections (
          user_id, account_id, provider, status, wizard_step, wizard_draft,
          sender_name, sender_email, reply_to_email, vault_secret_id,
          encrypted_secret_fallback, key_hint, last_tested_at,
          sent_today_count, sent_today_date
        )
        SELECT
          NEW.account_id, NEW.account_id, c.provider, c.status, c.wizard_step, c.wizard_draft,
          c.sender_name, c.sender_email, c.reply_to_email, c.vault_secret_id,
          c.encrypted_secret_fallback, c.key_hint, c.last_tested_at,
          c.sent_today_count, c.sent_today_date
        FROM public.email_connections c
        WHERE c.id = v_assignment.connection_id
        RETURNING id INTO v_new_conn_id;

        IF v_new_conn_id IS NOT NULL THEN
          UPDATE public.business_email_assignments
          SET owner_user_id = NEW.account_id,
              account_id = NEW.account_id,
              connection_id = v_new_conn_id,
              updated_at = now()
          WHERE id = v_assignment.id;
        END IF;
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_businesses_transfer_email_owner ON public.businesses;
CREATE TRIGGER trg_businesses_transfer_email_owner
  AFTER UPDATE OF account_id ON public.businesses
  FOR EACH ROW
  WHEN (OLD.account_id IS DISTINCT FROM NEW.account_id)
  EXECUTE FUNCTION public.atrium_transfer_business_email_owner();

-- ----------------------------------------------------------------------------
-- 4. Funnel Analytics & Card Scan / 60-Second Double Check-In Logs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.analytics_funnel_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id uuid,
  staff_id uuid,
  event_name text NOT NULL CHECK (
    event_name IN (
      'email_setup_opened',
      'brevo_account_created',
      'brevo_key_pasted',
      'brevo_test_passed',
      'first_email_sent',
      'first_whatsapp_opened',
      'first_whatsapp_marked_sent'
    )
  ),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_analytics_funnel_events_acct
  ON public.analytics_funnel_events (account_id, event_name, created_at DESC);

ALTER TABLE public.analytics_funnel_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "analytics_funnel_events_tenant_access" ON public.analytics_funnel_events;
CREATE POLICY "analytics_funnel_events_tenant_access"
  ON public.analytics_funnel_events
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.card_scan_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  card_id uuid REFERENCES public.card(id) ON DELETE SET NULL,
  staff_id uuid,
  scan_channel text NOT NULL DEFAULT 'qr',
  scan_result text NOT NULL CHECK (
    scan_result IN (
      'valid',
      'expired',
      'unpaid',
      'suspended',
      'revoked',
      'unknown',
      'blocked_double_scan'
    )
  ),
  is_checkin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_card_scan_logs_checkin_guard
  ON public.card_scan_logs (card_id, is_checkin, created_at DESC)
  WHERE is_checkin = true;

ALTER TABLE public.card_scan_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "card_scan_logs_tenant_access" ON public.card_scan_logs;
CREATE POLICY "card_scan_logs_tenant_access"
  ON public.card_scan_logs
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

COMMIT;
