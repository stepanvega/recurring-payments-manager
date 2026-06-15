-- Allow multiple line items per billing template (e.g. 3 monthly rows in one quarterly billing).
-- covered_period_start identifies which item-period slot each row covers.

ALTER TABLE public.billing_line_items
  ADD COLUMN IF NOT EXISTS covered_period_start date;

ALTER TABLE public.billing_line_items
  DROP CONSTRAINT IF EXISTS billing_line_items_billing_id_billing_item_id_key;

CREATE UNIQUE INDEX IF NOT EXISTS billing_line_items_billing_item_period_uidx
  ON public.billing_line_items (billing_id, billing_item_id, covered_period_start)
  WHERE covered_period_start IS NOT NULL;
