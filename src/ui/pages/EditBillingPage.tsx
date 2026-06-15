import React, { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { localeForIntl } from '@/i18n/locale'
import { useAuth } from '@/state/auth/AuthContext'
import { useClients } from '@/hooks/useClients'
import { useBillingItems, type BillingItemRow } from '@/hooks/useBillingItems'
import { useBilledRecords } from '@/hooks/useBilledRecords'
import {
  draftCoveredStartsForItem,
  expandLinesForBillingItem,
  isItemDueOnBillingDate,
  labelSuffixForCoveredStart,
} from '@/utils/billingSchedule'
import { AddBillingItemModal } from '@/ui/components/AddBillingItemModal'
import { BillingItemsSection, type DraftBillingItem } from '@/ui/components/BillingItemsSection'
import { SelectField } from '@/ui/components/SelectField'
import { supabase } from '@/supabaseClient'

type BillingStatus = 'planned' | 'invoiced' | 'paid'

export function EditBillingPage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { id: billingId } = useParams<{ id: string }>()
  const { user } = useAuth()
  const userId = user?.id ?? null
  const isSuperadmin = user?.role === 'superadmin'
  const { billingItems: availableBillingItems } = useBillingItems(userId, isSuperadmin, { onlyActive: true })
  const { billedRecords } = useBilledRecords(userId, isSuperadmin)
  const { clients } = useClients(userId, isSuperadmin)

  const locale = localeForIntl(i18n.language)
  const czk = useMemo(() => new Intl.NumberFormat(locale, { style: 'currency', currency: 'CZK' }), [locale])

  const [clientName, setClientName] = useState('')
  const [clientId, setClientId] = useState('')
  const [title, setTitle] = useState('')
  const [billingDate, setBillingDate] = useState('')
  const [status, setStatus] = useState<BillingStatus>('planned')
  const [items, setItems] = useState<DraftBillingItem[]>([])
  const [deletedItemIds, setDeletedItemIds] = useState<string[]>([])
  const [addModalOpen, setAddModalOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isPlanned = status === 'planned'
  const clientCycleSlug = clients.find((c) => c.id === clientId)?.client_billing_cycle_slug ?? 'monthly'

  const billingItemsForAdd = useMemo(
    () =>
      availableBillingItems.filter(
        (p) =>
          p.client_id === clientId &&
          isItemDueOnBillingDate(
            billingDate,
            p.valid_from,
            p.valid_to,
            p.billing_item_period_slug,
            clientCycleSlug,
            p.id,
            billedRecords,
            draftCoveredStartsForItem(items, p.id),
          ),
      ),
    [availableBillingItems, clientId, billingDate, billedRecords, clientCycleSlug, items],
  )

  const total = items.reduce((sum, i) => sum + Number(i.amount_at_time ?? 0), 0)

  const statusOptions = useMemo(
    () => [
      { value: 'planned', label: t('billingStatus.planned') },
      { value: 'invoiced', label: t('billingStatus.invoiced') },
      { value: 'paid', label: t('billingStatus.paid') },
    ],
    [t],
  )

  useEffect(() => {
    if (!billingId || !userId) return
    let cancelled = false
    const run = async () => {
      setLoading(true)
      setError(null)
      const { data: billing, error: billingErr } = await supabase
        .from('billings')
        .select('id, client_id, billing_date, title, status')
        .eq('id', billingId)
        .single()

      if (cancelled) return
      if (billingErr || !billing) {
        setError(billingErr?.message ?? t('billingDetail.loadFailed'))
        setLoading(false)
        return
      }

      const { data: itemRows, error: itemsErr } = await supabase
        .from('billing_line_items')
        .select('id, billing_item_id, amount_at_time, covered_period_start, description')
        .eq('billing_id', billingId)

      if (cancelled) return
      if (itemsErr) {
        setError(itemsErr.message)
        setLoading(false)
        return
      }

      const noDesc = t('dashboard.noDescription')
      const mapped: DraftBillingItem[] = (itemRows ?? []).map((it) => {
        const billingItemId = it.billing_item_id as string | null
        const storedDescription = it.description ? String(it.description) : ''
        return {
          id: it.id,
          billing_item_id: billingItemId,
          amount_at_time: Number(it.amount_at_time ?? 0),
          covered_period_start: it.covered_period_start
            ? String(it.covered_period_start).slice(0, 10)
            : null,
          description: billingItemId ? noDesc : storedDescription || noDesc,
        }
      })

      const clientRow = clients.find((c) => c.id === billing.client_id)
      setClientName(clientRow?.company_name ?? 'Unknown')
      setClientId(billing.client_id)
      setTitle(billing.title ?? '')
      setBillingDate(String(billing.billing_date).slice(0, 10))
      setStatus((billing.status as BillingStatus) ?? 'planned')
      setItems(mapped)
      setDeletedItemIds([])
      setLoading(false)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [billingId, userId, clients, t])

  useEffect(() => {
    if (loading) return
    const noDesc = t('dashboard.noDescription')
    setItems((prev) =>
      prev.map((item) => {
        if (item.billing_item_id === null) return item
        const billingItem = availableBillingItems.find((p) => p.id === item.billing_item_id)
        if (!billingItem) return item
        const baseDesc = billingItem.description || noDesc
        const description = item.covered_period_start
          ? t('createBilling.linePeriodLabel', {
              description: baseDesc,
              period: labelSuffixForCoveredStart(item.covered_period_start, billingItem.billing_item_period_slug),
            })
          : baseDesc
        return {
          ...item,
          description,
          billingItem,
        }
      }),
    )
  }, [availableBillingItems, loading, t])

  const handleAddBillingItem = (billingItem: BillingItemRow) => {
    const baseDesc = billingItem.description?.trim() || t('dashboard.noDescription')
    const exclude = draftCoveredStartsForItem(items, billingItem.id)
    const lines = expandLinesForBillingItem(
      billingItem.amount,
      billingItem.amount_interval_slug,
      billingItem.billing_item_period_slug,
      billingItem.valid_from,
      billingItem.valid_to,
      billingDate,
      clientCycleSlug,
      billingItem.id,
      billedRecords,
      exclude,
    )

    setItems((prev) => [
      ...prev,
      ...lines.map((line) => ({
        id: `new:${billingItem.id}:${line.coveredPeriodStart}`,
        billing_item_id: billingItem.id,
        covered_period_start: line.coveredPeriodStart,
        amount_at_time: line.amount,
        description: t('createBilling.linePeriodLabel', { description: baseDesc, period: line.labelSuffix }),
        billingItem,
      })),
    ])
  }

  const handleAddSimpleLine = ({ description, amount }: { description: string; amount: number }) => {
    setItems((prev) => [
      ...prev,
      {
        id: `new:simple:${crypto.randomUUID()}`,
        billing_item_id: null,
        amount_at_time: amount,
        description: description.trim(),
      },
    ])
  }

  const handleRemoveItem = (itemId: string, _billingItemId: string) => {
    if (!itemId.startsWith('new:')) setDeletedItemIds((prev) => [...prev, itemId])
    setItems((prev) => prev.filter((i) => i.id !== itemId))
  }

  const handleAmountChange = (itemId: string, value: string) => {
    const normalized = Number(value.replace(',', '.'))
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, amount_at_time: Number.isNaN(normalized) ? 0 : normalized } : it,
      ),
    )
  }

  const handleDescriptionChange = (itemId: string, value: string) => {
    setItems((prev) => prev.map((it) => (it.id === itemId ? { ...it, description: value } : it)))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!billingId) return
    setSubmitting(true)
    setError(null)

    const { error: billingErr } = await supabase
      .from('billings')
      .update({ billing_date: billingDate, title: title.trim() || null, status })
      .eq('id', billingId)

    if (billingErr) {
      setSubmitting(false)
      setError(billingErr.message)
      return
    }

    if (deletedItemIds.length) {
      const { error: delErr } = await supabase.from('billing_line_items').delete().in('id', deletedItemIds)
      if (delErr) {
        setSubmitting(false)
        setError(delErr.message)
        return
      }
    }

    for (const item of items) {
      if (item.id.startsWith('new:')) {
        const { error: insErr } = await supabase.from('billing_line_items').insert({
          billing_id: billingId,
          billing_item_id: item.billing_item_id,
          amount_at_time: Number(item.amount_at_time ?? 0),
          covered_period_start: item.covered_period_start ?? null,
          description: item.billing_item_id ? null : item.description.trim(),
        })
        if (insErr) {
          setSubmitting(false)
          setError(insErr.message)
          return
        }
      } else {
        const updatePayload = item.billing_item_id
          ? { amount_at_time: Number(item.amount_at_time ?? 0) }
          : {
              amount_at_time: Number(item.amount_at_time ?? 0),
              description: item.description.trim(),
            }
        const { error: updErr } = await supabase
          .from('billing_line_items')
          .update(updatePayload)
          .eq('id', item.id)
        if (updErr) {
          setSubmitting(false)
          setError(updErr.message)
          return
        }
      }
    }

    setSubmitting(false)
    navigate('/billings')
  }

  if (!userId) return null

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-lg font-semibold text-slate-100">{t('editBillingPage.title')}</h1>
        <Link to="/billings" className="mt-1 inline-block text-sm text-slate-400 hover:text-slate-300">
          ← {t('billingsPage.title')}
        </Link>
      </header>

      {loading ? (
        <div className="rounded-2xl bg-slate-900/30 p-8 text-center text-sm text-slate-400 ring-1 ring-slate-800/70">
          {t('common.loading')}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-xl bg-red-500/10 px-4 py-2 text-sm text-red-300 ring-1 ring-red-500/30">{error}</div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">{t('createBilling.client')}</label>
              <div className="form-readonly">{clientName}</div>
            </div>
            <div>
              <label htmlFor="edit-billing-title" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('createBilling.billingTitle')}
              </label>
              <input
                id="edit-billing-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="form-input"
                disabled={submitting}
              />
            </div>
            <div>
              <label htmlFor="edit-billing-date" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('createBilling.billingDate')}
              </label>
              <input
                id="edit-billing-date"
                type="date"
                value={billingDate}
                onChange={(e) => setBillingDate(e.target.value)}
                className="form-input"
                disabled={submitting}
              />
            </div>
            <div>
              <label htmlFor="edit-billing-status" className="mb-1.5 block text-sm font-medium text-slate-300">
                {t('common.status')}
              </label>
              <SelectField
                id="edit-billing-status"
                value={status}
                onChange={(next) => setStatus(next as BillingStatus)}
                options={statusOptions}
                disabled={submitting}
              />
              {!isPlanned && <p className="mt-1 text-xs text-slate-400">{t('billingDetail.itemsPlannedNote')}</p>}
            </div>
          </div>

          <BillingItemsSection
            items={items}
            totalFormatted={czk.format(total)}
            canEdit={isPlanned}
            onRemove={handleRemoveItem}
            onAddClick={() => setAddModalOpen(true)}
            onAmountChange={isPlanned ? handleAmountChange : undefined}
            onDescriptionChange={isPlanned ? handleDescriptionChange : undefined}
          />

          <div className="flex justify-end gap-2">
            <Link
              to="/billings"
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              {t('common.cancel')}
            </Link>
            <button type="submit" disabled={submitting} className="btn-primary-gold">
              {submitting ? t('common.saving') : t('editBillingPage.saveChanges')}
            </button>
          </div>
        </form>
      )}

      <AddBillingItemModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        billingItems={billingItemsForAdd}
        onAddRecurring={handleAddBillingItem}
        onAddSimple={handleAddSimpleLine}
      />
    </div>
  )
}
