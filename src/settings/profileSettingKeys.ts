export const DEFAULT_CURRENCY_CODE = 'CZK'

export const BILLING_CURRENCY_SETTING_KEY = 'billing.currency'

export function parseCurrencySettingValue(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim().toUpperCase()
  if (value && typeof value === 'object' && 'code' in value && typeof (value as { code: unknown }).code === 'string') {
    return (value as { code: string }).code.trim().toUpperCase()
  }
  return null
}
