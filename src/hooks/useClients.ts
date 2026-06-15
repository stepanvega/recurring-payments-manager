import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'
import { canonicalIntervalSlug } from '@/utils/paymentAmount'

export type ClientRow = {
  id: string
  company_name: string
  user_id: string
  client_billing_cycle: string
  client_billing_cycle_slug?: string
  client_billing_cycle_label?: string
  owner_display?: string
}

export function useClients(userId: string | null, isSuperadmin: boolean) {
  const [clients, setClients] = useState<ClientRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    if (!userId) {
      setClients([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    const baseQuery = supabase.from('clients').select('id, company_name, user_id, client_billing_cycle')

    const { data: clientsData, error: clientsError } = isSuperadmin
      ? await baseQuery
      : await baseQuery.eq('user_id', userId)

    if (clientsError) {
      setError(clientsError.message)
      setClients([])
      setLoading(false)
      return
    }

    const rows = clientsData ?? []
    const cycleIds = [...new Set(rows.map((r) => r.client_billing_cycle).filter(Boolean))]

    const [intervalsRes, profilesRes] = await Promise.all([
      cycleIds.length
        ? supabase.from('client_billing_cycles').select('id, label, slug').in('id', cycleIds)
        : { data: [] },
      isSuperadmin
        ? (() => {
            const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))]
            return userIds.length
              ? supabase.from('profiles').select('id, full_name, email').in('id', userIds)
              : { data: [] }
          })()
        : { data: [] },
    ])

    const intervalMap: Record<string, string> = {}
    const intervalSlugMap: Record<string, string> = {}
    for (const i of (intervalsRes.data ?? []) as { id: string; label: string; slug?: string }[]) {
      intervalMap[i.id] = i.label ?? ''
      intervalSlugMap[i.id] = canonicalIntervalSlug(i.slug)
    }

    const profileMap: Record<string, string> = {}
    for (const p of (profilesRes.data ?? []) as { id: string; full_name?: string; email?: string }[]) {
      profileMap[p.id] = (p.email?.trim() || p.full_name?.trim()) ?? 'Unknown'
    }

    const mapped = rows.map((row) => ({
      id: row.id,
      company_name: row.company_name ?? '',
      user_id: row.user_id,
      client_billing_cycle: row.client_billing_cycle,
      client_billing_cycle_label: intervalMap[row.client_billing_cycle] ?? '',
      client_billing_cycle_slug: intervalSlugMap[row.client_billing_cycle] ?? 'monthly',
      owner_display: isSuperadmin ? (profileMap[row.user_id] ?? 'Unknown') : undefined,
    }))

    setClients(mapped)
    setLoading(false)
  }, [userId, isSuperadmin])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { clients, loading, error, refetch }
}

export function clientBillingCycleSlugMap(clients: ClientRow[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const client of clients) {
    if (client.client_billing_cycle_slug) map[client.id] = client.client_billing_cycle_slug
  }
  return map
}
