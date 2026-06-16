import React from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { Icon } from '@/components/common/Icon'
import { findIntegration } from '@/settings/integrations'
import { NotFoundPage } from '@/ui/pages/NotFoundPage'

export function IntegrationDetailPage() {
  const { t } = useTranslation()
  const { slug } = useParams<{ slug: string }>()
  const integration = findIntegration(slug)

  if (!integration) return <NotFoundPage />

  return (
    <section className="space-y-4">
      <Link
        to="/settings/integrations"
        className="inline-flex items-center gap-1 text-sm text-slate-400 transition hover:text-slate-200"
      >
        <Icon name="arrow_back" size={18} className="leading-none" />
        {t('settingsIntegrations.backToList')}
      </Link>

      <div className="surface-bordered rounded-2xl border border-slate-800/80 bg-slate-900/25 p-5 ring-1 ring-slate-800/60 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-800/60 ring-1 ring-slate-700 text-slate-300">
            <Icon name={integration.iconName} size={22} className="leading-none" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-100">{t(integration.nameKey)}</h2>
            <p className="mt-1 text-sm text-slate-400">{t(integration.descriptionKey)}</p>
          </div>
        </div>
        <p className="mt-5 text-sm text-slate-400">{t('settingsIntegrations.detailComingSoon')}</p>
      </div>
    </section>
  )
}
