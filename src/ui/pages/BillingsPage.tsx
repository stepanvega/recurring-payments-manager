import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { useBillings } from '@/hooks/useBillings'
import { useClients } from '@/hooks/useClients'
import { usePayments } from '@/hooks/usePayments'
import { CreateBillingModal } from '@/ui/components/CreateBillingModal'
import { BillingDetailModal } from '@/ui/components/BillingDetailModal'
import { supabase } from '@/supabaseClient'

export function BillingsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { billings, loading, error, refetch } = useBillings(userId, isSuperadmin)
  const { clients } = useClients(userId, isSuperadmin)
  const { payments: availablePayments, refetch: refetchPayments } = usePayments(userId, isSuperadmin, { onlyActive: true })
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [detailBillingId, setDetailBillingId] = useState<string | null>(null)
  const [deletingBillingId, setDeletingBillingId] = useState<string | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [clientFilter, setClientFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'planned' | 'invoiced' | 'paid'>('all')

  const locale = localeForIntl(i18n.language)
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }), [locale])
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const statusMeta = useMemo(
    () =>
      ({
        planned: { label: t('billingStatus.planned'), className: 'bg-sky-500/20 text-sky-300' },
        invoiced: { label: t('billingStatus.invoiced'), className: 'bg-emerald-500/20 text-emerald-300' },
        paid: { label: t('billingStatus.paid'), className: 'bg-violet-500/20 text-violet-300' },
      }) as const,
    [t, i18n.language],
  )

  const createFromQuery = searchParams.get('create') === '1'
  const initialClientId = searchParams.get('clientId') ?? undefined
  const paymentId = searchParams.get('paymentId')
  const initialPaymentIds = paymentId ? [paymentId] : undefined

  useEffect(() => {
    if (createFromQuery) setCreateModalOpen(true)
  }, [createFromQuery])

  if (!userId) return null

  const handleSuccess = () => {
    refetch()
    refetchPayments()
  }
  const handleCloseCreateModal = () => {
    setCreateModalOpen(false)
    if (createFromQuery) setSearchParams({}, { replace: true })
  }

  const todayIso = new Date().toISOString().slice(0, 10)
  const filteredBillings = useMemo(() => {
    return billings.filter((b) => {
      if (clientFilter !== 'all' && b.client_id !== clientFilter) return false
      if (statusFilter !== 'all' && b.status !== statusFilter) return false
      return true
    })
  }, [billings, clientFilter, statusFilter])

  const handleDeleteBilling = async (billingId: string) => {
    const ok = window.confirm(t('billingsPage.deleteConfirm'))
    if (!ok) return

    setDeletingBillingId(billingId)

    const { error: itemsError } = await supabase.from('billing_items').delete().eq('billing_id', billingId)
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

    handleSuccess()
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">{t('billingsPage.title')}</h1>
          <p className="mt-1 text-sm text-slate-400">
            {isSuperadmin ? t('billingsPage.subtitleSuperadmin') : t('billingsPage.subtitleUser')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateModalOpen(true)}
          className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors"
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

      {!loading && !error && billings.length === 0 && (
        <div className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70 p-10 text-center">
          <p className="text-sm text-slate-400">{t('billingsPage.emptyList')}</p>
        </div>
      )}

      {!loading && !error && billings.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <select
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="rounded-xl border-0 bg-slate-800/50 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            >
              <option value="all">{t('billingsPage.allClients')}</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.company_name}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'planned' | 'invoiced' | 'paid')}
              className="rounded-xl border-0 bg-slate-800/50 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            >
              <option value="all">{t('billingsPage.allStatuses')}</option>
              <option value="planned">{t('billingStatus.planned')}</option>
              <option value="invoiced">{t('billingStatus.invoiced')}</option>
              <option value="paid">{t('billingStatus.paid')}</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl ring-1 ring-slate-800/70">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-800">
                <thead className="bg-slate-900/30">
                  <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-300">
                    <th className="px-4 py-3">{t('billingsPage.colTitle')}</th>
                    <th className="px-4 py-3">{t('billingsPage.colBillingDate')}</th>
                    <th className="px-4 py-3">{t('billingsPage.colCreated')}</th>
                    <th className="px-4 py-3">{t('billingsPage.colClient')}</th>
                    <th className="px-4 py-3">{t('billingsPage.colTotal')}</th>
                    <th className="px-4 py-3">{t('billingsPage.colStatus')}</th>
                    <th className="px-4 py-3" />
                    {isSuperadmin && <th className="px-4 py-3">{t('billingsPage.colOwner')}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-slate-950/10">
                  {filteredBillings.map((b) => {
                    const statusUi = statusMeta[b.status]
                    return (
                      <tr key={b.id} className="text-sm">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-100">
                          {b.title || t('billingsPage.noTitle')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                          <div className="inline-flex items-center gap-2">
                            <span>{dateFmt.format(new Date(b.billing_date))}</span>
                            {b.billing_date > todayIso && (
                              <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-xs font-medium text-sky-300">
                                {t('billingsPage.plannedBadge')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-300">{dateFmt.format(new Date(b.created_at))}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-100">{b.client_name}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-300">{czk.format(b.total_amount)}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusUi.className}`}>
                            {statusUi.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailBillingId(b.id)}
                              className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-800/60"
                            >
                              {t('common.detailEdit')}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBilling(b.id)}
                              disabled={deletingBillingId === b.id}
                              className="rounded-lg border border-rose-700/70 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                            >
                              {deletingBillingId === b.id ? t('common.deleting') : t('common.delete')}
                            </button>
                          </div>
                        </td>
                        {isSuperadmin && <td className="whitespace-nowrap px-4 py-3 text-slate-300">{b.owner_display ?? '—'}</td>}
                      </tr>
                    )
                  })}
                  {filteredBillings.length === 0 && (
                    <tr>
                      <td colSpan={isSuperadmin ? 8 : 7} className="px-4 py-6 text-center text-sm text-slate-400">
                        {t('billingsPage.emptyFiltered')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <CreateBillingModal
        isOpen={createModalOpen}
        onClose={handleCloseCreateModal}
        userId={userId}
        clients={clients}
        availablePayments={availablePayments}
        initialClientId={initialClientId}
        initialPaymentIds={initialPaymentIds}
        onSuccess={handleSuccess}
      />
      <BillingDetailModal
        isOpen={detailBillingId !== null}
        onClose={() => setDetailBillingId(null)}
        billingId={detailBillingId}
        availablePayments={availablePayments}
        onSaved={handleSuccess}
      />
    </div>
  )
}
