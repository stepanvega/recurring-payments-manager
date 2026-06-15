import React from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/common/Icon'
import { localeForIntl } from '@/i18n/locale'
import type { BillingItemRow } from '@/hooks/useBillingItems'
import { chargeBreakdown } from '@/utils/billingSchedule'

export type DraftBillingItem = {
  id: string
  billing_item_id: string | null
  amount_at_time: number
  description: string
  covered_period_start?: string | null
  billingItem?: BillingItemRow
}

type BillingItemsSectionProps = {
  items: DraftBillingItem[]
  totalFormatted: string
  canEdit: boolean
  onRemove: (itemId: string, billingItemId: string) => void
  onAddClick: () => void
  onAmountChange?: (itemId: string, value: string) => void
  onDescriptionChange?: (itemId: string, value: string) => void
  itemsTitle?: string
  itemsEmpty?: string
  addNewItemLabel?: string
}

export function BillingItemsSection({
  items,
  totalFormatted,
  canEdit,
  onRemove,
  onAddClick,
  onAmountChange,
  onDescriptionChange,
  itemsTitle,
  itemsEmpty,
  addNewItemLabel,
}: BillingItemsSectionProps) {
  const { t, i18n } = useTranslation()
  const locale = localeForIntl(i18n.language)
  const czk = new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' })

  const title = itemsTitle ?? t('createBillingPage.itemsTitle')
  const empty = itemsEmpty ?? t('createBillingPage.itemsEmpty')
  const addLabel = addNewItemLabel ?? t('createBillingPage.addNewItem')

  const formatCalculationLine = (item: DraftBillingItem): string | null => {
    const p = item.billingItem
    if (!p) return null
    const breakdown = chargeBreakdown(p.amount, p.amount_interval_slug, p.billing_item_period_slug)
    if (breakdown.count <= 1) return null
    return t('createBilling.amountBreakdown', {
      count: breakdown.count,
      unit: czk.format(breakdown.unitAmount),
      total: czk.format(item.amount_at_time),
    })
  }

  const isSimpleItem = (item: DraftBillingItem) => item.billing_item_id === null

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-slate-200">{title}</h2>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/20 px-4 py-8 text-center text-sm text-slate-500">
          {empty}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const calculationLine = formatCalculationLine(item)
            const simple = isSimpleItem(item)
            const editableDescription = simple && onDescriptionChange && canEdit
            return (
              <div key={item.id} className="rounded-xl border border-slate-800/70 bg-slate-950/30 px-3 py-2">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    {editableDescription ? (
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => onDescriptionChange(item.id, e.target.value)}
                        className="w-full rounded-lg border-0 bg-slate-900/70 px-2 py-1 text-sm text-slate-100 ring-1 ring-slate-700"
                      />
                    ) : (
                      <div className="text-sm text-slate-200">{item.description}</div>
                    )}
                    {calculationLine && <div className="mt-0.5 text-xs text-slate-400">{calculationLine}</div>}
                  </div>
                  {onAmountChange && canEdit ? (
                    <input
                      type="text"
                      value={String(item.amount_at_time)}
                      onChange={(e) => onAmountChange(item.id, e.target.value)}
                      className="w-28 shrink-0 rounded-lg border-0 bg-slate-900/70 px-2 py-1 text-sm text-slate-100 ring-1 ring-slate-700"
                    />
                  ) : (
                    <div className="shrink-0 text-sm font-medium tabular-nums text-slate-200">
                      {czk.format(item.amount_at_time)}
                    </div>
                  )}
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onRemove(item.id, item.billing_item_id ?? '')}
                      className="shrink-0 rounded-lg px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/10"
                    >
                      {t('common.remove')}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {canEdit && (
        <button
          type="button"
          onClick={onAddClick}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-slate-600/80 bg-slate-950/20 px-4 py-3 text-sm font-medium text-slate-300 transition hover:border-slate-500 hover:bg-slate-900/40"
        >
          <Icon name="add" size={20} className="text-slate-400" />
          {addLabel}
        </button>
      )}
      <div className="text-sm font-medium text-slate-300">{t('createBilling.totalFormatted', { amount: totalFormatted })}</div>
    </section>
  )
}
