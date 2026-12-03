-- ============================================================================
-- Rollback: Atrium Migration — Tasks & Team Work + Unified Notifications + PIN
-- ============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.archive_completed_tasks(int);
DROP FUNCTION IF EXISTS public.auto_close_tasks_for_link(uuid, text, text, text, uuid);
DROP FUNCTION IF EXISTS public.pick_due_notifications_for_dispatch(int);
DROP FUNCTION IF EXISTS public.claim_team_task(uuid, uuid);

DROP TRIGGER IF EXISTS trg_task_activity_immutable ON public.task_activity;
DROP FUNCTION IF EXISTS public.prevent_task_activity_mutation();

DROP TABLE IF EXISTS public.staff_pin_lockouts;
DROP TABLE IF EXISTS public.push_subscriptions;
DROP TABLE IF EXISTS public.notification_prefs;
DROP TABLE IF EXISTS public.notification_deliveries;
DROP TABLE IF EXISTS public.notifications;
DROP TABLE IF EXISTS public.automation_run_logs;
DROP TABLE IF EXISTS public.automation_rules;
DROP TABLE IF EXISTS public.task_saved_filters;
DROP TABLE IF EXISTS public.task_activity;
DROP TABLE IF EXISTS public.task_comments;
DROP TABLE IF EXISTS public.task_checklist_items;
DROP TABLE IF EXISTS public.task_assignees;
DROP TABLE IF EXISTS public.tasks;
DROP TABLE IF EXISTS public.task_recurrences;
DROP TABLE IF EXISTS public.task_types;
DROP TABLE IF EXISTS public.team_members;
DROP TABLE IF EXISTS public.teams;

COMMIT;
