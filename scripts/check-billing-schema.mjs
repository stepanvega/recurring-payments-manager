#!/usr/bin/env node
/**
 * Probes Supabase REST API to detect billing domain schema state.
 * Usage: node scripts/check-billing-schema.mjs
 * Loads .env.local (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

function loadEnvLocal() {
  const path = resolve(process.cwd(), '.env.local')
  try {
    const text = readFileSync(path, 'utf8')
    for (const line of text.split('\n')) {
      const m = line.match(/^([A-Z_]+)=(.*)$/)
      if (!m) continue
      const key = m[1]
      let val = m[2].trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      if (!process.env[key]) process.env[key] = val
    }
  } catch {
    /* ignore */
  }
}

loadEnvLocal()

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local')
  process.exit(1)
}

async function probe(table, select) {
  const res = await fetch(`${url}/rest/v1/${table}?select=${select}&limit=1`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  const body = await res.json().catch(() => ({}))
  if (res.ok) return { ok: true, sample: body }
  return { ok: false, message: body.message ?? res.statusText, code: body.code }
}

async function main() {
  console.log('Checking Supabase schema…\n')

  const checks = {
    paymentTypes: await probe('payment_types', 'id'),
    billingItemTypes: await probe('billing_item_types', 'id'),
    paymentIntervals: await probe('payment_intervals', 'id'),
    clientBillingCycles: await probe('client_billing_cycles', 'id'),
    amountIntervals: await probe('amount_intervals', 'id'),
    paymentsTypeId: await probe('payments', 'id,type_id,amount'),
    paymentsNewCols: await probe('payments', 'id,billing_item_type_id,amount'),
    billingItemsAmount: await probe('billing_items', 'id,amount'),
    billingItemsLine: await probe('billing_items', 'billing_id,amount_at_time'),
    billingLineItems: await probe('billing_line_items', 'id'),
    clientsCycle: await probe('clients', 'client_billing_cycle'),
  }

  const hasOldCatalogs = checks.paymentTypes.ok || checks.paymentIntervals.ok
  const hasNewCatalogs = checks.billingItemTypes.ok && checks.clientBillingCycles.ok && checks.amountIntervals.ok
  const billingItemsIsTemplate = checks.billingItemsAmount.ok
  const billingItemsIsLine = checks.billingItemsLine.ok
  const paymentsExists = checks.paymentsTypeId.ok || checks.paymentsNewCols.ok
  const renameSteps14Done = hasNewCatalogs && checks.paymentsNewCols.ok

  console.log('Results:')
  for (const [name, r] of Object.entries(checks)) {
    const status = r.ok ? 'OK' : `FAIL (${r.message})`
    console.log(`  ${name}: ${status}`)
  }

  console.log('\nRecommendation:')
  if (billingItemsIsTemplate && checks.billingLineItems.ok) {
    console.log('  Schema looks correct. If the app still errors, hard-refresh or check .env.local project URL.')
    return
  }

  if (hasOldCatalogs && !hasNewCatalogs) {
    console.log('  Run supabase/patches/rename_billing_domain.sql in Supabase SQL Editor (full patch).')
    console.log('  Prerequisites: move_billing_cycle_to_clients.sql should already be applied.')
    return
  }

  if (renameSteps14Done && billingItemsIsLine && paymentsExists) {
    console.log('  Run supabase/patches/rename_billing_domain_resume.sql (steps 5–6 only).')
    return
  }

  if (billingItemsIsLine && !paymentsExists && checks.billingLineItems.ok) {
    console.log('  Unusual partial state — inspect tables in SQL Editor, then run resume patch or fix manually.')
    return
  }

  console.log('  Inspect supabase/patches/ and Supabase Table Editor; state does not match known patterns.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
