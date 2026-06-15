import { useCallback, useEffect, useState } from 'react'
import { compareIntervalSlugs } from '@/i18n/paymentIntervalLabel'
import { supabase } from '@/supabaseClient'

export type IntervalCatalogOption = {
  id: string
  slug: string
  label: string
}

function mapIntervalRows(data: { id?: string; slug?: string; label?: string }[] | null) {
  return (data ?? [])
    .map((row) => {
      const id = row.id?.trim()
      const slug = row.slug?.trim()
      const label = row.label?.trim()
      if (!id || !slug || !label) return null
      if (slug === 'weekly') return null
      return { id, slug, label }
    })
    .filter((x): x is IntervalCatalogOption => x !== null)
    .sort((a, b) => compareIntervalSlugs(a.slug, b.slug) || a.label.localeCompare(b.label))
}

export function useClientBillingCycles() {
  const [options, setOptions] = useState<IntervalCatalogOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)

    const { data, error } = await supabase.from('client_billing_cycles').select('id,slug,label')

    if (error) {
      setError(error.message)
      setOptions([])
      setLoading(false)
      return
    }

    setOptions(mapIntervalRows(data))
    setLoading(false)
  }, [])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { options, loading, error, refetch }
}

export function useAmountIntervals() {
  const [options, setOptions] = useState<IntervalCatalogOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)

    const { data, error } = await supabase.from('amount_intervals').select('id,slug,label')

    if (error) {
      setError(error.message)
      setOptions([])
      setLoading(false)
      return
    }

    setOptions(mapIntervalRows(data))
    setLoading(false)
  }, [])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { options, loading, error, refetch }
}
