export type IntervalSlug = 'monthly' | 'quartely' | 'annually'

export type BillingStatus = 'planned' | 'invoiced' | 'paid'

export type PeriodKey = 'month' | 'quarter' | 'year'

const INTERVAL_BY_PERIOD: Record<PeriodKey, IntervalSlug> = {
  month: 'monthly',
  quarter: 'quartely',
  year: 'annually',
}

const PERIOD_BY_INTERVAL: Record<IntervalSlug, PeriodKey> = {
  monthly: 'month',
  quartely: 'quarter',
  annually: 'year',
}

export type PaymentForSummary = {
  amount?: number
  billing_amount?: number
  annualized_amount?: number
  billing_item_period_slug?: string
  client_billing_cycle_slug?: string
  client_id?: string
}

function paymentBillingAmount(p: PaymentForSummary): number {
  return Number(p.annualized_amount ?? p.billing_amount ?? p.amount ?? 0)
}

export function sumActivePaymentsByInterval(payments: PaymentForSummary[]): Record<PeriodKey, number> {
  const result: Record<PeriodKey, number> = { month: 0, quarter: 0, year: 0 }
  for (const period of Object.keys(INTERVAL_BY_PERIOD) as PeriodKey[]) {
    const slug = INTERVAL_BY_PERIOD[period]
    for (const p of payments) {
      if (p.billing_item_period_slug !== slug) continue
      result[period] += Number(p.billing_amount ?? p.amount ?? 0)
    }
  }
  return result
}

export function sumActivePaymentsTotal(payments: PaymentForSummary[]): number {
  return payments.reduce((sum, p) => sum + paymentBillingAmount(p), 0)
}

export function countActivePaymentClients(payments: PaymentForSummary[]): number {
  const clientIds = new Set<string>()
  for (const p of payments) {
    if (p.client_id) clientIds.add(p.client_id)
  }
  return clientIds.size
}

export type BillingForSummary = {
  id: string
  status: BillingStatus
  billing_date?: string
  total_amount?: number
}

export type BillingLineItemForSummary = {
  billing_id: string
  billing_item_id: string | null
  amount_at_time: number
}

export function sumBillingsByStatusAndInterval(
  billings: BillingForSummary[],
  items: BillingLineItemForSummary[],
  billingItemIntervalMap: Record<string, string>,
  status: BillingStatus,
): Record<PeriodKey, number> {
  const result: Record<PeriodKey, number> = { month: 0, quarter: 0, year: 0 }
  const itemsByBilling: Record<string, BillingLineItemForSummary[]> = {}
  for (const item of items) {
    if (!itemsByBilling[item.billing_id]) itemsByBilling[item.billing_id] = []
    itemsByBilling[item.billing_id].push(item)
  }

  for (const billing of billings) {
    if (billing.status !== status) continue
    const billingItems = itemsByBilling[billing.id] ?? []
    for (const item of billingItems) {
      if (!item.billing_item_id) continue
      const slug = billingItemIntervalMap[item.billing_item_id] as IntervalSlug | undefined
      if (!slug) continue
      const period = PERIOD_BY_INTERVAL[slug]
      if (!period) continue
      result[period] += Number(item.amount_at_time ?? 0)
    }
  }
  return result
}

export function sumBillingsTotalByStatus(
  billings: BillingForSummary[],
  status: BillingStatus,
  options?: { calendarYear?: number },
): number {
  let total = 0
  for (const billing of billings) {
    if (billing.status !== status) continue
    if (options?.calendarYear !== undefined) {
      const year = billing.billing_date ? new Date(billing.billing_date.slice(0, 10)).getFullYear() : null
      if (year !== options.calendarYear) continue
    }
    total += Number(billing.total_amount ?? 0)
  }
  return total
}
