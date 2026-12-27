-- ============================================================================
-- Migration: 202612270001_subscriptions_view_security_invoker.sql
-- Purpose:
--   Ensure legacy public.subscriptions compatibility view enforces caller RLS
--   (security_invoker = true) and revoke anonymous access.
-- Forward-only, idempotent.
-- ============================================================================

BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = 'subscriptions'
       AND c.relkind = 'v'
  ) THEN
    EXECUTE 'ALTER VIEW public.subscriptions SET (security_invoker = true)';
    EXECUTE 'REVOKE ALL ON public.subscriptions FROM anon';
  END IF;
END $$;

COMMIT;
