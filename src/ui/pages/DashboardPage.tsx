import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Icon } from '@/components/common/Icon'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { useBillingItems } from '@/hooks/useBillingItems'
import { useBillings } from '@/hooks/useBillings'
import { useClients } from '@/hooks/useClients'
import {
  countActivePaymentClients,
  sumActivePaymentsByInterval,
  sumActivePaymentsTotal,
  sumBillingsByStatusAndInterval,
  sumBillingsTotalByStatus,
  type PeriodKey,
} from '@/utils/dashboardSummaries'

function DashboardSectionHeading({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3">
      <h2 className="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</h2>
      <div className="h-px flex-1 bg-slate-800/80" />
    </div>
  )
}

function StatusSummaryCard({
  title,
  iconName,
  rows,
  footerRows,
  formatAmount,
}: {
  title: string
  iconName: string
  rows: { label: string; amount: number }[]
  footerRows?: { label: string; amount: number }[]
  formatAmount: (amount: number) => string
}) {
  return (
    <div className="surface-bordered rounded-xl border border-slate-800/80 bg-slate-900/25 p-4 ring-1 ring-slate-800/60">
      <div className="relative flex items-start gap-3">
        <Icon name={iconName} size={28} className="shrink-0 text-slate-400" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</div>
          <dl className="mt-3 space-y-2">
            {rows.map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-3">
                <dt className="text-xs text-slate-500">{row.label}</dt>
                <dd className="text-sm font-semibold text-slate-100">{formatAmount(row.amount)}</dd>
              </div>
            ))}
          </dl>
          {footerRows && footerRows.length > 0 && (
            <dl className="mt-3 space-y-2 border-t border-slate-800/70 pt-3">
              {footerRows.map((row) => (
                <div key={row.label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-xs font-medium text-slate-400">{row.label}</dt>
                  <dd className="text-sm font-semibold text-slate-100">{formatAmount(row.amount)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </div>
  )
}

function IntervalAmountCard({
  title,
  iconName,
  amount,
  formatAmount,
}: {
  title: string
  iconName: string
  amount: number
  formatAmount: (amount: number) => string
}) {
  return (
    <div className="surface-bordered rounded-xl border border-slate-800/80 bg-slate-900/25 p-4 ring-1 ring-slate-800/60">
      <div className="relative flex items-start gap-3">
        <Icon name={iconName} size={28} className="shrink-0 text-slate-400" />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</div>
          <p className="mt-3 text-xl font-semibold tabular-nums text-slate-100">{formatAmount(amount)}</p>
        </div>
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { billingItems: allBillingItems, loading: loadingBillingItems, error: billingItemsError } = useBillingItems(userId, isSuperadmin)
  const billingItems = useMemo(() => allBillingItems.filter((p) => p.is_active), [allBillingItems])
  const { billings, billingItems: billingLineItems, loading: loadingBillings, error: billingsError } = useBillings(userId, isSuperadmin)
  const { clients, loading: loadingClients, error: clientsError } = useClients(userId, isSuperadmin)

  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const formatAmount = (amount: number) => czk.format(amount)

  const billingItemIntervalMap = useMemo(() => {
    const map: Record<string, string> = {}
    for (const p of billingItems) {
      if (p.billing_item_period_slug) map[p.id] = p.billing_item_period_slug
    }
    return map
  }, [billingItems])

  const heroTotal = useMemo(() => sumActivePaymentsTotal(billingItems), [billingItems])
  const heroMonthlyAverage = heroTotal / 12
  const activeCustomerCount = useMemo(() => countActivePaymentClients(billingItems), [billingItems])
  const totalCustomerCount = clients.length
  const activeByInterval = useMemo(() => sumActivePaymentsByInterval(billingItems), [billingItems])
  const plannedByInterval = useMemo(
    () => sumBillingsByStatusAndInterval(billings, billingLineItems, billingItemIntervalMap, 'planned'),
    [billings, billingLineItems, billingItemIntervalMap],
  )
  const invoicedByInterval = useMemo(
    () => sumBillingsByStatusAndInterval(billings, billingLineItems, billingItemIntervalMap, 'invoiced'),
    [billings, billingLineItems, billingItemIntervalMap],
  )
  const paidByInterval = useMemo(
    () => sumBillingsByStatusAndInterval(billings, billingLineItems, billingItemIntervalMap, 'paid'),
    [billings, billingLineItems, billingItemIntervalMap],
  )

  const intervalLabels: Record<PeriodKey, string> = {
    month: t('paymentInterval.monthly'),
    quarter: t('paymentInterval.quartely'),
    year: t('paymentInterval.annually'),
  }
  const periodOrder: PeriodKey[] = ['month', 'quarter', 'year']
  const rowsFromIntervalTotals = (totals: Record<PeriodKey, number>) =>
    periodOrder.map((key) => ({ label: intervalLabels[key], amount: totals[key] }))

  const currentYear = new Date().getFullYear()
  const billingFooterRows = (status: 'planned' | 'invoiced' | 'paid') => [
    {
      label: t('dashboard.billingTotalThisYear'),
      amount: sumBillingsTotalByStatus(billings, status, { calendarYear: currentYear }),
    },
    {
      label: t('dashboard.billingTotalAllTime'),
      amount: sumBillingsTotalByStatus(billings, status),
    },
  ]

  const heroLoading = loadingClients || loadingBillingItems
  const heroPhase = heroLoading
    ? 'loading'
    : clients.length === 0
      ? 'noClients'
      : allBillingItems.length === 0
        ? 'noTemplates'
        : 'ready'

  const heroButtonClass = 'btn-primary-gold'

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('dashboard.title')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('dashboard.subtitle')}</p>
      </header>

      <section className="surface-bordered rounded-2xl border border-slate-800/80 bg-slate-900/25 px-6 py-8 text-center ring-1 ring-slate-800/60">
        <div className="relative mx-auto flex max-w-xl flex-col items-center gap-4">
          {heroPhase === 'loading' && (
            <>
              <Icon name="account_balance_wallet" size={36} className="text-slate-400" />
              <p className="text-sm text-slate-400">{t('dashboard.loading')}</p>
            </>
          )}
          {heroPhase === 'noClients' && (
            <>
              <Icon name="person_add" size={36} className="text-slate-400" />
              <p className="text-sm leading-relaxed text-slate-200 sm:text-base">{t('dashboard.heroNoClients')}</p>
              <Link to="/clients" className={heroButtonClass}>
                {t('dashboard.heroAddClient')}
              </Link>
            </>
          )}
          {heroPhase === 'noTemplates' && (
            <>
              <Icon name="payments" size={36} className="text-slate-400" />
              <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                {t('dashboard.heroHasClientsNoTemplates', { count: clients.length })}
              </p>
              <Link to="/billing-items/new" className={heroButtonClass}>
                {t('dashboard.heroCreatePaymentTemplate')}
              </Link>
            </>
          )}
          {heroPhase === 'ready' && (
            <>
              <Icon name="account_balance_wallet" size={36} className="text-slate-400" />
              <div className="space-y-1 text-sm leading-relaxed text-slate-200 sm:text-base">
                <p>{t('dashboard.heroRecurringTotal', { amount: formatAmount(heroTotal) })}</p>
                <p>{t('dashboard.heroMonthlyAverage', { amount: formatAmount(heroMonthlyAverage) })}</p>
                <p>
                  {t('dashboard.heroCustomerCount', {
                    activeCount: activeCustomerCount,
                    totalCount: totalCustomerCount,
                  })}
                </p>
              </div>
              <Link to="/billings/new" className={heroButtonClass}>
                {t('dashboard.heroCreateBilling')}
              </Link>
            </>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <DashboardSectionHeading label={t('dashboard.sectionRecurringPayments')} />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <IntervalAmountCard
            title={t('paymentInterval.monthly')}
            iconName="payments"
            amount={activeByInterval.month}
            formatAmount={formatAmount}
          />
          <IntervalAmountCard
            title={t('paymentInterval.quartely')}
            iconName="payments"
            amount={activeByInterval.quarter}
            formatAmount={formatAmount}
          />
          <IntervalAmountCard
            title={t('paymentInterval.annually')}
            iconName="payments"
            amount={activeByInterval.year}
            formatAmount={formatAmount}
          />
        </div>
      </section>

      <section className="space-y-3">
        <DashboardSectionHeading label={t('dashboard.sectionBillings')} />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <StatusSummaryCard
            title={t('dashboard.plannedBillings')}
            iconName="schedule"
            rows={rowsFromIntervalTotals(plannedByInterval)}
            footerRows={billingFooterRows('planned')}
            formatAmount={formatAmount}
          />
          <StatusSummaryCard
            title={t('dashboard.invoicedBillings')}
            iconName="description"
            rows={rowsFromIntervalTotals(invoicedByInterval)}
            footerRows={billingFooterRows('invoiced')}
            formatAmount={formatAmount}
          />
          <StatusSummaryCard
            title={t('dashboard.paidBillings')}
            iconName="check_circle"
            rows={rowsFromIntervalTotals(paidByInterval)}
            footerRows={billingFooterRows('paid')}
            formatAmount={formatAmount}
          />
        </div>
      </section>

      {(loadingBillingItems || loadingBillings || loadingClients) && (
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/25 p-6 text-sm text-slate-400 ring-1 ring-slate-800/60">
          {t('dashboard.loading')}
        </div>
      )}
      {(billingItemsError || billingsError || clientsError) && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {billingItemsError || billingsError || clientsError}
        </div>
      )}
    </div>
  )
}
