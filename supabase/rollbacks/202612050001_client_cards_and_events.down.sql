BEGIN;

DROP TABLE IF EXISTS public.card_event CASCADE;
DROP TABLE IF EXISTS public.card CASCADE;

ALTER TABLE public.business_configs
  DROP COLUMN IF EXISTS card_branding;

COMMIT;
