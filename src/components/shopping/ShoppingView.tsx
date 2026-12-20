import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Eye, EyeOff, Info, Pencil, Plus, Store } from 'lucide-react'
import { usePlan } from '../../state/usePlan.ts'
import { SHOPPING_PHASES } from '../../types.ts'
import type { ShoppingItem, ShoppingPhase } from '../../types.ts'
import { ShoppingItemModal } from './ShoppingItemModal.tsx'
import type { ShoppingItemPatch } from './ShoppingItemModal.tsx'

interface ShoppingPhaseMeta {
  id: ShoppingPhase
  shortLabel: string
  title: string
  subtitle: string
  hint: string
}

const SHOPPING_PHASE_META: ShoppingPhaseMeta[] = [
  {
    id: 'A-sa-vormittag',
    shortLabel: 'Phase A',
    title: 'Sa Vormittag',
    subtitle: '02.01., 09:00–11:40 · Vor Schlüssel',
    hint: 'Cluster Furuset / Alnabru (IKEA Furuset ab 10:00, Coop Obs ab 08:00, Normal im Furuset Senter ab 10:00).',
  },
  {
    id: 'B-sa-nachmittag',
    shortLabel: 'Phase B',
    title: 'Sa Nachmittag',
    subtitle: '02.01., 15:00–18:00 · Nach Zimmer-Check',
    hint: 'Erst im Wohnheim prüfen, was da ist – Supermarkt-Einkauf ist Pflicht vor dem geschlossenen Sonntag!',
  },
  {
    id: 'C-woche-1',
    shortLabel: 'Phase C',
    title: 'Erste Woche',
    subtitle: '04.–10.01. · Winter & Sport',
    hint: 'Brodder bei Glätte + Supplements (Online-Shops oder vor Ort in Oslo).',
  },
  {
    id: 'D-sommer',
    shortLabel: 'Phase D',
    title: 'Sommer',
    subtitle: 'Mai/Juni · Nordnorwegen-Roadtrip',
    hint: 'Erst kurz vor dem Sommer-Roadtrip besorgen.',
  },
]

interface ShoppingViewProps {
  hideCompleted: boolean
  onToggleHideCompleted: () => void
}

export function ShoppingView({ hideCompleted, onToggleHideCompleted }: ShoppingViewProps) {
  const { state, dispatch, showToast } = usePlan()
  const plan = state.plan!

  const [activePhase, setActivePhase] = useState<ShoppingPhase>('A-sa-vormittag')
  const [selectedStore, setSelectedStore] = useState<string>('all')
  const [quickName, setQuickName] = useState('')
  const [quickStore, setQuickStore] = useState('')
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null)

  const phaseMeta =
    SHOPPING_PHASE_META.find((m) => m.id === activePhase) ?? SHOPPING_PHASE_META[0]

  const phaseStats = useMemo(() => {
    const map: Record<ShoppingPhase, { done: number; total: number; percent: number }> = {
      'A-sa-vormittag': { done: 0, total: 0, percent: 0 },
      'B-sa-nachmittag': { done: 0, total: 0, percent: 0 },
      'C-woche-1': { done: 0, total: 0, percent: 0 },
      'D-sommer': { done: 0, total: 0, percent: 0 },
    }
    for (const item of plan.shoppingItems) {
      map[item.phase].total += 1
      if (item.bought) map[item.phase].done += 1
    }
    for (const p of SHOPPING_PHASES) {
      const { done, total } = map[p]
      map[p].percent = total > 0 ? Math.round((done / total) * 100) : 0
    }
    return map
  }, [plan.shoppingItems])

  const phaseItems = useMemo(
    () => plan.shoppingItems.filter((item) => item.phase === activePhase),
    [plan.shoppingItems, activePhase],
  )

  const availableStores = useMemo(() => {
    const stores: string[] = []
    for (const item of phaseItems) {
      if (!stores.includes(item.store)) stores.push(item.store)
    }
    return stores
  }, [phaseItems])

  const allKnownStores = useMemo(() => {
    const stores: string[] = []
    for (const item of plan.shoppingItems) {
      if (!stores.includes(item.store)) stores.push(item.store)
    }
    return stores
  }, [plan.shoppingItems])

  const storeCounts = useMemo(() => {
    const map: Record<string, { done: number; total: number }> = {}
    for (const item of phaseItems) {
      if (!map[item.store]) map[item.store] = { done: 0, total: 0 }
      map[item.store].total += 1
      if (item.bought) map[item.store].done += 1
    }
    return map
  }, [phaseItems])

  const effectiveStore =
    selectedStore === 'all' || availableStores.includes(selectedStore) ? selectedStore : 'all'

  const visibleItems = useMemo(
    () =>
      phaseItems.filter((item) => {
        if (effectiveStore !== 'all' && item.store !== effectiveStore) return false
        if (hideCompleted && item.bought) return false
        return true
      }),
    [phaseItems, effectiveStore, hideCompleted],
  )

  const groupedByStore = useMemo(() => {
    const order = effectiveStore === 'all' ? availableStores : [effectiveStore]
    return order
      .map((store) => ({
        store,
        items: visibleItems.filter((item) => item.store === store),
        stats: storeCounts[store] ?? { done: 0, total: 0 },
      }))
      .filter((group) => group.items.length > 0)
  }, [availableStores, effectiveStore, visibleItems, storeCounts])

  const currentPhaseStats = phaseStats[activePhase]
  const defaultQuickStore =
    effectiveStore !== 'all' ? effectiveStore : (availableStores[0] ?? 'Supermarkt')

  function handleSelectPhase(phase: ShoppingPhase) {
    setActivePhase(phase)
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
        phase: activePhase,
        store: targetStore,
      },
    })
    setQuickName('')
    showToast(`„${trimmedName}“ (${targetStore}) hinzugefügt.`, 'success')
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

  return (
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
            {SHOPPING_PHASE_META.map((meta) => {
              const stats = phaseStats[meta.id]
              const active = meta.id === activePhase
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
                    <span className="text-sm font-semibold text-[var(--ink-primary)]">
                      {meta.shortLabel} · {meta.title}
                    </span>
                    <span className="shrink-0 tabular-nums text-xs font-medium text-[var(--ink-secondary)]">
                      {stats.done}/{stats.total}
                    </span>
                  </div>
                  <span className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                    {meta.subtitle}
                  </span>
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
            Läden in {phaseMeta.shortLabel}
          </h3>
          <div className="space-y-1">
            <button
              type="button"
              data-testid="desktop-store-filter-all"
              aria-pressed={effectiveStore === 'all'}
              onClick={() => setSelectedStore('all')}
              className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-md px-2.5 text-sm transition-colors ${
                effectiveStore === 'all'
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

            {availableStores.map((store) => {
              const s = storeCounts[store] ?? { done: 0, total: 0 }
              const active = effectiveStore === store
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

        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 p-3.5 text-xs leading-relaxed text-[var(--ink-primary)]">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
            aria-hidden="true"
          />
          <p>{phaseMeta.hint}</p>
        </div>
      </aside>

      {/* Rechte Arbeitsfläche (und Mobile Laden-Modus) */}
      <div className="min-w-0 space-y-3">
        {/* Mobile: 4-Phasen-Stepper */}
        <div
          role="tablist"
          aria-label="Einkaufs-Phase wählen"
          className="grid grid-cols-4 gap-1.5 lg:hidden"
        >
          {SHOPPING_PHASE_META.map((meta) => {
            const stats = phaseStats[meta.id]
            const active = meta.id === activePhase
            return (
              <button
                key={meta.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mobile-shop-phase-${meta.id}`}
                onClick={() => handleSelectPhase(meta.id)}
                className={`flex min-h-[50px] flex-col items-center justify-center rounded-lg border px-1 transition-colors ${
                  active
                    ? 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                }`}
              >
                <span className="text-xs font-bold leading-tight">{meta.shortLabel}</span>
                <span className="mt-0.5 tabular-nums text-[11px] leading-tight opacity-85">
                  {stats.done}/{stats.total}
                </span>
              </button>
            )
          })}
        </div>

        {/* Mobile: Kontext-Hinweis */}
        <div className="flex items-start gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)] lg:hidden">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              {phaseMeta.title} · {phaseMeta.subtitle}
            </p>
            <p className="mt-0.5 text-[var(--ink-secondary)]">{phaseMeta.hint}</p>
          </div>
        </div>

        {/* Mobile: Dynamische Laden-Chips */}
        <div
          role="tablist"
          aria-label="Nach Laden filtern"
          className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={effectiveStore === 'all'}
            data-testid="mobile-store-chip-all"
            onClick={() => setSelectedStore('all')}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
              effectiveStore === 'all'
                ? 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
            }`}
          >
            Alle Läden
            <span className="tabular-nums opacity-80">
              {currentPhaseStats.done}/{currentPhaseStats.total}
            </span>
          </button>

          {availableStores.map((store) => {
            const s = storeCounts[store] ?? { done: 0, total: 0 }
            const active = effectiveStore === store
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
                {phaseMeta.shortLabel} · {phaseMeta.title}
                {effectiveStore !== 'all' ? ` — ${effectiveStore}` : ''}
              </h3>
              <p className="tabular-nums text-xs text-[var(--ink-secondary)]">
                {currentPhaseStats.done} von {currentPhaseStats.total} Artikeln gekauft
              </p>
            </div>

            <button
              type="button"
              data-testid="shopping-hide-bought"
              aria-pressed={hideCompleted}
              onClick={onToggleHideCompleted}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-md border px-3 text-xs font-semibold transition-colors ${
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
              return (
                <section
                  key={store}
                  data-testid={`shopping-group-${store}`}
                  className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                >
                  <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="inline-flex min-w-0 items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                        <Store
                          className="h-4 w-4 shrink-0 text-[var(--accent-plan)]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{store}</span>
                      </h4>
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

      <ShoppingItemModal
        open={editingItem !== null}
        item={editingItem}
        existingStores={allKnownStores}
        onClose={() => setEditingItem(null)}
        onSave={handleSaveItem}
        onDelete={handleDeleteItem}
      />
    </div>
  )
}
