import React from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/ui/components/Modal'

type DeleteClientModalProps = {
  isOpen: boolean
  onClose: () => void
  clientName: string
  billingsCount: number
  billingItemsCount: number
  loadingCounts: boolean
  deleting: boolean
  deleteError: string | null
  onConfirm: () => void
}

export function DeleteClientModal({
  isOpen,
  onClose,
  clientName,
  billingsCount,
  billingItemsCount,
  loadingCounts,
  deleting,
  deleteError,
  onConfirm,
}: DeleteClientModalProps) {
  const { t } = useTranslation()
  const hasRelatedData = billingsCount > 0 || billingItemsCount > 0
  const busy = loadingCounts || deleting

  return (
    <Modal isOpen={isOpen} onClose={busy ? () => {} : onClose} title={t('deleteClientModal.title')}>
      <div className="space-y-4">
        {loadingCounts ? (
          <p className="text-sm text-slate-400">{t('deleteClientModal.loadingCounts')}</p>
        ) : hasRelatedData ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-300">
              {t('deleteClientModal.warningIntro', { name: clientName })}
            </p>
            <ul className="space-y-1.5 rounded-xl bg-slate-950/40 px-4 py-3 text-sm text-slate-200 ring-1 ring-slate-800/70">
              {billingsCount > 0 && (
                <li>{t('deleteClientModal.billingsCount', { count: billingsCount })}</li>
              )}
              {billingItemsCount > 0 && (
                <li>{t('deleteClientModal.templatesCount', { count: billingItemsCount })}</li>
              )}
            </ul>
            <p className="text-sm text-rose-300/90">{t('deleteClientModal.cascadeWarning')}</p>
          </div>
        ) : (
          <p className="text-sm text-slate-300">{t('deleteClientModal.simpleMessage', { name: clientName })}</p>
        )}

        {deleteError && (
          <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">
            {deleteError}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || loadingCounts}
            className="rounded-xl border border-rose-700/60 bg-rose-950/20 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-950/40 disabled:opacity-50"
          >
            {deleting ? t('common.deleting') : t('clientsPage.deleteClient')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
