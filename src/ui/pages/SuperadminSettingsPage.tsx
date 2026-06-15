import React, { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '@/components/common/Icon'
import { SuperadminSectionNav } from '@/ui/pages/SuperadminSectionNav'
import { supabase } from '@/supabaseClient'
import type { CatalogOption } from '@/hooks/useBillingItemTypes'
import { useBillingItemTypes } from '@/hooks/useBillingItemTypes'

function slugifyLabel(label: string) {
  return label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

function moveBefore(list: CatalogOption[], sourceId: string, targetId: string): CatalogOption[] {
  if (sourceId === targetId) return list
  const dragged = list.find((x) => x.id === sourceId)
  if (!dragged) return list
  const without = list.filter((x) => x.id !== sourceId)
  const targetIdx = without.findIndex((x) => x.id === targetId)
  if (targetIdx < 0) return [...without, dragged]
  const next = [...without]
  next.splice(targetIdx, 0, dragged)
  return next
}

function moveToEnd(list: CatalogOption[], sourceId: string): CatalogOption[] {
  const dragged = list.find((x) => x.id === sourceId)
  if (!dragged) return list
  return [...list.filter((x) => x.id !== sourceId), dragged]
}

export function SuperadminSettingsPage() {
  const { t } = useTranslation()
  const [activeAdd, setActiveAdd] = useState(false)
  const [newLabel, setNewLabel] = useState('')
  const [newSaving, setNewSaving] = useState(false)
  const [newError, setNewError] = useState<string | null>(null)
  const [editedLabels, setEditedLabels] = useState<Record<string, string>>({})
  const [rowSavingById, setRowSavingById] = useState<Record<string, boolean>>({})
  const [rowErrorById, setRowErrorById] = useState<Record<string, string | null>>({})
  const [localItems, setLocalItems] = useState<CatalogOption[]>([])
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [orderSaving, setOrderSaving] = useState(false)
  const [orderError, setOrderError] = useState<string | null>(null)

  const { options: billingItemTypes, loading, error, refetch: refetchBillingItemTypes } = useBillingItemTypes()

  useEffect(() => {
    setLocalItems([...billingItemTypes])
  }, [billingItemTypes])

  function startAdd() {
    setActiveAdd(true)
    setNewLabel('')
    setNewError(null)
  }

  function cancelAdd() {
    setActiveAdd(false)
    setNewLabel('')
    setNewSaving(false)
    setNewError(null)
  }

  async function persistOrder(next: CatalogOption[]) {
    setOrderSaving(true)
    setOrderError(null)
    const updates = next.map((row, i) =>
      supabase.from('billing_item_types').update({ sort_order: i }).eq('id', row.id),
    )
    const results = await Promise.all(updates)
    const firstErr = results.find((r) => r.error)?.error
    if (firstErr) {
      setOrderError(firstErr.message)
      await refetchBillingItemTypes()
    } else {
      await refetchBillingItemTypes()
    }
    setOrderSaving(false)
  }

  async function saveNewOption() {
    const labelTrimmed = newLabel.trim()
    const slug = slugifyLabel(labelTrimmed)
    if (!labelTrimmed || !slug) {
      setNewError(t('superadmin.labelRequired'))
      return
    }

    setNewSaving(true)
    setNewError(null)

    const exists = billingItemTypes.some((o) => o.slug.toLowerCase() === slug.toLowerCase())
    if (exists) {
      setNewError(t('superadmin.optionExists'))
      setNewSaving(false)
      return
    }

    const maxOrder = localItems.reduce((m, o) => Math.max(m, o.sort_order), -1)
    const sort_order = maxOrder + 1

    const { error: insertError } = await supabase.from('billing_item_types').insert({ slug, label: labelTrimmed, sort_order })
    if (insertError) {
      setNewError(insertError.message)
      setNewSaving(false)
      return
    }

    await refetchBillingItemTypes()
    cancelAdd()
  }

  async function saveExistingOption(option: CatalogOption) {
    const nextLabel = (editedLabels[option.id] ?? option.label).trim()
    const nextSlug = slugifyLabel(nextLabel)
    if (!nextLabel || !nextSlug) {
      setRowErrorById((prev) => ({ ...prev, [option.id]: t('superadmin.labelRequired') }))
      return
    }

    setRowSavingById((prev) => ({ ...prev, [option.id]: true }))
    setRowErrorById((prev) => ({ ...prev, [option.id]: null }))

    const { error: updateError } = await supabase
      .from('billing_item_types')
      .update({ label: nextLabel, slug: nextSlug })
      .eq('id', option.id)

    if (updateError) {
      setRowErrorById((prev) => ({ ...prev, [option.id]: updateError.message }))
      setRowSavingById((prev) => ({ ...prev, [option.id]: false }))
      return
    }

    await refetchBillingItemTypes()
    setRowSavingById((prev) => ({ ...prev, [option.id]: false }))
  }

  function handleDragStart(e: React.DragEvent, id: string) {
    e.dataTransfer.setData('text/plain', id)
    e.dataTransfer.effectAllowed = 'move'
    try {
      e.dataTransfer.setData('application/x-payment-type-id', id)
    } catch {
      /* ignore */
    }
    setDraggingId(id)
  }

  function handleDragEnd() {
    setDraggingId(null)
  }

  function allowDrop(e: React.DragEvent) {
    e.preventDefault()
    e.stopPropagation()
    e.dataTransfer.dropEffect = 'move'
  }

  function handleDropOnRow(e: React.DragEvent, targetId: string) {
    e.preventDefault()
    setDraggingId(null)
    const sourceId = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('application/x-payment-type-id')
    if (!sourceId || sourceId === targetId) return
    const next = moveBefore(localItems, sourceId, targetId)
    setLocalItems(next)
    void persistOrder(next)
  }

  function handleDropAtEnd(e: React.DragEvent) {
    e.preventDefault()
    setDraggingId(null)
    const sourceId = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('application/x-payment-type-id')
    if (!sourceId) return
    const next = moveToEnd(localItems, sourceId)
    setLocalItems(next)
    void persistOrder(next)
  }

  return (
    <div className="flex">
      <aside className="w-64 shrink-0 border-r border-slate-800/60 px-4 py-6">
        <SuperadminSectionNav />
      </aside>

      <div className="flex-1 px-6 py-6">
        <div className="space-y-2 pb-4">
          <div className="text-sm font-semibold text-slate-100">{t('superadmin.settingsPageTitle')}</div>
          <div className="text-sm text-slate-400">{t('superadmin.settingsPageHint')}</div>
        </div>

        <section className="rounded-2xl bg-slate-900/30 ring-1 ring-slate-800/70">
          <div className="flex flex-wrap items-start justify-between gap-4 p-5">
            <div>
              <div className="text-sm font-semibold text-slate-100">{t('superadmin.paymentTypeTitle')}</div>
              <div className="mt-1 text-sm text-slate-400">{t('superadmin.paymentTypeHint')}</div>
              {loading && <div className="mt-1 text-xs text-slate-500">{t('common.loading')}</div>}
              {error && !loading && (
                <div className="mt-1 text-xs text-rose-300">
                  {t('common.errorPrefix')} {error}
                </div>
              )}
              {orderSaving && <div className="mt-1 text-xs text-slate-500">{t('common.savingOrder')}</div>}
              {orderError && <div className="mt-1 text-xs text-rose-300">{orderError}</div>}
            </div>

            {!activeAdd ? (
              <button
                type="button"
                onClick={startAdd}
                className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-800"
              >
                {t('common.addOption')}
              </button>
            ) : (
              <button
                type="button"
                onClick={cancelAdd}
                className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 ring-1 ring-slate-800/70 transition hover:bg-slate-800/40"
              >
                {t('common.cancel')}
              </button>
            )}
          </div>

          <div className="px-5 pb-5">
            <div className="space-y-3">
              {localItems.map((o) => {
                const currentLabel = editedLabels[o.id] ?? o.label
                const currentSlug = slugifyLabel(currentLabel)
                const rowSaving = rowSavingById[o.id] ?? false
                const rowError = rowErrorById[o.id]
                const isDragging = draggingId === o.id

                return (
                  <div
                    key={o.id}
                    onDragEnter={allowDrop}
                    onDragOver={allowDrop}
                    onDrop={(e) => handleDropOnRow(e, o.id)}
                    className={`rounded-xl bg-slate-900/30 p-3 ring-1 ring-slate-800/70 transition ${isDragging ? 'opacity-40' : ''}`}
                  >
                    <div className="flex gap-2 md:items-center">
                      <span
                        draggable={!orderSaving && !loading}
                        onDragStart={(e) => handleDragStart(e, o.id)}
                        onDragEnd={handleDragEnd}
                        className={`flex size-10 shrink-0 select-none items-center justify-center rounded-xl bg-slate-950/50 text-slate-400 ring-1 ring-slate-800/70 active:cursor-grabbing ${
                          orderSaving || loading ? 'cursor-not-allowed opacity-50' : 'cursor-grab hover:bg-slate-950/80 hover:text-slate-200'
                        }`}
                        aria-label={t('superadmin.dragLabel')}
                        title={t('superadmin.dragTitle')}
                        role="button"
                        tabIndex={orderSaving || loading ? -1 : 0}
                        onKeyDown={(ev) => {
                          if (orderSaving || loading) return
                          if (ev.key === 'Enter' || ev.key === ' ') ev.preventDefault()
                        }}
                      >
                        <Icon name="drag_indicator" size={22} />
                      </span>
                      <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto] md:items-center">
                        <input
                          value={currentLabel}
                          onChange={(e) => setEditedLabels((prev) => ({ ...prev, [o.id]: e.target.value }))}
                          placeholder={t('common.label')}
                          className="rounded-xl bg-slate-950/60 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800/70 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-600"
                        />
                        <input
                          value={currentSlug}
                          disabled
                          placeholder={t('common.slugAuto')}
                          className="rounded-xl bg-slate-950/30 px-3 py-2 text-sm text-slate-400 ring-1 ring-slate-800/70"
                        />
                        <button
                          type="button"
                          disabled={rowSaving}
                          onClick={() => void saveExistingOption(o)}
                          className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-800 disabled:opacity-60"
                        >
                          {rowSaving ? t('common.saving') : t('common.save')}
                        </button>
                      </div>
                    </div>
                    {rowError && <div className="mt-2 text-xs text-rose-300 md:ml-12">{rowError}</div>}
                  </div>
                )
              })}

              <div
                onDragEnter={allowDrop}
                onDragOver={allowDrop}
                onDrop={handleDropAtEnd}
                className="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/20 px-3 py-4 text-center text-xs text-slate-500"
              >
                {t('superadmin.dropAtEnd')}
              </div>

              {activeAdd && (
                <div className="rounded-xl bg-slate-900/40 p-3 ring-1 ring-slate-800/70">
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_1fr_auto] md:items-center">
                    <input
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder={t('common.label')}
                      className="rounded-xl bg-slate-950/60 px-3 py-2 text-sm text-slate-100 ring-1 ring-slate-800/70 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-slate-600"
                    />
                    <input
                      value={slugifyLabel(newLabel)}
                      disabled
                      placeholder={t('common.slugAuto')}
                      className="rounded-xl bg-slate-950/30 px-3 py-2 text-sm text-slate-400 ring-1 ring-slate-800/70"
                    />
                    <button
                      type="button"
                      disabled={newSaving}
                      onClick={() => void saveNewOption()}
                      className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 ring-1 ring-slate-800/70 transition hover:bg-slate-800 disabled:opacity-60"
                    >
                      {newSaving ? t('common.saving') : t('common.save')}
                    </button>
                  </div>
                  {newError && <div className="mt-2 text-xs text-rose-300">{newError}</div>}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
