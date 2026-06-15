import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/supabaseClient'

export type CatalogOption = {
  id: string
  slug: string
  label: string
  sort_order: number
}

export function useBillingItemTypes() {
  const [options, setOptions] = useState<CatalogOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)

    const { data, error } = await supabase
      .from('billing_item_types')
      .select('id,slug,label,sort_order')
      .order('sort_order', { ascending: true, nullsFirst: false })
      .order('label', { ascending: true })

    if (error) {
      setError(error.message)
      setOptions([])
      setLoading(false)
      return
    }

    const mapped = (data ?? [])
      .map((row: { id?: string; slug?: string; label?: string; sort_order?: number | null }) => {
        const id = row.id?.trim()
        const slug = row.slug?.trim()
        const label = row.label?.trim()
        if (!id || !slug || !label) return null
        const sort_order = typeof row.sort_order === 'number' && Number.isFinite(row.sort_order) ? row.sort_order : 0
        return { id, slug, label, sort_order }
      })
      .filter((x): x is CatalogOption => x !== null)
      .sort((a, b) => {
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order
        return a.label.localeCompare(b.label, 'en')
      })

    setOptions(mapped)
    setLoading(false)
  }, [])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { options, loading, error, refetch }
}
