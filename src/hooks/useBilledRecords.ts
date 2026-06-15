import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'
import { canonicalIntervalSlug } from '@/utils/paymentAmount'
import type { BilledRecord } from '@/utils/billingSchedule'

export function useBilledRecords(userId: string | null, isSuperadmin: boolean) {
  const [billedRecords, setBilledRecords] = useState<BilledRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    if (!userId) {
      setBilledRecords([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let billingsQuery = supabase.from('billings').select('id, billing_date, client_id')
    if (!isSuperadmin) billingsQuery = billingsQuery.eq('user_id', userId)

    const { data: billingRows, error: billingsError } = await billingsQuery
    if (billingsError) {
      setError(billingsError.message)
      setBilledRecords([])
      setLoading(false)
      return
    }

    const billings = billingRows ?? []
    if (billings.length === 0) {
      setBilledRecords([])
      setLoading(false)
      return
    }

    const billingMap = Object.fromEntries(
      billings.map((b) => [
        b.id,
        { billing_date: String(b.billing_date).slice(0, 10), client_id: b.client_id as string },
      ]),
    )
    const billingIds = billings.map((b) => b.id)
    const clientIds = [...new Set(billings.map((b) => b.client_id).filter(Boolean))] as string[]

    const [lineRes, clientsRes] = await Promise.all([
      supabase
        .from('billing_line_items')
        .select('billing_id, billing_item_id, covered_period_start')
        .in('billing_id', billingIds),
      clientIds.length
        ? supabase.from('clients').select('id, client_billing_cycle').in('id', clientIds)
        : { data: [] },
    ])

    if (lineRes.error) {
      setError(lineRes.error.message)
      setBilledRecords([])
      setLoading(false)
      return
    }

    const cycleIds = [
      ...new Set(
        ((clientsRes.data ?? []) as { client_billing_cycle?: string }[])
          .map((c) => c.client_billing_cycle)
          .filter(Boolean),
      ),
    ] as string[]

    let cycleSlugMap: Record<string, string> = {}
    if (cycleIds.length > 0) {
      const { data: cycleRows } = await supabase
        .from('client_billing_cycles')
        .select('id, slug')
        .in('id', cycleIds)
      for (const row of (cycleRows ?? []) as { id: string; slug?: string }[]) {
        cycleSlugMap[row.id] = canonicalIntervalSlug(row.slug)
      }
    }

    const clientCycleMap: Record<string, string> = {}
    for (const c of (clientsRes.data ?? []) as { id: string; client_billing_cycle: string }[]) {
      clientCycleMap[c.id] = cycleSlugMap[c.client_billing_cycle] ?? 'monthly'
    }

    const records: BilledRecord[] = []
    for (const row of (lineRes.data ?? []) as {
      billing_id: string
      billing_item_id: string | null
      covered_period_start?: string | null
    }[]) {
      if (!row.billing_item_id) continue
      const billing = billingMap[row.billing_id]
      if (!billing?.billing_date) continue
      records.push({
        billing_item_id: row.billing_item_id,
        billing_date: billing.billing_date,
        client_billing_cycle_slug: clientCycleMap[billing.client_id] ?? 'monthly',
        covered_period_start: row.covered_period_start
          ? String(row.covered_period_start).slice(0, 10)
          : null,
      })
    }

    setBilledRecords(records)
    setLoading(false)
  }, [isSuperadmin, userId])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { billedRecords, loading, error, refetch }
}
