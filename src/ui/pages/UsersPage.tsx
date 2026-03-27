import React from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/state/auth/AuthContext'

export function UsersPage() {
  const { t } = useTranslation()
  const { user } = useAuth()

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('usersPage.title')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('usersPage.subtitle')}</p>
      </header>

      <div className="rounded-2xl bg-slate-900/30 p-4 ring-1 ring-slate-800/70">
        <div className="text-sm font-semibold text-slate-100">{t('usersPage.currentUser')}</div>
        <div className="mt-1 text-sm text-slate-300">{user?.name}</div>
      </div>

      <div className="rounded-2xl ring-1 ring-slate-800/70">
        <div className="p-4">
          <div className="text-sm font-semibold text-slate-100">{t('usersPage.placeholderTitle')}</div>
          <div className="mt-1 text-sm text-slate-400">{t('usersPage.placeholderBody')}</div>
        </div>
      </div>
    </div>
  )
}
