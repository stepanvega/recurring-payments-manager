import React from 'react'
import { useTranslation } from 'react-i18next'

export function SettingsPage() {
  const { t } = useTranslation()
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-lg font-semibold text-slate-100">{t('settingsPage.title')}</h1>
        <p className="text-sm text-slate-400">{t('settingsPage.subtitle')}</p>
      </header>

      <div className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70">
        <div className="p-5">
          <div className="text-sm font-semibold text-slate-100">{t('settingsPage.comingSoon')}</div>
          <div className="mt-1 text-sm text-slate-400">{t('settingsPage.body')}</div>
        </div>
      </div>
    </div>
  )
}
