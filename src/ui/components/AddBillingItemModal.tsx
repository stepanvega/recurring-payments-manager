import React, { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/ui/components/Modal'
import { localeForIntl } from '@/i18n/locale'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'
import type { PaymentRow } from '@/hooks/usePayments'
import { billingLineBreakdown } from '@/utils/paymentAmount'

type AddBillingItemModalProps = {
  isOpen: boolean
  onClose: () => void
  payments: PaymentRow[]
  onAdd: (payment: PaymentRow) => void
}

export function AddBillingItemModal({ isOpen, onClose, payments, onAdd }: AddBillingItemModalProps) {
  const { t, i18n } = useTranslation()
  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])
  const noDesc = t('dashboard.noDescription')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const selectedPayment = payments.find((p) => p.id === selectedId) ?? null

  const formatPaymentAmount = (p: PaymentRow) => {
    const breakdown = billingLineBreakdown(p.amount, p.amount_interval_slug, p.interval_slug)
    if (breakdown.count > 1) {
      return t('createBilling.amountBreakdown', {
        count: breakdown.count,
        unit: czk.format(breakdown.unitAmount),
        total: czk.format(p.billing_amount),
      })
    }
    return czk.format(p.billing_amount)
  }

  const handleClose = () => {
    setSelectedId(null)
    onClose()
  }

  const handleConfirm = () => {
    if (!selectedPayment) return
    onAdd(selectedPayment)
    setSelectedId(null)
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('addBillingItemModal.title')}>
      <div className="space-y-4">
        {payments.length === 0 ? (
          <p className="text-sm text-slate-400">{t('createBilling.noActivePayments')}</p>
        ) : (
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl bg-slate-800/30 p-3 ring-1 ring-slate-700/80">
            {payments.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition ${
                  selectedId === p.id ? 'bg-slate-700/80 ring-1 ring-slate-500' : 'hover:bg-slate-800/70'
                }`}
              >
                <span
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                    selectedId === p.id ? 'border-slate-200 bg-slate-200' : 'border-slate-600'
                  }`}
                >
                  {selectedId === p.id ? <span className="h-2 w-2 rounded-full bg-slate-900" /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-slate-100">{p.description || noDesc}</div>
                  <div className="text-xs text-slate-400">
                    {p.type_label || t('createBilling.typeFallback')} ·{' '}
                    {translatePaymentIntervalLabel(p.interval_slug, p.interval_label || t('createBilling.intervalFallback'), t)}
                  </div>
                </div>
                <div className="shrink-0 text-sm font-medium text-slate-200">{formatPaymentAmount(p)}</div>
              </button>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedPayment}
            className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-50"
          >
            {t('addBillingItemModal.addItem')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
