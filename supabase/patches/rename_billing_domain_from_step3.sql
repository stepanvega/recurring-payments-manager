-- Recovery: continue rename_billing_domain.sql ONLY after steps 1–2 committed.
-- Prerequisites (all must exist): billing_item_types, client_billing_cycles, amount_intervals
--
-- If you still have payment_types / payment_intervals, the failed migration rolled back.
-- Do NOT run this file — run the full supabase/patches/rename_billing_domain.sql instead.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'payment_types'
  ) OR EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'payment_intervals'
  ) THEN
    RAISE EXCEPTION
      'Old catalog tables still exist (payment_types / payment_intervals). '
      'Run the full supabase/patches/rename_billing_domain.sql — not this recovery file.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'client_billing_cycles'
  ) THEN
    RAISE EXCEPTION 'client_billing_cycles missing. Run full rename_billing_domain.sql first.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'amount_intervals'
  ) THEN
    RAISE EXCEPTION 'amount_intervals missing. Run full rename_billing_domain.sql through step 3 first.';
  END IF;
END $$;

ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_amount_interval_id_fkey;

UPDATE public.payments p
SET amount_interval_id = ai.id
FROM public.client_billing_cycles cbc
JOIN public.amount_intervals ai ON ai.slug = cbc.slug
WHERE p.amount_interval_id = cbc.id;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_amount_interval_id_fkey
  FOREIGN KEY (amount_interval_id) REFERENCES public.amount_intervals (id) ON DELETE RESTRICT;

ALTER TABLE public.payments RENAME COLUMN type_id TO billing_item_type_id;
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_type_id_fkey;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_billing_item_type_id_fkey
  FOREIGN KEY (billing_item_type_id) REFERENCES public.billing_item_types (id) ON DELETE RESTRICT;

-- Then run supabase/patches/rename_billing_domain_resume.sql for steps 5–6.
