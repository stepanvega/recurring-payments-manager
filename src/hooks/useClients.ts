import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'

export type ClientRow = {
  id: string
  company_name: string
  user_id: string
  owner_display?: string // email or full_name for superadmin view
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

    if (isSuperadmin) {
      const { data: clientsData, error } = await supabase.from('clients').select('id, company_name, user_id')

      if (error) {
        setError(error.message)
        setClients([])
        setLoading(false)
        return
      }

      const rows = clientsData ?? []
      const userIds = [...new Set(rows.map((r: { user_id: string }) => r.user_id).filter(Boolean))]

      let profileMap: Record<string, string> = {}
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, full_name, email')
          .in('id', userIds)
        for (const p of profilesData ?? []) {
          const disp = (p.email?.trim() || p.full_name?.trim()) ?? 'Unknown'
          profileMap[p.id] = disp
        }
      }

      const mapped = rows.map((row: { id: string; company_name: string; user_id: string }) => ({
        id: row.id,
        company_name: row.company_name ?? '',
        user_id: row.user_id,
        owner_display: profileMap[row.user_id] ?? 'Unknown',
      }))

      setClients(mapped)
    } else {
      const { data, error } = await supabase
        .from('clients')
        .select('id, company_name, user_id')
        .eq('user_id', userId)

      if (error) {
        setError(error.message)
        setClients([])
        setLoading(false)
        return
      }

      const mapped = (data ?? []).map((row: { id: string; company_name: string; user_id: string }) => ({
        id: row.id,
        company_name: row.company_name ?? '',
        user_id: row.user_id,
      }))

      setClients(mapped)
    }

    setLoading(false)
  }, [userId, isSuperadmin])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { clients, loading, error, refetch }
}
