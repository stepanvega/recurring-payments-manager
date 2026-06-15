import React from 'react'

type SectionHeadingProps = {
  label: string
}

export function SectionHeading({ label }: SectionHeadingProps) {
  return (
    <div className="flex items-center gap-3">
      <h2 className="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</h2>
      <div className="h-px flex-1 bg-slate-800/80" />
    </div>
  )
}
