import React, { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { localeForIntl } from '@/i18n/locale'
import { useClients } from '@/hooks/useClients'
import { usePayments } from '@/hooks/usePayments'
import { supabase } from '@/supabaseClient'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'
import { PageTitleWithCount } from '@/ui/components/PageTitleWithCount'
import { SelectField } from '@/ui/components/SelectField'

function CreditCardIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={1.5}
      stroke="currentColor"
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"
      />
    </svg>
  )
}

export function OverviewPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { clients } = useClients(userId, isSuperadmin)
  const { payments, loading, error, refetch } = usePayments(userId, isSuperadmin)
  const [deletingPaymentId, setDeletingPaymentId] = useState<string | null>(null)

  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const [clientFilter, setClientFilter] = useState('all')
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all')

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (clientFilter !== 'all' && p.client_id !== clientFilter) return false
      if (activeFilter === 'active' && !p.is_active) return false
      if (activeFilter === 'inactive' && p.is_active) return false
      return true
    })
  }, [payments, clientFilter, activeFilter])

  const clientFilterOptions = useMemo(
    () => [
      { value: 'all', label: t('paymentsPage.allClients') },
      ...clients.map((c) => ({ value: c.id, label: c.company_name })),
    ],
    [clients, t],
  )

  const activeFilterOptions = useMemo(
    () => [
      { value: 'all', label: t('paymentsPage.allStatuses') },
      { value: 'active', label: t('paymentsPage.activeOnly') },
      { value: 'inactive', label: t('paymentsPage.inactiveOnly') },
    ],
    [t],
  )

  const handleDeletePayment = async (paymentId: string) => {
    const ok = window.confirm(t('paymentsPage.deleteConfirm'))
    if (!ok) return
    setDeletingPaymentId(paymentId)
    let query = supabase.from('payments').delete().eq('id', paymentId)
    if (!isSuperadmin) {
      if (!userId) return
      query = query.eq('user_id', userId)
    }
    const { error: deleteError } = await query
    setDeletingPaymentId(null)
    if (deleteError) {
      window.alert(deleteError.message)
      return
    }
    refetch()
  }

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <PageTitleWithCount title={t('paymentsPage.title')} count={payments.length} />
          <p className="mt-1 text-sm text-slate-400">
            {isSuperadmin ? t('paymentsPage.subtitleSuperadmin') : t('paymentsPage.subtitleUser')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/payments/new')}
          className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors"
        >
          {t('paymentsPage.addNewPayment')}
        </button>
      </header>

      {loading && (
        <div className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70 p-8 text-center text-slate-400">
          {t('paymentsPage.loading')}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-red-500/10 ring-1 ring-red-500/30 p-4 text-red-300 text-sm">
          {error}
        </div>
      )}

      {!loading && !error && payments.length === 0 && (
        <div className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70 p-12 flex flex-col items-center justify-center gap-4">
          <div className="rounded-full bg-slate-800/70 p-4 text-slate-500">
            <CreditCardIcon className="h-10 w-10" />
          </div>
          <p className="text-sm text-slate-400">{t('paymentsPage.empty')}</p>
          <button
            type="button"
            onClick={() => navigate('/payments/new')}
            className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors"
          >
            {t('paymentsPage.addNewPayment')}
          </button>
        </div>
      )}

      {!loading && !error && payments.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <SelectField
              value={clientFilter}
              onChange={setClientFilter}
              options={clientFilterOptions}
              compact
            />
            <SelectField
              value={activeFilter}
              onChange={(next) => setActiveFilter(next as 'all' | 'active' | 'inactive')}
              options={activeFilterOptions}
              compact
            />
          </div>

          <div className="space-y-3">
            {filteredPayments.map((row) => (
              <article
                key={row.id}
                className="rounded-2xl border border-slate-800/80 bg-slate-950/25 p-4 ring-1 ring-slate-800/60 sm:p-5"
              >
                {/* Row 1 — client, description, billing amount */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    <h2 className="text-base font-semibold leading-snug text-slate-100 sm:text-lg">
                      {row.client_name || '—'}
                    </h2>
                    <p className="text-sm leading-relaxed text-slate-300">
                      {row.description?.trim() ? row.description : t('dashboard.noDescription')}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-slate-900/50 px-4 py-3 text-right ring-1 ring-slate-700/80 sm:min-w-[10rem]">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {t('paymentsPage.metaAmount')}
                    </span>
                    <p className="mt-1 text-xl font-semibold tabular-nums text-slate-50 sm:text-2xl">
                      {czk.format(row.billing_amount)}
                    </p>
                  </div>
                </div>

                {/* Row 2 — meta, billing interval, actions */}
                <div className="mt-4 flex flex-col gap-4 border-t border-slate-800/70 pt-4 sm:flex-row sm:items-end sm:justify-between">
                  <dl
                    className={`grid flex-1 grid-cols-2 gap-x-4 gap-y-3 text-xs sm:grid-cols-3 ${isSuperadmin ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
                  >
                    <div>
                      <dt className="font-medium uppercase tracking-wide text-slate-500">{t('paymentsPage.metaType')}</dt>
                      <dd className="mt-0.5 text-slate-300">{row.type_label || '—'}</dd>
                    </div>
                    <div>
                      <dt className="font-medium uppercase tracking-wide text-slate-500">{t('paymentsPage.metaActive')}</dt>
                      <dd className="mt-0.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            row.is_active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700/50 text-slate-400'
                          }`}
                        >
                          {row.is_active ? t('common.yes') : t('common.no')}
                        </span>
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium uppercase tracking-wide text-slate-500">{t('paymentsPage.primaryInterval')}</dt>
                      <dd className="mt-0.5 text-slate-300">
                        {translatePaymentIntervalLabel(row.interval_slug, row.interval_label ?? '', t)}
                      </dd>
                    </div>
                    {isSuperadmin && (
                      <div>
                        <dt className="font-medium uppercase tracking-wide text-slate-500">{t('common.owner')}</dt>
                        <dd className="mt-0.5 truncate text-slate-300" title={row.owner_display ?? undefined}>
                          {row.owner_display ?? '—'}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="flex shrink-0 flex-row justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(`/payments/${row.id}/edit`)}
                      className="rounded-xl border border-slate-600 bg-slate-900/40 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-800/60 sm:min-w-[5.5rem]"
                    >
                      {t('common.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeletePayment(row.id)}
                      disabled={deletingPaymentId === row.id}
                      className="rounded-xl border border-rose-700/60 bg-rose-950/20 px-3 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-950/40 disabled:opacity-50 sm:min-w-[5.5rem]"
                    >
                      {deletingPaymentId === row.id ? t('common.deleting') : t('common.delete')}
                    </button>
                  </div>
                </div>
              </article>
            ))}

            {filteredPayments.length === 0 && (
              <div className="rounded-2xl border border-dashed border-slate-700/80 bg-slate-950/20 px-4 py-10 text-center text-sm text-slate-400 ring-1 ring-slate-800/50">
                {t('paymentsPage.emptyFiltered')}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
