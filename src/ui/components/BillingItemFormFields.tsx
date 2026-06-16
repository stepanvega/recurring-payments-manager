import React, { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ClientRow } from '@/hooks/useClients'
import type { CatalogOption } from '@/hooks/useBillingItemTypes'
import type { IntervalCatalogOption } from '@/hooks/useIntervalCatalogs'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'
import { SegmentField } from '@/ui/components/SegmentField'
import { SelectField } from '@/ui/components/SelectField'
import { useCurrencyFormat } from '@/hooks/useCurrencyFormat'

export type BillingItemFormValues = {
  amount: string
  amountIntervalId: string
  billingItemPeriodId: string
  description: string
  isActive: boolean
  validFrom: string
  validTo: string
  validToUnlimited: boolean
  billingItemTypeId: string
  clientId: string
}

type BillingItemFormFieldsProps = {
  values: BillingItemFormValues
  onChange: <K extends keyof BillingItemFormValues>(key: K, value: BillingItemFormValues[K]) => void
  mode: 'create' | 'edit'
  clients?: ClientRow[]
  clientName?: string
  billingItemTypes: CatalogOption[]
  amountIntervals: IntervalCatalogOption[]
  billingItemPeriodLocked?: boolean
  disabled?: boolean
}

type BillingItemActiveToggleProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function BillingItemActiveToggle({ checked, onChange, disabled = false }: BillingItemActiveToggleProps) {
  const { t } = useTranslation()

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm font-medium text-slate-300">{t('addBillingItemModal.active')}</span>
      <label className="relative inline-flex cursor-pointer items-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
          disabled={disabled}
        />
        <span className="h-6 w-11 rounded-full bg-slate-700 transition-colors peer-checked:bg-emerald-500 peer-focus:ring-2 peer-focus:ring-slate-500 peer-focus:ring-offset-2 peer-focus:ring-offset-slate-900" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </label>
      <span className="text-sm text-slate-400">{checked ? t('common.yes') : t('common.no')}</span>
    </div>
  )
}

export function BillingItemFormFields({
  values,
  onChange,
  mode,
  clients = [],
  clientName,
  billingItemTypes,
  amountIntervals,
  billingItemPeriodLocked = false,
  disabled = false,
}: BillingItemFormFieldsProps) {
  const { t } = useTranslation()
  const { currencyCode } = useCurrencyFormat()

  const clientOptions = useMemo(
    () => clients.map((c) => ({ value: c.id, label: c.company_name })),
    [clients],
  )

  const intervalOptions = useMemo(
    () =>
      amountIntervals.map((iv) => ({
        value: iv.id,
        label: translatePaymentIntervalLabel(iv.slug, iv.label, t),
      })),
    [amountIntervals, t],
  )

  const typeOptions = useMemo(
    () => billingItemTypes.map((pt) => ({ value: pt.id, label: pt.label })),
    [billingItemTypes],
  )

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {mode === 'create' ? (
        <div className="md:col-span-2">
          <label htmlFor="billing-item-client" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addBillingItemModal.client')}
          </label>
          <SelectField
            id="billing-item-client"
            value={values.clientId}
            onChange={(next) => onChange('clientId', next)}
            options={clientOptions}
            placeholder={t('common.selectClient')}
            disabled={disabled}
          />
        </div>
      ) : (
        <div className="md:col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('addBillingItemModal.client')}</label>
          <div className="form-readonly">{clientName || '—'}</div>
        </div>
      )}

      <div>
        <label htmlFor="billing-item-amount" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addBillingItemModal.amountLabel', { currency: currencyCode })}
        </label>
        <input
          id="billing-item-amount"
          type="text"
          inputMode="decimal"
          value={values.amount}
          onChange={(e) => onChange('amount', e.target.value)}
          placeholder="1290"
          className="form-input"
          disabled={disabled}
        />
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-300">{t('addBillingItemModal.amountInterval')}</span>
        <SegmentField
          id="billing-item-amount-interval"
          value={values.amountIntervalId}
          onChange={(next) => onChange('amountIntervalId', next)}
          options={intervalOptions}
          disabled={disabled || intervalOptions.length === 0}
          aria-label={t('addBillingItemModal.amountInterval')}
        />
      </div>

      <div>
        <label htmlFor="billing-item-description" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addBillingItemModal.description')}
        </label>
        <input
          id="billing-item-description"
          type="text"
          value={values.description}
          onChange={(e) => onChange('description', e.target.value)}
          placeholder={t('addBillingItemModal.descriptionPlaceholder')}
          className="form-input"
          disabled={disabled}
        />
      </div>

      <div>
        <span className="mb-1.5 block text-sm font-medium text-slate-300">{t('addBillingItemModal.billingItemPeriod')}</span>
        <SegmentField
          id="billing-item-period"
          value={values.billingItemPeriodId}
          onChange={(next) => onChange('billingItemPeriodId', next)}
          options={intervalOptions}
          disabled={disabled || billingItemPeriodLocked || intervalOptions.length === 0}
          aria-label={t('addBillingItemModal.billingItemPeriod')}
        />
        {billingItemPeriodLocked && (
          <p className="mt-1 text-xs text-slate-500">{t('addBillingItemModal.billingItemPeriodLocked')}</p>
        )}
      </div>

      {mode === 'create' && (
        <div className="md:col-span-2">
          <BillingItemActiveToggle
            checked={values.isActive}
            onChange={(next) => onChange('isActive', next)}
            disabled={disabled}
          />
        </div>
      )}

      <div>
        <label htmlFor="billing-item-valid-from" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addBillingItemModal.validFrom')}
        </label>
        <input
          id="billing-item-valid-from"
          type="date"
          value={values.validFrom}
          onChange={(e) => onChange('validFrom', e.target.value)}
          className="form-input"
          disabled={disabled}
        />
      </div>

      <div>
        <label htmlFor="billing-item-valid-to" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addBillingItemModal.validTo')}
        </label>
        <input
          id="billing-item-valid-to"
          type="date"
          value={values.validTo}
          onChange={(e) => onChange('validTo', e.target.value)}
          className="form-input"
          disabled={disabled || values.validToUnlimited}
        />
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-slate-400">
          <input
            type="checkbox"
            checked={values.validToUnlimited}
            onChange={(e) => onChange('validToUnlimited', e.target.checked)}
            className="rounded border-slate-600 bg-slate-800 text-emerald-500 focus:ring-slate-500"
            disabled={disabled}
          />
          {t('addBillingItemModal.validToUnlimited')}
        </label>
      </div>

      <div>
        <label htmlFor="billing-item-type" className="mb-1.5 block text-sm font-medium text-slate-300">
          {t('addBillingItemModal.billingItemType')}
        </label>
        <SelectField
          id="billing-item-type"
          value={values.billingItemTypeId}
          onChange={(next) => onChange('billingItemTypeId', next)}
          options={typeOptions}
          placeholder={t('common.selectType')}
          disabled={disabled}
        />
      </div>
    </div>
  )
}
