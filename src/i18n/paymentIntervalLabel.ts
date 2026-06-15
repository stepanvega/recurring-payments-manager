import type { TFunction } from 'i18next'

/** Maps DB slugs to i18n keys (aligned with canonicalIntervalSlug in paymentAmount). */
export function intervalSlugToI18nKey(slug: string | undefined | null): string {
  const s = (slug ?? '').trim().toLowerCase()
  if (s === 'weekly') return 'monthly'
  if (s === 'quarterly' || s === 'quartely' || s === 'quarter') return 'quartely'
  if (s === 'yearly' || s === 'annual' || s === 'annually') return 'annually'
  if (s === 'month' || s === 'monthly') return 'monthly'
  return s || 'monthly'
}

export function translatePaymentIntervalLabel(
  slug: string | undefined | null,
  fallbackLabel: string,
  t: TFunction,
): string {
  const i18nKey = `paymentInterval.${intervalSlugToI18nKey(slug)}`
  const out = t(i18nKey)
  if (out === i18nKey) {
    const fb = fallbackLabel.trim()
    return fb || '—'
  }
  return out
}
