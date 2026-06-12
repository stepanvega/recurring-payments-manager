import React from 'react'
import { useTranslation } from 'react-i18next'

type PageTitleWithCountProps = {
  title: string
  count: number
}

export function PageTitleWithCount({ title, count }: PageTitleWithCountProps) {
  const { t } = useTranslation()
  const countLabel = t('common.totalCount', { count })

  return (
    <div className="flex items-center gap-2">
      <h1 className="text-lg font-semibold text-slate-100">{title}</h1>
      <span
        className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-full bg-slate-800/70 px-1.5 text-[11px] font-semibold tabular-nums text-slate-300 ring-1 ring-slate-700/80"
        title={countLabel}
        aria-label={countLabel}
      >
        {count}
      </span>
    </div>
  )
}
