-- Resume rename_billing_domain.sql from step 5 onward (idempotent).
-- Run in Supabase SQL Editor when rename_billing_domain.sql failed AFTER steps 1–4.
-- Do NOT run this if payment_types or payment_intervals still exist — run the full
-- rename_billing_domain.sql instead (see scripts/check-billing-schema.mjs).
-- Safe to re-run when prerequisites are met: skips steps already applied.

-- ---------------------------------------------------------------------------
-- Diagnostic (inspect before/after — results appear in the query output)
-- ---------------------------------------------------------------------------
SELECT table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
    'payments',
    'billing_items',
    'billing_line_items',
    'payment_types',
    'billing_item_types',
    'payment_intervals',
    'client_billing_cycles'
  )
ORDER BY table_name, ordinal_position;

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
      'Steps 1–4 not done: payment_types or payment_intervals still exist. '
      'Run supabase/patches/rename_billing_domain.sql first, then re-run this resume patch if needed.';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Step 5: old billing_items (line items) → billing_line_items
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'billing_items'
      AND column_name = 'billing_id'
  ) THEN
    ALTER TABLE public.billing_items RENAME TO billing_line_items;
    RAISE NOTICE 'Renamed billing_items → billing_line_items';
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'billing_line_items'
      AND column_name = 'payment_id'
  ) THEN
    ALTER TABLE public.billing_line_items RENAME COLUMN payment_id TO billing_item_id;
    RAISE NOTICE 'Renamed billing_line_items.payment_id → billing_item_id';
  END IF;
END $$;

ALTER INDEX IF EXISTS billing_items_billing_id_idx RENAME TO billing_line_items_billing_id_idx;
ALTER INDEX IF EXISTS billing_items_payment_id_idx RENAME TO billing_line_items_billing_item_id_idx;

ALTER TABLE public.billing_line_items DROP CONSTRAINT IF EXISTS billing_items_billing_id_payment_id_key;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'billing_line_items_billing_id_billing_item_id_key'
  ) THEN
    ALTER TABLE public.billing_line_items
      ADD CONSTRAINT billing_line_items_billing_id_billing_item_id_key UNIQUE (billing_id, billing_item_id);
  END IF;
END $$;

ALTER TABLE public.billing_line_items DROP CONSTRAINT IF EXISTS billing_items_payment_id_fkey;
ALTER TABLE public.billing_line_items DROP CONSTRAINT IF EXISTS billing_items_billing_id_fkey;

DROP POLICY IF EXISTS billing_items_all ON public.billing_line_items;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'billing_line_items'
      AND policyname = 'billing_line_items_all'
  ) THEN
    CREATE POLICY billing_line_items_all ON public.billing_line_items
      FOR ALL TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.billings b
          WHERE b.id = billing_id
            AND (b.user_id = auth.uid() OR public.is_superadmin())
        )
      )
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.billings b
          WHERE b.id = billing_id
            AND (b.user_id = auth.uid() OR public.is_superadmin())
        )
      );
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.billing_line_items TO authenticated;

-- ---------------------------------------------------------------------------
-- Step 6: payments (templates) → billing_items
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'payments'
  ) THEN
    ALTER TABLE public.payments RENAME TO billing_items;
    RAISE NOTICE 'Renamed payments → billing_items';
  END IF;
END $$;

ALTER INDEX IF EXISTS payments_user_id_idx RENAME TO billing_items_user_id_idx;
ALTER INDEX IF EXISTS payments_client_id_idx RENAME TO billing_items_client_id_idx;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'billing_line_items_billing_id_fkey'
  ) THEN
    ALTER TABLE public.billing_line_items
      ADD CONSTRAINT billing_line_items_billing_id_fkey
      FOREIGN KEY (billing_id) REFERENCES public.billings (id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'billing_line_items_billing_item_id_fkey'
  ) THEN
    ALTER TABLE public.billing_line_items
      ADD CONSTRAINT billing_line_items_billing_item_id_fkey
      FOREIGN KEY (billing_item_id) REFERENCES public.billing_items (id) ON DELETE CASCADE;
  END IF;
END $$;

DROP POLICY IF EXISTS payments_all ON public.billing_items;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'billing_items'
      AND policyname = 'billing_items_all'
  ) THEN
    CREATE POLICY billing_items_all ON public.billing_items
      FOR ALL TO authenticated
      USING (user_id = auth.uid() OR public.is_superadmin())
      WITH CHECK (user_id = auth.uid() OR public.is_superadmin());
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.billing_items TO authenticated;
GRANT SELECT ON public.client_billing_cycles TO authenticated;

-- ---------------------------------------------------------------------------
-- Verification (expected: billing_items has amount; billing_line_items has amount_at_time)
-- ---------------------------------------------------------------------------
SELECT 'billing_items' AS table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'billing_items'
ORDER BY ordinal_position;

SELECT 'billing_line_items' AS table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'billing_line_items'
ORDER BY ordinal_position;
