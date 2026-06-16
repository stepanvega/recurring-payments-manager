-- User preferences and integration settings (key-value jsonb per user).

CREATE TABLE IF NOT EXISTS public.profile_settings (
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  key text NOT NULL,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

CREATE INDEX IF NOT EXISTS profile_settings_user_id_idx ON public.profile_settings (user_id);

ALTER TABLE public.profile_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profile_settings_all ON public.profile_settings;
CREATE POLICY profile_settings_all ON public.profile_settings
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_settings TO authenticated;
