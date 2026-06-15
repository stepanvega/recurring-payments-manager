import { canonicalIntervalSlug, type CanonicalIntervalSlug } from '@/utils/paymentAmount'

const MONTHS_PER_INTERVAL: Record<CanonicalIntervalSlug, number> = {
  monthly: 1,
  quartely: 3,
  annually: 12,
}

export type BilledRecord = {
  billing_item_id: string
  billing_date: string
  client_billing_cycle_slug?: string
  covered_period_start?: string | null
}

export type PeriodSlot = {
  key: string
  label: string
  start: string
  end: string
  active: boolean
  billed: boolean
}

export type ExpandedBillingLine = {
  coveredPeriodStart: string
  amount: number
  labelSuffix: string
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function isoDate(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`
}

function lastDayOfMonth(y: number, m: number): number {
  return new Date(y, m, 0).getDate()
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

function compareIso(a: string, b: string): number {
  return a.slice(0, 10).localeCompare(b.slice(0, 10))
}

function buildMonthSlotsForYear(year: number, validFrom: string): PeriodSlot[] {
  const slots: PeriodSlot[] = []
  for (let m = 1; m <= 12; m++) {
    const start = isoDate(year, m, 1)
    const end = isoDate(year, m, lastDayOfMonth(year, m))
    const active = compareIso(validFrom, end) <= 0
    slots.push({
      key: `${year}-${pad2(m)}`,
      label: pad2(m),
      start,
      end,
      active,
      billed: false,
    })
  }
  return slots
}

function buildQuarterSlotsForYear(year: number, validFrom: string): PeriodSlot[] {
  const quarters = [
    { q: 1, startM: 1, endM: 3 },
    { q: 2, startM: 4, endM: 6 },
    { q: 3, startM: 7, endM: 9 },
    { q: 4, startM: 10, endM: 12 },
  ]
  return quarters.map(({ q, startM, endM }) => {
    const start = isoDate(year, startM, 1)
    const end = isoDate(year, endM, lastDayOfMonth(year, endM))
    const active = compareIso(validFrom, end) <= 0
    return {
      key: `${year}-Q${q}`,
      label: `Q${q}`,
      start,
      end,
      active,
      billed: false,
    }
  })
}

function buildAnnualSlotForYear(year: number, validFrom: string): PeriodSlot[] {
  const start = isoDate(year, 1, 1)
  const end = isoDate(year, 12, 31)
  const active = compareIso(validFrom, end) <= 0
  return [
    {
      key: `${year}`,
      label: String(year),
      start,
      end,
      active,
      billed: false,
    },
  ]
}

function buildSlotsForYear(year: number, periodSlug: CanonicalIntervalSlug, validFrom: string): PeriodSlot[] {
  if (periodSlug === 'monthly') return buildMonthSlotsForYear(year, validFrom)
  if (periodSlug === 'quartely') return buildQuarterSlotsForYear(year, validFrom)
  return buildAnnualSlotForYear(year, validFrom)
}

/** Last completed period before billing_date (billing in Feb covers January). */
function billedPeriodForBillingDate(
  billingDate: string,
  periodSlug: CanonicalIntervalSlug,
  validFrom: string,
): PeriodSlot | null {
  const year = parseIsoDate(billingDate).getFullYear()
  const candidates = [
    ...buildSlotsForYear(year - 1, periodSlug, validFrom),
    ...buildSlotsForYear(year, periodSlug, validFrom),
  ]
  const eligible = candidates.filter(
    (s) => compareIso(s.end, billingDate) < 0 && compareIso(validFrom, s.end) <= 0,
  )
  if (eligible.length === 0) return null
  return eligible.sort((a, b) => compareIso(b.end, a.end))[0]
}

export function clientBillingPeriodForBillingDate(
  billingDate: string,
  clientCycleSlug: string | null | undefined,
  validFrom: string,
): PeriodSlot | null {
  return billedPeriodForBillingDate(billingDate, canonicalIntervalSlug(clientCycleSlug), validFrom)
}

function itemSlotsInRange(
  windowStart: string,
  windowEnd: string,
  itemPeriodSlug: CanonicalIntervalSlug,
  validFrom: string,
): PeriodSlot[] {
  const startYear = parseIsoDate(windowStart).getFullYear()
  const endYear = parseIsoDate(windowEnd).getFullYear()
  const all: PeriodSlot[] = []
  for (let y = startYear; y <= endYear; y++) {
    all.push(...buildSlotsForYear(y, itemPeriodSlug, validFrom))
  }
  return all.filter(
    (s) =>
      s.active &&
      compareIso(s.start, windowEnd) <= 0 &&
      compareIso(s.end, windowStart) >= 0,
  )
}

function formatSlotLabelSuffix(slot: PeriodSlot, itemPeriodSlug: CanonicalIntervalSlug): string {
  if (itemPeriodSlug === 'monthly') {
    const [y, m] = slot.start.split('-')
    return `${m}/${y}`
  }
  if (itemPeriodSlug === 'quartely') return slot.label + ' ' + slot.start.slice(0, 4)
  return slot.label
}

export function labelSuffixForCoveredStart(
  coveredPeriodStart: string,
  itemPeriodSlug: string | null | undefined,
): string {
  const itemSlug = canonicalIntervalSlug(itemPeriodSlug)
  const start = coveredPeriodStart.slice(0, 10)
  const year = parseIsoDate(start).getFullYear()
  const slot = buildSlotsForYear(year, itemSlug, '1900-01-01').find((s) => s.start === start)
  if (!slot) return start
  return formatSlotLabelSuffix(slot, itemSlug)
}

function isSlotBilledByRecord(
  slot: PeriodSlot,
  record: BilledRecord,
  itemPeriodSlug: CanonicalIntervalSlug,
  validFrom: string,
): boolean {
  if (record.covered_period_start) {
    return slot.start === record.covered_period_start.slice(0, 10)
  }

  const clientSlug = canonicalIntervalSlug(record.client_billing_cycle_slug)
  const itemMonths = MONTHS_PER_INTERVAL[itemPeriodSlug]
  const clientMonths = MONTHS_PER_INTERVAL[clientSlug]

  if (clientMonths > itemMonths) {
    const clientWindow = billedPeriodForBillingDate(record.billing_date, clientSlug, validFrom)
    if (!clientWindow) return false
    const covered = itemSlotsInRange(clientWindow.start, clientWindow.end, itemPeriodSlug, validFrom)
    return covered.some((s) => s.key === slot.key)
  }

  const billedPeriod = billedPeriodForBillingDate(record.billing_date, itemPeriodSlug, validFrom)
  return billedPeriod?.key === slot.key
}

export function unbilledItemSlotsInClientWindow(
  billingDate: string,
  validFrom: string,
  itemPeriodSlug: string | null | undefined,
  clientCycleSlug: string | null | undefined,
  billingItemId: string,
  billed: BilledRecord[],
  excludeCoveredStarts: string[] = [],
): PeriodSlot[] {
  if (!validFrom) return []

  const itemSlug = canonicalIntervalSlug(itemPeriodSlug)
  const clientSlug = canonicalIntervalSlug(clientCycleSlug)
  const clientMonths = MONTHS_PER_INTERVAL[clientSlug]
  const itemMonths = MONTHS_PER_INTERVAL[itemSlug]

  const isExcluded = (slot: PeriodSlot) => excludeCoveredStarts.some((s) => s.slice(0, 10) === slot.start)
  const isAlreadyBilled = (slot: PeriodSlot) =>
    billed.some(
      (r) => r.billing_item_id === billingItemId && isSlotBilledByRecord(slot, r, itemSlug, validFrom),
    )

  if (clientMonths <= itemMonths) {
    const target = billedPeriodForBillingDate(billingDate, itemSlug, validFrom)
    if (!target || isExcluded(target) || isAlreadyBilled(target)) return []
    return [target]
  }

  const clientWindow = billedPeriodForBillingDate(billingDate, clientSlug, validFrom)
  if (!clientWindow) return []

  return itemSlotsInRange(clientWindow.start, clientWindow.end, itemSlug, validFrom).filter(
    (slot) => !isExcluded(slot) && !isAlreadyBilled(slot),
  )
}

export function expandLinesForBillingItem(
  amount: number,
  amountIntervalSlug: string | null | undefined,
  itemPeriodSlug: string | null | undefined,
  validFrom: string,
  billingDate: string,
  clientCycleSlug: string | null | undefined,
  billingItemId: string,
  billed: BilledRecord[],
  excludeCoveredStarts: string[] = [],
): ExpandedBillingLine[] {
  const itemSlug = canonicalIntervalSlug(itemPeriodSlug)
  const unitAmount = chargeForItemPeriod(amount, amountIntervalSlug, itemPeriodSlug)
  const slots = unbilledItemSlotsInClientWindow(
    billingDate,
    validFrom,
    itemPeriodSlug,
    clientCycleSlug,
    billingItemId,
    billed,
    excludeCoveredStarts,
  )

  return slots.map((slot) => ({
    coveredPeriodStart: slot.start,
    amount: unitAmount,
    labelSuffix: formatSlotLabelSuffix(slot, itemSlug),
  }))
}

function applyBilledFlags(
  slots: PeriodSlot[],
  billingItemId: string,
  billed: BilledRecord[],
  periodSlug: CanonicalIntervalSlug,
  validFrom: string,
): PeriodSlot[] {
  return slots.map((slot) => {
    if (!slot.active) return slot
    const billedFlag = billed.some(
      (r) => r.billing_item_id === billingItemId && isSlotBilledByRecord(slot, r, periodSlug, validFrom),
    )
    return { ...slot, billed: billedFlag }
  })
}

export function slotsForCalendarYear(
  year: number,
  periodSlug: string | null | undefined,
  validFrom: string,
  billingItemId: string,
  billed: BilledRecord[],
): PeriodSlot[] {
  const slug = canonicalIntervalSlug(periodSlug)
  const slots = buildSlotsForYear(year, slug, validFrom)
  return applyBilledFlags(slots, billingItemId, billed, slug, validFrom)
}

function iterateSlotsFromValidFrom(
  validFrom: string,
  periodSlug: CanonicalIntervalSlug,
  maxYears: number,
): PeriodSlot[] {
  const startYear = parseIsoDate(validFrom).getFullYear()
  const all: PeriodSlot[] = []
  for (let y = startYear; y <= startYear + maxYears; y++) {
    all.push(...buildSlotsForYear(y, periodSlug, validFrom))
  }
  return all.filter((s) => s.active)
}

export function computeNextDue(
  validFrom: string,
  periodSlug: string | null | undefined,
  billingItemId: string,
  billed: BilledRecord[],
  todayIso = new Date().toISOString().slice(0, 10),
): string | null {
  if (!validFrom) return null
  const slug = canonicalIntervalSlug(periodSlug)
  const slots = applyBilledFlags(
    iterateSlotsFromValidFrom(validFrom, slug, 10),
    billingItemId,
    billed,
    slug,
    validFrom,
  )

  for (const slot of slots) {
    if (slot.billed) continue
    if (compareIso(slot.end, todayIso) >= 0) continue
    return slot.start
  }

  for (const slot of slots) {
    if (!slot.billed) return slot.start
  }

  return null
}

export function chargeForItemPeriod(
  amount: number,
  amountIntervalSlug: string | null | undefined,
  billingItemPeriodSlug: string | null | undefined,
): number {
  const amountMonths = MONTHS_PER_INTERVAL[canonicalIntervalSlug(amountIntervalSlug)]
  const periodMonths = MONTHS_PER_INTERVAL[canonicalIntervalSlug(billingItemPeriodSlug)]
  return Math.round(Number(amount ?? 0) * (periodMonths / amountMonths) * 100) / 100
}

export function chargeBreakdown(
  amount: number,
  amountIntervalSlug: string | null | undefined,
  billingItemPeriodSlug: string | null | undefined,
): { unitAmount: number; count: number; total: number } {
  const amountMonths = MONTHS_PER_INTERVAL[canonicalIntervalSlug(amountIntervalSlug)]
  const periodMonths = MONTHS_PER_INTERVAL[canonicalIntervalSlug(billingItemPeriodSlug)]
  const count = Math.max(1, periodMonths / amountMonths)
  const unitAmount = Number(amount ?? 0)
  if (Math.abs(count - Math.round(count)) < 0.001) {
    const rounded = Math.round(count)
    return {
      unitAmount,
      count: rounded,
      total: Math.round(unitAmount * rounded * 100) / 100,
    }
  }
  return { unitAmount, count: 1, total: chargeForItemPeriod(amount, amountIntervalSlug, billingItemPeriodSlug) }
}

export function annualizedItemAmount(
  amount: number,
  amountIntervalSlug: string | null | undefined,
  billingItemPeriodSlug: string | null | undefined,
): number {
  const charge = chargeForItemPeriod(amount, amountIntervalSlug, billingItemPeriodSlug)
  const periodMonths = MONTHS_PER_INTERVAL[canonicalIntervalSlug(billingItemPeriodSlug)]
  return Math.round(charge * (12 / periodMonths) * 100) / 100
}

export function isItemDueOnBillingDate(
  billingDate: string,
  validFrom: string,
  periodSlug: string | null | undefined,
  clientCycleSlug: string | null | undefined,
  billingItemId: string,
  billed: BilledRecord[],
  excludeCoveredStarts: string[] = [],
): boolean {
  return (
    unbilledItemSlotsInClientWindow(
      billingDate,
      validFrom,
      periodSlug,
      clientCycleSlug,
      billingItemId,
      billed,
      excludeCoveredStarts,
    ).length > 0
  )
}

export function hasBillingHistory(billingItemId: string, billed: BilledRecord[]): boolean {
  return billed.some((r) => r.billing_item_id === billingItemId)
}

export function draftCoveredStartsForItem(
  items: { billing_item_id: string; covered_period_start?: string | null }[],
  billingItemId: string,
): string[] {
  return items
    .filter((i) => i.billing_item_id === billingItemId && i.covered_period_start)
    .map((i) => i.covered_period_start!.slice(0, 10))
}

export function coverageDisplayYears(
  periodSlug: string | null | undefined,
  validFrom: string,
  referenceYear = new Date().getFullYear(),
): number[] {
  const slug = canonicalIntervalSlug(periodSlug)
  if (slug !== 'annually') return [referenceYear]
  if (!validFrom) return [referenceYear]
  const prevYearStart = isoDate(referenceYear - 1, 1, 1)
  if (compareIso(validFrom, prevYearStart) <= 0) {
    return [referenceYear - 1, referenceYear]
  }
  return [referenceYear]
}

export function coverageYearsLabel(years: number[]): string {
  if (years.length === 0) return ''
  if (years.length === 1) return String(years[0])
  return `${years[0]}–${years[years.length - 1]}`
}
