#!/usr/bin/env node
/**
 * One-off: create or promote a user to superadmin.
 * Reads variables from .env.local and .env (see .env.local.example).
 * Requires the Supabase service role key (never put it in VITE_*).
 */
import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'

function loadEnvFiles() {
  const root = resolve(process.cwd())
  for (const name of ['.env.local', '.env']) {
    const p = resolve(root, name)
    if (!existsSync(p)) continue
    const text = readFileSync(p, 'utf8')
    for (const line of text.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eq = trimmed.indexOf('=')
      if (eq <= 0) continue
      const key = trimmed.slice(0, eq).trim()
      let val = trimmed.slice(eq + 1).trim()
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1)
      }
      if (process.env[key] === undefined || process.env[key] === '') {
        process.env[key] = val
      }
    }
  }
}

loadEnvFiles()

const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
const email = process.env.BOOTSTRAP_SUPERADMIN_EMAIL
const password = process.env.BOOTSTRAP_SUPERADMIN_PASSWORD
const fullName = (process.env.BOOTSTRAP_SUPERADMIN_FULL_NAME ?? 'Super Admin').trim() || 'Super Admin'

if (!url || !serviceKey || !email || !password) {
  console.error(
    'Missing environment variables. Set in .env.local or .env:\n' +
      '  VITE_SUPABASE_URL (or SUPABASE_URL)\n' +
      '  SUPABASE_SERVICE_ROLE_KEY\n' +
      '  BOOTSTRAP_SUPERADMIN_EMAIL\n' +
      '  BOOTSTRAP_SUPERADMIN_PASSWORD\n' +
      '\nSee .env.local.example',
  )
  process.exit(1)
}

const admin = createClient(url, serviceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
})

async function findUserByEmail(targetEmail) {
  const normalized = targetEmail.trim().toLowerCase()
  let page = 1
  const perPage = 1000
  while (page < 100) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
    if (error) throw error
    const u = data.users.find((x) => (x.email ?? '').toLowerCase() === normalized)
    if (u) return u
    if (!data.users.length || data.users.length < perPage) return null
    page += 1
  }
  return null
}

async function main() {
  let userId
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: email.trim(),
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  })

  if (createError) {
    const msg = (createError.message ?? '').toLowerCase()
    if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
      const existing = await findUserByEmail(email)
      if (!existing) {
        console.error('User may already exist but could not be found:', createError.message)
        process.exit(1)
      }
      userId = existing.id
      console.log('Account already exists; setting profile to superadmin:', email.trim())
    } else {
      console.error('auth.admin.createUser:', createError.message)
      process.exit(1)
    }
  } else if (created.user) {
    userId = created.user.id
    console.log('Created new account:', email.trim())
  } else {
    console.error('Unexpected Auth API response: missing user')
    process.exit(1)
  }

  const { error: profileError } = await admin.from('profiles').upsert(
    {
      id: userId,
      email: email.trim(),
      full_name: fullName,
      role: 'superadmin',
    },
    { onConflict: 'id' },
  )

  if (profileError) {
    console.error('profiles.upsert:', profileError.message)
    process.exit(1)
  }

  console.log('Done. profiles.role is superadmin; you can sign in in the app.')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
