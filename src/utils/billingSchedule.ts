import { canonicalIntervalSlug, type CanonicalIntervalSlug } from '@/utils/paymentAmount'

const MONTHS_PER_INTERVAL: Record<CanonicalIntervalSlug, number> = {
  monthly: 1,
  quartely: 3,
  annually: 12,
}

const UNBOUNDED_VALIDITY: ValidityRange = { validFrom: '1900-01-01', validTo: null }

export type BilledRecord = {
  billing_item_id: string
  billing_date: string
  client_billing_cycle_slug?: string
  covered_period_start?: string | null
}

export type SlotCoverageStatus = 'inactive' | 'billed' | 'future' | 'planned' | 'missed'

export type PeriodSlot = {
  key: string
  label: string
  start: string
  end: string
  active: boolean
  billed: boolean
  status: SlotCoverageStatus
}

export type ValidityRange = {
  validFrom: string
  validTo?: string | null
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

export function isSlotWithinValidity(slot: PeriodSlot, range: ValidityRange): boolean {
  if (!range.validFrom) return false
  if (compareIso(range.validFrom, slot.end) > 0) return false
  if (range.validTo && compareIso(range.validTo, slot.start) < 0) return false
  return true
}

export function isSlotBillable(slot: PeriodSlot, range: ValidityRange): boolean {
  return isSlotWithinValidity(slot, range)
}

function buildMonthSlotsForYear(year: number, range: ValidityRange): PeriodSlot[] {
  const slots: PeriodSlot[] = []
  for (let m = 1; m <= 12; m++) {
    const start = isoDate(year, m, 1)
    const end = isoDate(year, m, lastDayOfMonth(year, m))
    const slot: PeriodSlot = {
      key: `${year}-${pad2(m)}`,
      label: pad2(m),
      start,
      end,
      active: false,
      billed: false,
      status: 'inactive',
    }
    slot.active = isSlotWithinValidity(slot, range)
    slots.push(slot)
  }
  return slots
}

function buildQuarterSlotsForYear(year: number, range: ValidityRange): PeriodSlot[] {
  const quarters = [
    { q: 1, startM: 1, endM: 3 },
    { q: 2, startM: 4, endM: 6 },
    { q: 3, startM: 7, endM: 9 },
    { q: 4, startM: 10, endM: 12 },
  ]
  return quarters.map(({ q, startM, endM }) => {
    const start = isoDate(year, startM, 1)
    const end = isoDate(year, endM, lastDayOfMonth(year, endM))
    const slot: PeriodSlot = {
      key: `${year}-Q${q}`,
      label: `Q${q}`,
      start,
      end,
      active: false,
      billed: false,
      status: 'inactive',
    }
    slot.active = isSlotWithinValidity(slot, range)
    return slot
  })
}

function buildAnnualSlotForYear(year: number, range: ValidityRange): PeriodSlot[] {
  const start = isoDate(year, 1, 1)
  const end = isoDate(year, 12, 31)
  const slot: PeriodSlot = {
    key: `${year}`,
    label: String(year),
    start,
    end,
    active: false,
    billed: false,
    status: 'inactive',
  }
  slot.active = isSlotWithinValidity(slot, range)
  return [slot]
}

function buildSlotsForYear(year: number, periodSlug: CanonicalIntervalSlug, range: ValidityRange): PeriodSlot[] {
  if (periodSlug === 'monthly') return buildMonthSlotsForYear(year, range)
  if (periodSlug === 'quartely') return buildQuarterSlotsForYear(year, range)
  return buildAnnualSlotForYear(year, range)
}

function candidateBillingDatesAfterSlotEnd(slotEnd: string, maxMonths = 36): string[] {
  const end = parseIsoDate(slotEnd)
  const dates: string[] = []
  let current = new Date(end.getFullYear(), end.getMonth() + 1, 1)
  for (let i = 0; i < maxMonths; i++) {
    dates.push(isoDate(current.getFullYear(), current.getMonth() + 1, 1))
    current = new Date(current.getFullYear(), current.getMonth() + 1, 1)
  }
  return dates
}

export function isSlotDueOnBillingDate(
  billingDate: string,
  slot: PeriodSlot,
  itemPeriodSlug: string | null | undefined,
  clientCycleSlug: string | null | undefined,
  range: ValidityRange,
): boolean {
  if (!isSlotBillable(slot, range)) return false
  if (compareIso(billingDate, slot.end) <= 0) return false

  const itemSlug = canonicalIntervalSlug(itemPeriodSlug)
  const clientSlug = canonicalIntervalSlug(clientCycleSlug)
  const clientMonths = MONTHS_PER_INTERVAL[clientSlug]
  const itemMonths = MONTHS_PER_INTERVAL[itemSlug]

  if (clientMonths <= itemMonths) {
    const target = billedPeriodForBillingDate(billingDate, itemSlug, range)
    return target?.key === slot.key
  }

  const clientWindow = billedPeriodForBillingDate(billingDate, clientSlug, UNBOUNDED_VALIDITY)
  if (!clientWindow) return false
  const covered = itemSlotsInRange(clientWindow.start, clientWindow.end, itemSlug, range)
  return covered.some((s) => s.key === slot.key)
}

export function firstDueBillingDateForSlot(
  slot: PeriodSlot,
  itemPeriodSlug: string | null | undefined,
  clientCycleSlug: string | null | undefined,
  range: ValidityRange,
): string | null {
  if (!slot.active) return null
  for (const billingDate of candidateBillingDatesAfterSlotEnd(slot.end)) {
    if (isSlotDueOnBillingDate(billingDate, slot, itemPeriodSlug, clientCycleSlug, range)) {
      return billingDate
    }
  }
  return null
}

export function resolveSlotCoverageStatus(
  slot: PeriodSlot,
  firstDueDate: string | null,
  todayIso: string,
): SlotCoverageStatus {
  if (!slot.active) return 'inactive'
  if (slot.billed) return 'billed'
  if (compareIso(slot.end, todayIso) >= 0) return 'future'
  if (!firstDueDate) return 'future'
  if (compareIso(todayIso, firstDueDate) >= 0) return 'missed'
  return 'planned'
}

/** Last completed period before billing_date (billing in Feb covers January). */
function billedPeriodForBillingDate(
  billingDate: string,
  periodSlug: CanonicalIntervalSlug,
  range: ValidityRange,
): PeriodSlot | null {
  const year = parseIsoDate(billingDate).getFullYear()
  const candidates = [
    ...buildSlotsForYear(year - 1, periodSlug, range),
    ...buildSlotsForYear(year, periodSlug, range),
  ]
  const eligible = candidates.filter(
    (s) => compareIso(s.end, billingDate) < 0 && isSlotBillable(s, range),
  )
  if (eligible.length === 0) return null
  return eligible.sort((a, b) => compareIso(b.end, a.end))[0]
}

export function clientBillingPeriodForBillingDate(
  billingDate: string,
  clientCycleSlug: string | null | undefined,
  range: ValidityRange,
): PeriodSlot | null {
  return billedPeriodForBillingDate(billingDate, canonicalIntervalSlug(clientCycleSlug), range)
}

function itemSlotsInRange(
  windowStart: string,
  windowEnd: string,
  itemPeriodSlug: CanonicalIntervalSlug,
  range: ValidityRange,
): PeriodSlot[] {
  const startYear = parseIsoDate(windowStart).getFullYear()
  const endYear = parseIsoDate(windowEnd).getFullYear()
  const all: PeriodSlot[] = []
  for (let y = startYear; y <= endYear; y++) {
    all.push(...buildSlotsForYear(y, itemPeriodSlug, range))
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
  const slot = buildSlotsForYear(year, itemSlug, UNBOUNDED_VALIDITY).find((s) => s.start === start)
  if (!slot) return start
  return formatSlotLabelSuffix(slot, itemSlug)
}

function isSlotBilledByRecord(
  slot: PeriodSlot,
  record: BilledRecord,
  itemPeriodSlug: CanonicalIntervalSlug,
  range: ValidityRange,
): boolean {
  if (record.covered_period_start) {
    return slot.start === record.covered_period_start.slice(0, 10)
  }

  const clientSlug = canonicalIntervalSlug(record.client_billing_cycle_slug)
  const itemMonths = MONTHS_PER_INTERVAL[itemPeriodSlug]
  const clientMonths = MONTHS_PER_INTERVAL[clientSlug]

  if (clientMonths > itemMonths) {
    const clientWindow = billedPeriodForBillingDate(record.billing_date, clientSlug, UNBOUNDED_VALIDITY)
    if (!clientWindow) return false
    const covered = itemSlotsInRange(clientWindow.start, clientWindow.end, itemPeriodSlug, range)
    return covered.some((s) => s.key === slot.key)
  }

  const billedPeriod = billedPeriodForBillingDate(record.billing_date, itemPeriodSlug, range)
  return billedPeriod?.key === slot.key
}

export function unbilledItemSlotsInClientWindow(
  billingDate: string,
  validFrom: string,
  validTo: string | null | undefined,
  itemPeriodSlug: string | null | undefined,
  clientCycleSlug: string | null | undefined,
  billingItemId: string,
  billed: BilledRecord[],
  excludeCoveredStarts: string[] = [],
): PeriodSlot[] {
  if (!validFrom) return []

  const range: ValidityRange = { validFrom, validTo }
  const itemSlug = canonicalIntervalSlug(itemPeriodSlug)
  const clientSlug = canonicalIntervalSlug(clientCycleSlug)
  const clientMonths = MONTHS_PER_INTERVAL[clientSlug]
  const itemMonths = MONTHS_PER_INTERVAL[itemSlug]

  const isExcluded = (slot: PeriodSlot) => excludeCoveredStarts.some((s) => s.slice(0, 10) === slot.start)
  const isAlreadyBilled = (slot: PeriodSlot) =>
    billed.some(
      (r) => r.billing_item_id === billingItemId && isSlotBilledByRecord(slot, r, itemSlug, range),
    )

  if (clientMonths <= itemMonths) {
    const target = billedPeriodForBillingDate(billingDate, itemSlug, range)
    if (!target || !isSlotBillable(target, range) || isExcluded(target) || isAlreadyBilled(target)) return []
    return [target]
  }

  const clientWindow = billedPeriodForBillingDate(billingDate, clientSlug, UNBOUNDED_VALIDITY)
  if (!clientWindow) return []

  return itemSlotsInRange(clientWindow.start, clientWindow.end, itemSlug, range).filter(
    (slot) => isSlotBillable(slot, range) && !isExcluded(slot) && !isAlreadyBilled(slot),
  )
}

export function expandLinesForBillingItem(
  amount: number,
  amountIntervalSlug: string | null | undefined,
  itemPeriodSlug: string | null | undefined,
  validFrom: string,
  validTo: string | null | undefined,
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
    validTo,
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
  range: ValidityRange,
): PeriodSlot[] {
  return slots.map((slot) => {
    if (!slot.active) return slot
    const billedFlag = billed.some(
      (r) => r.billing_item_id === billingItemId && isSlotBilledByRecord(slot, r, periodSlug, range),
    )
    return { ...slot, billed: billedFlag }
  })
}

function applyCoverageStatuses(
  slots: PeriodSlot[],
  itemPeriodSlug: CanonicalIntervalSlug,
  clientCycleSlug: string | null | undefined,
  range: ValidityRange,
  todayIso: string,
): PeriodSlot[] {
  return slots.map((slot) => {
    const firstDueDate = slot.active
      ? firstDueBillingDateForSlot(slot, itemPeriodSlug, clientCycleSlug, range)
      : null
    return {
      ...slot,
      status: resolveSlotCoverageStatus(slot, firstDueDate, todayIso),
    }
  })
}

export function slotsForCalendarYear(
  year: number,
  periodSlug: string | null | undefined,
  validFrom: string,
  validTo: string | null | undefined,
  billingItemId: string,
  billed: BilledRecord[],
  clientCycleSlug: string | null | undefined,
  todayIso = new Date().toISOString().slice(0, 10),
): PeriodSlot[] {
  const slug = canonicalIntervalSlug(periodSlug)
  const range: ValidityRange = { validFrom, validTo }
  const slots = buildSlotsForYear(year, slug, range)
  const withBilled = applyBilledFlags(slots, billingItemId, billed, slug, range)
  return applyCoverageStatuses(withBilled, slug, clientCycleSlug, range, todayIso)
}

function iterateSlotsFromValidFrom(
  range: ValidityRange,
  periodSlug: CanonicalIntervalSlug,
  maxYears: number,
): PeriodSlot[] {
  if (!range.validFrom) return []
  const startYear = parseIsoDate(range.validFrom).getFullYear()
  const all: PeriodSlot[] = []
  for (let y = startYear; y <= startYear + maxYears; y++) {
    all.push(...buildSlotsForYear(y, periodSlug, range))
  }
  return all.filter((s) => s.active)
}

export function computeNextDue(
  validFrom: string,
  validTo: string | null | undefined,
  periodSlug: string | null | undefined,
  billingItemId: string,
  billed: BilledRecord[],
  todayIso = new Date().toISOString().slice(0, 10),
): string | null {
  if (!validFrom) return null
  const slug = canonicalIntervalSlug(periodSlug)
  const range: ValidityRange = { validFrom, validTo }
  const slots = applyBilledFlags(
    iterateSlotsFromValidFrom(range, slug, 10),
    billingItemId,
    billed,
    slug,
    range,
  )

  for (const slot of slots) {
    if (slot.billed) continue
    if (!isSlotBillable(slot, range)) continue
    if (compareIso(slot.end, todayIso) >= 0) continue
    return slot.start
  }

  for (const slot of slots) {
    if (slot.billed) continue
    if (!isSlotBillable(slot, range)) continue
    return slot.start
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
  validTo: string | null | undefined,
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
      validTo,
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
  items: { billing_item_id: string | null; covered_period_start?: string | null }[],
  billingItemId: string,
): string[] {
  return items
    .filter((i) => i.billing_item_id === billingItemId && i.covered_period_start)
    .map((i) => i.covered_period_start!.slice(0, 10))
}

export function coverageDisplayYears(
  periodSlug: string | null | undefined,
  validFrom: string,
  validTo: string | null | undefined,
  referenceYear = new Date().getFullYear(),
): number[] {
  const slug = canonicalIntervalSlug(periodSlug)
  if (slug !== 'annually') return [referenceYear]
  const range: ValidityRange = { validFrom, validTo }
  const years = [referenceYear]
  const prevSlot = buildAnnualSlotForYear(referenceYear - 1, range)[0]
  if (prevSlot?.active) years.unshift(referenceYear - 1)
  return years
}

export function coverageYearsLabel(years: number[]): string {
  if (years.length === 0) return ''
  if (years.length === 1) return String(years[0])
  return `${years[0]}–${years[years.length - 1]}`
}
