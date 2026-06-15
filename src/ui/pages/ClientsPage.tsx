import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { useClients } from '@/hooks/useClients'
import { useClientBillingCycles } from '@/hooks/useIntervalCatalogs'
import { useBillingItems } from '@/hooks/useBillingItems'
import { AddClientModal } from '@/ui/components/AddClientModal'
import { DeleteClientModal } from '@/ui/components/DeleteClientModal'
import { SegmentField } from '@/ui/components/SegmentField'
import { supabase } from '@/supabaseClient'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'
import { PageTitleWithCount } from '@/ui/components/PageTitleWithCount'

function ChevronDown(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden="true" {...props}>
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 10.94l3.71-3.71a.75.75 0 1 1 1.08 1.04l-4.25 4.25a.75.75 0 0 1-1.06 0L5.21 8.27a.75.75 0 0 1 .02-1.06Z"
        clipRule="evenodd"
      />
    </svg>
  )
}

function UserIcon(props: React.SVGProps<SVGSVGElement>) {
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
        d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
      />
    </svg>
  )
}

export function ClientsPage() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { clients, loading, error, refetch } = useClients(userId, isSuperadmin)
  const { billingItems: activeBillingItems, loading: loadingBillingItems, refetch: refetchBillingItems } = useBillingItems(
    userId,
    isSuperadmin,
    { onlyActive: true },
  )
  const { options: clientBillingCycles } = useClientBillingCycles()
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [deleteModalClient, setDeleteModalClient] = useState<{ id: string; companyName: string } | null>(null)
  const [deleteBillingsCount, setDeleteBillingsCount] = useState(0)
  const [deleteBillingItemsCount, setDeleteBillingItemsCount] = useState(0)
  const [loadingDeleteCounts, setLoadingDeleteCounts] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [expandedClientId, setExpandedClientId] = useState<string | null>(null)
  const [deletingClientId, setDeletingClientId] = useState<string | null>(null)
  const [savingBillingCycleId, setSavingBillingCycleId] = useState<string | null>(null)
  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const cycleOptions = useMemo(
    () =>
      clientBillingCycles.map((iv) => ({
        value: iv.id,
        label: translatePaymentIntervalLabel(iv.slug, iv.label, t),
      })),
    [clientBillingCycles, t],
  )

  useEffect(() => {
    if (!deleteModalClient || !userId) return

    let cancelled = false
    setLoadingDeleteCounts(true)
    setDeleteBillingsCount(0)
    setDeleteBillingItemsCount(0)
    setDeleteError(null)

    void (async () => {
      let billingsQuery = supabase
        .from('billings')
        .select('id', { count: 'exact', head: true })
        .eq('client_id', deleteModalClient.id)
      let billingItemsQuery = supabase
        .from('billing_items')
        .select('id', { count: 'exact', head: true })
        .eq('client_id', deleteModalClient.id)

      if (!isSuperadmin) {
        billingsQuery = billingsQuery.eq('user_id', userId)
        billingItemsQuery = billingItemsQuery.eq('user_id', userId)
      }

      const [billingsRes, billingItemsRes] = await Promise.all([billingsQuery, billingItemsQuery])

      if (cancelled) return

      if (billingsRes.error || billingItemsRes.error) {
        setDeleteError(billingsRes.error?.message ?? billingItemsRes.error?.message ?? null)
        setLoadingDeleteCounts(false)
        return
      }

      setDeleteBillingsCount(billingsRes.count ?? 0)
      setDeleteBillingItemsCount(billingItemsRes.count ?? 0)
      setLoadingDeleteCounts(false)
    })()

    return () => {
      cancelled = true
    }
  }, [deleteModalClient, isSuperadmin, userId])

  const openDeleteModal = (clientId: string, companyName: string) => {
    setDeleteModalClient({ id: clientId, companyName })
  }

  const closeDeleteModal = () => {
    if (deletingClientId) return
    setDeleteModalClient(null)
    setDeleteError(null)
    setLoadingDeleteCounts(false)
  }

  const handleConfirmDeleteClient = async () => {
    if (!deleteModalClient || !userId) return

    setDeletingClientId(deleteModalClient.id)
    setDeleteError(null)

    let query = supabase.from('clients').delete().eq('id', deleteModalClient.id)
    if (!isSuperadmin) query = query.eq('user_id', userId)

    const { error: deleteErr } = await query
    setDeletingClientId(null)

    if (deleteErr) {
      setDeleteError(deleteErr.message)
      return
    }

    setExpandedClientId((id) => (id === deleteModalClient.id ? null : id))
    setDeleteModalClient(null)
    refetch()
  }

  const handleBillingCycleChange = async (clientId: string, nextCycleId: string) => {
    if (!userId) return
    const client = clients.find((c) => c.id === clientId)
    if (!client || client.client_billing_cycle === nextCycleId) return
    setSavingBillingCycleId(clientId)
    const todayIso = new Date().toISOString().slice(0, 10)
    let query = supabase.from('clients').update({ client_billing_cycle: nextCycleId }).eq('id', clientId)
    if (!isSuperadmin) query = query.eq('user_id', userId)
    const { error: updateError } = await query
    if (updateError) {
      setSavingBillingCycleId(null)
      window.alert(updateError.message)
      return
    }
    const { error: historyError } = await supabase.from('client_billing_cycle_history').insert({
      client_id: clientId,
      client_billing_cycle: nextCycleId,
      effective_from: todayIso,
    })
    setSavingBillingCycleId(null)
    if (historyError) {
      window.alert(historyError.message)
      return
    }
    refetch()
    refetchBillingItems()
  }

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <PageTitleWithCount title={t('clientsPage.title')} count={clients.length} />
          <p className="mt-1 text-sm text-slate-400">
            {isSuperadmin ? t('clientsPage.subtitleSuperadmin') : t('clientsPage.subtitleUser')}
          </p>
        </div>
        {clients.length > 0 && (
          <button type="button" onClick={() => setAddModalOpen(true)} className="btn-primary-gold">
            {t('clientsPage.addClient')}
          </button>
        )}
      </header>

      {loading && (
        <div className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70 p-8 text-center text-slate-400">
          {t('clientsPage.loading')}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-red-500/10 ring-1 ring-red-500/30 p-4 text-red-300 text-sm">{error}</div>
      )}

      {!loading && !error && clients.length === 0 && (
        <div className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70 p-12 flex flex-col items-center justify-center gap-4">
          <div className="rounded-full bg-slate-800/70 p-4 text-slate-500">
            <UserIcon className="h-10 w-10" />
          </div>
          <p className="text-sm text-slate-400">{t('clientsPage.empty')}</p>
          <button type="button" onClick={() => setAddModalOpen(true)} className="btn-primary-gold">
            {t('clientsPage.addFirstClient')}
          </button>
        </div>
      )}

      {!loading && !error && clients.length > 0 && (
        <div className="overflow-hidden rounded-2xl ring-1 ring-slate-800/70 divide-y divide-slate-800">
          <div className="flex items-center gap-4 px-4 py-2.5 bg-slate-900/30 text-xs font-semibold uppercase tracking-wide text-slate-300">
            <div className="flex-1 min-w-0">{t('clientsPage.companyName')}</div>
            <div className="hidden w-36 shrink-0 md:block">{t('clientsPage.billingCycle')}</div>
            {isSuperadmin && <div className="w-40 shrink-0">{t('common.owner')}</div>}
            <div className="w-52 shrink-0 text-right">{t('clientsPage.activePaymentTemplates')}</div>
            <div className="w-6 shrink-0" aria-hidden />
          </div>
          {clients.map((row) => {
            const isExpanded = expandedClientId === row.id
            const clientBillingItems = activeBillingItems.filter((p) => p.client_id === row.id)
            const billingCycleLabel = translatePaymentIntervalLabel(
              row.client_billing_cycle_slug ?? 'monthly',
              row.client_billing_cycle_label ?? '',
              t,
            )
            return (
              <div key={row.id} className="bg-slate-950/10">
                <button
                  type="button"
                  onClick={() => setExpandedClientId((id) => (id === row.id ? null : row.id))}
                  className="flex w-full items-center gap-4 px-4 py-2.5 text-left text-sm hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex-1 min-w-0 min-h-0">
                    <span className="font-medium text-slate-100 truncate">{row.company_name}</span>
                  </div>
                  <div className="hidden w-36 shrink-0 text-slate-400 md:block">{billingCycleLabel}</div>
                  {isSuperadmin && (
                    <div className="w-40 shrink-0 text-slate-400 truncate">{row.owner_display ?? '—'}</div>
                  )}
                  <div
                    className="flex w-52 shrink-0 items-center justify-end gap-2 text-xs text-slate-400"
                    title={t('clientsPage.activeCountTitle', { count: clientBillingItems.length })}
                  >
                    <span>{t('clientsPage.activePaymentTemplates')}</span>
                    <span className="inline-flex shrink-0 items-center justify-center min-w-[1.125rem] h-5 rounded-full bg-slate-800/70 px-1.5 text-[10px] font-semibold leading-none text-slate-300 ring-1 ring-slate-700/80">
                      {clientBillingItems.length}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </button>
                {isExpanded && (
                  <div className="border-t border-slate-800/70 bg-slate-900/20 px-4 py-3 space-y-4">
                    <div>
                      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {t('clientsPage.billingCycle')}
                      </span>
                      <SegmentField
                        id={`client-billing-cycle-${row.id}`}
                        value={row.client_billing_cycle}
                        onChange={(next) => handleBillingCycleChange(row.id, next)}
                        options={cycleOptions}
                        disabled={savingBillingCycleId === row.id || cycleOptions.length === 0}
                        aria-label={t('clientsPage.billingCycle')}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        {t('clientsPage.activePayments')}
                      </h3>
                      <button
                        type="button"
                        onClick={() => openDeleteModal(row.id, row.company_name)}
                        disabled={deletingClientId === row.id || deleteModalClient?.id === row.id}
                        className="rounded-lg border border-rose-700/70 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
                      >
                        {deletingClientId === row.id ? t('common.deleting') : t('clientsPage.deleteClient')}
                      </button>
                    </div>
                    {loadingBillingItems ? (
                      <p className="text-sm text-slate-400">{t('clientsPage.loadingPayments')}</p>
                    ) : clientBillingItems.length === 0 ? (
                      <p className="text-sm text-slate-400">{t('clientsPage.noActivePayments')}</p>
                    ) : (
                      <div className="overflow-x-auto rounded-lg ring-1 ring-slate-800/70">
                        <table className="min-w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs uppercase tracking-wide text-slate-400 bg-slate-900/50">
                              <th className="px-4 py-2">{t('clientsPage.colDescription')}</th>
                              <th className="px-4 py-2">{t('clientsPage.colType')}</th>
                              <th className="px-4 py-2">{t('clientsPage.colAmount')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {clientBillingItems.map((p) => (
                              <tr key={p.id} className="border-t border-slate-800/70">
                                <td className="px-4 py-2 text-slate-200">{p.description || t('dashboard.noDescription')}</td>
                                <td className="px-4 py-2 text-slate-300">{p.type_label || '—'}</td>
                                <td className="px-4 py-2 text-slate-300">{czk.format(p.billing_amount)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <AddClientModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        userId={userId}
        onSuccess={refetch}
      />

      <DeleteClientModal
        isOpen={deleteModalClient !== null}
        onClose={closeDeleteModal}
        clientName={deleteModalClient?.companyName ?? ''}
        billingsCount={deleteBillingsCount}
        billingItemsCount={deleteBillingItemsCount}
        loadingCounts={loadingDeleteCounts}
        deleting={deletingClientId !== null}
        deleteError={deleteError}
        onConfirm={handleConfirmDeleteClient}
      />
    </div>
  )
}
