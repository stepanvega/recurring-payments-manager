-- =============================================================================
-- Payments App — database schema for Supabase (PostgreSQL)
-- =============================================================================
-- For a NEW project (empty public schema aside from default Supabase objects).
-- Run in: Supabase Dashboard → SQL Editor → paste and Run.
--
-- After success:
--   1) Authentication → Providers: enable Email (optionally disable email confirm for dev).
--   2) Create the first superadmin: npm run bootstrap:superadmin (see README and .env.local.example).
-- =============================================================================

-- Helper for RLS policies (checks profiles.role for current auth user)
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'superadmin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_superadmin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_superadmin() TO authenticated;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name text,
  email text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'superadmin'))
);

CREATE TABLE public.payment_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  label text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE INDEX payment_types_sort_order_idx ON public.payment_types (sort_order);

CREATE TABLE public.payment_intervals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  label text NOT NULL
);

CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE
);

CREATE INDEX clients_user_id_idx ON public.clients (user_id);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  description text,
  is_active boolean NOT NULL DEFAULT true,
  valid_from date NOT NULL,
  type_id uuid NOT NULL REFERENCES public.payment_types (id) ON DELETE RESTRICT,
  interval_id uuid NOT NULL REFERENCES public.payment_intervals (id) ON DELETE RESTRICT,
  amount_interval_id uuid NOT NULL REFERENCES public.payment_intervals (id) ON DELETE RESTRICT,
  client_id uuid NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE
);

CREATE INDEX payments_user_id_idx ON public.payments (user_id);
CREATE INDEX payments_client_id_idx ON public.payments (client_id);

CREATE TABLE public.billings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  title text,
  billing_date date NOT NULL,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'invoiced', 'paid')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX billings_user_id_idx ON public.billings (user_id);
CREATE INDEX billings_client_id_idx ON public.billings (client_id);

CREATE TABLE public.billing_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_id uuid NOT NULL REFERENCES public.billings (id) ON DELETE CASCADE,
  payment_id uuid NOT NULL REFERENCES public.payments (id) ON DELETE CASCADE,
  amount_at_time numeric(14, 2) NOT NULL CHECK (amount_at_time >= 0),
  UNIQUE (billing_id, payment_id)
);

CREATE INDEX billing_items_billing_id_idx ON public.billing_items (billing_id);
CREATE INDEX billing_items_payment_id_idx ON public.billing_items (payment_id);

-- -----------------------------------------------------------------------------
-- After sign-up: row in profiles (default role user)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email,
    'user'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE PROCEDURE public.handle_new_user();

-- Only superadmin may change role (or service_role for scripts / dashboard)
CREATE OR REPLACE FUNCTION public.profiles_enforce_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    IF NOT public.is_superadmin() THEN
      RAISE EXCEPTION 'Role changes are allowed only for superadmin.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_role_guard ON public.profiles;
CREATE TRIGGER profiles_role_guard
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE PROCEDURE public.profiles_enforce_role_change();

-- -----------------------------------------------------------------------------
-- Seed catalog (interval slugs match frontend / i18n keys)
-- -----------------------------------------------------------------------------

INSERT INTO public.payment_intervals (slug, label) VALUES
  ('monthly', 'Monthly'),
  ('quartely', 'Quarterly'),
  ('annually', 'Annually')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.payment_types (slug, label, sort_order) VALUES
  ('subscription', 'Subscription', 0),
  ('license', 'License', 1),
  ('service', 'Service', 2)
ON CONFLICT (slug) DO NOTHING;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_intervals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_superadmin());

CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update_self ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update_superadmin ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

CREATE POLICY payment_types_select ON public.payment_types
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY payment_types_insert ON public.payment_types
  FOR INSERT TO authenticated
  WITH CHECK (public.is_superadmin());

CREATE POLICY payment_types_update ON public.payment_types
  FOR UPDATE TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

CREATE POLICY payment_types_delete ON public.payment_types
  FOR DELETE TO authenticated
  USING (public.is_superadmin());

CREATE POLICY payment_intervals_select ON public.payment_intervals
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY clients_all ON public.clients
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_superadmin())
  WITH CHECK (user_id = auth.uid() OR public.is_superadmin());

CREATE POLICY payments_all ON public.payments
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_superadmin())
  WITH CHECK (user_id = auth.uid() OR public.is_superadmin());

CREATE POLICY billings_all ON public.billings
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.is_superadmin())
  WITH CHECK (user_id = auth.uid() OR public.is_superadmin());

CREATE POLICY billing_items_all ON public.billing_items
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

-- -----------------------------------------------------------------------------
-- Superadmin: delete user and all related data (via auth.users CASCADE)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.delete_user_cascade(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_superadmin() THEN
    RAISE EXCEPTION 'Only superadmin can delete users.';
  END IF;
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot delete your own account.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RAISE EXCEPTION 'User not found.';
  END IF;
  DELETE FROM auth.users WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_user_cascade(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_user_cascade(uuid) TO authenticated;

-- -----------------------------------------------------------------------------
-- Grants
-- -----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_types TO authenticated;
GRANT SELECT ON public.payment_intervals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clients TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.billings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.billing_items TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;
