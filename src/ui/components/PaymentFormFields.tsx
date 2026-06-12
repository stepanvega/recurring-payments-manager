import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClientRow } from '@/hooks/useClients'
import type { CatalogOption as IntervalOption } from '@/hooks/usePaymentIntervals'
import type { CatalogOption as TypeOption } from '@/hooks/usePaymentTypes'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'
import { SelectField } from '@/ui/components/SelectField'

export type PaymentFormValues = {
  amount: string
  amountIntervalId: string
  description: string
  isActive: boolean
  validFrom: string
  typeId: string
  intervalId: string
  clientId: string
}

type PaymentFormFieldsProps = {
  values: PaymentFormValues
  onChange: <K extends keyof PaymentFormValues>(key: K, value: PaymentFormValues[K]) => void
  mode: 'create' | 'edit'
  clients?: ClientRow[]
  clientName?: string
  paymentTypes: TypeOption[]
  paymentIntervals: IntervalOption[]
  disabled?: boolean
}

export function PaymentFormFields({
  values,
  onChange,
  mode,
  clients = [],
  clientName,
  paymentTypes,
  paymentIntervals,
  disabled = false,
}: PaymentFormFieldsProps) {
  const { t } = useTranslation()

  const clientOptions = useMemo(
    () => clients.map((c) => ({ value: c.id, label: c.company_name })),
    [clients],
  )

  const intervalOptions = useMemo(
    () =>
      paymentIntervals.map((iv) => ({
        value: iv.id,
        label: translatePaymentIntervalLabel(iv.slug, iv.label, t),
      })),
    [paymentIntervals, t],
  )

  const typeOptions = useMemo(
    () => paymentTypes.map((pt) => ({ value: pt.id, label: pt.label })),
    [paymentTypes],
  )

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {mode === 'create' ? (
        <div className="md:col-span-2">
          <label htmlFor="payment-client" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addPaymentModal.client')}
          </label>
          <SelectField
            id="payment-client"
            value={values.clientId}
            onChange={(next) => onChange('clientId', next)}
            options={clientOptions}
            placeholder={t('common.selectClient')}
            disabled={disabled}
          />
        </div>
      ) : (
        <div className="md:col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('addPaymentModal.client')}</label>
          <div className="rounded-xl bg-slate-800/30 px-4 py-2.5 text-sm text-slate-300 ring-1 ring-slate-700">
            {clientName || '—'}
          </div>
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
            value={values.amount}
            onChange={(e) => onChange('amount', e.target.value)}
            placeholder="1290"
            className="min-w-0 flex-1 rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 placeholder-slate-500 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            disabled={disabled}
          />
          <SelectField
            id="payment-amount-interval"
            value={values.amountIntervalId}
            onChange={(next) => onChange('amountIntervalId', next)}
            options={intervalOptions}
            placeholder={t('common.selectInterval')}
            disabled={disabled}
            aria-label={t('addPaymentModal.amountInterval')}
            className="w-36 shrink-0"
            compact
          />
        </div>
      </div>

      <div>
        <label htmlFor="payment-description" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addPaymentModal.description')}
        </label>
        <input
          id="payment-description"
          type="text"
          value={values.description}
          onChange={(e) => onChange('description', e.target.value)}
          placeholder={t('addPaymentModal.descriptionPlaceholder')}
          className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 placeholder-slate-500 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
          disabled={disabled}
        />
      </div>

      <div className="flex items-center gap-3 md:col-span-2">
        <span className="text-sm font-medium text-slate-300">{t('addPaymentModal.active')}</span>
        <label className="relative inline-flex cursor-pointer items-center">
          <input
            type="checkbox"
            checked={values.isActive}
            onChange={(e) => onChange('isActive', e.target.checked)}
            className="peer sr-only"
            disabled={disabled}
          />
          <span className="h-6 w-11 rounded-full bg-slate-700 transition-colors peer-checked:bg-emerald-500 peer-focus:ring-2 peer-focus:ring-slate-500 peer-focus:ring-offset-2 peer-focus:ring-offset-slate-900" />
          <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
        </label>
        <span className="text-sm text-slate-400">{values.isActive ? t('common.yes') : t('common.no')}</span>
      </div>

      <div>
        <label htmlFor="payment-valid-from" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addPaymentModal.validFrom')}
        </label>
        <input
          id="payment-valid-from"
          type="date"
          value={values.validFrom}
          onChange={(e) => onChange('validFrom', e.target.value)}
          className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
          disabled={disabled}
        />
      </div>

      <div>
        <label htmlFor="payment-type" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addPaymentModal.paymentType')}
        </label>
        <SelectField
          id="payment-type"
          value={values.typeId}
          onChange={(next) => onChange('typeId', next)}
          options={typeOptions}
          placeholder={t('common.selectType')}
          disabled={disabled}
        />
      </div>

      <div className="md:col-span-2">
        <label htmlFor="payment-interval" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addPaymentModal.billingInterval')}
        </label>
        <SelectField
          id="payment-interval"
          value={values.intervalId}
          onChange={(next) => onChange('intervalId', next)}
          options={intervalOptions}
          placeholder={t('common.selectInterval')}
          disabled={disabled}
        />
      </div>
    </div>
  )
}
