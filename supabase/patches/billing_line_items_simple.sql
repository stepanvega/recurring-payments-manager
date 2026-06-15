-- Allow one-off line items (name + amount) without a billing item template.

ALTER TABLE public.billing_line_items
  ALTER COLUMN billing_item_id DROP NOT NULL;

ALTER TABLE public.billing_line_items
  ADD COLUMN IF NOT EXISTS description text;

ALTER TABLE public.billing_line_items
  DROP CONSTRAINT IF EXISTS billing_line_items_recurring_or_simple_chk;

ALTER TABLE public.billing_line_items
  ADD CONSTRAINT billing_line_items_recurring_or_simple_chk
  CHECK (
    billing_item_id IS NOT NULL
    OR (description IS NOT NULL AND btrim(description) <> '')
  );
