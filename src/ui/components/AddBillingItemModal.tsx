import React, { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/ui/components/Modal'
import { SegmentField } from '@/ui/components/SegmentField'
import { localeForIntl } from '@/i18n/locale'
import type { BillingItemRow } from '@/hooks/useBillingItems'
import { chargeBreakdown } from '@/utils/billingSchedule'

type AddLineTab = 'recurring' | 'simple'

type AddBillingItemModalProps = {
  isOpen: boolean
  onClose: () => void
  billingItems: BillingItemRow[]
  onAddRecurring: (billingItem: BillingItemRow) => void
  onAddSimple: (item: { description: string; amount: number }) => void
}

export function AddBillingItemModal({
  isOpen,
  onClose,
  billingItems,
  onAddRecurring,
  onAddSimple,
}: AddBillingItemModalProps) {
  const { t, i18n } = useTranslation()
  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])
  const noDesc = t('dashboard.noDescription')
  const [tab, setTab] = useState<AddLineTab>('recurring')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [simpleName, setSimpleName] = useState('')
  const [simpleAmount, setSimpleAmount] = useState('')
  const [simpleError, setSimpleError] = useState<string | null>(null)

  const selectedBillingItem = billingItems.find((p) => p.id === selectedId) ?? null

  const tabOptions = useMemo(
    () => [
      { value: 'recurring', label: t('addBillingItemModal.tabRecurring') },
      { value: 'simple', label: t('addBillingItemModal.tabSimple') },
    ],
    [t],
  )

  const formatBillingItemAmount = (p: BillingItemRow) => {
    const breakdown = chargeBreakdown(p.amount, p.amount_interval_slug, p.billing_item_period_slug)
    if (breakdown.count > 1) {
      return t('createBilling.amountBreakdown', {
        count: breakdown.count,
        unit: czk.format(breakdown.unitAmount),
        total: czk.format(p.billing_amount),
      })
    }
    return czk.format(p.billing_amount)
  }

  const resetState = () => {
    setTab('recurring')
    setSelectedId(null)
    setSimpleName('')
    setSimpleAmount('')
    setSimpleError(null)
  }

  const handleClose = () => {
    resetState()
    onClose()
  }

  const handleConfirmRecurring = () => {
    if (!selectedBillingItem) return
    onAddRecurring(selectedBillingItem)
    resetState()
    onClose()
  }

  const handleConfirmSimple = () => {
    setSimpleError(null)
    const name = simpleName.trim()
    const amountNum = Number(simpleAmount.replace(/,/g, '.'))
    if (!name || Number.isNaN(amountNum) || amountNum <= 0) {
      setSimpleError(t('addBillingItemModal.errorSimpleFields'))
      return
    }
    onAddSimple({ description: name, amount: amountNum })
    resetState()
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('addBillingItemModal.title')}>
      <div className="space-y-4">
        <SegmentField
          id="add-line-item-tab"
          value={tab}
          onChange={(next) => setTab(next as AddLineTab)}
          options={tabOptions}
          aria-label={t('addBillingItemModal.title')}
        />

        {tab === 'recurring' ? (
          <>
            {billingItems.length === 0 ? (
              <p className="text-sm text-slate-400">{t('createBilling.noActivePayments')}</p>
            ) : (
              <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl bg-slate-800/30 p-3 ring-1 ring-slate-700/80">
                {billingItems.map((p) => (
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
                      <div className="text-xs text-slate-400">{p.type_label || t('createBilling.typeFallback')}</div>
                    </div>
                    <div className="shrink-0 text-sm font-medium text-slate-200">{formatBillingItemAmount(p)}</div>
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
                onClick={handleConfirmRecurring}
                disabled={!selectedBillingItem}
                className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-50"
              >
                {t('addBillingItemModal.addItem')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-3 rounded-xl bg-slate-800/30 p-3 ring-1 ring-slate-700/80">
              <div>
                <label htmlFor="simple-line-name" className="mb-1.5 block text-sm font-medium text-slate-300">
                  {t('addBillingItemModal.simpleName')}
                </label>
                <input
                  id="simple-line-name"
                  type="text"
                  value={simpleName}
                  onChange={(e) => setSimpleName(e.target.value)}
                  placeholder={t('addBillingItemModal.descriptionPlaceholder')}
                  className="form-input"
                />
              </div>
              <div>
                <label htmlFor="simple-line-amount" className="mb-1.5 block text-sm font-medium text-slate-300">
                  {t('addBillingItemModal.simpleAmount')}
                </label>
                <input
                  id="simple-line-amount"
                  type="text"
                  inputMode="decimal"
                  value={simpleAmount}
                  onChange={(e) => setSimpleAmount(e.target.value)}
                  placeholder="1290"
                  className="form-input"
                />
              </div>
              {simpleError && <p className="text-sm text-red-300">{simpleError}</p>}
            </div>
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
                onClick={handleConfirmSimple}
                className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors"
              >
                {t('addBillingItemModal.addItem')}
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
