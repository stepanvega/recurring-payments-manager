# Payments App

Web app for recurring payment templates and billing: **React 18**, **TypeScript**, **Vite**, **Tailwind CSS**, **React Router**, **Supabase** (Auth + Postgres), **react-i18next** (English UI).

## Requirements

- **Node.js** 18+ (LTS recommended)
- A **[Supabase](https://supabase.com)** project

## Quick setup

1. Clone the repo and install dependencies.
2. Run the SQL script `supabase/setup_database.sql` in Supabase.
3. Copy `.env.local.example` to `.env.local` and fill in URL, anon key, service role, and bootstrap values.
4. Run `npm run bootstrap:superadmin` to create the first superadmin.
5. Run `npm run dev` and sign in in the browser.

Details below.

---

## 1. Clone and install

```bash
git clone <your-repo-url>
cd payments-app
npm install
```

---

## 2. Supabase project and database

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard) (or use an empty `public` schema dedicated to this app).
2. Open **SQL Editor**, paste the contents of **`supabase/setup_database.sql`**, and run the whole script once.

The script creates everything listed under **Database tables** below, plus:

- function `is_superadmin()` and **RLS policies** (users see their own rows; superadmin sees all)
- trigger after sign-up: insert into `profiles` with role `user`
- guard on `profiles.role` updates (only superadmin or `service_role`)
- seed rows for `client_billing_cycles` and `amount_intervals` (`monthly`, `quartely`, `annually`) and `billing_item_types`

> **Note:** The script targets a **new** project. Running it on an existing schema may fail or conflict.

### Upgrading an existing database

Apply patches in **Supabase SQL Editor** in this order:

1. [`supabase/patches/move_billing_cycle_to_clients.sql`](supabase/patches/move_billing_cycle_to_clients.sql) — if not already applied
2. [`supabase/patches/rename_billing_domain.sql`](supabase/patches/rename_billing_domain.sql) — full domain rename

If step 2 fails partway through (steps 1–4 succeeded but 5–6 did not), run [`supabase/patches/rename_billing_domain_resume.sql`](supabase/patches/rename_billing_domain_resume.sql) instead of re-running the full patch.

Check which patch you need:

```bash
node scripts/check-billing-schema.mjs
```

Symptom **`column billing_items.amount does not exist`** usually means the app was updated but `rename_billing_domain.sql` has not been applied yet — run the full patch from step 2 above.

If step 2 fails with **`payments_amount_interval_id_fkey`** on the `UPDATE payments` line, pull the latest patch (FK is dropped before the update) and run the **full** [`rename_billing_domain.sql`](supabase/patches/rename_billing_domain.sql) again.

Do **not** run [`rename_billing_domain_from_step3.sql`](supabase/patches/rename_billing_domain_from_step3.sql) unless `billing_item_types` and `client_billing_cycles` already exist — a failed run in the SQL Editor rolls back the whole script, so you are usually still on the old schema and need the full patch only.

### Authentication

In Supabase: **Authentication → Providers** enable **Email**. For local dev you may disable mandatory email confirmation (per your security policy).

#### Custom SMTP (required for production email)

Supabase’s built-in mailer is rate-limited and only sends to team members. For sign-up confirmation, invites, and **forgot password**, configure **Authentication → SMTP Settings** (or **Project Settings → Auth → SMTP**):

| Field | Notes |
|-------|--------|
| **Enable custom SMTP** | Turn on |
| **Host** | Provider SMTP host (e.g. `smtp.resend.com`, `smtp.postmarkapp.com`) |
| **Port** | Usually `587` (STARTTLS) or `465` (SSL) — match your provider |
| **Username** | Provider-specific (e.g. Resend: `resend`; SendGrid: `apikey`) |
| **Password** | API key or app password — not your regular mailbox password |
| **Sender email** | Must be a **verified** address or domain at your provider |
| **Sender name** | Display name (e.g. your app name) |

After saving, check **Authentication → Rate Limits** — custom SMTP may start with a low hourly cap; raise it for production.

**Common SMTP errors**

- `535 authentication rejected` — wrong host/port, username, or password (use API key / app password).
- Email never arrives — verify sender domain in your provider; check provider activity logs and Supabase **Authentication → Logs**.

#### URL configuration (Site URL and redirects)

**Authentication → URL Configuration**

| Setting | Local dev | Production (later) |
|---------|-----------|-------------------|
| **Site URL** | `http://localhost:5173` | `https://your-domain.example` |
| **Redirect URLs** | `http://localhost:5173/**` or at least `http://localhost:5173/auth/reset-password` and `http://localhost:5173/settings/personal` | `https://your-domain.example/auth/reset-password` and `https://your-domain.example/settings/personal` |

Site URL is the fallback when no `redirectTo` is passed. Redirect URLs must include every URL the app uses in `resetPasswordForEmail`, sign-up confirmation, etc.

Vite dev server defaults to port **5173** (`npm run dev`).

#### Forgot password flow

The app uses Supabase Auth with the default email template link (`{{ .ConfirmationURL }}`):

1. User opens `/auth` → **Forgot password?** → `/auth/forgot-password`
2. App calls `resetPasswordForEmail` with `redirectTo` = `{origin}/auth/reset-password`
3. Supabase sends **Reset password** email via your SMTP
4. User clicks the link → lands on `/auth/reset-password` with a recovery session
5. User sets a new password → redirected to `/dashboard` (already signed in)

**Email template (Dashboard):** **Authentication → Email Templates → Reset password**

- Keep the default body with `{{ .ConfirmationURL }}` (do not need a custom `/auth/confirm` route).
- Optional: customize subject and HTML; the link must remain `{{ .ConfirmationURL }}` so `redirect_to` from the API is included.

**Optional security notification:** **Authentication → Email Templates** — enable **Password changed** if you want users notified after a successful reset.

**Manual test**

1. `/auth/forgot-password` → enter email → generic success message
2. Check inbox (and Supabase Auth logs for errors)
3. Click link → `/auth/reset-password` → new password → `/dashboard`
4. Sign out and sign in with the new password

#### Change email (Settings → Personal)

From **Settings → Personal**, users can request a new email via `updateUser({ email })`. Supabase sends a **Change email address** message with `{{ .ConfirmationURL }}`; after the user clicks the link, Auth syncs `profiles.email` and the UI shows the updated address.

**Dashboard checklist**

| Setting | Value |
|---------|--------|
| **Redirect URLs** | `http://localhost:5173/settings/personal` (+ production URL) |
| **Email template** | **Change email address** — default `{{ .ConfirmationURL }}` |
| **Secure Email Change** | If enabled, Supabase may send confirmation to both old and new addresses; links still use `{{ .ConfirmationURL }}` |

**Manual test**

1. `/settings/personal` → enter new email → verification sent message
2. Pending banner shows the new address until confirmed
3. Click link in email → return to `/settings/personal` with updated email
4. `profiles.email` matches Auth email in the database

---

## 3. Environment variables

**Never commit** secrets. Only the `*.example` files belong in git.

| File | Purpose |
|------|---------|
| `.env.local.example` | Local dev — full template including superadmin bootstrap |
| `.env.development.example` | Optional separate dev Supabase project |
| `.env.production.example` | Production `VITE_*` + notes for one-off bootstrap in CI |

Copy the template and fill values from **Supabase → Project Settings → API**:

```bash
cp .env.local.example .env.local
```

### Frontend (`npm run dev` / `npm run build`)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` — public anon key (embedded in the browser bundle; expected for Supabase)

### Superadmin bootstrap only (`npm run bootstrap:superadmin`)

- `SUPABASE_SERVICE_ROLE_KEY` — **never** put this in `VITE_*` or client code
- `BOOTSTRAP_SUPERADMIN_EMAIL`
- `BOOTSTRAP_SUPERADMIN_PASSWORD`
- `BOOTSTRAP_SUPERADMIN_FULL_NAME` (optional)

The script loads `.env.local` first, then `.env`.

---

## 4. First superadmin

After schema setup and `.env.local` are ready:

```bash
npm run bootstrap:superadmin
```

The script:

1. Creates the user in **Auth** (or reuses an existing account with the same email).
2. Upserts `profiles` with `role = 'superadmin'`.

Then sign in in the app with that email and password.

---

## 5. Dev server and build

```bash
npm run dev
```

Vite prints the URL (usually `http://localhost:5173`).

```bash
npm run build
```

Output: `dist/` (ignored by git).

```bash
npm run preview
```

Preview the production build locally.

---

## 6. Git

`.gitignore` covers `node_modules/`, `dist/`, `.env*` (except `*.example`), logs, and common IDE/OS files.

Set your name and email for commits (globally or for this repo only):

```bash
git config user.name "Your Name"
git config user.email "you@example.com"
```

---

## 7. Database tables

Use this list to compare with **Table Editor** or `information_schema` in your Supabase project.

Supabase also manages **`auth.users`** (and related auth schema tables). This app links to it via foreign keys; you do not create `auth.users` manually.

### `public.profiles`

| Column | Type | Notes |
|--------|------|--------|
| `id` | `uuid` | PK, FK → `auth.users(id)` ON DELETE CASCADE |
| `full_name` | `text` | nullable |
| `email` | `text` | nullable |
| `role` | `text` | NOT NULL, default `'user'`, CHECK: `user` \| `superadmin` |

### `public.billing_item_types`

| Column | Type | Notes |
|--------|------|--------|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `slug` | `text` | NOT NULL, UNIQUE |
| `label` | `text` | NOT NULL |
| `sort_order` | `integer` | NOT NULL, default `0` |

### `public.client_billing_cycles`

| Column | Type | Notes |
|--------|------|--------|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `slug` | `text` | NOT NULL, UNIQUE |
| `label` | `text` | NOT NULL |

### `public.amount_intervals`

| Column | Type | Notes |
|--------|------|--------|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `slug` | `text` | NOT NULL, UNIQUE |
| `label` | `text` | NOT NULL |

### `public.clients`

| Column | Type | Notes |
|--------|------|--------|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `company_name` | `text` | NOT NULL |
| `client_billing_cycle` | `uuid` | NOT NULL, FK → `client_billing_cycles(id)` ON DELETE RESTRICT |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |

### `public.billing_items`

Recurring billing templates (formerly `payments`).

| Column | Type | Notes |
|--------|------|--------|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `amount` | `numeric(14,2)` | NOT NULL, CHECK `> 0` |
| `description` | `text` | nullable |
| `is_active` | `boolean` | NOT NULL, default `true` |
| `valid_from` | `date` | NOT NULL |
| `billing_item_type_id` | `uuid` | NOT NULL, FK → `billing_item_types(id)` ON DELETE RESTRICT |
| `amount_interval_id` | `uuid` | NOT NULL, FK → `amount_intervals(id)` ON DELETE RESTRICT |
| `client_id` | `uuid` | NOT NULL, FK → `clients(id)` ON DELETE CASCADE |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |

### `public.billings`

| Column | Type | Notes |
|--------|------|--------|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `client_id` | `uuid` | NOT NULL, FK → `clients(id)` ON DELETE CASCADE |
| `user_id` | `uuid` | NOT NULL, FK → `auth.users(id)` ON DELETE CASCADE |
| `title` | `text` | nullable |
| `billing_date` | `date` | NOT NULL |
| `status` | `text` | NOT NULL, default `'planned'`; allowed: `planned`, `invoiced`, `paid` |
| `created_at` | `timestamptz` | NOT NULL, default `now()` |

### `public.billing_line_items`

Line items on a concrete billing document (formerly `billing_items`).

| Column | Type | Notes |
|--------|------|--------|
| `id` | `uuid` | PK, default `gen_random_uuid()` |
| `billing_id` | `uuid` | NOT NULL, FK → `billings(id)` ON DELETE CASCADE |
| `billing_item_id` | `uuid` | NOT NULL, FK → `billing_items(id)` ON DELETE CASCADE |
| `amount_at_time` | `numeric(14,2)` | NOT NULL, CHECK `>= 0` |

Unique constraint: `(billing_id, billing_item_id)`.

### Database functions and triggers (not tables)

- **`public.is_superadmin()`** — used by RLS policies.
- **`public.handle_new_user()`** — trigger on `auth.users` INSERT → ensures a `profiles` row.
- **`public.profiles_enforce_role_change()`** — trigger on `profiles` UPDATE → restricts `role` changes.

---

## 8. Repository layout

- `src/` — React app, routes, Supabase client, i18n
- `supabase/setup_database.sql` — full schema for a new install
- `scripts/bootstrap-superadmin.mjs` — first superadmin from env vars

---

## License

Project is `private` in `package.json`; add a license file if you need one.
