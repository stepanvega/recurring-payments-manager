-- Add billing_item_period_id to billing_items and client billing cycle history.

ALTER TABLE public.billing_items
  ADD COLUMN IF NOT EXISTS billing_item_period_id uuid REFERENCES public.amount_intervals (id) ON DELETE RESTRICT;

UPDATE public.billing_items
SET billing_item_period_id = amount_interval_id
WHERE billing_item_period_id IS NULL;

ALTER TABLE public.billing_items
  ALTER COLUMN billing_item_period_id SET NOT NULL;

CREATE TABLE IF NOT EXISTS public.client_billing_cycle_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  client_billing_cycle uuid NOT NULL REFERENCES public.client_billing_cycles (id) ON DELETE RESTRICT,
  effective_from date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS client_billing_cycle_history_client_id_idx
  ON public.client_billing_cycle_history (client_id, effective_from DESC);

INSERT INTO public.client_billing_cycle_history (client_id, client_billing_cycle, effective_from)
SELECT c.id, c.client_billing_cycle, COALESCE(
  (SELECT MIN(bi.valid_from) FROM public.billing_items bi WHERE bi.client_id = c.id),
  DATE '2020-01-01'
)
FROM public.clients c
WHERE NOT EXISTS (
  SELECT 1 FROM public.client_billing_cycle_history h WHERE h.client_id = c.id
);

ALTER TABLE public.client_billing_cycle_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS client_billing_cycle_history_all ON public.client_billing_cycle_history;
CREATE POLICY client_billing_cycle_history_all ON public.client_billing_cycle_history
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = client_id
        AND (c.user_id = auth.uid() OR public.is_superadmin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.clients c
      WHERE c.id = client_id
        AND (c.user_id = auth.uid() OR public.is_superadmin())
    )
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_billing_cycle_history TO authenticated;
