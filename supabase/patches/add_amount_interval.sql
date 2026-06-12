-- Add amount_interval_id to payments (interval the stored amount refers to).
-- Run in Supabase SQL Editor on existing databases.

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS amount_interval_id uuid REFERENCES public.payment_intervals (id) ON DELETE RESTRICT;

UPDATE public.payments
SET amount_interval_id = interval_id
WHERE amount_interval_id IS NULL;

ALTER TABLE public.payments
  ALTER COLUMN amount_interval_id SET NOT NULL;
