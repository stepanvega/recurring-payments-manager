import { useCallback, useState } from 'react'
import { supabase } from '@/supabaseClient'

export function useProfileSettings(userId: string | null) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const getSetting = useCallback(
    async (key: string): Promise<Record<string, unknown> | null> => {
      if (!userId) return null
      setLoading(true)
      setError(null)

      const { data, error: fetchError } = await supabase
        .from('profile_settings')
        .select('value')
        .eq('user_id', userId)
        .eq('key', key)
        .maybeSingle()

      setLoading(false)

      if (fetchError) {
        setError(fetchError.message)
        return null
      }

      return (data?.value as Record<string, unknown> | undefined) ?? null
    },
    [userId],
  )

  const upsertSetting = useCallback(
    async (key: string, value: Record<string, unknown>): Promise<{ error: string | null }> => {
      if (!userId) return { error: 'Not signed in.' }
      setLoading(true)
      setError(null)

      const { error: upsertError } = await supabase.from('profile_settings').upsert({
        user_id: userId,
        key,
        value,
        updated_at: new Date().toISOString(),
      })

      setLoading(false)

      if (upsertError) {
        setError(upsertError.message)
        return { error: upsertError.message }
      }

      return { error: null }
    },
    [userId],
  )

  return { getSetting, upsertSetting, loading, error }
}
