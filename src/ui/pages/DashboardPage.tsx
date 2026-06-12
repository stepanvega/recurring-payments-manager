import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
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
function SectionCard({
  title,
  description,
  children,
  className = '',
}: {
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-800/80 bg-slate-900/25 p-4 ring-1 ring-slate-800/60 ${className}`}
    >
      <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
      {description ? <p className="mt-1 text-xs leading-relaxed text-slate-500">{description}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/20 px-4 py-8 text-center">
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  )
}

function InvoiceRow({
  p,
  onCreateBilling,
  dateFmt,
  noDescription,
  invoiceLabel,
}: {
  p: {
    id: string
    client_id: string
    description: string | null
    next_recommended_date: string | null
    suggested_period_label: string | null
    client_name?: string
  }
  onCreateBilling: (clientId: string, paymentId: string) => void
  dateFmt: Intl.DateTimeFormat
  noDescription: string
  invoiceLabel: string
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/60 py-2.5 last:border-0">
      <div className="min-w-0">
        <div className="text-sm text-slate-200">{p.description || noDescription}</div>
        <div className="mt-0.5 text-xs text-slate-500">
          {p.next_recommended_date ? dateFmt.format(new Date(`${p.next_recommended_date}T00:00:00`)) : '—'}
          {p.suggested_period_label ? ` · ${p.suggested_period_label}` : null}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onCreateBilling(p.client_id, p.id)}
        className="shrink-0 rounded-lg border border-slate-600 bg-slate-800/50 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
      >
        {invoiceLabel}
      </button>
    </div>
  )
}

export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const navigate = useNavigate()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { payments, loading: loadingPayments, error: paymentsError } = usePayments(userId, isSuperadmin, { onlyActive: true })
  const { billings, billingItems, loading: loadingBillings, error: billingsError } = useBillings(userId, isSuperadmin)
  const { clients, loading: loadingClients, error: clientsError } = useClients(userId, isSuperadmin)

  const locale = localeForIntl(i18n.language)
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale])
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const now = new Date()
  const currentMonth = now.toISOString().slice(0, 7)
  const qStartMonth = Math.floor(now.getMonth() / 3) * 3
  const qEndMonth = qStartMonth + 2
  const thisYear = now.getFullYear()

  const dueThisMonth = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.interval_slug === 'monthly' &&
          p.requires_invoicing &&
          p.next_recommended_date &&
          p.next_recommended_date.slice(0, 7) === currentMonth,
      ),
    [payments, currentMonth],
  )

  const dueThisQuarter = useMemo(
    () =>
      payments.filter((p) => {
        if (p.interval_slug !== 'quartely') return false
        if (!p.requires_invoicing || !p.next_recommended_date) return false
        const [y, m] = p.next_recommended_date.split('-').map(Number)
        const month = m - 1
        return y === thisYear && month >= qStartMonth && month <= qEndMonth
      }),
    [payments, qEndMonth, qStartMonth, thisYear],
  )

  const forgottenMonthly = useMemo(
    () =>
      payments.filter((p) => {
        if (!p.requires_invoicing || !p.next_recommended_date) return false
        if (p.interval_slug !== 'monthly') return false
        return p.next_recommended_date.slice(0, 7) < currentMonth
      }),
    [payments, currentMonth],
  )

  const groupedMonth = useMemo(
    () =>
      dueThisMonth.reduce<Record<string, typeof dueThisMonth>>((acc, p) => {
        const key = p.client_id
        if (!acc[key]) acc[key] = []
        acc[key].push(p)
        return acc
      }, {}),
    [dueThisMonth],
  )

  const groupedQuarter = useMemo(
    () =>
      dueThisQuarter.reduce<Record<string, typeof dueThisQuarter>>((acc, p) => {
        const key = p.client_id
        if (!acc[key]) acc[key] = []
        acc[key].push(p)
        return acc
      }, {}),
    [dueThisQuarter],
  )

  const groupedForgotten = useMemo(
    () =>
      forgottenMonthly.reduce<Record<string, typeof forgottenMonthly>>((acc, p) => {
        const key = p.client_id
        if (!acc[key]) acc[key] = []
        acc[key].push(p)
        return acc
      }, {}),
    [forgottenMonthly],
  )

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

  const goToCreateBilling = (clientId: string, paymentId: string) => {
    const params = new URLSearchParams({
      create: '1',
      clientId,
      paymentId,
    })
    navigate(`/billings?${params.toString()}`)
  }

  if (!userId) return null

  const renderClientGroups = (
    grouped: Record<
      string,
      {
        client_name?: string
        id: string
        client_id: string
        description: string | null
        next_recommended_date: string | null
        suggested_period_label: string | null
      }[]
    >,
  ) => (
    <div className="space-y-3">
      {Object.entries(grouped).map(([clientId, rows]) => (
        <div key={clientId} className="rounded-xl border border-slate-800/70 bg-slate-950/30 px-3 py-2">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {rows[0]?.client_name || t('dashboard.clientFallback')}
          </div>
          <div>
            {rows.map((p) => (
              <InvoiceRow
                key={p.id}
                p={p}
                onCreateBilling={goToCreateBilling}
                dateFmt={dateFmt}
                noDescription={t('dashboard.noDescription')}
                invoiceLabel={t('dashboard.invoice')}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )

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

      {!loadingPayments && !paymentsError && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SectionCard
            title={t('dashboard.forgottenTitle')}
            description={t('dashboard.forgottenDesc')}
            className="lg:col-span-2"
          >
            {forgottenMonthly.length === 0 ? (
              <EmptyState message={t('dashboard.forgottenEmpty')} />
            ) : (
              renderClientGroups(groupedForgotten)
            )}
          </SectionCard>

          <SectionCard title={t('dashboard.monthlyTitle')} description={t('dashboard.monthlyDesc')}>
            {dueThisMonth.length === 0 ? (
              <EmptyState message={t('dashboard.monthlyEmpty')} />
            ) : (
              renderClientGroups(groupedMonth)
            )}
          </SectionCard>

          <SectionCard title={t('dashboard.quarterlyTitle')} description={t('dashboard.quarterlyDesc')}>
            {dueThisQuarter.length === 0 ? (
              <EmptyState message={t('dashboard.quarterlyEmpty')} />
            ) : (
              renderClientGroups(groupedQuarter)
            )}
          </SectionCard>
        </div>
      )}
    </div>
  )
}
