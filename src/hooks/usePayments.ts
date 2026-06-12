import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'
import { canonicalIntervalSlug, computeBillingAmount } from '@/utils/paymentAmount'

export type PaymentRow = {
  id: string
  amount: number
  billing_amount: number
  description: string | null
  is_active: boolean
  valid_from: string
  type_id: string
  interval_id: string
  amount_interval_id: string
  client_id: string
  user_id: string
  type_label?: string
  interval_label?: string
  interval_slug?: string
  amount_interval_label?: string
  amount_interval_slug?: string
  client_name?: string
  owner_display?: string
}

type UsePaymentsOptions = {
  clientId?: string
  onlyActive?: boolean
}

export function usePayments(userId: string | null, isSuperadmin: boolean, options?: UsePaymentsOptions) {
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    if (!userId) {
      setPayments([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let query = supabase
      .from('payments')
      .select('id, amount, description, is_active, valid_from, type_id, interval_id, amount_interval_id, client_id, user_id')

    if (!isSuperadmin) query = query.eq('user_id', userId)
    if (options?.clientId) query = query.eq('client_id', options.clientId)
    if (options?.onlyActive) query = query.eq('is_active', true)

    const { data: paymentsData, error } = await query

    if (error) {
      setError(error.message)
      setPayments([])
      setLoading(false)
      return
    }

    const rows = paymentsData ?? []
    if (rows.length === 0) {
      setPayments([])
      setLoading(false)
      return
    }

    const typeIds = [...new Set(rows.map((r: { type_id: string }) => r.type_id).filter(Boolean))]
    const intervalIds = [
      ...new Set(
        rows
          .flatMap((r: { interval_id: string; amount_interval_id?: string }) => [
            r.interval_id,
            r.amount_interval_id ?? r.interval_id,
          ])
          .filter(Boolean),
      ),
    ]
    const clientIds = [...new Set(rows.map((r: { client_id: string }) => r.client_id).filter(Boolean))]
    const userIds = [...new Set(rows.map((r: { user_id: string }) => r.user_id).filter(Boolean))]

    const [typesRes, intervalsRes, clientsRes, profilesRes] = await Promise.all([
      typeIds.length ? supabase.from('payment_types').select('id, label').in('id', typeIds) : { data: [] },
      intervalIds.length ? supabase.from('payment_intervals').select('id, label, slug').in('id', intervalIds) : { data: [] },
      clientIds.length ? supabase.from('clients').select('id, company_name').in('id', clientIds) : { data: [] },
      isSuperadmin && userIds.length
        ? supabase.from('profiles').select('id, full_name, email').in('id', userIds)
        : { data: [] },
    ])

    const typeMap: Record<string, string> = {}
    for (const t of (typesRes.data ?? []) as { id: string; label: string }[]) {
      typeMap[t.id] = t.label ?? ''
    }
    const intervalMap: Record<string, string> = {}
    const intervalSlugMap: Record<string, string> = {}
    for (const i of (intervalsRes.data ?? []) as { id: string; label: string; slug?: string }[]) {
      intervalMap[i.id] = i.label ?? ''
      intervalSlugMap[i.id] = canonicalIntervalSlug(i.slug)
    }
    const clientMap: Record<string, string> = {}
    for (const c of (clientsRes.data ?? []) as { id: string; company_name: string }[]) {
      clientMap[c.id] = c.company_name ?? ''
    }
    const ownerMap: Record<string, string> = {}
    for (const p of (profilesRes.data ?? []) as { id: string; full_name?: string; email?: string }[]) {
      ownerMap[p.id] = (p.email?.trim() || p.full_name?.trim()) ?? 'Unknown'
    }

    const mapped = rows.map((r: Record<string, unknown>) => {
      const intervalSlugValue = intervalSlugMap[r.interval_id as string] ?? 'monthly'
      const amountIntervalId = (r.amount_interval_id as string) || (r.interval_id as string)
      const amountIntervalSlugValue = intervalSlugMap[amountIntervalId] ?? intervalSlugValue
      const storedAmount = Number(r.amount) ?? 0
      return {
        id: r.id as string,
        amount: storedAmount,
        billing_amount: computeBillingAmount(storedAmount, amountIntervalSlugValue, intervalSlugValue),
        description: (r.description as string) || null,
        is_active: Boolean(r.is_active),
        valid_from: (r.valid_from as string) || '',
        type_id: r.type_id as string,
        interval_id: r.interval_id as string,
        amount_interval_id: amountIntervalId,
        client_id: r.client_id as string,
        user_id: r.user_id as string,
        type_label: typeMap[r.type_id as string] ?? '',
        interval_label: intervalMap[r.interval_id as string] ?? '',
        interval_slug: intervalSlugValue,
        amount_interval_label: intervalMap[amountIntervalId] ?? '',
        amount_interval_slug: amountIntervalSlugValue,
        client_name: clientMap[r.client_id as string] ?? '',
        owner_display: isSuperadmin ? (ownerMap[r.user_id as string] ?? 'Unknown') : undefined,
      }
    })

    setPayments(mapped)
    setLoading(false)
  }, [userId, isSuperadmin, options?.clientId, options?.onlyActive])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { payments, loading, error, refetch }
}
