import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useClientBillingCycles } from '@/hooks/useIntervalCatalogs'
import { translatePaymentIntervalLabel } from '@/i18n/paymentIntervalLabel'
import { Modal } from './Modal'
import { SegmentField } from '@/ui/components/SegmentField'
import { supabase } from '@/supabaseClient'

type AddClientModalProps = {
  isOpen: boolean
  onClose: () => void
  userId: string
  onSuccess: () => void
}

export function AddClientModal({ isOpen, onClose, userId, onSuccess }: AddClientModalProps) {
  const { t } = useTranslation()
  const { options: clientBillingCycles } = useClientBillingCycles()
  const [name, setName] = useState('')
  const [billingCycleId, setBillingCycleId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cycleOptions = useMemo(
    () =>
      clientBillingCycles.map((iv) => ({
        value: iv.id,
        label: translatePaymentIntervalLabel(iv.slug, iv.label, t),
      })),
    [clientBillingCycles, t],
  )

  useEffect(() => {
    if (billingCycleId) return
    setBillingCycleId(clientBillingCycles.find((iv) => iv.slug === 'monthly')?.id ?? clientBillingCycles[0]?.id ?? '')
  }, [billingCycleId, clientBillingCycles])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmed = name.trim()
    if (!trimmed) {
      setError(t('addClientModal.errorName'))
      return
    }
    if (!billingCycleId) {
      setError(t('addClientModal.errorBillingCycle'))
      return
    }

    setSubmitting(true)
    const { error: err } = await supabase.from('clients').insert({
      company_name: trimmed,
      client_billing_cycle: billingCycleId,
      user_id: userId,
    })

    setSubmitting(false)
    if (err) {
      setError(err.message)
      return
    }

    setName('')
    setBillingCycleId('')
    onSuccess()
    onClose()
  }

  const handleClose = () => {
    if (!submitting) {
      setName('')
      setBillingCycleId('')
      setError(null)
      onClose()
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={t('addClientModal.title')}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
            {error}
          </div>
        )}
        <div>
          <label htmlFor="client-name" className="mb-1.5 block text-sm font-medium text-slate-300">
            {t('addClientModal.companyName')}
          </label>
          <input
            id="client-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('addClientModal.placeholder')}
            className="form-input"
            autoFocus
            disabled={submitting}
          />
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-slate-300">{t('addClientModal.billingCycle')}</span>
          <SegmentField
            id="client-billing-cycle"
            value={billingCycleId}
            onChange={setBillingCycleId}
            options={cycleOptions}
            disabled={submitting || cycleOptions.length === 0}
            aria-label={t('addClientModal.billingCycle')}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            disabled={submitting}
          >
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn-primary-gold" disabled={submitting}>
            {submitting ? t('common.saving') : t('common.add')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
