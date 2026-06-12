import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/common/Icon'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { usePayments } from '@/hooks/usePayments'
import { useBillings } from '@/hooks/useBillings'
import { useClients } from '@/hooks/useClients'
import {
  countActivePaymentClients,
  sumActivePaymentsByInterval,
  sumActivePaymentsTotal,
  sumBillingsByStatusAndInterval,
  type PeriodKey,
} from '@/utils/dashboardSummaries'

function StatusSummaryCard({
  title,
  iconName,
  rows,
  formatAmount,
}: {
  title: string
  iconName: string
  rows: { label: string; amount: number }[]
  formatAmount: (amount: number) => string
}) {
  return (
    <div className="rounded-xl border border-slate-800/80 bg-slate-900/25 p-4 ring-1 ring-slate-800/60">
      <div className="flex items-start gap-3">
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
  const { payments, loading: loadingPayments, error: paymentsError } = usePayments(userId, isSuperadmin, { onlyActive: true })
  const { billings, billingItems, loading: loadingBillings, error: billingsError } = useBillings(userId, isSuperadmin)
  const { clients, loading: loadingClients, error: clientsError } = useClients(userId, isSuperadmin)

  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const formatAmount = (amount: number) => czk.format(amount)

  const paymentIntervalMap = useMemo(() => {
    const map: Record<string, string> = {}
    for (const p of payments) {
      if (p.interval_slug) map[p.id] = p.interval_slug
    }
    return map
  }, [payments])

  const heroTotal = useMemo(() => sumActivePaymentsTotal(payments), [payments])
  const activeCustomerCount = useMemo(() => countActivePaymentClients(payments), [payments])
  const totalCustomerCount = clients.length
  const activeByInterval = useMemo(() => sumActivePaymentsByInterval(payments), [payments])
  const invoicedByInterval = useMemo(
    () => sumBillingsByStatusAndInterval(billings, billingItems, paymentIntervalMap, 'invoiced'),
    [billings, billingItems, paymentIntervalMap],
  )
  const paidByInterval = useMemo(
    () => sumBillingsByStatusAndInterval(billings, billingItems, paymentIntervalMap, 'paid'),
    [billings, billingItems, paymentIntervalMap],
  )

  const intervalLabels: Record<PeriodKey, string> = {
    month: t('paymentInterval.monthly'),
    quarter: t('paymentInterval.quartely'),
    year: t('paymentInterval.annually'),
  }
  const periodOrder: PeriodKey[] = ['month', 'quarter', 'year']
  const rowsFromIntervalTotals = (totals: Record<PeriodKey, number>) =>
    periodOrder.map((key) => ({ label: intervalLabels[key], amount: totals[key] }))

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('dashboard.title')}</h1>
        <p className="mt-1 text-sm text-slate-400">{t('dashboard.subtitle')}</p>
      </header>

      <section className="rounded-2xl border border-slate-800/80 bg-slate-900/25 px-6 py-8 text-center ring-1 ring-slate-800/60">
        <div className="mx-auto flex max-w-xl flex-col items-center gap-3">
          <Icon name="account_balance_wallet" size={36} className="text-slate-400" />
          <div className="space-y-1 text-sm leading-relaxed text-slate-200 sm:text-base">
            <p>{t('dashboard.heroRecurringTotal', { amount: formatAmount(heroTotal) })}</p>
            <p>
              {t('dashboard.heroCustomerCount', {
                activeCount: activeCustomerCount,
                totalCount: totalCustomerCount,
              })}
            </p>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <StatusSummaryCard
          title={t('dashboard.activeRecurringPayments')}
          iconName="payments"
          rows={rowsFromIntervalTotals(activeByInterval)}
          formatAmount={formatAmount}
        />
        <StatusSummaryCard
          title={t('dashboard.invoicedBillings')}
          iconName="description"
          rows={rowsFromIntervalTotals(invoicedByInterval)}
          formatAmount={formatAmount}
        />
        <StatusSummaryCard
          title={t('dashboard.paidBillings')}
          iconName="check_circle"
          rows={rowsFromIntervalTotals(paidByInterval)}
          formatAmount={formatAmount}
        />
      </section>

      {(loadingPayments || loadingBillings || loadingClients) && (
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/25 p-6 text-sm text-slate-400 ring-1 ring-slate-800/60">
          {t('dashboard.loading')}
        </div>
      )}
      {(paymentsError || billingsError || clientsError) && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {paymentsError || billingsError || clientsError}
        </div>
      )}
    </div>
  )
}
