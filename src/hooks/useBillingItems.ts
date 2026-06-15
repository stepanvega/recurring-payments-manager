import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'
import { chargeForItemPeriod, annualizedItemAmount } from '@/utils/billingSchedule'
import { canonicalIntervalSlug } from '@/utils/paymentAmount'

export type BillingItemRow = {
  id: string
  amount: number
  billing_amount: number
  annualized_amount: number
  description: string | null
  is_active: boolean
  valid_from: string
  valid_to: string | null
  billing_item_type_id: string
  amount_interval_id: string
  billing_item_period_id: string
  client_id: string
  user_id: string
  type_label?: string
  amount_interval_label?: string
  amount_interval_slug?: string
  billing_item_period_label?: string
  billing_item_period_slug?: string
  client_billing_cycle_slug?: string
  client_name?: string
  owner_display?: string
}

type UseBillingItemsOptions = {
  clientId?: string
  onlyActive?: boolean
}

export function useBillingItems(userId: string | null, isSuperadmin: boolean, options?: UseBillingItemsOptions) {
  const [billingItems, setBillingItems] = useState<BillingItemRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    if (!userId) {
      setBillingItems([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let query = supabase
      .from('billing_items')
      .select(
        'id, amount, description, is_active, valid_from, valid_to, billing_item_type_id, amount_interval_id, billing_item_period_id, client_id, user_id',
      )

    if (!isSuperadmin) query = query.eq('user_id', userId)
    if (options?.clientId) query = query.eq('client_id', options.clientId)
    if (options?.onlyActive) query = query.eq('is_active', true)

    const { data: itemsData, error: fetchError } = await query

    if (fetchError) {
      setError(fetchError.message)
      setBillingItems([])
      setLoading(false)
      return
    }

    const rows = itemsData ?? []
    if (rows.length === 0) {
      setBillingItems([])
      setLoading(false)
      return
    }

    const typeIds = [...new Set(rows.map((r) => r.billing_item_type_id).filter(Boolean))]
    const amountIntervalIds = [...new Set(rows.map((r) => r.amount_interval_id).filter(Boolean))]
    const periodIds = [...new Set(rows.map((r) => r.billing_item_period_id).filter(Boolean))]
    const clientIds = [...new Set(rows.map((r) => r.client_id).filter(Boolean))]
    const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))]

    const allIntervalIds = [...new Set([...amountIntervalIds, ...periodIds])]

    const [typesRes, intervalsRes, clientsRes, profilesRes] = await Promise.all([
      typeIds.length ? supabase.from('billing_item_types').select('id, label').in('id', typeIds) : { data: [] },
      allIntervalIds.length
        ? supabase.from('amount_intervals').select('id, label, slug').in('id', allIntervalIds)
        : { data: [] },
      clientIds.length
        ? supabase.from('clients').select('id, company_name, client_billing_cycle').in('id', clientIds)
        : { data: [] },
      isSuperadmin && userIds.length
        ? supabase.from('profiles').select('id, full_name, email').in('id', userIds)
        : { data: [] },
    ])

    const typeMap: Record<string, string> = {}
    for (const t of (typesRes.data ?? []) as { id: string; label: string }[]) {
      typeMap[t.id] = t.label ?? ''
    }

    const intervalLabelMap: Record<string, string> = {}
    const intervalSlugMap: Record<string, string> = {}
    for (const i of (intervalsRes.data ?? []) as { id: string; label: string; slug?: string }[]) {
      intervalLabelMap[i.id] = i.label ?? ''
      intervalSlugMap[i.id] = canonicalIntervalSlug(i.slug)
    }

    const clientCycleIds = [
      ...new Set(
        ((clientsRes.data ?? []) as { client_billing_cycle?: string }[])
          .map((c) => c.client_billing_cycle)
          .filter(Boolean),
      ),
    ] as string[]

    let clientCycleSlugMap: Record<string, string> = {}
    if (clientCycleIds.length > 0) {
      const { data: cycleRows } = await supabase
        .from('client_billing_cycles')
        .select('id, slug')
        .in('id', clientCycleIds)
      for (const i of (cycleRows ?? []) as { id: string; slug?: string }[]) {
        clientCycleSlugMap[i.id] = canonicalIntervalSlug(i.slug)
      }
    }

    const clientMap: Record<string, string> = {}
    const clientBillingCycleMap: Record<string, string> = {}
    for (const c of (clientsRes.data ?? []) as {
      id: string
      company_name: string
      client_billing_cycle: string
    }[]) {
      clientMap[c.id] = c.company_name ?? ''
      clientBillingCycleMap[c.id] = clientCycleSlugMap[c.client_billing_cycle] ?? 'monthly'
    }

    const ownerMap: Record<string, string> = {}
    for (const p of (profilesRes.data ?? []) as { id: string; full_name?: string; email?: string }[]) {
      ownerMap[p.id] = (p.email?.trim() || p.full_name?.trim()) ?? 'Unknown'
    }

    const mapped = rows.map((r) => {
      const amountIntervalId = r.amount_interval_id as string
      const periodId = (r.billing_item_period_id as string) ?? amountIntervalId
      const amountIntervalSlugValue = intervalSlugMap[amountIntervalId] ?? 'monthly'
      const periodSlugValue = intervalSlugMap[periodId] ?? amountIntervalSlugValue
      const storedAmount = Number(r.amount) ?? 0
      return {
        id: r.id as string,
        amount: storedAmount,
        billing_amount: chargeForItemPeriod(storedAmount, amountIntervalSlugValue, periodSlugValue),
        annualized_amount: annualizedItemAmount(storedAmount, amountIntervalSlugValue, periodSlugValue),
        description: (r.description as string) || null,
        is_active: Boolean(r.is_active),
        valid_from: (r.valid_from as string) || '',
        valid_to: (r.valid_to as string | null) ?? null,
        billing_item_type_id: r.billing_item_type_id as string,
        amount_interval_id: amountIntervalId,
        billing_item_period_id: periodId,
        client_id: r.client_id as string,
        user_id: r.user_id as string,
        type_label: typeMap[r.billing_item_type_id as string] ?? '',
        amount_interval_label: intervalLabelMap[amountIntervalId] ?? '',
        amount_interval_slug: amountIntervalSlugValue,
        billing_item_period_label: intervalLabelMap[periodId] ?? '',
        billing_item_period_slug: periodSlugValue,
        client_billing_cycle_slug: clientBillingCycleMap[r.client_id as string] ?? 'monthly',
        client_name: clientMap[r.client_id as string] ?? '',
        owner_display: isSuperadmin ? (ownerMap[r.user_id as string] ?? 'Unknown') : undefined,
      }
    })

    setBillingItems(mapped)
    setLoading(false)
  }, [userId, isSuperadmin, options?.clientId, options?.onlyActive])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { billingItems, loading, error, refetch }
}
