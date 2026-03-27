import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/ui/components/Modal'
import { localeForIntl } from '@/i18n/locale'
import type { ClientRow } from '@/hooks/useClients'
import type { PaymentRow } from '@/hooks/usePayments'
import { supabase } from '@/supabaseClient'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'

type CreateBillingModalProps = {
  isOpen: boolean
  onClose: () => void
  userId: string
  clients: ClientRow[]
  availablePayments: PaymentRow[]
  initialClientId?: string
  initialPaymentIds?: string[]
  onSuccess: () => void
}

export function CreateBillingModal({
  isOpen,
  onClose,
  userId,
  clients,
  availablePayments,
  initialClientId,
  initialPaymentIds,
  onSuccess,
}: CreateBillingModalProps) {
  const { t, i18n } = useTranslation()
  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])
  const noDesc = t('dashboard.noDescription')

  const todayIso = new Date().toISOString().slice(0, 10)
  const [clientId, setClientId] = useState('')
  const [title, setTitle] = useState('')
  const [billingDate, setBillingDate] = useState(todayIso)
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const clientPayments = useMemo(
    () => availablePayments.filter((p) => p.client_id === clientId),
    [clientId, availablePayments],
  )
  const suggestedPaymentIds = useMemo(
    () => clientPayments.filter((p) => p.requires_invoicing).map((p) => p.id),
    [clientPayments],
  )
  const selectAllSuggested = () => {
    setSelectedPaymentIds(suggestedPaymentIds)
  }

  const total = useMemo(
    () =>
      clientPayments
        .filter((p) => selectedPaymentIds.includes(p.id))
        .reduce((sum, p) => sum + Number(p.amount ?? 0), 0),
    [clientPayments, selectedPaymentIds],
  )

  const handleClose = () => {
    if (submitting) return
    setClientId('')
    setTitle('')
    setBillingDate(todayIso)
    setSelectedPaymentIds([])
    setError(null)
    onClose()
  }

  const togglePayment = (id: string) => {
    setSelectedPaymentIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!clientId) return setError(t('createBilling.errorSelectClient'))
    if (!billingDate) return setError(t('createBilling.errorSelectDate'))
    if (selectedPaymentIds.length === 0) return setError(t('createBilling.errorSelectPayment'))

    const selectedClient = clients.find((c) => c.id === clientId)
    const billingOwnerId = selectedClient?.user_id ?? userId
    const status = 'planned'

    setSubmitting(true)
    const { data: billing, error: createError } = await supabase
      .from('billings')
      .insert({
        client_id: clientId,
        user_id: billingOwnerId,
        title: title.trim() || null,
        billing_date: billingDate || todayIso,
        status,
      })
      .select('id')
      .single()

    if (createError || !billing?.id) {
      setSubmitting(false)
      setError(createError?.message ?? t('createBilling.createFailed'))
      return
    }

    const selectedRows = clientPayments.filter((p) => selectedPaymentIds.includes(p.id))
    const payload = selectedRows.map((p) => ({
      billing_id: billing.id,
      payment_id: p.id,
      amount_at_time: Number(p.amount ?? 0),
    }))
    const { error: updateError } = await supabase.from('billing_items').insert(payload)

    setSubmitting(false)
    if (updateError) {
      setError(updateError.message)
      return
    }

    onSuccess()
    handleClose()
  }

  useEffect(() => {
    if (!isOpen) return
    if (!initialClientId) return
    setClientId(initialClientId)
    const idsFromProps = (initialPaymentIds ?? []).filter((id) =>
      availablePayments.some((p) => p.id === id && p.client_id === initialClientId),
    )
    setSelectedPaymentIds(idsFromProps)
  }, [isOpen, initialClientId, initialPaymentIds, availablePayments])

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('createBilling.title')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>}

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

        <div>
          <label htmlFor="billing-client" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('createBilling.client')}
          </label>
          <select
            id="billing-client"
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value)
              const forClient = availablePayments
                .filter((p) => p.client_id === e.target.value && p.requires_invoicing)
                .map((p) => p.id)
              setSelectedPaymentIds(forClient)
            }}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            disabled={submitting}
          >
            <option value="">{t('common.selectClient')}</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.company_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-medium text-slate-300">{t('createBilling.paymentsTitle')}</div>
            <button
              type="button"
              onClick={selectAllSuggested}
              className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/30"
            >
              {t('createBilling.selectAllSuggested')}
            </button>
          </div>
          <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl bg-slate-800/30 p-3 ring-1 ring-slate-700/80">
            {clientId && clientPayments.length === 0 && (
              <div className="text-sm text-slate-400">{t('createBilling.noActivePayments')}</div>
            )}
            {!clientId && <div className="text-sm text-slate-400">{t('createBilling.selectClientFirst')}</div>}
            {clientPayments.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-slate-800/70">
                <input
                  type="checkbox"
                  checked={selectedPaymentIds.includes(p.id)}
                  onChange={() => togglePayment(p.id)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-slate-100 focus:ring-slate-500"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-slate-100">{p.description || noDesc}</div>
                  <div className="text-xs text-slate-400">
                    {p.type_label || t('createBilling.typeFallback')} -{' '}
                    {translatePaymentIntervalLabel(
                      p.interval_slug,
                      p.interval_label || t('createBilling.intervalFallback'),
                      t,
                    )}
                  </div>
                </div>
                {suggestedPaymentIds.includes(p.id) && (
                  <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-xs font-medium text-rose-300">
                    {t('createBilling.recommended')}
                  </span>
                )}
                <div className="text-sm font-medium text-slate-200">{czk.format(p.amount)}</div>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="text-sm text-slate-300">
            {t('createBilling.totalFormatted', { amount: czk.format(total) })}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              disabled={submitting}
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-50"
              disabled={submitting}
            >
              {submitting ? t('common.saving') : t('createBilling.create')}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
