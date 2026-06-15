-- Rename billing domain tables and split payment_intervals into client_billing_cycles + amount_intervals.
-- Run after move_billing_cycle_to_clients.sql on existing projects.

-- 1. Catalog: payment_types → billing_item_types
ALTER TABLE public.payment_types RENAME TO billing_item_types;
ALTER INDEX IF EXISTS payment_types_sort_order_idx RENAME TO billing_item_types_sort_order_idx;

DROP POLICY IF EXISTS payment_types_select ON public.billing_item_types;
DROP POLICY IF EXISTS payment_types_insert ON public.billing_item_types;
DROP POLICY IF EXISTS payment_types_update ON public.billing_item_types;
DROP POLICY IF EXISTS payment_types_delete ON public.billing_item_types;

CREATE POLICY billing_item_types_select ON public.billing_item_types
  FOR SELECT TO authenticated USING (true);
CREATE POLICY billing_item_types_insert ON public.billing_item_types
  FOR INSERT TO authenticated WITH CHECK (public.is_superadmin());
CREATE POLICY billing_item_types_update ON public.billing_item_types
  FOR UPDATE TO authenticated USING (public.is_superadmin()) WITH CHECK (public.is_superadmin());
CREATE POLICY billing_item_types_delete ON public.billing_item_types
  FOR DELETE TO authenticated USING (public.is_superadmin());

-- 2. Catalog: payment_intervals → client_billing_cycles
ALTER TABLE public.payment_intervals RENAME TO client_billing_cycles;

DROP POLICY IF EXISTS payment_intervals_select ON public.client_billing_cycles;
CREATE POLICY client_billing_cycles_select ON public.client_billing_cycles
  FOR SELECT TO authenticated USING (true);

-- 3. New catalog: amount_intervals (for template amount interval)
CREATE TABLE IF NOT EXISTS public.amount_intervals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  label text NOT NULL
);

INSERT INTO public.amount_intervals (slug, label)
SELECT slug, label FROM public.client_billing_cycles
ON CONFLICT (slug) DO NOTHING;

ALTER TABLE public.amount_intervals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS amount_intervals_select ON public.amount_intervals;
CREATE POLICY amount_intervals_select ON public.amount_intervals
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON public.amount_intervals TO authenticated;

-- Drop FK before remapping IDs (new amount_intervals UUIDs are not in client_billing_cycles).
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_amount_interval_id_fkey;

-- Point payments.amount_interval_id at amount_intervals (map by slug)
UPDATE public.payments p
SET amount_interval_id = ai.id
FROM public.client_billing_cycles cbc
JOIN public.amount_intervals ai ON ai.slug = cbc.slug
WHERE p.amount_interval_id = cbc.id;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_amount_interval_id_fkey
  FOREIGN KEY (amount_interval_id) REFERENCES public.amount_intervals (id) ON DELETE RESTRICT;

-- 4. payments: type_id → billing_item_type_id
ALTER TABLE public.payments RENAME COLUMN type_id TO billing_item_type_id;
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_type_id_fkey;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_billing_item_type_id_fkey
  FOREIGN KEY (billing_item_type_id) REFERENCES public.billing_item_types (id) ON DELETE RESTRICT;

-- 5. Line items table first (free the billing_items name)
ALTER TABLE public.billing_items RENAME TO billing_line_items;
ALTER TABLE public.billing_line_items RENAME COLUMN payment_id TO billing_item_id;

ALTER INDEX IF EXISTS billing_items_billing_id_idx RENAME TO billing_line_items_billing_id_idx;
ALTER INDEX IF EXISTS billing_items_payment_id_idx RENAME TO billing_line_items_billing_item_id_idx;

ALTER TABLE public.billing_line_items DROP CONSTRAINT IF EXISTS billing_items_billing_id_payment_id_key;
ALTER TABLE public.billing_line_items
  ADD CONSTRAINT billing_line_items_billing_id_billing_item_id_key UNIQUE (billing_id, billing_item_id);

ALTER TABLE public.billing_line_items DROP CONSTRAINT IF EXISTS billing_items_payment_id_fkey;
ALTER TABLE public.billing_line_items DROP CONSTRAINT IF EXISTS billing_items_billing_id_fkey;

DROP POLICY IF EXISTS billing_items_all ON public.billing_line_items;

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

GRANT SELECT, INSERT, UPDATE, DELETE ON public.billing_line_items TO authenticated;

-- 6. payments → billing_items (recurring templates)
ALTER TABLE public.payments RENAME TO billing_items;

ALTER INDEX IF EXISTS payments_user_id_idx RENAME TO billing_items_user_id_idx;
ALTER INDEX IF EXISTS payments_client_id_idx RENAME TO billing_items_client_id_idx;

ALTER TABLE public.billing_line_items
  ADD CONSTRAINT billing_line_items_billing_id_fkey
  FOREIGN KEY (billing_id) REFERENCES public.billings (id) ON DELETE CASCADE;
ALTER TABLE public.billing_line_items
  ADD CONSTRAINT billing_line_items_billing_item_id_fkey
  FOREIGN KEY (billing_item_id) REFERENCES public.billing_items (id) ON DELETE CASCADE;

DROP POLICY IF EXISTS payments_all ON public.billing_items;
CREATE POLICY billing_items_all ON public.billing_items
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_superadmin())
  WITH CHECK (user_id = auth.uid() OR public.is_superadmin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.billing_items TO authenticated;
GRANT SELECT ON public.client_billing_cycles TO authenticated;
