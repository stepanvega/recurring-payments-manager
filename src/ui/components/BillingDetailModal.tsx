import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal } from '@/ui/components/Modal'
import { localeForIntl } from '@/i18n/locale'
import { supabase } from '@/supabaseClient'
import type { PaymentRow } from '@/hooks/usePayments'
import { billingLineBreakdown } from '@/utils/paymentAmount'

type BillingItemEdit = {
  id: string
  payment_id: string
  amount_at_time: number
  description: string
}
type BillingStatus = 'planned' | 'invoiced' | 'paid'

type BillingDetailModalProps = {
  isOpen: boolean
  onClose: () => void
  billingId: string | null
  availablePayments: PaymentRow[]
  onSaved: () => void
}

export function BillingDetailModal({ isOpen, onClose, billingId, availablePayments, onSaved }: BillingDetailModalProps) {
  const { t, i18n } = useTranslation()
  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const [billingDate, setBillingDate] = useState('')
  const [title, setTitle] = useState('')
  const [clientId, setClientId] = useState('')
  const [status, setStatus] = useState<BillingStatus>('planned')
  const [items, setItems] = useState<BillingItemEdit[]>([])
  const [deletedItemIds, setDeletedItemIds] = useState<string[]>([])
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !billingId) return
    const run = async () => {
      setLoading(true)
      setError(null)
      const { data: billing, error: billingErr } = await supabase
        .from('billings')
        .select('id, client_id, billing_date, title, status')
        .eq('id', billingId)
        .single()
      if (billingErr || !billing) {
        setError(billingErr?.message ?? t('billingDetail.loadFailed'))
        setLoading(false)
        return
      }
      const { data: itemRows, error: itemsErr } = await supabase
        .from('billing_items')
        .select('id, payment_id, amount_at_time')
        .eq('billing_id', billingId)
      if (itemsErr) {
        setError(itemsErr.message)
        setLoading(false)
        return
      }
      const noDesc = t('dashboard.noDescription')
      const mapped = (itemRows ?? []).map((it) => ({
        id: it.id,
        payment_id: it.payment_id,
        amount_at_time: Number(it.amount_at_time ?? 0),
        description: availablePayments.find((p) => p.id === it.payment_id)?.description || noDesc,
      }))
      setBillingDate(String(billing.billing_date).slice(0, 10))
      setTitle(billing.title ?? '')
      setClientId(billing.client_id)
      setStatus((billing.status as BillingStatus) ?? 'planned')
      setItems(mapped)
      setDeletedItemIds([])
      setSelectedPaymentIds(mapped.map((x) => x.payment_id))
      setLoading(false)
    }
    void run()
  }, [isOpen, billingId, availablePayments, t, i18n.language])

  const availableForAdd = useMemo(
    () => availablePayments.filter((p) => p.client_id === clientId && !selectedPaymentIds.includes(p.id)),
    [availablePayments, selectedPaymentIds, clientId],
  )

  const total = items.reduce((sum, i) => sum + Number(i.amount_at_time || 0), 0)
  const isPlanned = status === 'planned'
  const updateItemAmount = (id: string, next: string) => {
    const normalized = Number(next.replace(',', '.'))
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, amount_at_time: Number.isNaN(normalized) ? 0 : normalized } : it)))
  }

  const removeItem = (id: string, paymentId: string) => {
    if (!id.startsWith('new:')) setDeletedItemIds((prev) => [...prev, id])
    setItems((prev) => prev.filter((it) => it.id !== id))
    setSelectedPaymentIds((prev) => prev.filter((x) => x !== paymentId))
  }

  const addPayment = (paymentId: string) => {
    const p = availablePayments.find((x) => x.id === paymentId)
    if (!p || !billingId) return
    setSelectedPaymentIds((prev) => [...prev, paymentId])
    setItems((prev) => [
      ...prev,
      {
        id: `new:${paymentId}`,
        payment_id: paymentId,
        amount_at_time: Number(p.billing_amount ?? 0),
        description: p.description || t('dashboard.noDescription'),
      },
    ])
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!billingId) return
    setSaving(true)
    setError(null)
    const { error: billingErr } = await supabase
      .from('billings')
      .update({ billing_date: billingDate, title: title.trim() || null, status })
      .eq('id', billingId)
    if (billingErr) {
      setSaving(false)
      setError(billingErr.message)
      return
    }

    if (deletedItemIds.length) {
      const { error: delErr } = await supabase.from('billing_items').delete().in('id', deletedItemIds)
      if (delErr) {
        setSaving(false)
        setError(delErr.message)
        return
      }
    }

    for (const item of items) {
      if (item.id.startsWith('new:')) {
        const { error: insErr } = await supabase.from('billing_items').insert({
          billing_id: billingId,
          payment_id: item.payment_id,
          amount_at_time: Number(item.amount_at_time ?? 0),
        })
        if (insErr) {
          setSaving(false)
          setError(insErr.message)
          return
        }
      } else {
        const { error: updErr } = await supabase
          .from('billing_items')
          .update({ amount_at_time: Number(item.amount_at_time ?? 0) })
          .eq('id', item.id)
        if (updErr) {
          setSaving(false)
          setError(updErr.message)
          return
        }
      }
    }
    setSaving(false)
    onSaved()
    onClose()
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('billingDetail.title')}>
      {loading ? (
        <div className="text-sm text-slate-400">{t('common.loading')}</div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('billingDetail.billingTitle')}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('billingDetail.billingDate')}</label>
            <input
              type="date"
              value={billingDate}
              onChange={(e) => setBillingDate(e.target.value)}
              className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('common.status')}</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as BillingStatus)}
              className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700 focus:ring-2 focus:ring-slate-500"
            >
              <option value="planned">{t('billingStatus.planned')}</option>
              <option value="invoiced">{t('billingStatus.invoiced')}</option>
              <option value="paid">{t('billingStatus.paid')}</option>
            </select>
            {!isPlanned && <p className="mt-1 text-xs text-slate-400">{t('billingDetail.itemsPlannedNote')}</p>}
          </div>

          <div className="space-y-2 rounded-xl bg-slate-800/30 p-3 ring-1 ring-slate-700/80">
            <div className="text-sm font-medium text-slate-300">{t('billingDetail.itemsTitle')}</div>
            {items.length === 0 && <div className="text-sm text-slate-400">{t('billingDetail.itemsEmpty')}</div>}
            {items.map((it) => {
              const payment = availablePayments.find((p) => p.id === it.payment_id)
              const breakdown = payment
                ? billingLineBreakdown(payment.amount, payment.amount_interval_slug, payment.interval_slug)
                : null
              return (
              <div key={it.id} className="space-y-1 rounded-lg bg-slate-900/40 px-2 py-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1 truncate text-sm text-slate-200">{it.description}</div>
                  <input
                    type="text"
                    value={String(it.amount_at_time)}
                    onChange={(e) => updateItemAmount(it.id, e.target.value)}
                    disabled={!isPlanned}
                    className="w-28 rounded-lg border-0 bg-slate-900/70 px-2 py-1 text-sm text-slate-100 ring-1 ring-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => removeItem(it.id, it.payment_id)}
                    disabled={!isPlanned}
                    className="rounded-lg px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/10"
                  >
                    {t('common.remove')}
                  </button>
                </div>
                {breakdown && breakdown.count > 1 && (
                  <div className="space-y-0.5 pl-2">
                    {Array.from({ length: breakdown.count }, (_, index) => (
                      <div key={index} className="text-xs text-slate-500">
                        {t('billingDetail.lineUnit', { index: index + 1, amount: czk.format(breakdown.unitAmount) })}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )})}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('billingDetail.addPayment')}</label>
            <select
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) addPayment(e.target.value)
                e.currentTarget.value = ''
              }}
              disabled={!isPlanned}
              className="w-full rounded-xl border-0 bg-slate-800/50 px-4 py-2.5 text-slate-100 ring-1 ring-slate-700"
            >
              <option value="">{t('common.selectPayment')}</option>
              {availableForAdd.map((p) => (
                <option key={p.id} value={p.id}>
                  {(p.description || t('dashboard.noDescription')) + ' - ' + czk.format(p.billing_amount)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between">
            <div className="text-sm text-slate-300">
              {t('billingDetail.totalFormatted', { amount: czk.format(total) })}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-200 disabled:opacity-50"
            >
              {saving ? t('common.saving') : t('billingDetail.saveChanges')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
