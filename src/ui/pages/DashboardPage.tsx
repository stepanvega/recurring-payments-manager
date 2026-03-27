import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Icon } from '@/components/common/Icon'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { usePayments } from '@/hooks/usePayments'
import { useBillings } from '@/hooks/useBillings'

type BillingStatus = 'planned' | 'invoiced' | 'paid'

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
  const { billings, loading: loadingBillings, error: billingsError } = useBillings(userId, isSuperadmin)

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

  const monthBillings = useMemo(() => billings.filter((b) => b.billing_date.slice(0, 7) === currentMonth), [billings, currentMonth])
  const totalByStatus = useMemo(() => {
    const base: Record<BillingStatus, number> = { planned: 0, invoiced: 0, paid: 0 }
    for (const b of monthBillings) {
      if (b.status === 'planned' || b.status === 'invoiced' || b.status === 'paid') {
        base[b.status] += Number(b.total_amount ?? 0)
      }
    }
    return base
  }, [monthBillings])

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

      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/25 p-4 ring-1 ring-slate-800/60">
          <div className="flex items-start gap-3">
            <Icon name="schedule" size={28} className="shrink-0 text-slate-400" />
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wide text-slate-500">{t('dashboard.plannedThisMonth')}</div>
              <div className="mt-1 text-xl font-semibold text-slate-100">{czk.format(totalByStatus.planned)}</div>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/25 p-4 ring-1 ring-slate-800/60">
          <div className="flex items-start gap-3">
            <Icon name="description" size={28} className="shrink-0 text-slate-400" />
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wide text-slate-500">{t('dashboard.invoicedThisMonth')}</div>
              <div className="mt-1 text-xl font-semibold text-slate-100">{czk.format(totalByStatus.invoiced)}</div>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/25 p-4 ring-1 ring-slate-800/60">
          <div className="flex items-start gap-3">
            <Icon name="check_circle" size={28} className="shrink-0 text-slate-400" />
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wide text-slate-500">{t('dashboard.paidThisMonth')}</div>
              <div className="mt-1 text-xl font-semibold text-slate-100">{czk.format(totalByStatus.paid)}</div>
            </div>
          </div>
        </div>
      </section>

      {(loadingPayments || loadingBillings) && (
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/25 p-6 text-sm text-slate-400 ring-1 ring-slate-800/60">
          {t('dashboard.loading')}
        </div>
      )}
      {(paymentsError || billingsError) && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {paymentsError || billingsError}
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
