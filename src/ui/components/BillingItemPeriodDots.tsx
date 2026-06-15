import React from 'react'
import type { PeriodSlot, SlotCoverageStatus } from '@/utils/billingSchedule'

type CoverageStatusLabels = Record<SlotCoverageStatus, string>

type BillingItemPeriodDotsProps = {
  slots: PeriodSlot[]
  year: number
  statusLabels: CoverageStatusLabels
}

function dotClassName(status: SlotCoverageStatus): string {
  const base = 'size-2.5 rounded-full ring-1 '
  switch (status) {
    case 'billed':
      return base + 'bg-emerald-500 ring-emerald-400/60'
    case 'planned':
      return base + 'bg-sky-500 ring-sky-400/60'
    case 'missed':
      return base + 'bg-rose-500 ring-rose-400/60'
    case 'future':
      return base + 'bg-slate-700/60 ring-slate-600/80'
    case 'inactive':
    default:
      return base + 'bg-slate-800/40 ring-slate-700/50'
  }
}

export function BillingItemPeriodDots({ slots, year, statusLabels }: BillingItemPeriodDotsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label={`${year}`}>
      {slots.map((slot) => (
        <span
          key={slot.key}
          className={dotClassName(slot.status)}
          title={`${slot.label}: ${slot.start} – ${slot.end} (${statusLabels[slot.status]})`}
        />
      ))}
    </div>
  )
}

export type { CoverageStatusLabels }
