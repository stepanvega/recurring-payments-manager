import React, { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { Icon } from '@/components/common/Icon'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { useClients } from '@/hooks/useClients'
import { usePayments, type PaymentRow } from '@/hooks/usePayments'
import { AddBillingItemModal } from '@/ui/components/AddBillingItemModal'
import { BillingItemsSection, type DraftBillingItem } from '@/ui/components/BillingItemsSection'
import { SelectField } from '@/ui/components/SelectField'
import { supabase } from '@/supabaseClient'

export function CreateBillingPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { clients } = useClients(userId, isSuperadmin)
  const { payments: availablePayments } = usePayments(userId, isSuperadmin, { onlyActive: true })

  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])
  const todayIso = new Date().toISOString().slice(0, 10)

  const [clientId, setClientId] = useState('')
  const [title, setTitle] = useState('')
  const [billingDate, setBillingDate] = useState(todayIso)
  const [items, setItems] = useState<DraftBillingItem[]>([])
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedClient = clients.find((c) => c.id === clientId)
  const addedPaymentIds = useMemo(() => new Set(items.map((i) => i.payment_id)), [items])
  const paymentsForAdd = useMemo(
    () => availablePayments.filter((p) => p.client_id === clientId && !addedPaymentIds.has(p.id)),
    [availablePayments, clientId, addedPaymentIds],
  )

  const total = items.reduce((sum, i) => sum + Number(i.amount_at_time ?? 0), 0)

  const clientOptions = useMemo(
    () => clients.map((c) => ({ value: c.id, label: c.company_name })),
    [clients],
  )

  const handleClientChange = (nextClientId: string) => {
    setClientId(nextClientId)
    setItems([])
  }

  const handleAddPayment = (payment: PaymentRow) => {
    setItems((prev) => [
      ...prev,
      {
        id: `draft:${payment.id}`,
        payment_id: payment.id,
        amount_at_time: Number(payment.billing_amount ?? 0),
        description: payment.description || t('dashboard.noDescription'),
        payment,
      },
    ])
  }

  const handleRemoveItem = (_itemId: string, paymentId: string) => {
    setItems((prev) => prev.filter((i) => i.payment_id !== paymentId))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!clientId) return setError(t('createBilling.errorSelectClient'))
    if (!billingDate) return setError(t('createBilling.errorSelectDate'))
    if (items.length === 0) return setError(t('createBilling.errorSelectPayment'))
    if (!userId) return

    const billingOwnerId = selectedClient?.user_id ?? userId
    setSubmitting(true)

    const { data: billing, error: createError } = await supabase
      .from('billings')
      .insert({
        client_id: clientId,
        user_id: billingOwnerId,
        title: title.trim() || null,
        billing_date: billingDate,
        status: 'planned',
      })
      .select('id')
      .single()

    if (createError || !billing?.id) {
      setSubmitting(false)
      setError(createError?.message ?? t('createBilling.createFailed'))
      return
    }

    const payload = items.map((item) => ({
      billing_id: billing.id,
      payment_id: item.payment_id,
      amount_at_time: Number(item.amount_at_time ?? 0),
    }))
    const { error: itemsError } = await supabase.from('billing_items').insert(payload)

    setSubmitting(false)
    if (itemsError) {
      setError(itemsError.message)
      return
    }

    navigate('/billings')
  }

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">{t('createBillingPage.title')}</h1>
          <Link to="/billings" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
            ← {t('billingsPage.title')}
          </Link>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="billing-client" className="mb-1.5 block text-sm font-medium text-slate-300">
              {t('createBilling.client')}
            </label>
            <SelectField
              id="billing-client"
              value={clientId}
              onChange={handleClientChange}
              options={clientOptions}
              placeholder={t('common.selectClient')}
              disabled={submitting}
            />
          </div>
          <div>
            <label htmlFor="billing-title" className="mb-1.5 block text-sm font-medium text-slate-300">
              {t('createBilling.billingTitle')}
            </label>
            <input
              id="billing-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('createBilling.billingTitlePlaceholder')}
              className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
              disabled={submitting}
            />
          </div>
          <div>
            <label htmlFor="billing-date" className="mb-1.5 block text-sm font-medium text-slate-300">
              {t('createBilling.billingDate')}
            </label>
            <input
              id="billing-date"
              type="date"
              value={billingDate}
              onChange={(e) => setBillingDate(e.target.value)}
              className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
              disabled={submitting}
            />
          </div>
        </div>

        {!clientId ? (
          <div className="rounded-2xl border border-dashed border-slate-700/80 bg-slate-950/20 px-6 py-12 text-center ring-1 ring-slate-800/50">
            <Icon name="person_search" size={40} className="mx-auto text-slate-500" />
            <p className="mt-4 text-sm text-slate-400">{t('createBillingPage.selectClientFirst')}</p>
          </div>
        ) : (
          <BillingItemsSection
            items={items}
            totalFormatted={czk.format(total)}
            canEdit
            onRemove={handleRemoveItem}
            onAddClick={() => setAddModalOpen(true)}
          />
        )}

        <div className="flex justify-end gap-2">
          <Link
            to="/billings"
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            {t('common.cancel')}
          </Link>
          <button
            type="submit"
            disabled={submitting || !clientId || items.length === 0}
            className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-50"
          >
            {submitting ? t('common.saving') : t('createBillingPage.createBilling')}
          </button>
        </div>
      </form>

      <AddBillingItemModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        payments={paymentsForAdd}
        onAdd={handleAddPayment}
      />
    </div>
  )
}
