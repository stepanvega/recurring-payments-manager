import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'

export type PaymentRow = {
  id: string
  amount: number
  description: string | null
  is_active: boolean
  valid_from: string
  type_id: string
  interval_id: string
  client_id: string
  user_id: string
  type_label?: string
  interval_label?: string
  interval_slug?: string
  client_name?: string
  owner_display?: string
  billing_count: number
  total_billed_amount: number
  next_recommended_date: string | null
  requires_invoicing: boolean
  suggested_period_label: string | null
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
      .select('id, amount, description, is_active, valid_from, type_id, interval_id, client_id, user_id')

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
    const intervalIds = [...new Set(rows.map((r: { interval_id: string }) => r.interval_id).filter(Boolean))]
    const clientIds = [...new Set(rows.map((r: { client_id: string }) => r.client_id).filter(Boolean))]
    const userIds = [...new Set(rows.map((r: { user_id: string }) => r.user_id).filter(Boolean))]
    const paymentIds = rows.map((r: { id: string }) => r.id)

    const [typesRes, intervalsRes, clientsRes, profilesRes, billingItemsRes] = await Promise.all([
      typeIds.length ? supabase.from('payment_types').select('id, label').in('id', typeIds) : { data: [] },
      intervalIds.length ? supabase.from('payment_intervals').select('id, label, slug').in('id', intervalIds) : { data: [] },
      clientIds.length ? supabase.from('clients').select('id, company_name').in('id', clientIds) : { data: [] },
      isSuperadmin && userIds.length
        ? supabase.from('profiles').select('id, full_name, email').in('id', userIds)
        : { data: [] },
      paymentIds.length
        ? supabase.from('billing_items').select('payment_id, amount_at_time, billing_id').in('payment_id', paymentIds)
        : { data: [] },
    ])
    const billingIds = [
      ...new Set(
        ((billingItemsRes.data ?? []) as { billing_id?: string | null }[])
          .map((x) => x.billing_id ?? null)
          .filter((x): x is string => Boolean(x)),
      ),
    ]
    const billingsRes = billingIds.length
      ? await supabase.from('billings').select('id, billing_date').in('id', billingIds)
      : { data: [] as { id: string; billing_date: string }[] }

    const typeMap: Record<string, string> = {}
    for (const t of (typesRes.data ?? []) as { id: string; label: string }[]) {
      typeMap[t.id] = t.label ?? ''
    }
    const intervalMap: Record<string, string> = {}
    const intervalSlugMap: Record<string, string> = {}
    /** Maps DB slugs (e.g. quarterly) to canonical keys used in the app (e.g. quartely). */
    const canonicalIntervalSlug = (raw: string | undefined | null): string => {
      const s = (raw ?? 'monthly').trim().toLowerCase()
      if (s === 'weekly') return 'monthly'
      if (s === 'quarterly' || s === 'quartely' || s === 'quarter') return 'quartely'
      if (s === 'yearly' || s === 'annual' || s === 'annually') return 'annually'
      if (s === 'month' || s === 'monthly') return 'monthly'
      return s || 'monthly'
    }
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
    const billedCountMap: Record<string, number> = {}
    const billedTotalMap: Record<string, number> = {}
    const billingDateMap: Record<string, string> = {}
    for (const b of (billingsRes.data ?? []) as { id: string; billing_date: string }[]) {
      billingDateMap[b.id] = b.billing_date
    }
    const billingDatesByPayment: Record<string, string[]> = {}
    for (const item of (billingItemsRes.data ?? []) as { payment_id: string; amount_at_time: number; billing_id?: string | null }[]) {
      const paymentId = item.payment_id
      billedCountMap[paymentId] = (billedCountMap[paymentId] ?? 0) + 1
      billedTotalMap[paymentId] = (billedTotalMap[paymentId] ?? 0) + Number(item.amount_at_time ?? 0)
      const billingDate = item.billing_id ? billingDateMap[item.billing_id] : undefined
      if (billingDate) {
        if (!billingDatesByPayment[paymentId]) billingDatesByPayment[paymentId] = []
        billingDatesByPayment[paymentId].push(billingDate)
      }
    }

    const normalizedSlug = (slug: string) => canonicalIntervalSlug(slug)
    const toIsoLocal = (date: Date) => {
      const y = date.getFullYear()
      const m = String(date.getMonth() + 1).padStart(2, '0')
      const d = String(date.getDate()).padStart(2, '0')
      return `${y}-${m}-${d}`
    }
    const addPeriod = (date: Date, slug: string, steps = 1) => {
      const s = normalizedSlug(slug)
      const d = new Date(date)
      if (s === 'monthly') d.setMonth(d.getMonth() + steps)
      else if (s === 'quartely') d.setMonth(d.getMonth() + 3 * steps)
      else if (s === 'annually') d.setFullYear(d.getFullYear() + steps)
      else d.setFullYear(d.getFullYear() + steps)
      return d
    }
    /** For annual interval: period boundaries from valid_from anniversary. */
    const startOfPeriod = (date: Date, slug: string, validFrom?: Date) => {
      const s = normalizedSlug(slug)
      const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
      if (s === 'monthly') return new Date(d.getFullYear(), d.getMonth(), 1)
      if (s === 'quartely') return new Date(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3, 1)
      if (s === 'annually' && validFrom) {
        const vf = new Date(validFrom.getFullYear(), validFrom.getMonth(), validFrom.getDate())
        let y = vf.getFullYear()
        let start = new Date(y, vf.getMonth(), vf.getDate())
        while (start <= d) {
          y += 1
          start = new Date(y, vf.getMonth(), vf.getDate())
        }
        return new Date(y - 1, vf.getMonth(), vf.getDate())
      }
      if (s === 'annually') return new Date(d.getFullYear(), 0, 1)
      return new Date(d.getFullYear(), d.getMonth(), 1)
    }
    const firstCycleStartAfterValidFrom = (validFrom: Date, slug: string) => {
      const s = normalizedSlug(slug)
      const vf = new Date(validFrom.getFullYear(), validFrom.getMonth(), validFrom.getDate())
      if (s === 'monthly') return new Date(vf.getFullYear(), vf.getMonth() + 1, 1)
      if (s === 'annually') return new Date(vf.getFullYear() + 1, vf.getMonth(), vf.getDate())
      if (s === 'quartely') {
        const currentQuarterStartMonth = Math.floor(vf.getMonth() / 3) * 3
        const nextQuarterStartMonth = currentQuarterStartMonth + 3
        if (nextQuarterStartMonth <= 11) return new Date(vf.getFullYear(), nextQuarterStartMonth, 1)
        return new Date(vf.getFullYear() + 1, 0, 1)
      }
      return new Date(vf.getFullYear(), vf.getMonth() + 1, 1)
    }
    /** Period key; annual uses valid_from-based anniversary logic. */
    const periodKey = (date: Date, slug: string, validFrom?: Date) => {
      const s = normalizedSlug(slug)
      if (s === 'annually') return `A-${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
      if (s === 'quartely') return `Q-${date.getFullYear()}-${Math.floor(date.getMonth() / 3) + 1}`
      return `M-${date.getFullYear()}-${date.getMonth() + 1}`
    }
    const periodLabel = (date: Date, slug: string) => {
      const s = normalizedSlug(slug)
      if (s === 'quartely') return `Q${Math.floor(date.getMonth() / 3) + 1} ${date.getFullYear()}`
      if (s === 'annually')
        return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
      return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(date)
    }
    const startOfCurrentQuarter = () => {
      const t = new Date()
      const qStartMonth = Math.floor(t.getMonth() / 3) * 3
      return new Date(t.getFullYear(), qStartMonth, 1)
    }
    const endOfCurrentQuarter = () => {
      const s = startOfCurrentQuarter()
      return new Date(s.getFullYear(), s.getMonth() + 3, 0)
    }

    const mapped = rows.map((r: Record<string, unknown>) => ({
      id: r.id as string,
      amount: Number(r.amount) ?? 0,
      description: (r.description as string) || null,
      is_active: Boolean(r.is_active),
      valid_from: (r.valid_from as string) || '',
      type_id: r.type_id as string,
      interval_id: r.interval_id as string,
      client_id: r.client_id as string,
      user_id: r.user_id as string,
      type_label: typeMap[r.type_id as string] ?? '',
      interval_label: intervalMap[r.interval_id as string] ?? '',
      interval_slug: intervalSlugMap[r.interval_id as string] ?? 'monthly',
      client_name: clientMap[r.client_id as string] ?? '',
      owner_display: isSuperadmin ? (ownerMap[r.user_id as string] ?? 'Unknown') : undefined,
      billing_count: billedCountMap[r.id as string] ?? 0,
      total_billed_amount: billedTotalMap[r.id as string] ?? 0,
      ...(() => {
        const paymentId = r.id as string
        const validFromRaw = (r.valid_from as string) || ''
        if (!Boolean(r.is_active)) {
          return {
            next_recommended_date: null,
            requires_invoicing: false,
          }
        }
        if (!validFromRaw) {
          return {
            next_recommended_date: null,
            requires_invoicing: false,
          }
        }
        const validFrom = new Date(`${validFromRaw}T00:00:00`)
        const today = new Date()
        const intervalSlugValue = intervalSlugMap[r.interval_id as string] ?? 'monthly'
        const billingDates = billingDatesByPayment[paymentId] ?? []
        const expectedStart = firstCycleStartAfterValidFrom(validFrom, intervalSlugValue)
        const currentPeriodStart = startOfPeriod(today, intervalSlugValue, validFrom)
        const expectedStarts: Date[] = []
        let ptr = new Date(expectedStart)
        let guard = 0
        while (guard < 600 && ptr <= currentPeriodStart) {
          expectedStarts.push(new Date(ptr))
          ptr = addPeriod(ptr, intervalSlugValue, 1)
          guard += 1
        }
        const billedPeriodKeys = new Set(
          billingDates.map((iso) =>
            periodKey(startOfPeriod(new Date(`${iso}T00:00:00`), intervalSlugValue, validFrom), intervalSlugValue),
          ),
        )
        const missingStarts = expectedStarts.filter((d) => !billedPeriodKeys.has(periodKey(d, intervalSlugValue)))
        const firstMissing = missingStarts[0] ?? null
        const firstMissingIso = firstMissing ? toIsoLocal(firstMissing) : null
        const inPast = firstMissing ? firstMissing < new Date(today.getFullYear(), today.getMonth(), today.getDate()) : false
        const isDueInCurrentPeriod = (date: Date) => {
          const s = normalizedSlug(intervalSlugValue)
          if (s === 'monthly') {
            return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth()
          }
          if (s === 'quartely') {
            return date >= startOfCurrentQuarter() && date <= endOfCurrentQuarter()
          }
          if (s === 'annually') {
            return date.getFullYear() === today.getFullYear()
          }
          return false
        }

        if (missingStarts.length === 0) {
          const nextCycle = addPeriod(currentPeriodStart, intervalSlugValue, 1)
          const nextIso = toIsoLocal(nextCycle)
          const due = isDueInCurrentPeriod(nextCycle)
          return {
            next_recommended_date: nextIso,
            requires_invoicing: due,
            suggested_period_label: due ? periodLabel(nextCycle, intervalSlugValue) : null,
          }
        }
        if (firstMissing) {
          const due = inPast || isDueInCurrentPeriod(firstMissing)
          return {
            next_recommended_date: firstMissingIso,
            requires_invoicing: due,
            suggested_period_label: due ? periodLabel(firstMissing, intervalSlugValue) : null,
          }
        }
        return {
          next_recommended_date: firstMissingIso,
          requires_invoicing: false,
          suggested_period_label: firstMissing ? periodLabel(firstMissing, intervalSlugValue) : null,
        }
      })(),
    }))

    setPayments(mapped)
    setLoading(false)
  }, [userId, isSuperadmin, options?.clientId, options?.onlyActive])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { payments, loading, error, refetch }
}
