-- ============================================================================
-- Atrium Migration: Tasks & Team Work + Unified Notifications + Branch PIN
-- Covers Phases T0-T4:
--   - Teams & team_members
--   - task_types (category-aware presets + daily routine checklists across 16 verticals)
--   - task_recurrences (Africa/Algiers TZ + configurable workweek & holidays)
--   - tasks (7 explicit statuses, dedupe_key, blocked_reason, shift/leave flags, archiving)
--   - task_assignees, task_checklist_items, task_comments, task_activity (immutable), task_saved_filters
--   - automation_rules (dry_run, daily_cap, kill_switched), automation_run_logs
--   - notifications (8 kinds), notification_deliveries (UNIQUE + dead-letter), notification_prefs, push_subscriptions
--   - staff_pin_lockouts + RPCs (claim_team_task, pick_due_notifications_for_dispatch, auto_close_tasks_for_link, archive_completed_tasks)
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Teams & Team Members
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  category text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_teams_biz_branch
  ON public.teams (business_id, branch_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "teams_tenant_access" ON public.teams;
CREATE POLICY "teams_tenant_access"
  ON public.teams
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  role_in_team text NOT NULL DEFAULT 'member' CHECK (role_in_team IN ('lead', 'member')),
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_team_members_pair
  ON public.team_members (team_id, staff_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "team_members_tenant_access" ON public.team_members;
CREATE POLICY "team_members_tenant_access"
  ON public.team_members
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 2. Task Types (Global Category Presets [business_id NULL] + Custom Templates)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid REFERENCES public.businesses(id) ON DELETE CASCADE,
  context text NOT NULL,
  key text NOT NULL,
  kind text NOT NULL DEFAULT 'follow_up' CHECK (kind IN ('follow_up', 'routine_checklist')),
  label_en text NOT NULL,
  label_fr text NOT NULL,
  label_ar text NOT NULL,
  default_priority text NOT NULL DEFAULT 'normal' CHECK (default_priority IN ('low', 'normal', 'high', 'urgent')),
  workweek_mode text NOT NULL DEFAULT 'sat_thu' CHECK (workweek_mode IN ('sat_thu', 'sun_thu', 'seven_days')),
  fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  default_checklist jsonb NOT NULL DEFAULT '[]'::jsonb,
  default_due_rule jsonb NOT NULL DEFAULT '{"offset_hours":24}'::jsonb,
  notify_rules jsonb NOT NULL DEFAULT '{"kind":"task_assigned","lead_minutes":60}'::jsonb,
  is_system boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_task_types_scope_key
  ON public.task_types (COALESCE(business_id, '00000000-0000-0000-0000-000000000000'::uuid), context, key)
  WHERE deleted_at IS NULL;

ALTER TABLE public.task_types ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "task_types_read_presets_and_tenant" ON public.task_types;
CREATE POLICY "task_types_read_presets_and_tenant"
  ON public.task_types
  FOR SELECT
  TO authenticated
  USING (
    business_id IS NULL
    OR account_id = (SELECT public.get_auth_account_id())
  );

DROP POLICY IF EXISTS "task_types_write_tenant" ON public.task_types;
CREATE POLICY "task_types_write_tenant"
  ON public.task_types
  FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id IS NOT NULL
    AND account_id = (SELECT public.get_auth_account_id())
  );

DROP POLICY IF EXISTS "task_types_update_tenant" ON public.task_types;
CREATE POLICY "task_types_update_tenant"
  ON public.task_types
  FOR UPDATE
  TO authenticated
  USING (business_id IS NOT NULL AND account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (business_id IS NOT NULL AND account_id = (SELECT public.get_auth_account_id()));

DROP POLICY IF EXISTS "task_types_delete_tenant" ON public.task_types;
CREATE POLICY "task_types_delete_tenant"
  ON public.task_types
  FOR DELETE
  TO authenticated
  USING (business_id IS NOT NULL AND account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 3. Task Recurrences (Africa/Algiers TZ + Workweek & Holidays)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_recurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  task_type_id uuid REFERENCES public.task_types(id) ON DELETE SET NULL,
  rrule text NOT NULL DEFAULT 'FREQ=DAILY;INTERVAL=1',
  tz text NOT NULL DEFAULT 'Africa/Algiers',
  workweek_mode text NOT NULL DEFAULT 'sat_thu' CHECK (workweek_mode IN ('sat_thu', 'sun_thu', 'seven_days')),
  skip_weekends boolean NOT NULL DEFAULT true,
  skip_holidays boolean NOT NULL DEFAULT true,
  mode text NOT NULL DEFAULT 'fixed' CHECK (mode IN ('fixed', 'after_completion')),
  template_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  next_run_at timestamptz NOT NULL DEFAULT now(),
  last_run_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_task_recurrences_due
  ON public.task_recurrences (business_id, is_active, next_run_at)
  WHERE deleted_at IS NULL;

ALTER TABLE public.task_recurrences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "task_recurrences_tenant_access" ON public.task_recurrences;
CREATE POLICY "task_recurrences_tenant_access"
  ON public.task_recurrences
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 4. Core Tasks Table (`tasks`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  context text NOT NULL,
  task_type_id uuid REFERENCES public.task_types(id) ON DELETE SET NULL,
  recurrence_id uuid REFERENCES public.task_recurrences(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  kind text NOT NULL DEFAULT 'follow_up' CHECK (kind IN ('follow_up', 'routine_checklist')),
  status text NOT NULL DEFAULT 'todo'
    CHECK (status IN ('todo', 'in_progress', 'blocked', 'waiting_external', 'in_review', 'done', 'cancelled')),
  blocked_reason text,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  due_at timestamptz,
  start_at timestamptz,
  remind_at timestamptz,
  completed_at timestamptz,
  archived_at timestamptz,
  estimated_minutes int CHECK (estimated_minutes IS NULL OR estimated_minutes >= 0),
  link_type text,
  link_id text,
  link_label text,
  dedupe_key text,
  resolution_source text,
  assigned_team_id uuid REFERENCES public.teams(id) ON DELETE SET NULL,
  assigned_role text,
  shift_assignment_mode text NOT NULL DEFAULT 'direct'
    CHECK (shift_assignment_mode IN ('direct', 'on_shift_role', 'team_pool')),
  requires_approval boolean NOT NULL DEFAULT false,
  approved_by_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  approved_at timestamptz,
  reassignment_required boolean NOT NULL DEFAULT false,
  reassignment_reason text,
  evidence_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  signature_data text,
  custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  acting_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  completed_by_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  source_event_key text,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_tasks_biz_branch_status_due
  ON public.tasks (business_id, branch_id, status, due_at)
  WHERE deleted_at IS NULL AND archived_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_link_lookup
  ON public.tasks (business_id, link_type, link_id)
  WHERE deleted_at IS NULL AND link_type IS NOT NULL AND link_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_tasks_archive_candidates
  ON public.tasks (business_id, status, completed_at)
  WHERE deleted_at IS NULL AND archived_at IS NULL AND status IN ('done', 'cancelled');

CREATE UNIQUE INDEX IF NOT EXISTS uq_tasks_active_dedupe_key
  ON public.tasks (business_id, dedupe_key)
  WHERE deleted_at IS NULL
    AND archived_at IS NULL
    AND dedupe_key IS NOT NULL
    AND status NOT IN ('done', 'cancelled');

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tasks_tenant_access" ON public.tasks;
CREATE POLICY "tasks_tenant_access"
  ON public.tasks
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 5. Task Assignees, Checklist Items, Comments, Activity & Saved Filters
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.task_assignees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'helper', 'watcher')),
  accepted_at timestamptz,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_task_assignees_pair
  ON public.task_assignees (task_id, staff_id)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_task_assignees_staff
  ON public.task_assignees (business_id, staff_id)
  WHERE deleted_at IS NULL;

ALTER TABLE public.task_assignees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "task_assignees_tenant_access" ON public.task_assignees;
CREATE POLICY "task_assignees_tenant_access"
  ON public.task_assignees
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.task_checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  label text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  done_by uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  done_at timestamptz,
  sort_order int NOT NULL DEFAULT 0,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_task_checklist_task
  ON public.task_checklist_items (task_id, sort_order)
  WHERE deleted_at IS NULL;

ALTER TABLE public.task_checklist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "task_checklist_items_tenant_access" ON public.task_checklist_items;
CREATE POLICY "task_checklist_items_tenant_access"
  ON public.task_checklist_items
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.task_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  body text NOT NULL,
  mentions jsonb NOT NULL DEFAULT '[]'::jsonb,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_task_comments_task
  ON public.task_comments (task_id, created_at)
  WHERE deleted_at IS NULL;

ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "task_comments_tenant_access" ON public.task_comments;
CREATE POLICY "task_comments_tenant_access"
  ON public.task_comments
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.task_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  actor_staff_id uuid REFERENCES public.staff(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_task_activity_task
  ON public.task_activity (task_id, created_at DESC);

ALTER TABLE public.task_activity ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "task_activity_select_tenant" ON public.task_activity;
CREATE POLICY "task_activity_select_tenant"
  ON public.task_activity
  FOR SELECT
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()));

DROP POLICY IF EXISTS "task_activity_insert_tenant" ON public.task_activity;
CREATE POLICY "task_activity_insert_tenant"
  ON public.task_activity
  FOR INSERT
  TO authenticated
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- Append-only guard trigger on task_activity
CREATE OR REPLACE FUNCTION public.prevent_task_activity_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'task_activity is append-only and cannot be modified or deleted';
END;
$$;

DROP TRIGGER IF EXISTS trg_task_activity_immutable ON public.task_activity;
CREATE TRIGGER trg_task_activity_immutable
  BEFORE UPDATE OR DELETE ON public.task_activity
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_task_activity_mutation();

CREATE TABLE IF NOT EXISTS public.task_saved_filters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE CASCADE,
  name text NOT NULL,
  filter_spec jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_shared boolean NOT NULL DEFAULT false,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

ALTER TABLE public.task_saved_filters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "task_saved_filters_tenant_access" ON public.task_saved_filters;
CREATE POLICY "task_saved_filters_tenant_access"
  ON public.task_saved_filters
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 6. Automation Rules + Safety Valves (Dry-Run, Daily Cap, Kill Switch)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.automation_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  context text NOT NULL,
  trigger_event text NOT NULL,
  name text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  dry_run boolean NOT NULL DEFAULT false,
  daily_cap int NOT NULL DEFAULT 25 CHECK (daily_cap >= 1 AND daily_cap <= 500),
  runs_today int NOT NULL DEFAULT 0 CHECK (runs_today >= 0),
  last_reset_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Africa/Algiers')::date,
  kill_switched boolean NOT NULL DEFAULT false,
  rule_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_automation_rules_biz_event
  ON public.automation_rules (business_id, trigger_event)
  WHERE deleted_at IS NULL;

ALTER TABLE public.automation_rules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "automation_rules_tenant_access" ON public.automation_rules;
CREATE POLICY "automation_rules_tenant_access"
  ON public.automation_rules
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.automation_run_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  rule_id uuid NOT NULL REFERENCES public.automation_rules(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('live', 'dry_run', 'blocked_cap', 'blocked_killswitch')),
  matched_count int NOT NULL DEFAULT 0,
  created_task_count int NOT NULL DEFAULT 0,
  preview_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.automation_run_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "automation_run_logs_tenant_access" ON public.automation_run_logs;
CREATE POLICY "automation_run_logs_tenant_access"
  ON public.automation_run_logs
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 7. Unified Notifications, Idempotent Deliveries, Preferences & Push
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  staff_id uuid REFERENCES public.staff(id) ON DELETE CASCADE,
  kind text NOT NULL
    CHECK (kind IN (
      'task_assigned',
      'task_due_soon',
      'task_overdue',
      'task_comment_mention',
      'task_blocked_or_escalated',
      'routine_checklist_due',
      'site_new_submission',
      'site_new_order',
      'delivery_dead_letter_alert'
    )),
  title text NOT NULL,
  body text NOT NULL,
  link_type text,
  link_id text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_sensitive_redacted boolean NOT NULL DEFAULT false,
  due_dispatch_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  snoozed_until timestamptz,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_notifications_staff_unread
  ON public.notifications (business_id, staff_id, read_at, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_dispatch_queue
  ON public.notifications (due_dispatch_at)
  WHERE deleted_at IS NULL;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notifications_tenant_access" ON public.notifications;
CREATE POLICY "notifications_tenant_access"
  ON public.notifications
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  notification_id uuid NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('in_app', 'email', 'web_push')),
  idempotency_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'dead_lettered', 'skipped_quiet_hours')),
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  dead_lettered_at timestamptz,
  provider_ref text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notification_id, channel)
);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_pending
  ON public.notification_deliveries (status, created_at)
  WHERE status IN ('pending', 'failed', 'skipped_quiet_hours');

ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notification_deliveries_tenant_access" ON public.notification_deliveries;
CREATE POLICY "notification_deliveries_tenant_access"
  ON public.notification_deliveries
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.notification_prefs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  kind text NOT NULL
    CHECK (kind IN (
      'task_assigned',
      'task_due_soon',
      'task_overdue',
      'task_comment_mention',
      'task_blocked_or_escalated',
      'routine_checklist_due',
      'site_new_submission',
      'site_new_order',
      'delivery_dead_letter_alert'
    )),
  in_app_enabled boolean NOT NULL DEFAULT true,
  email_enabled boolean NOT NULL DEFAULT true,
  web_push_enabled boolean NOT NULL DEFAULT false,
  preset text NOT NULL DEFAULT 'recommended' CHECK (preset IN ('recommended', 'minimal', 'custom')),
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_notification_prefs_staff_kind
  ON public.notification_prefs (business_id, staff_id, kind)
  WHERE deleted_at IS NULL;

ALTER TABLE public.notification_prefs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "notification_prefs_tenant_access" ON public.notification_prefs;
CREATE POLICY "notification_prefs_tenant_access"
  ON public.notification_prefs
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  staff_id uuid REFERENCES public.staff(id) ON DELETE CASCADE,
  device_id text NOT NULL,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  platform text NOT NULL DEFAULT 'web',
  user_agent text,
  is_active boolean NOT NULL DEFAULT true,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_id, endpoint)
);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_subscriptions_tenant_access" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_tenant_access"
  ON public.push_subscriptions
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 8. Branch Terminal PIN Lockout Tracking (`staff_pin_lockouts`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.staff_pin_lockouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES public.accounts(id) ON DELETE CASCADE,
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.staff(id) ON DELETE CASCADE,
  terminal_device_id text NOT NULL,
  failed_attempts int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  last_failed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (business_id, terminal_device_id)
);

ALTER TABLE public.staff_pin_lockouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "staff_pin_lockouts_tenant_access" ON public.staff_pin_lockouts;
CREATE POLICY "staff_pin_lockouts_tenant_access"
  ON public.staff_pin_lockouts
  FOR ALL
  TO authenticated
  USING (account_id = (SELECT public.get_auth_account_id()))
  WITH CHECK (account_id = (SELECT public.get_auth_account_id()));

-- ----------------------------------------------------------------------------
-- 9. Concurrency-Safe SQL RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_team_task(
  p_task_id uuid,
  p_staff_id uuid
)
RETURNS public.tasks
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_task public.tasks;
  v_account_id uuid;
BEGIN
  v_account_id := public.get_auth_account_id();

  SELECT * INTO v_task
  FROM public.tasks
  WHERE id = p_task_id
    AND account_id = v_account_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TASK_NOT_FOUND';
  END IF;

  INSERT INTO public.task_assignees (account_id, business_id, task_id, staff_id, role, accepted_at)
  VALUES (v_task.account_id, v_task.business_id, v_task.id, p_staff_id, 'owner', now())
  ON CONFLICT (task_id, staff_id) WHERE deleted_at IS NULL
  DO UPDATE SET role = 'owner', accepted_at = COALESCE(public.task_assignees.accepted_at, now()), updated_at = now();

  UPDATE public.tasks
  SET status = CASE WHEN status = 'todo' THEN 'in_progress' ELSE status END,
      acting_staff_id = p_staff_id,
      version = version + 1,
      updated_at = now()
  WHERE id = v_task.id
  RETURNING * INTO v_task;

  INSERT INTO public.task_activity (account_id, business_id, task_id, actor_staff_id, event_type, payload)
  VALUES (v_task.account_id, v_task.business_id, v_task.id, p_staff_id, 'claimed', jsonb_build_object('staff_id', p_staff_id));

  RETURN v_task;
END;
$$;

CREATE OR REPLACE FUNCTION public.pick_due_notifications_for_dispatch(p_batch_size int DEFAULT 50)
RETURNS SETOF public.notification_deliveries
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH picked AS (
    SELECT nd.id
    FROM public.notification_deliveries nd
    JOIN public.notifications n ON n.id = nd.notification_id
    WHERE nd.status IN ('pending', 'failed', 'skipped_quiet_hours')
      AND nd.attempts < 5
      AND nd.dead_lettered_at IS NULL
      AND n.deleted_at IS NULL
      AND n.due_dispatch_at <= now()
    ORDER BY n.due_dispatch_at ASC, nd.created_at ASC
    LIMIT GREATEST(1, LEAST(p_batch_size, 200))
    FOR UPDATE OF nd SKIP LOCKED
  )
  UPDATE public.notification_deliveries d
  SET status = 'processing',
      attempts = d.attempts + 1,
      updated_at = now()
  FROM picked
  WHERE d.id = picked.id
  RETURNING d.*;
END;
$$;

CREATE OR REPLACE FUNCTION public.auto_close_tasks_for_link(
  p_business_id uuid,
  p_link_type text,
  p_link_id text,
  p_resolution_source text,
  p_actor_staff_id uuid DEFAULT NULL
)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_closed_count int := 0;
  v_row record;
BEGIN
  FOR v_row IN
    UPDATE public.tasks
    SET status = 'done',
        completed_at = COALESCE(completed_at, now()),
        resolution_source = p_resolution_source,
        completed_by_staff_id = COALESCE(completed_by_staff_id, p_actor_staff_id),
        version = version + 1,
        updated_at = now()
    WHERE business_id = p_business_id
      AND link_type = p_link_type
      AND link_id = p_link_id
      AND deleted_at IS NULL
      AND archived_at IS NULL
      AND status IN ('todo', 'in_progress', 'blocked', 'waiting_external', 'in_review')
    RETURNING id, account_id, business_id
  LOOP
    v_closed_count := v_closed_count + 1;
    INSERT INTO public.task_activity (account_id, business_id, task_id, actor_staff_id, event_type, payload)
    VALUES (
      v_row.account_id,
      v_row.business_id,
      v_row.id,
      p_actor_staff_id,
      'auto_closed',
      jsonb_build_object('resolution_source', p_resolution_source, 'link_type', p_link_type, 'link_id', p_link_id)
    );
  END LOOP;

  RETURN v_closed_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.archive_completed_tasks(p_days_old int DEFAULT 90)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_archived_count int := 0;
BEGIN
  UPDATE public.tasks
  SET archived_at = now(),
      updated_at = now()
  WHERE archived_at IS NULL
    AND deleted_at IS NULL
    AND status IN ('done', 'cancelled')
    AND COALESCE(completed_at, updated_at) < now() - make_interval(days => GREATEST(30, p_days_old));

  GET DIAGNOSTICS v_archived_count = ROW_COUNT;
  RETURN v_archived_count;
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. Seed Starter Category Task Types & Routine Checklists (All 16 Verticals)
-- ----------------------------------------------------------------------------
INSERT INTO public.task_types (business_id, context, key, kind, label_en, label_fr, label_ar, default_priority, workweek_mode, default_checklist, is_system)
VALUES
  (NULL, 'membership_session', 'opening_checklist', 'routine_checklist', 'Club Opening Checklist', 'Checklist ouverture club', 'قائمة افتتاح النادي', 'high', 'seven_days', '[{"label":"Inspect cardio & floor equipment"},{"label":"Verify turnstile / QR scanner"},{"label":"Stock towels & water cooler"}]'::jsonb, true),
  (NULL, 'membership_session', 'renewal_call', 'follow_up', 'Membership Renewal Call', 'Relance renouvellement', 'متابعة تجديد الاشتراك', 'normal', 'seven_days', '[{"label":"Check expiring plan"},{"label":"Contact member by phone/WhatsApp"}]'::jsonb, true),
  (NULL, 'appointment_service', 'opening_hygiene', 'routine_checklist', 'Salon Opening & Hygiene', 'Ouverture & hygiène salon', 'افتتاح ونظافة الصالون', 'high', 'sat_thu', '[{"label":"Sterilize stations & tools"},{"label":"Confirm today appointments"}]'::jsonb, true),
  (NULL, 'appointment_service', 'confirm_booking', 'follow_up', 'Confirm Client Appointment', 'Confirmer rendez-vous', 'تأكيد موعد العميل', 'normal', 'sat_thu', '[{"label":"Verify practitioner availability"}]'::jsonb, true),
  (NULL, 'pos_inventory', 'cash_closing', 'routine_checklist', 'Register Opening & Z Closing', 'Ouverture & clôture caisse', 'فتح وإغلاق الصندوق', 'high', 'seven_days', '[{"label":"Count opening cash float"},{"label":"Reconcile Z-report totals"},{"label":"Inspect cold display temperatures"}]'::jsonb, true),
  (NULL, 'pos_inventory', 'low_stock_restock', 'follow_up', 'Low Stock Restock', 'Réapprovisionnement stock bas', 'إعادة تموين المخزون', 'high', 'seven_days', '[{"label":"Verify shelf count"},{"label":"Issue supplier restock"}]'::jsonb, true),
  (NULL, 'project_milestone', 'deliverable_review', 'follow_up', 'Deliverable QC & BAT Review', 'Contrôle livrable & BAT', 'مراجعة التسليمات', 'high', 'sun_thu', '[{"label":"Verify brief specs"},{"label":"Approve or request revision"}]'::jsonb, true),
  (NULL, 'rental_booking', 'turnaround_check', 'routine_checklist', 'Room / Venue Turnaround', 'Préparation & remise salle', 'تجهيز وتسليم القاعة', 'high', 'seven_days', '[{"label":"Inspect condition & inventory"},{"label":"Verify security deposit status"}]'::jsonb, true),
  (NULL, 'education_cohort', 'attendance_follow_up', 'follow_up', 'Absence & Tuition Follow-up', 'Suivi absence & scolarité', 'متابعة الغياب والأقساط', 'normal', 'sat_thu', '[{"label":"Contact parent or trainee"}]'::jsonb, true),
  (NULL, 'freelance_solo', 'invoice_chase', 'follow_up', 'Unpaid Invoice Follow-up', 'Relance facture impayée', 'متابعة فاتورة غير مدفوعة', 'high', 'sun_thu', '[{"label":"Send payment reminder"}]'::jsonb, true),
  (NULL, 'trading_commercial', 'dispatch_prep', 'routine_checklist', 'BL Dispatch & Credit Check', 'Préparation BL & plafond crédit', 'تحضير وصل التسليم', 'high', 'sun_thu', '[{"label":"Verify client credit limit"},{"label":"Prepare Bon de Livraison"}]'::jsonb, true),
  (NULL, 'medical_clinic', 'sterilization_check', 'routine_checklist', 'Clinic Sterilization & Intake', 'Stérilisation & ouverture cabinet', 'تعقيم وافتتاح العيادة', 'urgent', 'sat_thu', '[{"label":"Verify autoclave cycle log"},{"label":"Check exam rooms ready"}]'::jsonb, true),
  (NULL, 'auto_garage', 'bay_safety_check', 'routine_checklist', 'Workshop Bay Opening & Safety', 'Ouverture atelier & sécurité ponts', 'افتتاح الورشة وفحص السلامة', 'high', 'sat_thu', '[{"label":"Inspect hydraulic lifts"},{"label":"Verify active work order parts"}]'::jsonb, true),
  (NULL, 'real_estate', 'viewing_prep', 'follow_up', 'Property Viewing & Lease Follow-up', 'Préparation visite & bail', 'تحضير معاينة عقار', 'normal', 'sat_thu', '[{"label":"Confirm owner/tenant slot"},{"label":"Prepare keys and mandate sheet"}]'::jsonb, true),
  (NULL, 'manufacturing_production', 'shift_qc_round', 'routine_checklist', 'Line Startup & QC Round', 'Démarrage ligne & contrôle QC', 'تشغيل خط الإنتاج ومراقبة الجودة', 'urgent', 'sat_thu', '[{"label":"Verify PPE & machine safety"},{"label":"Record first-piece QC sample"}]'::jsonb, true),
  (NULL, 'legal_accounting', 'cpca_deadline_prep', 'follow_up', 'Judicial / Fiscal Deadline Prep', 'Préparation délai CPCA / fiscal', 'تحضير أجل قضائي أو ضريبي', 'urgent', 'sun_thu', '[{"label":"Verify filing date & court calendar"},{"label":"Review dossier completeness"}]'::jsonb, true),
  (NULL, 'logistics_delivery', 'dispatch_closing', 'routine_checklist', 'Hub Dispatch & COD Reconciliation', 'Départ tournée & clôture COD', 'انطلاق التوزيع ومطابقة التحصيل', 'high', 'sat_thu', '[{"label":"Scan outbound manifest"},{"label":"Reconcile driver COD receipts"}]'::jsonb, true),
  (NULL, 'construction_contractor', 'site_hse_round', 'routine_checklist', 'Site HSE Safety & Daily Log', 'Ronde sécurité HSE & journal chantier', 'جولة السلامة المهنية واليوميات', 'urgent', 'sat_thu', '[{"label":"Verify helmets & harness compliance"},{"label":"Log daily manpower & concrete checks"}]'::jsonb, true),
  (NULL, 'agriculture_farming', 'cold_storage_round', 'routine_checklist', 'Cold Storage & Irrigation Round', 'Contrôle chambre froide & irrigation', 'فحص غرفة التبريد والري', 'high', 'seven_days', '[{"label":"Check chamber temperature"},{"label":"Log irrigation valve pressure"}]'::jsonb, true)
ON CONFLICT DO NOTHING;

COMMIT;
