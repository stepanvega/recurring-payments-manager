import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'
import { supabase } from '@/supabaseClient'

type AddClientModalProps = {
  isOpen: boolean
  onClose: () => void
  userId: string
  onSuccess: () => void
}

export function AddClientModal({ isOpen, onClose, userId, onSuccess }: AddClientModalProps) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmed = name.trim()
    if (!trimmed) {
      setError(t('addClientModal.errorName'))
      return
    }

    setSubmitting(true)
    const { error: err } = await supabase.from('clients').insert({
      company_name: trimmed,
      user_id: userId,
    })

    setSubmitting(false)
    if (err) {
      setError(err.message)
      return
    }

    setName('')
    onSuccess()
    onClose()
  }

  const handleClose = () => {
    if (!submitting) {
      setName('')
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
            className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 placeholder-slate-500 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            autoFocus
            disabled={submitting}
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
          <button
            type="submit"
            className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 transition-colors disabled:opacity-50"
            disabled={submitting}
          >
            {submitting ? t('common.saving') : t('common.add')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
