-- Add optional end date for billing item template validity (NULL = unlimited).

ALTER TABLE public.billing_items
  ADD COLUMN IF NOT EXISTS valid_to date;
