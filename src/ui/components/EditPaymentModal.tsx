import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'
import { supabase } from '@/supabaseClient'
import type { CatalogOption as IntervalOption } from '@/hooks/usePaymentIntervals'
import type { CatalogOption as TypeOption } from '@/hooks/usePaymentTypes'
import type { PaymentRow } from '@/hooks/usePayments'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'

type EditPaymentModalProps = {
  isOpen: boolean
  onClose: () => void
  payment: PaymentRow | null
  userId: string
  isSuperadmin: boolean
  paymentTypes: TypeOption[]
  paymentIntervals: IntervalOption[]
  onSuccess: () => void
}

export function EditPaymentModal({
  isOpen,
  onClose,
  payment,
  userId,
  isSuperadmin,
  paymentTypes,
  paymentIntervals,
  onSuccess,
}: EditPaymentModalProps) {
  const { t } = useTranslation()
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [validFrom, setValidFrom] = useState('')
  const [typeId, setTypeId] = useState('')
  const [intervalId, setIntervalId] = useState('')
  const [amountIntervalId, setAmountIntervalId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!payment) return
    setAmount(String(payment.amount))
    setDescription(payment.description ?? '')
    setIsActive(payment.is_active)
    setValidFrom(payment.valid_from ?? '')
    setTypeId(payment.type_id)
    setIntervalId(payment.interval_id)
    setAmountIntervalId(payment.amount_interval_id)
    setError(null)
  }, [payment])

  const handleClose = () => {
    if (!submitting) onClose()
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!payment) return
    setError(null)
    const amountNum = Number(amount.replace(/,/g, '.'))
    if (Number.isNaN(amountNum) || amountNum <= 0) return setError(t('editPaymentModal.errorAmount'))
    if (!typeId || !intervalId || !validFrom || !amountIntervalId) return setError(t('editPaymentModal.errorFields'))

    setSubmitting(true)
    let query = supabase
      .from('payments')
      .update({
        amount: amountNum,
        amount_interval_id: amountIntervalId,
        description: description.trim() || null,
        is_active: isActive,
        valid_from: validFrom,
        type_id: typeId,
        interval_id: intervalId,
      })
      .eq('id', payment.id)
    if (!isSuperadmin) query = query.eq('user_id', userId)
    const { error: updateError } = await query
    setSubmitting(false)

    if (updateError) return setError(updateError.message)
    onSuccess()
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('editPaymentModal.title')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('addPaymentModal.amountCzk')}</label>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
              disabled={submitting}
            />
            <select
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
          <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('addPaymentModal.description')}</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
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
          <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('addPaymentModal.validFrom')}</label>
          <input
            type="date"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700"
            disabled={submitting}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('addPaymentModal.paymentType')}</label>
          <select
            value={typeId}
            onChange={(e) => setTypeId(e.target.value)}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700"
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
          <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('addPaymentModal.billingInterval')}</label>
          <select
            value={intervalId}
            onChange={(e) => setIntervalId(e.target.value)}
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700"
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
        <div className="flex justify-end gap-2">
          <button type="button" onClick={handleClose} className="rounded-xl px-4 py-2 text-sm text-slate-300 hover:bg-slate-800">
            {t('common.cancel')}
          </button>
          <button type="submit" disabled={submitting} className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900">
            {submitting ? t('common.saving') : t('common.save')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
