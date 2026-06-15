import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { useBillingItems } from '@/hooks/useBillingItems'
import { useBilledRecords } from '@/hooks/useBilledRecords'
import { useBillingItemTypes } from '@/hooks/useBillingItemTypes'
import { useAmountIntervals } from '@/hooks/useIntervalCatalogs'
import { BillingItemFormFields, BillingItemActiveToggle, type BillingItemFormValues } from '@/ui/components/BillingItemFormFields'
import { hasBillingHistory } from '@/utils/billingSchedule'
import { supabase } from '@/supabaseClient'

export function EditBillingItemPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id: billingItemId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { billingItems, loading, error: loadError } = useBillingItems(userId, isSuperadmin)
  const { billedRecords } = useBilledRecords(userId, isSuperadmin)
  const { options: billingItemTypes } = useBillingItemTypes()
  const { options: amountIntervals } = useAmountIntervals()

  const billingItem = billingItems.find((p) => p.id === billingItemId) ?? null

  const [values, setValues] = useState<BillingItemFormValues>({
    amount: '',
    amountIntervalId: '',
    billingItemPeriodId: '',
    description: '',
    isActive: true,
    validFrom: '',
    validTo: '',
    validToUnlimited: true,
    billingItemTypeId: '',
    clientId: '',
  })
  const [loaded, setLoaded] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (loading || !billingItemId) return
    if (!billingItem) {
      setLoaded(true)
      return
    }
    setValues({
      amount: String(billingItem.amount),
      amountIntervalId: billingItem.amount_interval_id,
      billingItemPeriodId: billingItem.billing_item_period_id,
      description: billingItem.description ?? '',
      isActive: billingItem.is_active,
      validFrom: billingItem.valid_from ?? '',
      validTo: billingItem.valid_to ?? '',
      validToUnlimited: !billingItem.valid_to,
      billingItemTypeId: billingItem.billing_item_type_id,
      clientId: billingItem.client_id,
    })
    setLoaded(true)
  }, [loading, billingItem, billingItemId])

  const handleChange = <K extends keyof BillingItemFormValues>(key: K, value: BillingItemFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!billingItem || !userId) return
    setError(null)

    const amountNum = Number(values.amount.replace(/,/g, '.'))
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      setError(t('editBillingItemModal.errorAmount'))
      return
    }
    if (!values.billingItemTypeId || !values.validFrom || !values.amountIntervalId || !values.billingItemPeriodId) {
      setError(t('editBillingItemModal.errorFields'))
      return
    }
    if (!values.validToUnlimited && !values.validTo) {
      setError(t('addBillingItemModal.errorValidToRequired'))
      return
    }
    if (!values.validToUnlimited && values.validTo < values.validFrom) {
      setError(t('addBillingItemModal.errorValidToBeforeFrom'))
      return
    }

    setSubmitting(true)
    const updatePayload: Record<string, unknown> = {
      amount: amountNum,
      amount_interval_id: values.amountIntervalId,
      description: values.description.trim() || null,
      is_active: values.isActive,
      valid_from: values.validFrom,
      valid_to: values.validToUnlimited ? null : values.validTo,
      billing_item_type_id: values.billingItemTypeId,
    }
    if (!hasBillingHistory(billingItem.id, billedRecords)) {
      updatePayload.billing_item_period_id = values.billingItemPeriodId
    }
    let query = supabase
      .from('billing_items')
      .update(updatePayload)
      .eq('id', billingItem.id)
    if (!isSuperadmin) query = query.eq('user_id', userId)
    const { error: updateError } = await query
    setSubmitting(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    navigate('/billing-items')
  }

  if (!userId) return null

  const periodLocked = billingItem ? hasBillingHistory(billingItem.id, billedRecords) : false

  if (loading || !loaded) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-lg font-semibold text-slate-100">{t('editBillingItemPage.title')}</h1>
          <Link to="/billing-items" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
            ← {t('billingItemsPage.title')}
          </Link>
        </header>
        <div className="rounded-2xl bg-slate-900/30 p-8 text-center text-sm text-slate-400 ring-1 ring-slate-800/70">
          {t('common.loading')}
        </div>
      </div>
    )
  }

  if (!billingItem) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-lg font-semibold text-slate-100">{t('editBillingItemPage.title')}</h1>
          <Link to="/billing-items" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
            ← {t('billingItemsPage.title')}
          </Link>
        </header>
        <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300 ring-1 ring-red-500/30">
          {loadError ?? t('editBillingItemPage.notFound')}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">{t('editBillingItemPage.title')}</h1>
          <Link to="/billing-items" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
            ← {t('billingItemsPage.title')}
          </Link>
        </div>
        <BillingItemActiveToggle
          checked={values.isActive}
          onChange={(next) => handleChange('isActive', next)}
          disabled={submitting}
        />
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>
        )}

        <BillingItemFormFields
          values={values}
          onChange={handleChange}
          mode="edit"
          clientName={billingItem.client_name}
          billingItemTypes={billingItemTypes}
          amountIntervals={amountIntervals}
          billingItemPeriodLocked={periodLocked}
          disabled={submitting}
        />

        <div className="flex justify-end gap-2">
          <Link
            to="/billing-items"
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            {t('common.cancel')}
          </Link>
          <button type="submit" disabled={submitting} className="btn-primary-gold">
            {submitting ? t('common.saving') : t('editBillingItemPage.saveChanges')}
          </button>
        </div>
      </form>
    </div>
  )
}
