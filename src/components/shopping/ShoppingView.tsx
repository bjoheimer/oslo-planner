import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Check,
  Clock,
  Columns3,
  Eye,
  EyeOff,
  Info,
  ListChecks,
  Pencil,
  Plus,
  Settings2,
  Store,
} from 'lucide-react'
import { usePlan } from '../../state/usePlan.ts'
import { getSortedShoppingPhases, WEEKDAY_LABELS } from '../../types.ts'
import type {
  ShoppingItem,
  ShoppingPhase,
  ShoppingPhaseConfig,
  StoreLocation,
} from '../../types.ts'
import {
  DeleteStageModal,
  StageEditModal,
  StageManagerModal,
} from '../shared/StageConfigModals.tsx'
import type { StageConfigEntry, StageConfigPayload } from '../shared/StageConfigModals.tsx'
import { evaluateStoreForDay, findStoreByName } from '../../utils/storeHours.ts'
import { ShoppingBoardView } from './ShoppingBoardView.tsx'
import { ShoppingItemModal } from './ShoppingItemModal.tsx'
import type { ShoppingItemPatch } from './ShoppingItemModal.tsx'
import { ShoppingTimelineView } from './ShoppingTimelineView.tsx'
import { StoreEditModal, StoreManagerModal } from './StoreConfigModal.tsx'
import type { StoreUpsertPayload } from './StoreConfigModal.tsx'

interface ShoppingViewProps {
  hideCompleted: boolean
  onToggleHideCompleted: () => void
}

function toStageEntry(phase: ShoppingPhaseConfig): StageConfigEntry {
  return {
    id: phase.id,
    shortLabel: phase.shortLabel,
    title: phase.title,
    secondary: phase.subtitle,
    hint: phase.hint,
    plannedDay: phase.plannedDay,
    windowStart: phase.windowStart,
    windowEnd: phase.windowEnd,
    order: phase.order,
  }
}

export function ShoppingView({ hideCompleted, onToggleHideCompleted }: ShoppingViewProps) {
  const { state, dispatch, showToast } = usePlan()
  const plan = state.plan!
  const isLocked = plan.isPackingLocked

  const phases = useMemo(() => getSortedShoppingPhases(plan), [plan])
  const stores = useMemo(() => plan.stores ?? [], [plan.stores])

  const [viewMode, setViewMode] = useState<'board' | 'focus' | 'timeline'>('board')
  const [mobileViewMode, setMobileViewMode] = useState<'focus' | 'timeline'>('focus')
  const [activePhase, setActivePhase] = useState<ShoppingPhase>(phases[0]?.id ?? '')
  const [selectedStore, setSelectedStore] = useState<string>('all')
  const [quickName, setQuickName] = useState('')
  const [quickStore, setQuickStore] = useState('')
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null)

  const [managerOpen, setManagerOpen] = useState(false)
  const [storeManagerOpen, setStoreManagerOpen] = useState(false)
  const [storeModalState, setStoreModalState] = useState<{
    open: boolean
    store: StoreLocation | null
    initialName: string
  }>({ open: false, store: null, initialName: '' })
  const [phaseModalState, setPhaseModalState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    entry: StageConfigEntry | null
  }>({ open: false, mode: 'create', entry: null })
  const [deletePhaseTarget, setDeletePhaseTarget] = useState<StageConfigEntry | null>(null)

  const effectiveActivePhase = phases.some((p) => p.id === activePhase)
    ? activePhase
    : (phases[0]?.id ?? '')
  const phaseMeta = phases.find((p) => p.id === effectiveActivePhase) ?? phases[0]

  const phaseStats = useMemo(() => {
    const map: Record<string, { done: number; total: number; percent: number }> = {}
    for (const p of phases) {
      map[p.id] = { done: 0, total: 0, percent: 0 }
    }
    for (const item of plan.shoppingItems) {
      if (!map[item.phase]) {
        map[item.phase] = { done: 0, total: 0, percent: 0 }
      }
      map[item.phase].total += 1
      if (item.bought) map[item.phase].done += 1
    }
    for (const p of phases) {
      const { done, total } = map[p.id]
      map[p.id].percent = total > 0 ? Math.round((done / total) * 100) : 0
    }
    return map
  }, [phases, plan.shoppingItems])

  const itemCountsByPhase = useMemo(() => {
    const map: Record<string, number> = {}
    for (const p of phases) map[p.id] = 0
    for (const item of plan.shoppingItems) {
      map[item.phase] = (map[item.phase] ?? 0) + 1
    }
    return map
  }, [phases, plan.shoppingItems])

  const allKnownStores = useMemo(() => {
    const names: string[] = []
    for (const item of plan.shoppingItems) {
      if (!names.includes(item.store)) names.push(item.store)
    }
    return names
  }, [plan.shoppingItems])

  const itemCountsByStore = useMemo(() => {
    const map: Record<string, number> = {}
    for (const item of plan.shoppingItems) {
      map[item.store] = (map[item.store] ?? 0) + 1
    }
    return map
  }, [plan.shoppingItems])

  const phaseItems = useMemo(
    () => plan.shoppingItems.filter((item) => item.phase === effectiveActivePhase),
    [plan.shoppingItems, effectiveActivePhase],
  )

  const availableStoresInPhase = useMemo(() => {
    const stores: string[] = []
    for (const item of phaseItems) {
      if (!stores.includes(item.store)) stores.push(item.store)
    }
    return stores
  }, [phaseItems])

  const storeCountsInPhase = useMemo(() => {
    const map: Record<string, { done: number; total: number }> = {}
    for (const item of phaseItems) {
      if (!map[item.store]) map[item.store] = { done: 0, total: 0 }
      map[item.store].total += 1
      if (item.bought) map[item.store].done += 1
    }
    return map
  }, [phaseItems])

  const effectiveStoreInPhase =
    selectedStore === 'all' || availableStoresInPhase.includes(selectedStore)
      ? selectedStore
      : 'all'

  const effectiveBoardStore =
    selectedStore === 'all' || allKnownStores.includes(selectedStore) ? selectedStore : 'all'

  const boardItems = useMemo(
    () =>
      plan.shoppingItems.filter((item) => {
        if (effectiveBoardStore !== 'all' && item.store !== effectiveBoardStore) return false
        if (hideCompleted && item.bought) return false
        return true
      }),
    [plan.shoppingItems, effectiveBoardStore, hideCompleted],
  )

  const visibleItemsInPhase = useMemo(
    () =>
      phaseItems.filter((item) => {
        if (effectiveStoreInPhase !== 'all' && item.store !== effectiveStoreInPhase) return false
        if (hideCompleted && item.bought) return false
        return true
      }),
    [phaseItems, effectiveStoreInPhase, hideCompleted],
  )

  const groupedByStore = useMemo(() => {
    const order =
      effectiveStoreInPhase === 'all' ? availableStoresInPhase : [effectiveStoreInPhase]
    return order
      .map((store) => ({
        store,
        items: visibleItemsInPhase.filter((item) => item.store === store),
        stats: storeCountsInPhase[store] ?? { done: 0, total: 0 },
      }))
      .filter((group) => group.items.length > 0)
  }, [availableStoresInPhase, effectiveStoreInPhase, visibleItemsInPhase, storeCountsInPhase])

  const currentPhaseStats = phaseStats[effectiveActivePhase] ?? { done: 0, total: 0, percent: 0 }
  const defaultQuickStore =
    effectiveStoreInPhase !== 'all'
      ? effectiveStoreInPhase
      : (availableStoresInPhase[0] ?? 'Supermarkt')

  const effectiveDesktopView: 'board' | 'focus' | 'timeline' =
    isLocked && viewMode === 'board' ? 'focus' : viewMode
  const showBoardOnDesktop = effectiveDesktopView === 'board'
  const showTimelineOnDesktop = effectiveDesktopView === 'timeline'
  const stageEntries = useMemo(() => phases.map(toStageEntry), [phases])

  function handleSelectPhase(phaseId: string) {
    setActivePhase(phaseId)
    setSelectedStore('all')
  }

  function handleQuickAdd(event: FormEvent) {
    event.preventDefault()
    const trimmedName = quickName.trim()
    if (!trimmedName) return
    const targetStore = quickStore.trim() || defaultQuickStore
    dispatch({
      type: 'ADD_SHOPPING_ITEM',
      item: {
        name: trimmedName,
        phase: effectiveActivePhase,
        store: targetStore,
      },
    })
    setQuickName('')
    showToast(`„${trimmedName}“ (${targetStore}) hinzugefügt.`, 'success')
  }

  function handleBoardQuickAdd(phaseId: string, name: string, store: string) {
    dispatch({
      type: 'ADD_SHOPPING_ITEM',
      item: { name, phase: phaseId, store },
    })
    showToast(`„${name}“ (${store}) hinzugefügt.`, 'success')
  }

  function handleMoveItem(id: string, targetPhaseId: string) {
    const item = plan.shoppingItems.find((i) => i.id === id)
    if (!item || item.phase === targetPhaseId) return
    const target = phases.find((p) => p.id === targetPhaseId)
    dispatch({ type: 'MOVE_SHOPPING_ITEM', id, targetPhaseId })
    if (target) {
      showToast(`„${item.name}“ nach ${target.shortLabel} verschoben.`, 'info')
    }
  }

  function handleSaveItem(id: string, patch: ShoppingItemPatch) {
    dispatch({ type: 'UPDATE_SHOPPING_ITEM', id, patch })
    showToast(`„${patch.name}“ aktualisiert.`, 'success')
  }

  function handleDeleteItem(id: string) {
    const index = plan.shoppingItems.findIndex((i) => i.id === id)
    if (index === -1) return
    const item = plan.shoppingItems[index]
    dispatch({ type: 'DELETE_SHOPPING_ITEM', id })
    showToast(`„${item.name}“ gelöscht.`, 'info', {
      label: 'Rückgängig',
      onAction: () => dispatch({ type: 'RESTORE_SHOPPING_ITEM', item, index }),
    })
  }

  function handleSubmitPhaseModal(payload: StageConfigPayload, id?: string) {
    if (phaseModalState.mode === 'create' || !id) {
      dispatch({
        type: 'ADD_SHOPPING_PHASE',
        phase: {
          shortLabel: payload.shortLabel,
          title: payload.title,
          subtitle: payload.secondary,
          hint: payload.hint,
          plannedDay: payload.plannedDay,
          windowStart: payload.windowStart,
          windowEnd: payload.windowEnd,
        },
      })
      showToast(`Phase „${payload.shortLabel} · ${payload.title}“ angelegt.`, 'success')
    } else {
      dispatch({
        type: 'UPDATE_SHOPPING_PHASE',
        id,
        patch: {
          shortLabel: payload.shortLabel,
          title: payload.title,
          subtitle: payload.secondary,
          hint: payload.hint,
          plannedDay: payload.plannedDay,
          windowStart: payload.windowStart,
          windowEnd: payload.windowEnd,
        },
      })
      showToast(`Phase „${payload.shortLabel} · ${payload.title}“ aktualisiert.`, 'success')
    }
  }

  function handleOpenEditStore(storeName: string) {
    const existing = findStoreByName(stores, storeName) ?? null
    setStoreModalState({
      open: true,
      store: existing,
      initialName: existing ? existing.name : storeName,
    })
  }

  function handleSaveStore(payload: StoreUpsertPayload, previousName?: string) {
    dispatch({
      type: 'UPSERT_STORE',
      store: {
        id: payload.id,
        name: payload.name,
        address: payload.address,
        estimatedDurationMin: payload.estimatedDurationMin,
        openingHours: payload.openingHours,
        note: payload.note,
      },
      previousName,
    })
    showToast(`Laden „${payload.name}“ gespeichert.`, 'success')
  }

  function handleDeleteStore(id: string, name?: string) {
    dispatch({ type: 'DELETE_STORE', id })
    showToast(
      name ? `Öffnungszeiten für „${name}“ entfernt.` : 'Öffnungszeiten entfernt.',
      'info',
    )
  }

  function handleJumpToStoreInFocus(storeName: string) {
    setSelectedStore(storeName)
    setViewMode('focus')
    setMobileViewMode('focus')
  }

  function handleConfirmDeletePhase(stageId: string, targetPhaseId?: string) {
    const target = phases.find((p) => p.id === stageId)
    dispatch({ type: 'DELETE_SHOPPING_PHASE', id: stageId, targetPhaseId })
    if (effectiveActivePhase === stageId && targetPhaseId) {
      setActivePhase(targetPhaseId)
    }
    showToast(
      target ? `Phase „${target.shortLabel}“ gelöscht.` : 'Phase gelöscht.',
      'info',
    )
  }

  function handleReorderPhase(id: string, direction: 'up' | 'down') {
    dispatch({ type: 'REORDER_SHOPPING_PHASE', id, direction })
  }

  const focusViewContent = (
    <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-6">
      {/* Desktop Split-View: Linke Phasen- & Laden-Navigation */}
      <aside className="hidden lg:sticky lg:top-[88px] lg:flex lg:flex-col lg:gap-4">
        <section
          aria-label="Einkaufs-Phasen"
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
        >
          <h3 className="px-2 pb-2 text-xs font-semibold text-[var(--ink-secondary)]">
            Einkaufs-Phasen
          </h3>
          <div className="space-y-1">
            {phases.map((meta) => {
              const stats = phaseStats[meta.id] ?? { done: 0, total: 0, percent: 0 }
              const active = meta.id === effectiveActivePhase
              return (
                <button
                  key={meta.id}
                  type="button"
                  data-testid={`desktop-shop-phase-${meta.id}`}
                  aria-pressed={active}
                  onClick={() => handleSelectPhase(meta.id)}
                  className={`flex w-full flex-col rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--accent-plan)]/35 bg-[var(--accent-plan-tint)]'
                      : 'border-transparent hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                      {meta.shortLabel} · {meta.title}
                    </span>
                    <span className="shrink-0 tabular-nums text-xs font-medium text-[var(--ink-secondary)]">
                      {stats.done}/{stats.total}
                    </span>
                  </div>
                  {meta.subtitle && (
                    <span className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                      {meta.subtitle}
                    </span>
                  )}
                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent-plan)] transition-all"
                      style={{ width: `${stats.percent}%` }}
                    />
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        <section
          aria-label="Nach Laden filtern"
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
        >
          <h3 className="px-2 pb-2 text-xs font-semibold text-[var(--ink-secondary)]">
            Läden in {phaseMeta?.shortLabel}
          </h3>
          <div className="space-y-1">
            <button
              type="button"
              data-testid="desktop-store-filter-all"
              aria-pressed={effectiveStoreInPhase === 'all'}
              onClick={() => setSelectedStore('all')}
              className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-md px-2.5 text-sm transition-colors ${
                effectiveStoreInPhase === 'all'
                  ? 'bg-[var(--accent-plan)] font-semibold text-white'
                  : 'font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]'
              }`}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Alle Läden
              </span>
              <span className="tabular-nums text-xs opacity-85">
                {currentPhaseStats.done}/{currentPhaseStats.total}
              </span>
            </button>

            {availableStoresInPhase.map((store) => {
              const s = storeCountsInPhase[store] ?? { done: 0, total: 0 }
              const active = effectiveStoreInPhase === store
              return (
                <button
                  key={store}
                  type="button"
                  data-testid={`desktop-store-filter-${store}`}
                  aria-pressed={active}
                  onClick={() => setSelectedStore(store)}
                  className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-md px-2.5 text-sm transition-colors ${
                    active
                      ? 'bg-[var(--accent-plan)] font-semibold text-white'
                      : 'font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <span className="truncate text-left">{store}</span>
                  <span className="shrink-0 tabular-nums text-xs opacity-85">
                    {s.done}/{s.total}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {phaseMeta?.hint && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 p-3.5 text-xs leading-relaxed text-[var(--ink-primary)]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
              aria-hidden="true"
            />
            <p>{phaseMeta.hint}</p>
          </div>
        )}
      </aside>

      {/* Rechte Arbeitsfläche (und Mobile Laden-Modus) */}
      <div className="min-w-0 space-y-3">
        {/* Mobile: Phasen-Stepper */}
        <div
          role="tablist"
          aria-label="Einkaufs-Phase wählen"
          className={
            phases.length <= 4
              ? 'grid gap-1.5 lg:hidden'
              : '-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 lg:hidden'
          }
          style={
            phases.length <= 4
              ? { gridTemplateColumns: `repeat(${phases.length}, minmax(0, 1fr))` }
              : undefined
          }
        >
          {phases.map((meta) => {
            const stats = phaseStats[meta.id] ?? { done: 0, total: 0, percent: 0 }
            const active = meta.id === effectiveActivePhase
            return (
              <button
                key={meta.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mobile-shop-phase-${meta.id}`}
                onClick={() => handleSelectPhase(meta.id)}
                className={`flex min-h-[50px] flex-col items-center justify-center rounded-lg border px-2 transition-colors ${
                  phases.length > 4 ? 'shrink-0 min-w-[78px]' : ''
                } ${
                  active
                    ? 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                }`}
              >
                <span className="whitespace-nowrap text-xs font-bold leading-tight">
                  {meta.shortLabel}
                </span>
                <span className="mt-0.5 tabular-nums text-[11px] leading-tight opacity-85">
                  {stats.done}/{stats.total}
                </span>
              </button>
            )
          })}
        </div>

        {/* Mobile: Kontext-Hinweis */}
        {phaseMeta && (
          <div className="flex items-start gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)] lg:hidden">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {phaseMeta.title}
                {phaseMeta.subtitle ? ` · ${phaseMeta.subtitle}` : ''}
              </p>
              {phaseMeta.hint && (
                <p className="mt-0.5 text-[var(--ink-secondary)]">{phaseMeta.hint}</p>
              )}
            </div>
          </div>
        )}

        {/* Mobile: Dynamische Laden-Chips */}
        <div
          role="tablist"
          aria-label="Nach Laden filtern"
          className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveStoreInPhase === 'all'}
            data-testid="mobile-store-chip-all"
            onClick={() => setSelectedStore('all')}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
              effectiveStoreInPhase === 'all'
                ? 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
            }`}
          >
            Alle Läden
            <span className="tabular-nums opacity-80">
              {currentPhaseStats.done}/{currentPhaseStats.total}
            </span>
          </button>

          {availableStoresInPhase.map((store) => {
            const s = storeCountsInPhase[store] ?? { done: 0, total: 0 }
            const active = effectiveStoreInPhase === store
            return (
              <button
                key={store}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mobile-store-chip-${store}`}
                onClick={() => setSelectedStore(active ? 'all' : store)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                }`}
              >
                <span className="whitespace-nowrap">{store}</span>
                <span className="tabular-nums opacity-80">
                  {s.done}/{s.total}
                </span>
              </button>
            )
          })}
        </div>

        {/* Steuerleiste + Quick-Add */}
        <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                {phaseMeta?.shortLabel} · {phaseMeta?.title}
                {effectiveStoreInPhase !== 'all' ? ` — ${effectiveStoreInPhase}` : ''}
              </h3>
              <p className="tabular-nums text-xs text-[var(--ink-secondary)]">
                {currentPhaseStats.done} von {currentPhaseStats.total} Artikeln gekauft
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => setManagerOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:hidden"
                >
                  <Settings2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Phasen
                </button>
              )}
              <button
                type="button"
                data-testid="shopping-hide-bought"
                aria-pressed={hideCompleted}
                onClick={onToggleHideCompleted}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors lg:min-h-[40px] ${
                  hideCompleted
                    ? 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {hideCompleted ? (
                  <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                Gekaufte ausblenden
              </button>
            </div>
          </div>

          <form
            onSubmit={handleQuickAdd}
            className="grid grid-cols-1 gap-2 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-[minmax(0,1fr)_180px_auto]"
          >
            <input
              type="text"
              data-testid="shopping-quick-add-name"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              placeholder="Spontan ergänzen…"
              aria-label="Neuen Einkaufsartikel eingeben"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
            />
            <input
              type="text"
              list="known-shopping-stores"
              data-testid="shopping-quick-add-store"
              value={quickStore}
              onChange={(e) => setQuickStore(e.target.value)}
              placeholder={defaultQuickStore}
              aria-label="Laden für neuen Artikel"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
            />
            <datalist id="known-shopping-stores">
              {allKnownStores.map((store) => (
                <option key={store} value={store} />
              ))}
            </datalist>
            <button
              type="submit"
              data-testid="shopping-quick-add-submit"
              disabled={!quickName.trim()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              Hinzufügen
            </button>
          </form>
        </section>

        {/* Einkaufsliste (gruppiert nach Laden) */}
        {groupedByStore.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-10 text-center">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Alles in diesem Stopp erledigt!
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {hideCompleted
                ? 'Alle passenden Artikel sind bereits gekauft und ausgeblendet.'
                : 'In dieser Phase wurden noch keine Artikel angelegt.'}
            </p>
            {hideCompleted && (
              <button
                type="button"
                onClick={onToggleHideCompleted}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Gekaufte anzeigen
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByStore.map(({ store, items, stats }) => {
              const pct = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0
              const storeMeta = findStoreByName(stores, store)
              const phaseDay = phaseMeta?.plannedDay ?? 'sa'
              const dayEval = evaluateStoreForDay(storeMeta, phaseDay)
              return (
                <section
                  key={store}
                  data-testid={`shopping-group-${store}`}
                  className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                >
                  <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <h4 className="inline-flex min-w-0 items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                          <Store
                            className="h-4 w-4 shrink-0 text-[var(--accent-plan)]"
                            aria-hidden="true"
                          />
                          <span className="truncate">{store}</span>
                        </h4>
                        {dayEval.status === 'closed-day' && (
                          <span className="rounded-full bg-[var(--signal-danger-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--signal-danger)]">
                            {WEEKDAY_LABELS[phaseDay]} geschlossen
                          </span>
                        )}
                        {dayEval.range && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 tabular-nums text-[11px] font-medium text-[var(--ink-secondary)]">
                            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            {WEEKDAY_LABELS[phaseDay]} {dayEval.range.open}–{dayEval.range.close}
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--ink-secondary)]">
                        {stats.done} / {stats.total}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-lock)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </header>

                  <ul className="divide-y divide-[var(--border-hairline)]">
                    {items.map((item) => (
                      <li
                        key={item.id}
                        data-testid={`shopping-item-${item.id}`}
                        className={`flex items-stretch transition-colors ${
                          item.bought ? 'bg-[var(--bg-canvas)]/60' : 'bg-[var(--bg-surface)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'TOGGLE_SHOPPING_ITEM', id: item.id })}
                          aria-pressed={item.bought}
                          className="flex min-h-[56px] min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left transition-colors active:bg-[var(--bg-subtle)]"
                        >
                          <span
                            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                              item.bought
                                ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                                : 'border-[var(--ink-secondary)]/55 bg-[var(--bg-surface)]'
                            }`}
                            aria-hidden="true"
                          >
                            {item.bought && <Check className="h-4 w-4 stroke-[2.75]" />}
                          </span>

                          <span className="min-w-0 flex-1">
                            <span
                              className={`block text-sm leading-snug font-medium ${
                                item.bought
                                  ? 'text-[var(--ink-secondary)] line-through'
                                  : 'text-[var(--ink-primary)]'
                              }`}
                            >
                              {item.name}
                            </span>
                            {item.note && (
                              <span className="mt-1 block max-w-[68ch] text-xs leading-relaxed text-[var(--ink-secondary)]">
                                {item.note}
                              </span>
                            )}
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid={`edit-shopping-${item.id}`}
                          onClick={() => setEditingItem(item)}
                          aria-label={`${item.name} bearbeiten`}
                          className="mr-2 flex h-11 w-11 shrink-0 self-center items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      {/* Mobile Umschalter: Liste | Zeiten */}
      <div
        role="tablist"
        aria-label="Mobile Einkaufsansicht wählen"
        className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileViewMode === 'focus'}
          data-testid="mobile-shopping-view-focus"
          onClick={() => setMobileViewMode('focus')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
            mobileViewMode === 'focus'
              ? isLocked
                ? 'bg-[var(--accent-lock)] text-white'
                : 'bg-[var(--accent-plan)] text-white'
              : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <ListChecks className="h-4 w-4 shrink-0" aria-hidden="true" />
          Liste
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileViewMode === 'timeline'}
          data-testid="mobile-shopping-view-timeline"
          onClick={() => setMobileViewMode('timeline')}
          className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
            mobileViewMode === 'timeline'
              ? isLocked
                ? 'bg-[var(--accent-lock)] text-white'
                : 'bg-[var(--accent-plan)] text-white'
              : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
          Zeiten
        </button>
      </div>

      {/* Desktop Toolbar */}
      <div className="hidden flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 lg:flex">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Ansicht wechseln"
            className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5"
          >
            {!isLocked && (
              <button
                type="button"
                data-testid="shopping-view-board"
                aria-pressed={effectiveDesktopView === 'board'}
                onClick={() => setViewMode('board')}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                  effectiveDesktopView === 'board'
                    ? 'bg-[var(--accent-plan)] text-white'
                    : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                Board
              </button>
            )}
            <button
              type="button"
              data-testid="shopping-view-focus"
              aria-pressed={effectiveDesktopView === 'focus'}
              onClick={() => setViewMode('focus')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                effectiveDesktopView === 'focus'
                  ? isLocked
                    ? 'bg-[var(--accent-lock)] text-white'
                    : 'bg-[var(--accent-plan)] text-white'
                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              Fokus
            </button>
            <button
              type="button"
              data-testid="shopping-view-timeline"
              aria-pressed={effectiveDesktopView === 'timeline'}
              onClick={() => setViewMode('timeline')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                effectiveDesktopView === 'timeline'
                  ? isLocked
                    ? 'bg-[var(--accent-lock)] text-white'
                    : 'bg-[var(--accent-plan)] text-white'
                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Timeline
            </button>
          </div>

          {effectiveDesktopView === 'board' && !isLocked && (
            <>
              <label htmlFor="board-store-filter" className="sr-only">
                Nach Laden filtern
              </label>
              <select
                id="board-store-filter"
                data-testid="shopping-board-store-filter"
                value={effectiveBoardStore}
                onChange={(e) => setSelectedStore(e.target.value)}
                className="h-9 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--ink-primary)]"
              >
                <option value="all">Alle Läden ({allKnownStores.length})</option>
                {allKnownStores.map((store) => (
                  <option key={store} value={store}>
                    {store}
                  </option>
                ))}
              </select>

              <button
                type="button"
                data-testid="shopping-hide-bought-board"
                aria-pressed={hideCompleted}
                onClick={onToggleHideCompleted}
                className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                  hideCompleted
                    ? 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {hideCompleted ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Gekaufte ausblenden
              </button>
            </>
          )}
        </div>

        {!isLocked && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="manage-stores-btn"
              onClick={() => setStoreManagerOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Läden & Zeiten
            </button>
            <button
              type="button"
              data-testid="manage-shopping-phases-btn"
              onClick={() => setManagerOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              Phasen verwalten
            </button>
          </div>
        )}
      </div>

      {/* Desktop Board-Ansicht (nur entsperrt + Desktop) */}
      {showBoardOnDesktop && (
        <div className="hidden lg:block">
          <ShoppingBoardView
            phases={phases}
            items={boardItems}
            allItemsByPhase={phaseStats}
            selectedStore={effectiveBoardStore}
            allKnownStores={allKnownStores}
            hideCompleted={hideCompleted}
            onToggleItem={(id) => dispatch({ type: 'TOGGLE_SHOPPING_ITEM', id })}
            onMoveItem={handleMoveItem}
            onEditItem={(item) => setEditingItem(item)}
            onDeleteItem={handleDeleteItem}
            onQuickAddItem={handleBoardQuickAdd}
            onEditPhase={(phase) =>
              setPhaseModalState({ open: true, mode: 'edit', entry: toStageEntry(phase) })
            }
            onDeletePhase={(phase) => setDeletePhaseTarget(toStageEntry(phase))}
            onReorderPhase={handleReorderPhase}
            onAddPhase={() => setPhaseModalState({ open: true, mode: 'create', entry: null })}
          />
        </div>
      )}

      {/* Timeline-Ansicht (Desktop bei 'timeline', Mobile bei 'timeline') */}
      {(showTimelineOnDesktop || mobileViewMode === 'timeline') && (
        <div
          className={
            showTimelineOnDesktop && mobileViewMode === 'timeline'
              ? 'block'
              : showTimelineOnDesktop
                ? 'hidden lg:block'
                : 'block lg:hidden'
          }
        >
          <ShoppingTimelineView
            phases={phases}
            activePhaseId={effectiveActivePhase}
            onSelectPhase={handleSelectPhase}
            items={plan.shoppingItems}
            stores={stores}
            hideCompleted={hideCompleted}
            isLocked={isLocked}
            onSelectStoreInFocus={handleJumpToStoreInFocus}
            onEditStore={handleOpenEditStore}
            onEditPhaseWindow={(phase) =>
              setPhaseModalState({ open: true, mode: 'edit', entry: toStageEntry(phase) })
            }
            onOpenStoreManager={() => setStoreManagerOpen(true)}
          />
        </div>
      )}

      {/* Fokus-Ansicht */}
      <div
        className={`${mobileViewMode === 'focus' ? 'block' : 'hidden'} ${
          effectiveDesktopView === 'focus' ? 'lg:block' : 'lg:hidden'
        }`}
      >
        {focusViewContent}
      </div>

      <ShoppingItemModal
        open={editingItem !== null}
        item={editingItem}
        phases={phases}
        existingStores={allKnownStores}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveItem}
        onDelete={handleDeleteItem}
      />

      {!isLocked && (
        <>
          <StageManagerModal
            open={managerOpen}
            title="Einkaufs-Phasen verwalten"
            entityLabel="Phase"
            stages={stageEntries}
            itemCounts={itemCountsByPhase}
            onClose={() => setManagerOpen(false)}
            onAdd={() => setPhaseModalState({ open: true, mode: 'create', entry: null })}
            onEdit={(entry) => setPhaseModalState({ open: true, mode: 'edit', entry })}
            onDelete={(entry) => setDeletePhaseTarget(entry)}
            onReorder={handleReorderPhase}
          />

          <StageEditModal
            open={phaseModalState.open}
            mode={phaseModalState.mode}
            initial={phaseModalState.entry}
            entityLabel="Einkaufs-Phase"
            shortLabelPlaceholder="z. B. Phase E"
            titlePlaceholder="z. B. Zweite Woche"
            secondaryLabel="Zeitraum / Untertitel"
            secondaryPlaceholder="z. B. 11.–17.01. · Nachbestellung"
            hintPlaceholder="Kurzer Hinweis für diesen Einkaufs-Abschnitt"
            enableTimeWindow
            onClose={() => setPhaseModalState((prev) => ({ ...prev, open: false }))}
            onSubmit={handleSubmitPhaseModal}
          />

          <DeleteStageModal
            open={deletePhaseTarget !== null}
            stage={deletePhaseTarget}
            allStages={stageEntries}
            itemCount={deletePhaseTarget ? (itemCountsByPhase[deletePhaseTarget.id] ?? 0) : 0}
            entityLabel="Einkaufs-Phase"
            itemLabelSingular="Artikel"
            itemLabelPlural="Artikel"
            onClose={() => setDeletePhaseTarget(null)}
            onConfirm={handleConfirmDeletePhase}
          />

          <StoreManagerModal
            open={storeManagerOpen}
            stores={stores}
            knownStoreNames={allKnownStores}
            itemCountsByStore={itemCountsByStore}
            onClose={() => setStoreManagerOpen(false)}
            onAddNew={() =>
              setStoreModalState({ open: true, store: null, initialName: '' })
            }
            onEditStore={handleOpenEditStore}
            onDeleteStore={(id, name) => handleDeleteStore(id, name)}
          />

          <StoreEditModal
            open={storeModalState.open}
            store={storeModalState.store}
            initialName={storeModalState.initialName}
            onClose={() => setStoreModalState((prev) => ({ ...prev, open: false }))}
            onSave={handleSaveStore}
            onDelete={(id) => handleDeleteStore(id, storeModalState.store?.name)}
          />
        </>
      )}
    </div>
  )
}
