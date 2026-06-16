import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/state/auth/AuthContext'
import { supabase } from '@/supabaseClient'
import { isSupportedCurrencyCode } from '@/utils/currencyOptions'
import {
  BILLING_CURRENCY_SETTING_KEY,
  DEFAULT_CURRENCY_CODE,
  parseCurrencySettingValue,
} from '@/settings/profileSettingKeys'

type UserPreferencesContextValue = {
  currencyCode: string
  loading: boolean
  refreshPreferences: () => Promise<void>
  updateCurrencyCode: (code: string) => Promise<{ error: string | null }>
}

const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(null)

export function UserPreferencesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [currencyCode, setCurrencyCode] = useState(DEFAULT_CURRENCY_CODE)
  const [loading, setLoading] = useState(true)

  const refreshPreferences = useCallback(async () => {
    if (!user?.id) {
      setCurrencyCode(DEFAULT_CURRENCY_CODE)
      setLoading(false)
      return
    }

    setLoading(true)

    const { data, error } = await supabase
      .from('profile_settings')
      .select('value')
      .eq('user_id', user.id)
      .eq('key', BILLING_CURRENCY_SETTING_KEY)
      .maybeSingle()

    if (error) {
      setCurrencyCode(DEFAULT_CURRENCY_CODE)
      setLoading(false)
      return
    }

    const parsed = parseCurrencySettingValue(data?.value)
    setCurrencyCode(parsed && isSupportedCurrencyCode(parsed) ? parsed.toUpperCase() : DEFAULT_CURRENCY_CODE)
    setLoading(false)
  }, [user?.id])

  useEffect(() => {
    void refreshPreferences()
  }, [refreshPreferences])

  const updateCurrencyCode = useCallback(
    async (code: string): Promise<{ error: string | null }> => {
      if (!user?.id) return { error: 'Not signed in.' }

      const normalized = code.trim().toUpperCase()
      if (!normalized || !isSupportedCurrencyCode(normalized)) {
        return { error: 'Invalid currency code.' }
      }

      const { error } = await supabase.from('profile_settings').upsert({
        user_id: user.id,
        key: BILLING_CURRENCY_SETTING_KEY,
        value: normalized,
        updated_at: new Date().toISOString(),
      })

      if (error) return { error: error.message }

      setCurrencyCode(normalized)
      return { error: null }
    },
    [user?.id],
  )

  const value = useMemo(
    () => ({
      currencyCode,
      loading,
      refreshPreferences,
      updateCurrencyCode,
    }),
    [currencyCode, loading, refreshPreferences, updateCurrencyCode],
  )

  return <UserPreferencesContext.Provider value={value}>{children}</UserPreferencesContext.Provider>
}

export function useUserPreferences() {
  const ctx = useContext(UserPreferencesContext)
  if (!ctx) throw new Error('useUserPreferences must be used within UserPreferencesProvider')
  return ctx
}
