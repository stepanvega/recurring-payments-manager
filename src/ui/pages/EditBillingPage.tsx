import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { useClients } from '@/hooks/useClients'
import { usePayments, type PaymentRow } from '@/hooks/usePayments'
import { AddBillingItemModal } from '@/ui/components/AddBillingItemModal'
import { BillingItemsSection, type DraftBillingItem } from '@/ui/components/BillingItemsSection'
import { SelectField } from '@/ui/components/SelectField'
import { supabase } from '@/supabaseClient'

type BillingStatus = 'planned' | 'invoiced' | 'paid'

export function EditBillingPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { id: billingId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { payments: availablePayments } = usePayments(userId, isSuperadmin, { onlyActive: true })
  const { clients } = useClients(userId, isSuperadmin)

  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const [clientName, setClientName] = useState('')
  const [clientId, setClientId] = useState('')
  const [title, setTitle] = useState('')
  const [billingDate, setBillingDate] = useState('')
  const [status, setStatus] = useState<BillingStatus>('planned')
  const [items, setItems] = useState<DraftBillingItem[]>([])
  const [deletedItemIds, setDeletedItemIds] = useState<string[]>([])
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isPlanned = status === 'planned'
  const addedPaymentIds = useMemo(() => new Set(items.map((i) => i.payment_id)), [items])
  const paymentsForAdd = useMemo(
    () => availablePayments.filter((p) => p.client_id === clientId && !addedPaymentIds.has(p.id)),
    [availablePayments, clientId, addedPaymentIds],
  )

  const total = items.reduce((sum, i) => sum + Number(i.amount_at_time ?? 0), 0)

  const statusOptions = useMemo(
    () => [
      { value: 'planned', label: t('billingStatus.planned') },
      { value: 'invoiced', label: t('billingStatus.invoiced') },
      { value: 'paid', label: t('billingStatus.paid') },
    ],
    [t],
  )

  useEffect(() => {
    if (!billingId || !userId) return
    let cancelled = false
    const run = async () => {
      setLoading(true)
      setError(null)
      const { data: billing, error: billingErr } = await supabase
        .from('billings')
        .select('id, client_id, billing_date, title, status')
        .eq('id', billingId)
        .single()

      if (cancelled) return
      if (billingErr || !billing) {
        setError(billingErr?.message ?? t('billingDetail.loadFailed'))
        setLoading(false)
        return
      }

      const { data: itemRows, error: itemsErr } = await supabase
        .from('billing_items')
        .select('id, payment_id, amount_at_time')
        .eq('billing_id', billingId)

      if (cancelled) return
      if (itemsErr) {
        setError(itemsErr.message)
        setLoading(false)
        return
      }

      const noDesc = t('dashboard.noDescription')
      const mapped: DraftBillingItem[] = (itemRows ?? []).map((it) => ({
        id: it.id,
        payment_id: it.payment_id,
        amount_at_time: Number(it.amount_at_time ?? 0),
        description: noDesc,
      }))

      const clientRow = clients.find((c) => c.id === billing.client_id)
      setClientName(clientRow?.company_name ?? 'Unknown')
      setClientId(billing.client_id)
      setTitle(billing.title ?? '')
      setBillingDate(String(billing.billing_date).slice(0, 10))
      setStatus((billing.status as BillingStatus) ?? 'planned')
      setItems(mapped)
      setDeletedItemIds([])
      setLoading(false)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [billingId, userId, clients, t])

  useEffect(() => {
    if (loading) return
    const noDesc = t('dashboard.noDescription')
    setItems((prev) =>
      prev.map((item) => {
        const payment = availablePayments.find((p) => p.id === item.payment_id)
        if (!payment) return item
        return {
          ...item,
          description: payment.description || noDesc,
          payment,
        }
      }),
    )
  }, [availablePayments, loading, t])

  const handleAddPayment = (payment: PaymentRow) => {
    setItems((prev) => [
      ...prev,
      {
        id: `new:${payment.id}`,
        payment_id: payment.id,
        amount_at_time: Number(payment.billing_amount ?? 0),
        description: payment.description || t('dashboard.noDescription'),
        payment,
      },
    ])
  }

  const handleRemoveItem = (itemId: string, paymentId: string) => {
    if (!itemId.startsWith('new:')) setDeletedItemIds((prev) => [...prev, itemId])
    setItems((prev) => prev.filter((i) => i.id !== itemId))
  }

  const handleAmountChange = (itemId: string, value: string) => {
    const normalized = Number(value.replace(',', '.'))
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, amount_at_time: Number.isNaN(normalized) ? 0 : normalized } : it,
      ),
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!billingId) return
    setSubmitting(true)
    setError(null)

    const { error: billingErr } = await supabase
      .from('billings')
      .update({ billing_date: billingDate, title: title.trim() || null, status })
      .eq('id', billingId)

    if (billingErr) {
      setSubmitting(false)
      setError(billingErr.message)
      return
    }

    if (deletedItemIds.length) {
      const { error: delErr } = await supabase.from('billing_items').delete().in('id', deletedItemIds)
      if (delErr) {
        setSubmitting(false)
        setError(delErr.message)
        return
      }
    }

    for (const item of items) {
      if (item.id.startsWith('new:')) {
        const { error: insErr } = await supabase.from('billing_items').insert({
          billing_id: billingId,
          payment_id: item.payment_id,
          amount_at_time: Number(item.amount_at_time ?? 0),
        })
        if (insErr) {
          setSubmitting(false)
          setError(insErr.message)
          return
        }
      } else {
        const { error: updErr } = await supabase
          .from('billing_items')
          .update({ amount_at_time: Number(item.amount_at_time ?? 0) })
          .eq('id', item.id)
        if (updErr) {
          setSubmitting(false)
          setError(updErr.message)
          return
        }
      }
    }

    setSubmitting(false)
    navigate('/billings')
  }

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('editBillingPage.title')}</h1>
        <Link to="/billings" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
          ← {t('billingsPage.title')}
        </Link>
      </header>

      {loading ? (
        <div className="rounded-2xl bg-slate-900/30 p-8 text-center text-sm text-slate-400 ring-1 ring-slate-800/70">
          {t('common.loading')}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('createBilling.client')}</label>
              <div className="rounded-xl bg-slate-800/30 px-4 py-2.5 text-sm text-slate-300 ring-1 ring-slate-700">{clientName}</div>
            </div>
            <div>
              <label htmlFor="edit-billing-title" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('createBilling.billingTitle')}
              </label>
              <input
                id="edit-billing-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
                disabled={submitting}
              />
            </div>
            <div>
              <label htmlFor="edit-billing-date" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('createBilling.billingDate')}
              </label>
              <input
                id="edit-billing-date"
                type="date"
                value={billingDate}
                onChange={(e) => setBillingDate(e.target.value)}
                className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
                disabled={submitting}
              />
            </div>
            <div>
              <label htmlFor="edit-billing-status" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('common.status')}
              </label>
              <SelectField
                id="edit-billing-status"
                value={status}
                onChange={(next) => setStatus(next as BillingStatus)}
                options={statusOptions}
                disabled={submitting}
              />
              {!isPlanned && <p className="mt-1 text-xs text-slate-400">{t('billingDetail.itemsPlannedNote')}</p>}
            </div>
          </div>

          <BillingItemsSection
            items={items}
            totalFormatted={czk.format(total)}
            canEdit={isPlanned}
            onRemove={handleRemoveItem}
            onAddClick={() => setAddModalOpen(true)}
            onAmountChange={isPlanned ? handleAmountChange : undefined}
          />

          <div className="flex justify-end gap-2">
            <Link
              to="/billings"
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              {t('common.cancel')}
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-50"
            >
              {submitting ? t('common.saving') : t('editBillingPage.saveChanges')}
            </button>
          </div>
        </form>
      )}

      <AddBillingItemModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        payments={paymentsForAdd}
        onAdd={handleAddPayment}
      />
    </div>
  )
}
