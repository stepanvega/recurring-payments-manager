import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/state/auth/AuthContext'
import { useUserPreferences } from '@/state/preferences/UserPreferencesContext'
import { buildCurrencyOptions } from '@/utils/currencyOptions'
import { SectionHeading } from '@/ui/components/SectionHeading'
import { SelectField } from '@/ui/components/SelectField'

export function BillingsSettingsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const { currencyCode, loading, updateCurrencyCode } = useUserPreferences()
  const [selectedCurrency, setSelectedCurrency] = useState(currencyCode)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const currencyOptions = useMemo(() => buildCurrencyOptions(i18n.language), [i18n.language])

  useEffect(() => {
    setSelectedCurrency(currencyCode)
  }, [currencyCode])

  if (!user) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaved(false)

    if (selectedCurrency === currencyCode) {
      setSaved(true)
      return
    }

    setSaving(true)
    const { error: saveError } = await updateCurrencyCode(selectedCurrency)
    setSaving(false)

    if (saveError) {
      setError(t('settingsBillings.errorSaveFailed'))
      return
    }

    setSaved(true)
  }

  return (
    <section className="space-y-3">
      <SectionHeading label={t('settingsBillings.sectionTitle')} />
      <form
        onSubmit={handleSubmit}
        className="surface-bordered rounded-2xl border border-slate-800/80 bg-slate-900/25 p-5 ring-1 ring-slate-800/60 sm:p-6"
      >
        <div className="grid max-w-xl grid-cols-1 gap-4">
          <div>
            <label htmlFor="settings-currency" className="mb-1.5 block text-sm font-medium text-slate-300">
              {t('settingsBillings.currencyLabel')}
            </label>
            <SelectField
              id="settings-currency"
              value={selectedCurrency}
              onChange={(next) => {
                setSelectedCurrency(next)
                setSaved(false)
              }}
              options={currencyOptions}
              disabled={loading || saving}
              aria-label={t('settingsBillings.currencyLabel')}
            />
            <p className="mt-1.5 text-xs text-slate-500">{t('settingsBillings.currencyHint')}</p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
            {error}
          </div>
        )}
        {saved && !error && (
          <div className="mt-4 rounded-xl bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300 ring-1 ring-emerald-500/30">
            {t('settingsBillings.currencySaved')}
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button type="submit" disabled={loading || saving} className="btn-primary-gold">
            {saving ? t('common.saving') : t('settingsBillings.saveCurrency')}
          </button>
        </div>
      </form>
    </section>
  )
}
