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

/** Canonical display order for interval segment toggles. */
export const INTERVAL_DISPLAY_ORDER = ['monthly', 'quartely', 'annually'] as const

export function compareIntervalSlugs(a: string | undefined | null, b: string | undefined | null): number {
  const keyA = intervalSlugToI18nKey(a)
  const keyB = intervalSlugToI18nKey(b)
  const indexA = INTERVAL_DISPLAY_ORDER.indexOf(keyA as (typeof INTERVAL_DISPLAY_ORDER)[number])
  const indexB = INTERVAL_DISPLAY_ORDER.indexOf(keyB as (typeof INTERVAL_DISPLAY_ORDER)[number])
  const rankA = indexA >= 0 ? indexA : INTERVAL_DISPLAY_ORDER.length
  const rankB = indexB >= 0 ? indexB : INTERVAL_DISPLAY_ORDER.length
  return rankA - rankB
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
