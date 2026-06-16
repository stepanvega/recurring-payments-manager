import { localeForIntl } from '@/i18n/locale'

export type CurrencyOption = {
  value: string
  label: string
}

export function buildCurrencyOptions(localeLang: string): CurrencyOption[] {
  const locale = localeForIntl(localeLang)
  const codes = Intl.supportedValuesOf('currency')
  const displayNames = new Intl.DisplayNames(locale, { type: 'currency' })

  return codes
    .map((code) => ({
      value: code,
      label: `${code} - ${displayNames.of(code) ?? code}`,
    }))
    .sort((a, b) => a.value.localeCompare(b.value))
}

export function isSupportedCurrencyCode(code: string): boolean {
  return Intl.supportedValuesOf('currency').includes(code.toUpperCase())
}
