import React from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/common/Icon'
import { SectionHeading } from '@/ui/components/SectionHeading'
import { SETTINGS_INTEGRATIONS } from '@/settings/integrations'

export function IntegrationsSettingsPage() {
  const { t } = useTranslation()

  return (
    <section className="space-y-3">
      <SectionHeading label={t('settingsIntegrations.title')} />
      <p className="text-sm text-slate-400">{t('settingsIntegrations.subtitle')}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SETTINGS_INTEGRATIONS.map((integration) => (
          <Link
            key={integration.slug}
            to={`/settings/integrations/${integration.slug}`}
            className="surface-bordered group rounded-2xl border border-slate-800/80 bg-slate-900/25 p-5 ring-1 ring-slate-800/60 transition hover:border-slate-700/80 hover:bg-slate-900/40"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-800/60 ring-1 ring-slate-700 text-slate-300 transition group-hover:text-slate-100">
                <Icon name={integration.iconName} size={22} className="leading-none" />
              </span>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-100">{t(integration.nameKey)}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{t(integration.descriptionKey)}</p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
