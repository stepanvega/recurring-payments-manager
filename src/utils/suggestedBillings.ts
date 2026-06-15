import type { BillingItemRow } from '@/hooks/useBillingItems'
import type { ClientRow } from '@/hooks/useClients'
import { canonicalIntervalSlug, type CanonicalIntervalSlug } from '@/utils/paymentAmount'
import { isItemDueOnBillingDate, type BilledRecord } from '@/utils/billingSchedule'

export type SuggestedBillingGroup = {
  clientId: string
  clientName: string
  clientCycleSlug: string
  billingDate: string
  items: BillingItemRow[]
}

const QUARTERLY_BILLING_MONTHS = new Set([1, 4, 7, 10])

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function firstOfCurrentMonth(todayIso: string): string {
  const [y, m] = todayIso.slice(0, 10).split('-').map(Number)
  return `${y}-${pad2(m)}-01`
}

export function isSuggestedBillingWindow(
  cycleSlug: string | null | undefined,
  todayIso: string,
): boolean {
  const slug = canonicalIntervalSlug(cycleSlug) as CanonicalIntervalSlug
  if (slug === 'quartely') {
    const month = Number(todayIso.slice(5, 7))
    return QUARTERLY_BILLING_MONTHS.has(month)
  }
  return true
}

export function buildSuggestedBillingGroups(
  clients: ClientRow[],
  billingItems: BillingItemRow[],
  billedRecords: BilledRecord[],
  todayIso = new Date().toISOString().slice(0, 10),
  clientFilterId: string | 'all' = 'all',
): SuggestedBillingGroup[] {
  const billingDate = firstOfCurrentMonth(todayIso)
  const groups: SuggestedBillingGroup[] = []

  for (const client of clients) {
    if (clientFilterId !== 'all' && client.id !== clientFilterId) continue

    const clientCycleSlug = client.client_billing_cycle_slug ?? 'monthly'
    if (!isSuggestedBillingWindow(clientCycleSlug, todayIso)) continue

    const dueItems = billingItems.filter(
      (item) =>
        item.client_id === client.id &&
        item.is_active &&
        isItemDueOnBillingDate(
          billingDate,
          item.valid_from,
          item.valid_to,
          item.billing_item_period_slug,
          clientCycleSlug,
          item.id,
          billedRecords,
        ),
    )

    if (dueItems.length === 0) continue

    groups.push({
      clientId: client.id,
      clientName: client.company_name,
      clientCycleSlug,
      billingDate,
      items: dueItems,
    })
  }

  return groups.sort((a, b) => a.clientName.localeCompare(b.clientName))
}
