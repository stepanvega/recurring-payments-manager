import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/state/auth/AuthContext'
import { SectionHeading } from '@/ui/components/SectionHeading'

export function SettingsPage() {
  const { t } = useTranslation()
  const { user, updateDisplayName } = useAuth()
  const [fullName, setFullName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    setFullName(user?.name ?? '')
  }, [user?.name])

  if (!user) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaved(false)

    const trimmed = fullName.trim()
    if (!trimmed) {
      setError(t('settingsPage.errorNameRequired'))
      return
    }

    if (trimmed === user.name) {
      setSaved(true)
      return
    }

    setSaving(true)
    const { error: saveError } = await updateDisplayName(trimmed)
    setSaving(false)

    if (saveError) {
      setError(t('settingsPage.errorSaveFailed'))
      return
    }

    setSaved(true)
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('settingsPage.title')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('settingsPage.subtitle')}</p>
      </header>

      <section className="space-y-3">
        <SectionHeading label={t('settingsPage.sectionPersonal')} />
        <form
          onSubmit={handleSubmit}
          className="surface-bordered rounded-2xl border border-slate-800/80 bg-slate-900/25 p-5 ring-1 ring-slate-800/60 sm:p-6"
        >
          <div className="grid max-w-xl grid-cols-1 gap-4">
            <div>
              <label htmlFor="settings-full-name" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('settingsPage.fullName')}
              </label>
              <input
                id="settings-full-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  setSaved(false)
                }}
                placeholder={t('settingsPage.fullNamePlaceholder')}
                className="form-input"
                disabled={saving}
                autoComplete="name"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('settingsPage.email')}</label>
              <div className="form-readonly">{user.email}</div>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
              {error}
            </div>
          )}
          {saved && !error && (
            <div className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
              {t('settingsPage.nameSaved')}
            </div>
          )}

          <div className="mt-5 flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary-gold">
              {saving ? t('common.saving') : t('settingsPage.saveName')}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
