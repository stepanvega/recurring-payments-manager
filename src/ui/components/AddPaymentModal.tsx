import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'
import { supabase } from '@/supabaseClient'
import type { ClientRow } from '@/hooks/useClients'
import type { CatalogOption as IntervalOption } from '@/hooks/usePaymentIntervals'
import type { CatalogOption as TypeOption } from '@/hooks/usePaymentTypes'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'

type AddPaymentModalProps = {
  isOpen: boolean
  onClose: () => void
  userId: string
  clients: ClientRow[]
  paymentTypes: TypeOption[]
  paymentIntervals: IntervalOption[]
  onSuccess: () => void
}

export function AddPaymentModal({
  isOpen,
  onClose,
  userId,
  clients,
  paymentTypes,
  paymentIntervals,
  onSuccess,
}: AddPaymentModalProps) {
  const { t } = useTranslation()
  const [amount, setAmount] = useState('')
  const [amountIntervalId, setAmountIntervalId] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [typeId, setTypeId] = useState('')
  const [intervalId, setIntervalId] = useState('')
  const [clientId, setClientId] = useState('')
  const [validFrom, setValidFrom] = useState(new Date().toISOString().slice(0, 10))
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || amountIntervalId) return
    setAmountIntervalId(paymentIntervals.find((iv) => iv.slug === 'monthly')?.id ?? paymentIntervals[0]?.id ?? '')
  }, [isOpen, amountIntervalId, paymentIntervals])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const amountNum = Number(amount.replace(/,/g, '.'))
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      setError(t('addPaymentModal.errorAmount'))
      return
    }
    if (!typeId || !intervalId || !clientId || !validFrom || !amountIntervalId) {
      setError(t('addPaymentModal.errorFields'))
      return
    }

    setSubmitting(true)
    const { error: err } = await supabase.from('payments').insert({
      amount: amountNum,
      amount_interval_id: amountIntervalId,
      description: description.trim() || null,
      is_active: isActive,
      valid_from: validFrom,
      type_id: typeId,
      interval_id: intervalId,
      client_id: clientId,
      user_id: userId,
    })

    setSubmitting(false)
    if (err) {
      setError(err.message)
      return
    }

    setAmount('')
    setAmountIntervalId(paymentIntervals.find((iv) => iv.slug === 'monthly')?.id ?? paymentIntervals[0]?.id ?? '')
    setDescription('')
    setIsActive(true)
    setTypeId('')
    setIntervalId('')
    setClientId('')
    setValidFrom(new Date().toISOString().slice(0, 10))
    onSuccess()
    onClose()
  }

  const handleClose = () => {
    if (!submitting) {
      setAmount('')
      setAmountIntervalId('')
      setDescription('')
      setIsActive(true)
      setTypeId('')
      setIntervalId('')
      setClientId('')
      setValidFrom(new Date().toISOString().slice(0, 10))
      setError(null)
      onClose()
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('addPaymentModal.title')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="payment-amount" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addPaymentModal.amountCzk')}
          </label>
          <div className="flex gap-2">
            <input
              id="payment-amount"
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1290"
              className="min-w-0 flex-1 rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 placeholder-slate-500 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
              disabled={submitting}
            />
            <select
              id="payment-amount-interval"
              value={amountIntervalId}
              onChange={(e) => setAmountIntervalId(e.target.value)}
              className="w-36 shrink-0 rounded-xl border-0 bg-slate-800/50 px-3 py-2.5 text-sm text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
              disabled={submitting}
              aria-label={t('addPaymentModal.amountInterval')}
            >
              <option value="">{t('common.selectInterval')}</option>
              {paymentIntervals.map((iv) => (
                <option key={iv.id} value={iv.id}>
                  {translatePaymentIntervalLabel(iv.slug, iv.label, t)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="payment-description" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addPaymentModal.description')}
          </label>
          <input
            id="payment-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('addPaymentModal.descriptionPlaceholder')}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 placeholder-slate-500 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            disabled={submitting}
          />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-slate-300">{t('addPaymentModal.active')}</span>
          <label className="relative inline-flex cursor-pointer items-center">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="peer sr-only"
              disabled={submitting}
            />
            <span className="h-6 w-11 rounded-full bg-slate-700 transition-colors peer-checked:bg-emerald-500 peer-focus:ring-2 peer-focus:ring-slate-500 peer-focus:ring-offset-2 peer-focus:ring-offset-slate-900" />
            <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
          </label>
          <span className="text-sm text-slate-400">{isActive ? t('common.yes') : t('common.no')}</span>
        </div>

        <div>
          <label htmlFor="payment-valid-from" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addPaymentModal.validFrom')}
          </label>
          <input
            id="payment-valid-from"
            type="date"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            disabled={submitting}
          />
        </div>

        <div>
          <label htmlFor="payment-type" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addPaymentModal.paymentType')}
          </label>
          <select
            id="payment-type"
            value={typeId}
            onChange={(e) => setTypeId(e.target.value)}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            disabled={submitting}
          >
            <option value="">{t('common.selectType')}</option>
            {paymentTypes.map((pt) => (
              <option key={pt.id} value={pt.id}>
                {pt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="payment-interval" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addPaymentModal.billingInterval')}
          </label>
          <select
            id="payment-interval"
            value={intervalId}
            onChange={(e) => setIntervalId(e.target.value)}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            disabled={submitting}
          >
            <option value="">{t('common.selectInterval')}</option>
            {paymentIntervals.map((iv) => (
              <option key={iv.id} value={iv.id}>
                {translatePaymentIntervalLabel(iv.slug, iv.label, t)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="payment-client" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addPaymentModal.client')}
          </label>
          <select
            id="payment-client"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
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

        <div className="flex justify-end gap-2 pt-2">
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
            {submitting ? t('common.saving') : t('common.add')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
