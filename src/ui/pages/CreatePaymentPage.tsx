import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/state/auth/AuthContext'
import { useClients } from '@/hooks/useClients'
import { usePaymentTypes } from '@/hooks/usePaymentTypes'
import { usePaymentIntervals } from '@/hooks/usePaymentIntervals'
import { PaymentFormFields, type PaymentFormValues } from '@/ui/components/PaymentFormFields'
import { supabase } from '@/supabaseClient'

const todayIso = () => new Date().toISOString().slice(0, 10)

export function CreatePaymentPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { clients } = useClients(userId, isSuperadmin)
  const { options: paymentTypes } = usePaymentTypes()
  const { options: paymentIntervals } = usePaymentIntervals()

  const [values, setValues] = useState<PaymentFormValues>({
    amount: '',
    amountIntervalId: '',
    description: '',
    isActive: true,
    validFrom: todayIso(),
    typeId: '',
    intervalId: '',
    clientId: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (values.amountIntervalId) return
    setValues((prev) => ({
      ...prev,
      amountIntervalId: paymentIntervals.find((iv) => iv.slug === 'monthly')?.id ?? paymentIntervals[0]?.id ?? '',
    }))
  }, [values.amountIntervalId, paymentIntervals])

  const handleChange = <K extends keyof PaymentFormValues>(key: K, value: PaymentFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!userId) return

    const amountNum = Number(values.amount.replace(/,/g, '.'))
    if (Number.isNaN(amountNum) || amountNum <= 0) {
      setError(t('addPaymentModal.errorAmount'))
      return
    }
    if (!values.typeId || !values.intervalId || !values.clientId || !values.validFrom || !values.amountIntervalId) {
      setError(t('addPaymentModal.errorFields'))
      return
    }

    setSubmitting(true)
    const { error: insertError } = await supabase.from('payments').insert({
      amount: amountNum,
      amount_interval_id: values.amountIntervalId,
      description: values.description.trim() || null,
      is_active: values.isActive,
      valid_from: values.validFrom,
      type_id: values.typeId,
      interval_id: values.intervalId,
      client_id: values.clientId,
      user_id: userId,
    })
    setSubmitting(false)

    if (insertError) {
      setError(insertError.message)
      return
    }

    navigate('/payments')
  }

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('createPaymentPage.title')}</h1>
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
          mode="create"
          clients={clients}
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
            {submitting ? t('common.saving') : t('createPaymentPage.createPayment')}
          </button>
        </div>
      </form>
    </div>
  )
}
