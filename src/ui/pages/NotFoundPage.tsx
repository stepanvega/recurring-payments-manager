import React from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

export function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-100">{t('notFound.title')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('notFound.message')}</p>
      </div>
      <Link
        to="/billing-items"
        className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-800 ring-1 ring-slate-800"
      >
        {t('notFound.back')}
      </Link>
    </div>
  )
}
