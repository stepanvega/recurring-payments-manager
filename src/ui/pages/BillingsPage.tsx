import React, { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Icon } from '@/components/common/Icon'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { useCurrencyFormat } from '@/hooks/useCurrencyFormat'
import { useBillings } from '@/hooks/useBillings'
import { useClients } from '@/hooks/useClients'
import { useBillingItems } from '@/hooks/useBillingItems'
import { useBilledRecords } from '@/hooks/useBilledRecords'
import { buildSuggestedBillingGroups } from '@/utils/suggestedBillings'
import { SuggestedBillingSection } from '@/ui/components/SuggestedBillingSection'
import type { CoverageStatusLabels } from '@/ui/components/BillingItemPeriodDots'
import { supabase } from '@/supabaseClient'
import { PageTitleWithCount } from '@/ui/components/PageTitleWithCount'
import { SelectField } from '@/ui/components/SelectField'

export function BillingsPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { billings, billingItems, loading, error, refetch } = useBillings(userId, isSuperadmin)
  const { clients } = useClients(userId, isSuperadmin)
  const { billingItems: billingItemTemplates } = useBillingItems(userId, isSuperadmin, { onlyActive: true })
  const { billedRecords } = useBilledRecords(userId, isSuperadmin)
  const [deletingBillingId, setDeletingBillingId] = useState<string | null>(null)
  const [expandedBillingId, setExpandedBillingId] = useState<string | null>(null)
  const [clientFilter, setClientFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'planned' | 'invoiced' | 'paid'>('all')

  const locale = localeForIntl(i18n.language)
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale])
  const { formatCurrency } = useCurrencyFormat()

  const billingItemMap = useMemo(
    () => Object.fromEntries(billingItemTemplates.map((p) => [p.id, p])),
    [billingItemTemplates],
  )

  const statusMeta = useMemo(
    () =>
      ({
        planned: { label: t('billingStatus.planned'), className: 'bg-sky-500/20 text-sky-300' },
        invoiced: { label: t('billingStatus.invoiced'), className: 'bg-emerald-500/20 text-emerald-300' },
        paid: { label: t('billingStatus.paid'), className: 'bg-violet-500/20 text-violet-300' },
      }) as const,
    [t],
  )

  const todayIso = new Date().toISOString().slice(0, 10)
  const filteredBillings = useMemo(() => {
    return billings.filter((b) => {
      if (clientFilter !== 'all' && b.client_id !== clientFilter) return false
      if (statusFilter !== 'all' && b.status !== statusFilter) return false
      return true
    })
  }, [billings, clientFilter, statusFilter])

  const clientFilterOptions = useMemo(
    () => [
      { value: 'all', label: t('billingsPage.allClients') },
      ...clients.map((c) => ({ value: c.id, label: c.company_name })),
    ],
    [clients, t],
  )

  const statusFilterOptions = useMemo(
    () => [
      { value: 'all', label: t('billingsPage.allStatuses') },
      { value: 'planned', label: t('billingStatus.planned') },
      { value: 'invoiced', label: t('billingStatus.invoiced') },
      { value: 'paid', label: t('billingStatus.paid') },
    ],
    [t],
  )

  const coverageStatusLabels = useMemo<CoverageStatusLabels>(
    () => ({
      inactive: t('billingItemsPage.coverageInactive'),
      billed: t('billingItemsPage.coverageBilled'),
      future: t('billingItemsPage.coverageFuture'),
      planned: t('billingItemsPage.coveragePlanned'),
      missed: t('billingItemsPage.coverageMissed'),
    }),
    [t],
  )

  const suggestedGroups = useMemo(
    () =>
      buildSuggestedBillingGroups(
        clients,
        billingItemTemplates,
        billedRecords,
        todayIso,
        clientFilter,
      ),
    [clients, billingItemTemplates, billedRecords, todayIso, clientFilter],
  )

  if (!userId) return null

  const handleDeleteBilling = async (billingId: string) => {
    const ok = window.confirm(t('billingsPage.deleteConfirm'))
    if (!ok) return

    setDeletingBillingId(billingId)

    const { error: itemsError } = await supabase.from('billing_line_items').delete().eq('billing_id', billingId)
    if (itemsError) {
      setDeletingBillingId(null)
      window.alert(itemsError.message)
      return
    }

    const { error: billingError } = await supabase.from('billings').delete().eq('id', billingId)
    setDeletingBillingId(null)
    if (billingError) {
      window.alert(billingError.message)
      return
    }

    refetch()
  }

  const itemsForBilling = (billingId: string) =>
    billingItems.filter((item) => item.billing_id === billingId)

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <PageTitleWithCount title={t('billingsPage.title')} count={billings.length} />
          <p className="mt-1 text-sm text-slate-400">
            {isSuperadmin ? t('billingsPage.subtitleSuperadmin') : t('billingsPage.subtitleUser')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/billings/new')}
          className="btn-primary-gold"
        >
          {t('billingsPage.createNew')}
        </button>
      </header>

      {loading && (
        <div className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70 p-8 text-center text-slate-400">
          {t('billingsPage.loading')}
        </div>
      )}
      {error && <div className="rounded-2xl bg-red-500/10 ring-1 ring-red-500/30 p-4 text-red-300 text-sm">{error}</div>}

      {!loading && !error && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <SelectField
              value={clientFilter}
              onChange={setClientFilter}
              options={clientFilterOptions}
              compact
            />
            <SelectField
              value={statusFilter}
              onChange={(next) => setStatusFilter(next as 'all' | 'planned' | 'invoiced' | 'paid')}
              options={statusFilterOptions}
              compact
            />
          </div>

          <SuggestedBillingSection
            groups={suggestedGroups}
            billedRecords={billedRecords}
            coverageStatusLabels={coverageStatusLabels}
          />

          {billings.length === 0 ? (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-200">{t('billingsPage.allBillings')}</h2>
              <div className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70 p-10 text-center">
                <p className="text-sm text-slate-400">{t('billingsPage.emptyList')}</p>
              </div>
            </section>
          ) : (
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-200">{t('billingsPage.allBillings')}</h2>
            <div className="space-y-3">
            {filteredBillings.map((b) => {
              const statusUi = statusMeta[b.status]
              const lineItems = itemsForBilling(b.id)
              const isExpanded = expandedBillingId === b.id

              return (
                <article
                  key={b.id}
                  className="rounded-2xl border border-slate-800/80 bg-slate-950/25 p-4 ring-1 ring-slate-800/60 sm:p-5"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="min-w-0 text-base font-semibold leading-snug text-slate-100 sm:text-lg">
                          {b.title || t('billingsPage.noTitle')}
                        </h2>
                        <span
                          className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusUi.className}`}
                        >
                          {statusUi.label}
                        </span>
                      </div>
                      <p className="text-sm text-slate-300">{b.client_name}</p>
                    </div>
                    <div className="surface-bordered shrink-0 rounded-xl bg-slate-900/50 px-4 py-3 text-right ring-1 ring-slate-700/80 sm:min-w-[10rem]">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        {t('billingsPage.colTotal')}
                      </span>
                      <p className="mt-1 text-xl font-semibold tabular-nums text-slate-50 sm:text-2xl">
                        {formatCurrency(b.total_amount)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-col gap-4 border-t border-slate-800/70 pt-4 sm:flex-row sm:items-end sm:justify-between">
                    <dl
                      className={`grid flex-1 grid-cols-2 gap-x-4 gap-y-3 text-xs ${isSuperadmin ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
                    >
                      <div>
                        <dt className="font-medium uppercase tracking-wide text-slate-500">{t('billingsPage.colBillingDate')}</dt>
                        <dd className="mt-0.5 text-slate-300">
                          {dateFmt.format(new Date(b.billing_date))}
                          {b.billing_date > todayIso && (
                            <span className="ml-2 inline-flex rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] font-medium text-sky-300">
                              {t('billingsPage.plannedBadge')}
                            </span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-medium uppercase tracking-wide text-slate-500">{t('billingsPage.colCreated')}</dt>
                        <dd className="mt-0.5 text-slate-300">{dateFmt.format(new Date(b.created_at))}</dd>
                      </div>
                      {isSuperadmin && (
                        <div>
                          <dt className="font-medium uppercase tracking-wide text-slate-500">{t('billingsPage.colOwner')}</dt>
                          <dd className="mt-0.5 truncate text-slate-300">{b.owner_display ?? '—'}</dd>
                        </div>
                      )}
                    </dl>
                    <div className="flex shrink-0 flex-row justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/billings/${b.id}/edit`)}
                        className="rounded-xl border border-slate-600 bg-slate-900/40 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800/60 sm:min-w-[5.5rem]"
                      >
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBilling(b.id)}
                        disabled={deletingBillingId === b.id}
                        className="rounded-xl border border-rose-700/60 bg-rose-950/20 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-950/40 disabled:opacity-50 sm:min-w-[5.5rem]"
                      >
                        {deletingBillingId === b.id ? t('common.deleting') : t('common.delete')}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-slate-800/70 pt-3">
                    <button
                      type="button"
                      onClick={() => setExpandedBillingId(isExpanded ? null : b.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-1 text-left text-sm text-slate-300 hover:bg-slate-900/40"
                      aria-expanded={isExpanded}
                    >
                      <span>{t('billingsPage.lineItemsCount', { count: lineItems.length })}</span>
                      <Icon name={isExpanded ? 'expand_less' : 'expand_more'} size={20} className="text-slate-400" />
                    </button>
                    {isExpanded && (
                      <ul className="mt-2 space-y-2 rounded-xl bg-slate-900/30 p-3 ring-1 ring-slate-800/60">
                        {lineItems.length === 0 ? (
                          <li className="text-sm text-slate-500">{t('billingDetail.itemsEmpty')}</li>
                        ) : (
                          lineItems.map((item) => {
                            const template = item.billing_item_id ? billingItemMap[item.billing_item_id] : null
                            const label =
                              item.description?.trim() ||
                              template?.description?.trim() ||
                              t('dashboard.noDescription')
                            return (
                              <li
                                key={item.id}
                                className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/60 py-2 last:border-0"
                              >
                                <div className="min-w-0">
                                  <div className="text-sm text-slate-200">{label}</div>
                                  <div className="mt-0.5 text-xs text-slate-500">
                                    {item.billing_item_id
                                      ? template?.type_label || '—'
                                      : t('billingsPage.simpleLineItem')}
                                  </div>
                                </div>
                                <div className="text-sm font-medium tabular-nums text-slate-200">
                                  {formatCurrency(item.amount_at_time)}
                                </div>
                              </li>
                            )
                          })
                        )}
                      </ul>
                    )}
                  </div>
                </article>
              )
            })}

            {filteredBillings.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-700/80 bg-slate-950/20 px-4 py-10 text-center text-sm text-slate-400 ring-1 ring-slate-800/50">
                {t('billingsPage.emptyFiltered')}
              </div>
            )}
            </div>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
