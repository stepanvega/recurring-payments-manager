import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'

export type CatalogOption = {
  id: string
  slug: string
  label: string
}

export function usePaymentIntervals() {
  const [options, setOptions] = useState<CatalogOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)

    const { data, error } = await supabase.from('payment_intervals').select('id,slug,label')

    if (error) {
      setError(error.message)
      setOptions([])
      setLoading(false)
      return
    }

    const mapped = (data ?? [])
      .map((row: { id?: string; slug?: string; label?: string }) => {
        const id = row.id?.trim()
        const slug = row.slug?.trim()
        const label = row.label?.trim()
        if (!id || !slug || !label) return null
        if (slug === 'weekly') return null
        return { id, slug, label }
      })
      .filter((x): x is CatalogOption => x !== null)

    setOptions(mapped)
    setLoading(false)
  }, [])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { options, loading, error, refetch }
}

