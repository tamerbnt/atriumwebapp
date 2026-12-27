-- ============================================================================
-- Migration: 202612260003_ai_agent_design_mcp.sql
-- Purpose:
--   Canva-level Transactional AI Design MCP across Website Builder,
--   Document & Print Templates, and Card Branding Defaults:
--   1. Create public.agent_design_transactions (staged editing sessions,
--      optimistic locking, SHA-256 preview tokens, idempotent commit cache).
--   2. Create public.agent_design_snapshots (immutable unified undo history).
--   3. Align public.site_versions with server runtime columns (snapshot,
--      published_by_staff_id, published_at, author_type, summary,
--      created_by_key_prefix, UNIQUE (site_id, version_number)).
--   4. Align public.site_assets with tenant media metadata columns.
--   5. Extend public.agent_tool_audit_logs.outcome CHECK to allow 'conflict'.
--   6. Guard public.decide_platform_approval against generic bypass of
--      'design:publish_website' requests.
--   7. Add trigger-safe atomic commit_agent_design_transaction(...) RPC
--      respecting fn_enforce_optimistic_version() on platform_print_templates
--      and business_configs while enforcing explicit version check on sites
--      and preserving reserved _* JSONB keys in sites.draft_content.
--   8. Add prune_expired_design_transactions(...) RPC (service_role only).
-- ============================================================================

-- 1. public.agent_design_transactions
CREATE TABLE IF NOT EXISTS public.agent_design_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  business_id uuid NOT NULL,
  branch_id uuid,
  api_key_id uuid NOT NULL,
  key_prefix text NOT NULL DEFAULT '',
  surface text NOT NULL CHECK (surface IN ('website_site', 'print_template', 'card_branding')),
  target_id text NOT NULL,
  business_category text NOT NULL,
  base_version integer NOT NULL DEFAULT 1 CHECK (base_version >= 1),
  create_new boolean NOT NULL DEFAULT false,
  base_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  working_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  operations_log jsonb NOT NULL DEFAULT '[]'::jsonb,
  diff_summary jsonb NOT NULL DEFAULT '[]'::jsonb,
  operation_count integer NOT NULL DEFAULT 0 CHECK (operation_count >= 0 AND operation_count <= 100),
  patch_bytes integer NOT NULL DEFAULT 0 CHECK (patch_bytes >= 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'committed', 'canceled', 'expired', 'conflict')),
  preview_token_hash text,
  preview_expires_at timestamptz,
  committed_snapshot_id uuid,
  committed_version integer,
  commit_result jsonb,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '15 minutes'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  committed_at timestamptz
);

ALTER TABLE public.agent_design_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agent_design_transactions FROM anon, authenticated;
GRANT ALL ON TABLE public.agent_design_transactions TO service_role;

CREATE INDEX IF NOT EXISTS idx_agent_design_tx_key_status
  ON public.agent_design_transactions (account_id, business_id, api_key_id, status, expires_at);

CREATE INDEX IF NOT EXISTS idx_agent_design_tx_target
  ON public.agent_design_transactions (business_id, surface, target_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_agent_design_tx_preview_hash
  ON public.agent_design_transactions (preview_token_hash)
  WHERE preview_token_hash IS NOT NULL;

-- 2. public.agent_design_snapshots (immutable unified undo history)
CREATE TABLE IF NOT EXISTS public.agent_design_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL,
  business_id uuid NOT NULL,
  branch_id uuid,
  surface text NOT NULL CHECK (surface IN ('website_site', 'print_template', 'card_branding')),
  target_id text NOT NULL,
  version_number integer NOT NULL CHECK (version_number >= 1),
  author_type text NOT NULL DEFAULT 'ai_agent' CHECK (author_type IN ('owner', 'staff', 'ai_agent')),
  author_label text NOT NULL DEFAULT 'AI Agent',
  api_key_prefix text,
  summary text NOT NULL DEFAULT '',
  diff_summary jsonb NOT NULL DEFAULT '[]'::jsonb,
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  restored_from_snapshot_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agent_design_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.agent_design_snapshots FROM anon, authenticated;
GRANT ALL ON TABLE public.agent_design_snapshots TO service_role;

CREATE INDEX IF NOT EXISTS idx_agent_design_snapshots_lookup
  ON public.agent_design_snapshots (account_id, business_id, surface, target_id, created_at DESC);

-- 3. Align public.site_versions with server runtime columns
ALTER TABLE public.site_versions
  ADD COLUMN IF NOT EXISTS snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS published_by_staff_id uuid,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS author_type text NOT NULL DEFAULT 'owner',
  ADD COLUMN IF NOT EXISTS summary text,
  ADD COLUMN IF NOT EXISTS created_by_key_prefix text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'site_versions_author_type_check'
      AND conrelid = 'public.site_versions'::regclass
  ) THEN
    ALTER TABLE public.site_versions
      ADD CONSTRAINT site_versions_author_type_check
      CHECK (author_type IN ('owner', 'staff', 'ai_agent'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_site_versions_site_number
  ON public.site_versions (site_id, version_number)
  WHERE site_id IS NOT NULL AND version_number IS NOT NULL;

-- 4. Align public.site_assets with tenant media metadata columns
ALTER TABLE public.site_assets
  ADD COLUMN IF NOT EXISTS site_id uuid,
  ADD COLUMN IF NOT EXISTS storage_path text,
  ADD COLUMN IF NOT EXISTS public_url text,
  ADD COLUMN IF NOT EXISTS mime_type text,
  ADD COLUMN IF NOT EXISTS width integer,
  ADD COLUMN IF NOT EXISTS height integer,
  ADD COLUMN IF NOT EXISTS alt_text_fr text,
  ADD COLUMN IF NOT EXISTS alt_text_ar text,
  ADD COLUMN IF NOT EXISTS alt_text_en text,
  ADD COLUMN IF NOT EXISTS asset_kind text NOT NULL DEFAULT 'gallery';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'site_assets_kind_check'
      AND conrelid = 'public.site_assets'::regclass
  ) THEN
    ALTER TABLE public.site_assets
      ADD CONSTRAINT site_assets_kind_check
      CHECK (asset_kind IN ('logo', 'hero', 'gallery', 'menu', 'document'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_site_assets_business_lookup
  ON public.site_assets (account_id, business_id, asset_kind, created_at DESC)
  WHERE deleted_at IS NULL;

-- 5. Extend public.agent_tool_audit_logs outcome CHECK constraint to allow 'conflict'
DO $$
DECLARE
  v_con_name text;
BEGIN
  FOR v_con_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.agent_tool_audit_logs'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%outcome%'
  LOOP
    EXECUTE format('ALTER TABLE public.agent_tool_audit_logs DROP CONSTRAINT %I', v_con_name);
  END LOOP;

  ALTER TABLE public.agent_tool_audit_logs
    ADD CONSTRAINT agent_tool_audit_logs_outcome_check
    CHECK (outcome IN (
      'allowed',
      'denied_scope',
      'denied_branch',
      'denied_module',
      'denied_subscription',
      'rate_limited',
      'invalid_input',
      'conflict',
      'error'
    ));
END $$;

-- 6. Guard generic decide_platform_approval against bypassing atomic website publish
CREATE OR REPLACE FUNCTION public.decide_platform_approval(
  p_request_id uuid,
  p_decision text,
  p_decision_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_req record;
  v_staff uuid := public.get_auth_staff_id();
  v_name text;
  v_status text;
BEGIN
  SELECT * INTO v_req FROM public.platform_approval_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'APPROVAL_NOT_FOUND' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.can_access_business(v_req.business_id) THEN RAISE EXCEPTION 'UNAUTHORIZED' USING ERRCODE = '42501'; END IF;

  v_status := CASE lower(p_decision) WHEN 'approve' THEN 'approved' WHEN 'reject' THEN 'rejected' ELSE p_decision END;

  -- Website publish approvals must execute through the atomic server publish route
  -- so entitlement verification and live storefront cache sync happen before marking approved.
  IF v_req.action_scope = 'design:publish_website' AND v_status = 'approved' THEN
    RAISE EXCEPTION 'USE_DESIGN_PUBLISH_APPROVAL_ENDPOINT' USING ERRCODE = '42501';
  END IF;

  IF v_req.requested_by_staff_id IS NOT NULL AND v_req.requested_by_staff_id = v_staff THEN
    RAISE EXCEPTION 'APPROVAL_SELF_DECISION_FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  SELECT full_name INTO v_name FROM public.staff WHERE id = v_staff LIMIT 1;
  UPDATE public.platform_approval_requests
  SET status = v_status,
      decided_by_staff_id = v_staff,
      decided_by_name = COALESCE(v_name, 'Staff'),
      decision_note = p_decision_note,
      decided_at = now(),
      updated_at = now()
  WHERE id = p_request_id;

  RETURN jsonb_build_object('id', p_request_id, 'status', v_status);
END;
$$;

-- 7. Trigger-safe atomic commit RPC for Design MCP (service_role ONLY)
CREATE OR REPLACE FUNCTION public.commit_agent_design_transaction(
  p_tx_id uuid,
  p_account_id uuid,
  p_business_id uuid,
  p_branch_id uuid DEFAULT NULL,
  p_api_key_id uuid DEFAULT NULL,
  p_key_prefix text DEFAULT '',
  p_author_label text DEFAULT 'AI Agent',
  p_summary text DEFAULT 'AI design update'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_tx public.agent_design_transactions%ROWTYPE;
  v_site public.sites%ROWTYPE;
  v_tpl public.platform_print_templates%ROWTYPE;
  v_cfg public.business_configs%ROWTYPE;
  v_target_uuid uuid;
  v_new_version integer;
  v_snapshot_id uuid := gen_random_uuid();
  v_resolved_target_id text;
  v_merged_draft jsonb;
  v_reserved_keys jsonb := '{}'::jsonb;
  v_k text;
  v_v jsonb;
  v_doc_type_key text;
  v_doc_type text;
  v_is_default boolean;
  v_merged_cat_settings jsonb;
  v_result jsonb;
  v_key_prefix text := COALESCE(NULLIF(p_key_prefix, ''), '');
  v_author_label text := LEFT(COALESCE(NULLIF(btrim(p_author_label), ''), 'AI Agent'), 80);
  v_summary text := LEFT(COALESCE(NULLIF(btrim(p_summary), ''), 'AI design update'), 240);
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: service_role required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_tx
  FROM public.agent_design_transactions
  WHERE id = p_tx_id
    AND account_id = p_account_id
    AND business_id = p_business_id
    AND (p_api_key_id IS NULL OR api_key_id = p_api_key_id)
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'errorCode', 'transaction_not_found');
  END IF;

  -- Branch lock verification
  IF p_branch_id IS NOT NULL AND v_tx.branch_id IS DISTINCT FROM p_branch_id THEN
    RETURN jsonb_build_object('ok', false, 'errorCode', 'denied_branch');
  END IF;

  -- Idempotent replay if already committed
  IF v_tx.status = 'committed' AND v_tx.commit_result IS NOT NULL THEN
    RETURN v_tx.commit_result || jsonb_build_object('idempotentReplay', true);
  END IF;

  IF v_tx.status <> 'open' THEN
    RETURN jsonb_build_object('ok', false, 'errorCode', 'transaction_not_open', 'status', v_tx.status);
  END IF;

  IF v_tx.expires_at <= now() THEN
    UPDATE public.agent_design_transactions
    SET status = 'expired',
        preview_token_hash = NULL,
        preview_expires_at = NULL,
        updated_at = now()
    WHERE id = v_tx.id;
    RETURN jsonb_build_object('ok', false, 'errorCode', 'transaction_expired');
  END IF;

  -- =========================================================================
  -- Surface A: Website Builder Draft (sites has NO optimistic trigger)
  -- =========================================================================
  IF v_tx.surface = 'website_site' THEN
    v_target_uuid := v_tx.target_id::uuid;
    SELECT * INTO v_site
    FROM public.sites
    WHERE id = v_target_uuid
      AND account_id = p_account_id
      AND business_id = p_business_id
      AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'errorCode', 'target_not_found');
    END IF;

    IF p_branch_id IS NOT NULL AND v_site.branch_id IS NOT NULL AND v_site.branch_id <> p_branch_id THEN
      RETURN jsonb_build_object('ok', false, 'errorCode', 'denied_branch');
    END IF;

    IF COALESCE(v_site.version, 1) <> v_tx.base_version THEN
      UPDATE public.agent_design_transactions
      SET status = 'conflict',
          preview_token_hash = NULL,
          preview_expires_at = NULL,
          updated_at = now()
      WHERE id = v_tx.id;
      RETURN jsonb_build_object(
        'ok', false,
        'errorCode', 'conflict_stale_version',
        'baseVersion', v_tx.base_version,
        'currentVersion', COALESCE(v_site.version, 1),
        'recovery', 'Cancel this transaction, start a fresh transaction, reapply your intended edits, and commit.'
      );
    END IF;

    -- Preserve all reserved _* metadata keys (e.g. _syncConfig, _catalogSyncMeta) verbatim from live row
    v_reserved_keys := '{}'::jsonb;
    IF v_site.draft_content IS NOT NULL AND jsonb_typeof(v_site.draft_content) = 'object' THEN
      FOR v_k, v_v IN SELECT key, value FROM jsonb_each(v_site.draft_content)
      LOOP
        IF left(v_k, 1) = '_' THEN
          v_reserved_keys := jsonb_set(v_reserved_keys, ARRAY[v_k], v_v, true);
        END IF;
      END LOOP;
    END IF;

    v_merged_draft := COALESCE(v_tx.working_snapshot, '{}'::jsonb) || v_reserved_keys;
    v_new_version := v_tx.base_version + 1;
    v_resolved_target_id := v_site.id::text;

    UPDATE public.sites
    SET draft_content = v_merged_draft,
        draft_updated_at = now(),
        updated_at = now(),
        version = v_new_version
    WHERE id = v_site.id
      AND version = v_tx.base_version;

    IF NOT FOUND THEN
      UPDATE public.agent_design_transactions
      SET status = 'conflict',
          preview_token_hash = NULL,
          preview_expires_at = NULL,
          updated_at = now()
      WHERE id = v_tx.id;
      RETURN jsonb_build_object('ok', false, 'errorCode', 'conflict_stale_version');
    END IF;

  -- =========================================================================
  -- Surface B: Print Template (HAS fn_enforce_optimistic_version trigger!)
  -- CRITICAL: pass SET version = v_tx.base_version so trigger verifies equality
  --           and auto-increments NEW.version := OLD.version + 1.
  -- =========================================================================
  ELSIF v_tx.surface = 'print_template' THEN
    v_doc_type_key := COALESCE(NULLIF(v_tx.working_snapshot->>'doc_type_key', ''), 'invoice_a4');
    v_doc_type := COALESCE(NULLIF(v_tx.working_snapshot->>'doc_type', ''), 'invoice');
    v_is_default := COALESCE((v_tx.working_snapshot->>'is_default')::boolean, false);

    IF v_tx.create_new THEN
      IF v_is_default THEN
        UPDATE public.platform_print_templates
        SET is_default = false,
            updated_at = now()
        WHERE account_id = p_account_id
          AND business_id = p_business_id
          AND doc_type_key = v_doc_type_key
          AND is_default = true
          AND deleted_at IS NULL;
      END IF;

      INSERT INTO public.platform_print_templates (
        account_id,
        business_id,
        branch_id,
        doc_type,
        template_name,
        doc_type_key,
        category_scope,
        paper_format,
        is_platform_default,
        is_default,
        header_note,
        footer_note,
        accent_color,
        show_qr,
        show_stamp,
        show_signature,
        rtl_mirror_layout,
        layout_config,
        version
      ) VALUES (
        p_account_id,
        p_business_id,
        p_branch_id,
        v_doc_type,
        LEFT(COALESCE(NULLIF(v_tx.working_snapshot->>'template_name', ''), 'AI Template'), 120),
        v_doc_type_key,
        COALESCE(NULLIF(v_tx.working_snapshot->>'category_scope', ''), v_tx.business_category),
        COALESCE(NULLIF(v_tx.working_snapshot->>'paper_format', ''), 'a4'),
        false,
        v_is_default,
        NULLIF(v_tx.working_snapshot->>'header_note', ''),
        NULLIF(v_tx.working_snapshot->>'footer_note', ''),
        COALESCE(NULLIF(v_tx.working_snapshot->>'accent_color', ''), '#D4522F'),
        COALESCE((v_tx.working_snapshot->>'show_qr')::boolean, true),
        COALESCE((v_tx.working_snapshot->>'show_stamp')::boolean, true),
        COALESCE((v_tx.working_snapshot->>'show_signature')::boolean, true),
        COALESCE((v_tx.working_snapshot->>'rtl_mirror_layout')::boolean, true),
        COALESCE(v_tx.working_snapshot->'layout_config', '{}'::jsonb),
        1
      )
      RETURNING * INTO v_tpl;

      v_new_version := COALESCE(v_tpl.version, 1);
      v_resolved_target_id := v_tpl.id::text;
    ELSE
      v_target_uuid := v_tx.target_id::uuid;
      SELECT * INTO v_tpl
      FROM public.platform_print_templates
      WHERE id = v_target_uuid
        AND account_id = p_account_id
        AND business_id = p_business_id
        AND deleted_at IS NULL
      FOR UPDATE;

      IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'errorCode', 'target_not_found');
      END IF;

      IF p_branch_id IS NOT NULL AND v_tpl.branch_id IS NOT NULL AND v_tpl.branch_id <> p_branch_id THEN
        RETURN jsonb_build_object('ok', false, 'errorCode', 'denied_branch');
      END IF;

      IF COALESCE(v_tpl.version, 1) <> v_tx.base_version THEN
        UPDATE public.agent_design_transactions
        SET status = 'conflict',
            preview_token_hash = NULL,
            preview_expires_at = NULL,
            updated_at = now()
        WHERE id = v_tx.id;
        RETURN jsonb_build_object(
          'ok', false,
          'errorCode', 'conflict_stale_version',
          'baseVersion', v_tx.base_version,
          'currentVersion', COALESCE(v_tpl.version, 1),
          'recovery', 'Cancel this transaction, start a fresh transaction, reapply your intended edits, and commit.'
        );
      END IF;

      IF v_is_default THEN
        UPDATE public.platform_print_templates
        SET is_default = false,
            updated_at = now()
        WHERE account_id = p_account_id
          AND business_id = p_business_id
          AND doc_type_key = v_doc_type_key
          AND is_default = true
          AND id <> v_tpl.id
          AND deleted_at IS NULL;
      END IF;

      BEGIN
        UPDATE public.platform_print_templates
        SET doc_type = v_doc_type,
            template_name = LEFT(COALESCE(NULLIF(v_tx.working_snapshot->>'template_name', ''), v_tpl.template_name), 120),
            doc_type_key = v_doc_type_key,
            paper_format = COALESCE(NULLIF(v_tx.working_snapshot->>'paper_format', ''), v_tpl.paper_format),
            is_default = v_is_default,
            header_note = v_tx.working_snapshot->>'header_note',
            footer_note = v_tx.working_snapshot->>'footer_note',
            accent_color = COALESCE(NULLIF(v_tx.working_snapshot->>'accent_color', ''), v_tpl.accent_color),
            show_qr = COALESCE((v_tx.working_snapshot->>'show_qr')::boolean, v_tpl.show_qr),
            show_stamp = COALESCE((v_tx.working_snapshot->>'show_stamp')::boolean, v_tpl.show_stamp),
            show_signature = COALESCE((v_tx.working_snapshot->>'show_signature')::boolean, v_tpl.show_signature),
            rtl_mirror_layout = COALESCE((v_tx.working_snapshot->>'rtl_mirror_layout')::boolean, v_tpl.rtl_mirror_layout),
            layout_config = COALESCE(v_tx.working_snapshot->'layout_config', v_tpl.layout_config),
            updated_at = now(),
            -- Trigger expects OLD.version and auto-increments to OLD.version + 1
            version = v_tx.base_version
        WHERE id = v_tpl.id
        RETURNING version INTO v_new_version;
      EXCEPTION WHEN SQLSTATE '40001' THEN
        UPDATE public.agent_design_transactions
        SET status = 'conflict',
            preview_token_hash = NULL,
            preview_expires_at = NULL,
            updated_at = now()
        WHERE id = v_tx.id;
        RETURN jsonb_build_object(
          'ok', false,
          'errorCode', 'conflict_stale_version',
          'baseVersion', v_tx.base_version
        );
      END;

      v_resolved_target_id := v_tpl.id::text;
    END IF;

  -- =========================================================================
  -- Surface C: Card Branding Defaults (business_configs HAS trigger!)
  -- Never touches issued public.card records.
  -- =========================================================================
  ELSIF v_tx.surface = 'card_branding' THEN
    v_resolved_target_id := 'default';

    SELECT * INTO v_cfg
    FROM public.business_configs
    WHERE business_id = p_business_id
    FOR UPDATE;

    IF NOT FOUND THEN
      INSERT INTO public.business_configs (
        account_id,
        business_id,
        branch_id,
        category,
        category_settings,
        version
      ) VALUES (
        p_account_id,
        p_business_id,
        p_branch_id,
        v_tx.business_category,
        jsonb_build_object('cardBranding', COALESCE(v_tx.working_snapshot, '{}'::jsonb)),
        1
      )
      ON CONFLICT (business_id) DO NOTHING
      RETURNING * INTO v_cfg;

      IF FOUND THEN
        v_new_version := COALESCE(v_cfg.version, 1);
      ELSE
        -- Race: another writer inserted concurrently
        UPDATE public.agent_design_transactions
        SET status = 'conflict',
            preview_token_hash = NULL,
            preview_expires_at = NULL,
            updated_at = now()
        WHERE id = v_tx.id;
        RETURN jsonb_build_object(
          'ok', false,
          'errorCode', 'conflict_stale_version',
          'baseVersion', v_tx.base_version,
          'recovery', 'Cancel this transaction, start a fresh transaction, reapply your intended edits, and commit.'
        );
      END IF;
    ELSE
      IF v_cfg.account_id <> p_account_id THEN
        RETURN jsonb_build_object('ok', false, 'errorCode', 'target_not_found');
      END IF;

      IF COALESCE(v_cfg.version, 1) <> v_tx.base_version THEN
        UPDATE public.agent_design_transactions
        SET status = 'conflict',
            preview_token_hash = NULL,
            preview_expires_at = NULL,
            updated_at = now()
        WHERE id = v_tx.id;
        RETURN jsonb_build_object(
          'ok', false,
          'errorCode', 'conflict_stale_version',
          'baseVersion', v_tx.base_version,
          'currentVersion', COALESCE(v_cfg.version, 1),
          'recovery', 'Cancel this transaction, start a fresh transaction, reapply your intended edits, and commit.'
        );
      END IF;

      v_merged_cat_settings := COALESCE(v_cfg.category_settings, '{}'::jsonb) ||
        jsonb_build_object('cardBranding', COALESCE(v_tx.working_snapshot, '{}'::jsonb));

      BEGIN
        UPDATE public.business_configs
        SET category_settings = v_merged_cat_settings,
            updated_at = now(),
            -- Trigger verifies OLD.version == NEW.version and increments automatically
            version = v_tx.base_version
        WHERE id = v_cfg.id
        RETURNING version INTO v_new_version;
      EXCEPTION WHEN SQLSTATE '40001' THEN
        UPDATE public.agent_design_transactions
        SET status = 'conflict',
            preview_token_hash = NULL,
            preview_expires_at = NULL,
            updated_at = now()
        WHERE id = v_tx.id;
        RETURN jsonb_build_object(
          'ok', false,
          'errorCode', 'conflict_stale_version',
          'baseVersion', v_tx.base_version
        );
      END;
    END IF;
  ELSE
    RETURN jsonb_build_object('ok', false, 'errorCode', 'unsupported_surface');
  END IF;

  -- Record immutable undo snapshot
  INSERT INTO public.agent_design_snapshots (
    id,
    account_id,
    business_id,
    branch_id,
    surface,
    target_id,
    version_number,
    author_type,
    author_label,
    api_key_prefix,
    summary,
    diff_summary,
    snapshot
  ) VALUES (
    v_snapshot_id,
    p_account_id,
    p_business_id,
    v_tx.branch_id,
    v_tx.surface,
    v_resolved_target_id,
    v_new_version,
    'ai_agent',
    v_author_label,
    NULLIF(v_key_prefix, ''),
    v_summary,
    COALESCE(v_tx.diff_summary, '[]'::jsonb),
    COALESCE(v_tx.working_snapshot, '{}'::jsonb)
  );

  v_result := jsonb_build_object(
    'ok', true,
    'transactionId', v_tx.id,
    'surface', v_tx.surface,
    'targetId', v_resolved_target_id,
    'snapshotId', v_snapshot_id,
    'version', v_new_version,
    'baseVersion', v_tx.base_version,
    'diffSummary', COALESCE(v_tx.diff_summary, '[]'::jsonb),
    'committedAt', now(),
    'idempotentReplay', false
  );

  UPDATE public.agent_design_transactions
  SET status = 'committed',
      target_id = v_resolved_target_id,
      preview_token_hash = NULL,
      preview_expires_at = NULL,
      committed_snapshot_id = v_snapshot_id,
      committed_version = v_new_version,
      commit_result = v_result,
      committed_at = now(),
      updated_at = now()
  WHERE id = v_tx.id;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.commit_agent_design_transaction(uuid, uuid, uuid, uuid, uuid, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.commit_agent_design_transaction(uuid, uuid, uuid, uuid, uuid, text, text, text) TO service_role;

-- 8. Retention & expired session pruning RPC (service_role only)
CREATE OR REPLACE FUNCTION public.prune_expired_design_transactions(
  p_retention_days integer DEFAULT 14,
  p_limit integer DEFAULT 500
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_expired integer := 0;
  v_deleted integer := 0;
  v_days integer := GREATEST(1, LEAST(90, COALESCE(p_retention_days, 14)));
  v_lim integer := GREATEST(1, LEAST(5000, COALESCE(p_limit, 500)));
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Forbidden: service_role required' USING ERRCODE = '42501';
  END IF;

  WITH overdue AS (
    SELECT id
    FROM public.agent_design_transactions
    WHERE status = 'open' AND expires_at <= now()
    ORDER BY expires_at ASC
    LIMIT v_lim
  )
  UPDATE public.agent_design_transactions t
  SET status = 'expired',
      preview_token_hash = NULL,
      preview_expires_at = NULL,
      updated_at = now()
  FROM overdue o
  WHERE t.id = o.id;
  GET DIAGNOSTICS v_expired = ROW_COUNT;

  WITH doomed AS (
    SELECT id
    FROM public.agent_design_transactions
    WHERE status IN ('expired', 'canceled', 'conflict', 'committed')
      AND updated_at < now() - make_interval(days => v_days)
    ORDER BY updated_at ASC
    LIMIT v_lim
  )
  DELETE FROM public.agent_design_transactions t
  USING doomed d
  WHERE t.id = d.id;
  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  RETURN jsonb_build_object('expired', v_expired, 'deleted', v_deleted);
END;
$$;

REVOKE ALL ON FUNCTION public.prune_expired_design_transactions(integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.prune_expired_design_transactions(integer, integer) TO service_role;
