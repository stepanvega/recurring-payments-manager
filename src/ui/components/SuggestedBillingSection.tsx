import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { localeForIntl } from '@/i18n/locale'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'
import type { BilledRecord } from '@/utils/billingSchedule'
import { coverageDisplayYears, slotsForCalendarYear } from '@/utils/billingSchedule'
import type { SuggestedBillingGroup } from '@/utils/suggestedBillings'
import {
  BillingItemPeriodDots,
  type CoverageStatusLabels,
} from '@/ui/components/BillingItemPeriodDots'

type SuggestedBillingSectionProps = {
  groups: SuggestedBillingGroup[]
  billedRecords: BilledRecord[]
  coverageStatusLabels: CoverageStatusLabels
}

export function SuggestedBillingSection({
  groups,
  billedRecords,
  coverageStatusLabels,
}: SuggestedBillingSectionProps) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const locale = localeForIntl(i18n.language)
  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'short', day: 'numeric' }),
    [locale],
  )
  const currentYear = new Date().getFullYear()

  const handleCreateBilling = (group: SuggestedBillingGroup) => {
    const params = new URLSearchParams({
      clientId: group.clientId,
      billingDate: group.billingDate,
      prefill: '1',
    })
    navigate(`/billings/new?${params.toString()}`)
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-slate-200">{t('billingsPage.suggestedTodoBilling')}</h2>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/20 px-4 py-8 text-center text-sm text-slate-500 ring-1 ring-slate-800/50">
          {t('billingsPage.suggestedEmpty')}
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <article
              key={`${group.clientId}-${group.billingDate}`}
              className="rounded-2xl border border-slate-800/80 bg-slate-950/25 p-4 ring-1 ring-slate-800/60 sm:p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0 space-y-1">
                  <h3 className="text-base font-semibold text-slate-100">{group.clientName}</h3>
                  <p className="text-sm text-slate-400">
                    {translatePaymentIntervalLabel(group.clientCycleSlug, '', t)}
                    {' · '}
                    {t('billingsPage.suggestedBillingDate')}: {dateFmt.format(new Date(group.billingDate))}
                  </p>
                  <p className="text-xs text-slate-500">
                    {t('billingsPage.suggestedItemsCount', { count: group.items.length })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCreateBilling(group)}
                  className="btn-primary-gold shrink-0"
                >
                  {t('billingsPage.createSuggestedBilling')}
                </button>
              </div>

              <ul className="mt-4 space-y-3 border-t border-slate-800/70 pt-4">
                {group.items.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-slate-800/70 bg-slate-900/30 px-3 py-3 sm:px-4"
                  >
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-slate-100">
                        {item.description?.trim() || t('dashboard.noDescription')}
                      </p>
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
                        <div>
                          <dt className="font-medium uppercase tracking-wide text-slate-500">
                            {t('billingsPage.colClient')}
                          </dt>
                          <dd className="mt-0.5 text-slate-300">{group.clientName}</dd>
                        </div>
                        <div>
                          <dt className="font-medium uppercase tracking-wide text-slate-500">
                            {t('billingItemsPage.metaValidFrom')}
                          </dt>
                          <dd className="mt-0.5 text-slate-300">
                            {item.valid_from ? dateFmt.format(new Date(item.valid_from)) : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-medium uppercase tracking-wide text-slate-500">
                            {t('billingItemsPage.metaValidTo')}
                          </dt>
                          <dd className="mt-0.5 text-slate-300">
                            {item.valid_to
                              ? dateFmt.format(new Date(item.valid_to))
                              : t('billingItemsPage.validToUnlimited')}
                          </dd>
                        </div>
                        <div>
                          <dt className="font-medium uppercase tracking-wide text-slate-500">
                            {t('billingItemsPage.periodCoverage')}
                          </dt>
                          <dd className="mt-0.5 text-slate-300">
                            {translatePaymentIntervalLabel(
                              item.billing_item_period_slug,
                              item.billing_item_period_label ?? '',
                              t,
                            )}
                          </dd>
                        </div>
                      </dl>
                      <div className="space-y-1.5">
                        {coverageDisplayYears(
                          item.billing_item_period_slug,
                          item.valid_from,
                          item.valid_to,
                          currentYear,
                        ).map((year) => (
                          <div key={`${item.id}-${year}`}>
                            <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                              {t('billingItemsPage.periodCoverageYear', { year })}
                            </span>
                            <div className="mt-1">
                              <BillingItemPeriodDots
                                slots={slotsForCalendarYear(
                                  year,
                                  item.billing_item_period_slug,
                                  item.valid_from,
                                  item.valid_to,
                                  item.id,
                                  billedRecords,
                                  group.clientCycleSlug,
                                )}
                                year={year}
                                statusLabels={coverageStatusLabels}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
