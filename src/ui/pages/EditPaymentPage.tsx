import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { usePayments } from '@/hooks/usePayments'
import { usePaymentTypes } from '@/hooks/usePaymentTypes'
import { usePaymentIntervals } from '@/hooks/usePaymentIntervals'
import { PaymentFormFields, type PaymentFormValues } from '@/ui/components/PaymentFormFields'
import { supabase } from '@/supabaseClient'

export function EditPaymentPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id: paymentId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { payments, loading, error: loadError } = usePayments(userId, isSuperadmin)
  const { options: paymentTypes } = usePaymentTypes()
  const { options: paymentIntervals } = usePaymentIntervals()

  const payment = payments.find((p) => p.id === paymentId) ?? null

  const [values, setValues] = useState<PaymentFormValues>({
    amount: '',
    amountIntervalId: '',
    description: '',
    isActive: true,
    validFrom: '',
    typeId: '',
    intervalId: '',
    clientId: '',
  })
  const [loaded, setLoaded] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (loading || !paymentId) return
    if (!payment) {
      setLoaded(true)
      return
    }
    setValues({
      amount: String(payment.amount),
      amountIntervalId: payment.amount_interval_id,
      description: payment.description ?? '',
      isActive: payment.is_active,
      validFrom: payment.valid_from ?? '',
      typeId: payment.type_id,
      intervalId: payment.interval_id,
      clientId: payment.client_id,
    })
    setLoaded(true)
  }, [loading, payment, paymentId])

  const handleChange = <K extends keyof PaymentFormValues>(key: K, value: PaymentFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!payment || !userId) return
    setError(null)

    const amountNum = Number(values.amount.replace(/,/g, '.'))
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      setError(t('editPaymentModal.errorAmount'))
      return
    }
    if (!values.typeId || !values.intervalId || !values.validFrom || !values.amountIntervalId) {
      setError(t('editPaymentModal.errorFields'))
      return
    }

    setSubmitting(true)
    let query = supabase
      .from('payments')
      .update({
        amount: amountNum,
        amount_interval_id: values.amountIntervalId,
        description: values.description.trim() || null,
        is_active: values.isActive,
        valid_from: values.validFrom,
        type_id: values.typeId,
        interval_id: values.intervalId,
      })
      .eq('id', payment.id)
    if (!isSuperadmin) query = query.eq('user_id', userId)
    const { error: updateError } = await query
    setSubmitting(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    navigate('/payments')
  }

  if (!userId) return null

  if (loading || !loaded) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-lg font-semibold text-slate-100">{t('editPaymentPage.title')}</h1>
          <Link to="/payments" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
            ← {t('paymentsPage.title')}
          </Link>
        </header>
        <div className="rounded-2xl bg-slate-900/30 p-8 text-center text-sm text-slate-400 ring-1 ring-slate-800/70">
          {t('common.loading')}
        </div>
      </div>
    )
  }

  if (!payment) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-lg font-semibold text-slate-100">{t('editPaymentPage.title')}</h1>
          <Link to="/payments" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
            ← {t('paymentsPage.title')}
          </Link>
        </header>
        <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-300 ring-1 ring-red-500/30">
          {loadError ?? t('editPaymentPage.notFound')}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('editPaymentPage.title')}</h1>
        <Link to="/payments" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
          ← {t('paymentsPage.title')}
        </Link>
      </header>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>
        )}

        <PaymentFormFields
          values={values}
          onChange={handleChange}
          mode="edit"
          clientName={payment.client_name}
          paymentTypes={paymentTypes}
          paymentIntervals={paymentIntervals}
          disabled={submitting}
        />

        <div className="flex justify-end gap-2">
          <Link
            to="/payments"
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
          >
            {t('common.cancel')}
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-50"
          >
            {submitting ? t('common.saving') : t('editPaymentPage.saveChanges')}
          </button>
        </div>
      </form>
    </div>
  )
}
