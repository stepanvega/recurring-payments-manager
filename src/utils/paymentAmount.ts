import { intervalSlugToI18nKey } from '@/i18n/paymentIntervalLabel'

export type CanonicalIntervalSlug = 'monthly' | 'quartely' | 'annually'

const MONTHS_PER_INTERVAL: Record<CanonicalIntervalSlug, number> = {
  monthly: 1,
  quartely: 3,
  annually: 12,
}

export function canonicalIntervalSlug(raw: string | undefined | null): CanonicalIntervalSlug {
  const key = intervalSlugToI18nKey(raw)
  if (key === 'monthly' || key === 'quartely' || key === 'annually') return key
  return 'monthly'
}

export function billingAmountMultiplier(
  amountIntervalSlug: string | undefined | null,
  clientBillingCycleSlug: string | undefined | null,
): number {
  const amountMonths = MONTHS_PER_INTERVAL[canonicalIntervalSlug(amountIntervalSlug)]
  const billingMonths = MONTHS_PER_INTERVAL[canonicalIntervalSlug(clientBillingCycleSlug)]
  return billingMonths / amountMonths
}

export function computeBillingAmount(
  amount: number,
  amountIntervalSlug: string | undefined | null,
  clientBillingCycleSlug: string | undefined | null,
): number {
  const multiplier = billingAmountMultiplier(amountIntervalSlug, clientBillingCycleSlug)
  return Math.round(Number(amount ?? 0) * multiplier * 100) / 100
}

export function billingLineBreakdown(
  amount: number,
  amountIntervalSlug: string | undefined | null,
  clientBillingCycleSlug: string | undefined | null,
): { unitAmount: number; count: number; total: number } {
  const multiplier = billingAmountMultiplier(amountIntervalSlug, clientBillingCycleSlug)
  const count = Math.max(1, Math.round(multiplier))
  const unitAmount = Number(amount ?? 0)
  if (Math.abs(multiplier - count) < 0.001) {
    return { unitAmount, count, total: Math.round(unitAmount * count * 100) / 100 }
  }
  return { unitAmount, count: 1, total: computeBillingAmount(amount, amountIntervalSlug, clientBillingCycleSlug) }
}
