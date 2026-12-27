-- Rollback for 202612270001_subscriptions_view_security_invoker.sql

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
    EXECUTE 'ALTER VIEW public.subscriptions RESET (security_invoker)';
  END IF;
END $$;

COMMIT;
