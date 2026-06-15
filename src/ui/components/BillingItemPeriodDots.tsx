import React from 'react'
import type { PeriodSlot } from '@/utils/billingSchedule'

type BillingItemPeriodDotsProps = {
  slots: PeriodSlot[]
  year: number
}

export function BillingItemPeriodDots({ slots, year }: BillingItemPeriodDotsProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label={`${year}`}>
      {slots.map((slot) => {
        let className = 'size-2.5 rounded-full ring-1 '
        if (!slot.active) {
          className += 'bg-slate-800/40 ring-slate-700/50'
        } else if (slot.billed) {
          className += 'bg-emerald-500 ring-emerald-400/60'
        } else {
          className += 'bg-slate-700/60 ring-slate-600/80'
        }
        return (
          <span
            key={slot.key}
            className={className}
            title={`${slot.label}: ${slot.start} – ${slot.end}${slot.billed ? ' (billed)' : slot.active ? ' (pending)' : ''}`}
          />
        )
      })}
    </div>
  )
}
