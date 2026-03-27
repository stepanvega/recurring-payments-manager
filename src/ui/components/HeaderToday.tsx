import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { localeForIntl } from '@/i18n/locale'

type HeaderTodayProps = {
  className?: string
}

/** Current calendar date; refreshes every minute (e.g. midnight rollover). */
export function HeaderToday({ className }: HeaderTodayProps) {
  const { i18n } = useTranslation()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  const isoDate = `${y}-${m}-${d}`

  const label = new Intl.DateTimeFormat(localeForIntl(i18n.language), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now)

  return (
    <time
      dateTime={isoDate}
      className={className ?? 'shrink-0 text-sm font-medium tabular-nums text-slate-400'}
    >
      {label}
    </time>
  )
}
