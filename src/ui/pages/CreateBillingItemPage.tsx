import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { useClients } from '@/hooks/useClients'
import { useBillingItemTypes } from '@/hooks/useBillingItemTypes'
import { useAmountIntervals } from '@/hooks/useIntervalCatalogs'
import { BillingItemFormFields, type BillingItemFormValues } from '@/ui/components/BillingItemFormFields'
import { supabase } from '@/supabaseClient'

const todayIso = () => new Date().toISOString().slice(0, 10)

export function CreateBillingItemPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { clients } = useClients(userId, isSuperadmin)
  const { options: billingItemTypes } = useBillingItemTypes()
  const { options: amountIntervals } = useAmountIntervals()

  const [values, setValues] = useState<BillingItemFormValues>({
    amount: '',
    amountIntervalId: '',
    billingItemPeriodId: '',
    description: '',
    isActive: true,
    validFrom: todayIso(),
    validTo: '',
    validToUnlimited: true,
    billingItemTypeId: '',
    clientId: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (values.amountIntervalId && values.billingItemPeriodId) return
    const monthlyId = amountIntervals.find((iv) => iv.slug === 'monthly')?.id ?? amountIntervals[0]?.id ?? ''
    setValues((prev) => ({
      ...prev,
      amountIntervalId: prev.amountIntervalId || monthlyId,
      billingItemPeriodId: prev.billingItemPeriodId || monthlyId,
    }))
  }, [values.amountIntervalId, values.billingItemPeriodId, amountIntervals])

  const handleChange = <K extends keyof BillingItemFormValues>(key: K, value: BillingItemFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!userId) return

    const amountNum = Number(values.amount.replace(/,/g, '.'))
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      setError(t('addBillingItemModal.errorAmount'))
      return
    }
    if (!values.billingItemTypeId || !values.clientId || !values.validFrom || !values.amountIntervalId || !values.billingItemPeriodId) {
      setError(t('addBillingItemModal.errorFields'))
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
    const { error: insertError } = await supabase.from('billing_items').insert({
      amount: amountNum,
      amount_interval_id: values.amountIntervalId,
      billing_item_period_id: values.billingItemPeriodId,
      description: values.description.trim() || null,
      is_active: values.isActive,
      valid_from: values.validFrom,
      valid_to: values.validToUnlimited ? null : values.validTo,
      billing_item_type_id: values.billingItemTypeId,
      client_id: values.clientId,
      user_id: userId,
    })
    setSubmitting(false)

    if (insertError) {
      setError(insertError.message)
      return
    }

    navigate('/billing-items')
  }

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('createBillingItemPage.title')}</h1>
        <Link to="/billing-items" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
          ← {t('billingItemsPage.title')}
        </Link>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>
        )}

        <BillingItemFormFields
          values={values}
          onChange={handleChange}
          mode="create"
          clients={clients}
          billingItemTypes={billingItemTypes}
          amountIntervals={amountIntervals}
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
            {submitting ? t('common.saving') : t('createBillingItemPage.createBillingItem')}
          </button>
        </div>
      </form>
    </div>
  )
}
