import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'

export type BillingRow = {
  id: string
  client_id: string
  user_id: string
  title: string | null
  billing_date: string
  status: 'planned' | 'invoiced' | 'paid'
  created_at: string
  total_amount: number
  client_name: string
  owner_display?: string
}

export type BillingLineItemRow = {
  id: string
  billing_id: string
  billing_item_id: string | null
  amount_at_time: number
  description: string | null
}

export function useBillings(userId: string | null, isSuperadmin: boolean) {
  const [billings, setBillings] = useState<BillingRow[]>([])
  const [billingItems, setBillingItems] = useState<BillingLineItemRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    if (!userId) {
      setBillings([])
      setBillingItems([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    let query = supabase
      .from('billings')
      .select('id, client_id, user_id, title, billing_date, status, created_at')
      .order('billing_date', { ascending: true })
    if (!isSuperadmin) query = query.eq('user_id', userId)

    const { data: billingRows, error: billingsError } = await query
    if (billingsError) {
      setError(billingsError.message)
      setBillings([])
      setBillingItems([])
      setLoading(false)
      return
    }

    const rows = billingRows ?? []
    if (rows.length === 0) {
      setBillings([])
      setBillingItems([])
      setLoading(false)
      return
    }

    const billingIds = rows.map((r) => r.id)
    const clientIds = [...new Set(rows.map((r) => r.client_id).filter(Boolean))]
    const ownerIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))]

    const [itemsRes, clientsRes, profilesRes] = await Promise.all([
      supabase
        .from('billing_line_items')
        .select('id, billing_id, billing_item_id, amount_at_time, description')
        .in('billing_id', billingIds),
      clientIds.length ? supabase.from('clients').select('id, company_name').in('id', clientIds) : { data: [] },
      isSuperadmin && ownerIds.length
        ? supabase.from('profiles').select('id, email, full_name').in('id', ownerIds)
        : { data: [] },
    ])

    const itemRows: BillingLineItemRow[] = ((itemsRes.data ?? []) as {
      id: string
      billing_id: string
      billing_item_id: string | null
      amount_at_time: number
      description: string | null
    }[]).map((item) => ({
      id: item.id,
      billing_id: item.billing_id,
      billing_item_id: item.billing_item_id,
      amount_at_time: Number(item.amount_at_time ?? 0),
      description: item.description,
    }))

    const totalByBilling: Record<string, number> = {}
    for (const item of itemRows) {
      totalByBilling[item.billing_id] = (totalByBilling[item.billing_id] ?? 0) + item.amount_at_time
    }

    const clientMap: Record<string, string> = {}
    for (const c of (clientsRes.data ?? []) as { id: string; company_name: string }[]) {
      clientMap[c.id] = c.company_name ?? 'Unknown'
    }

    const ownerMap: Record<string, string> = {}
    for (const p of (profilesRes.data ?? []) as { id: string; email: string | null; full_name: string | null }[]) {
      ownerMap[p.id] = p.email?.trim() || p.full_name?.trim() || 'Unknown'
    }

    const mapped: BillingRow[] = rows.map((r) => ({
      id: r.id,
      client_id: r.client_id,
      user_id: r.user_id,
      title: (r as { title?: string | null }).title ?? null,
      billing_date: (r as { billing_date: string }).billing_date,
      status: r.status as BillingRow['status'],
      created_at: r.created_at,
      total_amount: totalByBilling[r.id] ?? 0,
      client_name: clientMap[r.client_id] ?? 'Unknown',
      owner_display: isSuperadmin ? (ownerMap[r.user_id] ?? 'Unknown') : undefined,
    }))

    setBillings(mapped)
    setBillingItems(itemRows)
    setLoading(false)
  }, [isSuperadmin, userId])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { billings, billingItems, loading, error, refetch }
}
