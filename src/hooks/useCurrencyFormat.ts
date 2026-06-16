import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { localeForIntl } from '@/i18n/locale'
import { useUserPreferences } from '@/state/preferences/UserPreferencesContext'

export function useCurrencyFormat() {
  const { i18n } = useTranslation()
  const { currencyCode } = useUserPreferences()
  const locale = localeForIntl(i18n.language)

  const formatter = useMemo(
    () => new Intl.NumberFormat(locale, { style: 'currency', currency: currencyCode }),
    [locale, currencyCode],
  )

  return {
    currencyCode,
    formatCurrency: (amount: number) => formatter.format(amount),
  }
}
