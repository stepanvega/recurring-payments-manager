-- Move billing interval from payments to clients as client_billing_cycle.

ALTER TABLE public.clients
  ADD COLUMN IF NOT EXISTS client_billing_cycle uuid REFERENCES public.payment_intervals (id) ON DELETE RESTRICT;

-- Backfill from most common payment interval per client.
UPDATE public.clients c
SET client_billing_cycle = sub.interval_id
FROM (
  SELECT p.client_id, mode() WITHIN GROUP (ORDER BY p.interval_id) AS interval_id
  FROM public.payments p
  GROUP BY p.client_id
) sub
WHERE c.id = sub.client_id
  AND c.client_billing_cycle IS NULL;

-- Clients without payments default to monthly.
UPDATE public.clients c
SET client_billing_cycle = pi.id
FROM public.payment_intervals pi
WHERE pi.slug = 'monthly'
  AND c.client_billing_cycle IS NULL;

ALTER TABLE public.clients
  ALTER COLUMN client_billing_cycle SET NOT NULL;

ALTER TABLE public.payments
  DROP COLUMN IF EXISTS interval_id;
