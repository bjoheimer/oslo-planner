import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Store,
} from 'lucide-react'
import { UNASSIGNED_SHOPPING_STAGE, WEEKDAY_LABELS } from '../../types.ts'
import type {
  PlanTask,
  ShoppingItem,
  StoreLocation,
  TripStage,
} from '../../types.ts'
import { evaluateStoreForDay, findStoreByName } from '../../utils/storeHours.ts'
import { hasStopForItem } from '../../utils/tripSync.ts'

interface ShoppingCatalogViewProps {
  stages: TripStage[]
  shoppingItems: ShoppingItem[]
  planTasks: PlanTask[]
  stores: StoreLocation[]
  hideCompleted: boolean
  isLocked: boolean
  initialStageFilter?: string
  initialStoreFilter?: string
  onToggleItem: (id: string) => void
  onQuickAddItem: (name: string, store: string, stageId: string) => void
  onAssignStage: (itemId: string, stageId: string) => void
  onEditItem: (item: ShoppingItem) => void
  onPlanMissingStop: (stageId: string, storeName: string) => void
  onOpenStoreStop?: (storeName: string) => void
}

export function ShoppingCatalogView({
  stages,
  shoppingItems,
  planTasks,
  stores,
  hideCompleted,
  isLocked,
  initialStageFilter = 'all',
  initialStoreFilter = 'all',
  onToggleItem,
  onQuickAddItem,
  onAssignStage,
  onEditItem,
  onPlanMissingStop,
  onOpenStoreStop,
}: ShoppingCatalogViewProps) {
  const [search, setSearch] = useState('')
  const [stageFilter, setStageFilter] = useState(initialStageFilter)
  const [storeFilter, setStoreFilter] = useState(initialStoreFilter)
  const [groupBy, setGroupBy] = useState<'store' | 'stage'>('store')

  const [quickName, setQuickName] = useState('')
  const [quickStore, setQuickStore] = useState('')
  const [quickStage, setQuickStage] = useState<string>(UNASSIGNED_SHOPPING_STAGE)

  const stageById = useMemo(() => new Map(stages.map((s) => [s.id, s])), [stages])

  const allKnownStores = useMemo(() => {
    const names: string[] = []
    for (const s of stores) {
      if (!names.includes(s.name)) names.push(s.name)
    }
    for (const item of shoppingItems) {
      if (!names.includes(item.store)) names.push(item.store)
    }
    return names
  }, [stores, shoppingItems])

  const unassignedCount = useMemo(
    () => shoppingItems.filter((i) => i.phase === UNASSIGNED_SHOPPING_STAGE).length,
    [shoppingItems],
  )

  const effectiveStageFilter =
    stageFilter === 'all' ||
    stageFilter === UNASSIGNED_SHOPPING_STAGE ||
    stageById.has(stageFilter)
      ? stageFilter
      : 'all'

  const effectiveStoreFilter =
    storeFilter === 'all' || allKnownStores.includes(storeFilter) ? storeFilter : 'all'

  const normalizedSearch = search.trim().toLocaleLowerCase('de')

  const filteredItems = useMemo(
    () =>
      shoppingItems.filter((item) => {
        if (hideCompleted && item.bought) return false
        if (effectiveStageFilter !== 'all' && item.phase !== effectiveStageFilter) return false
        if (effectiveStoreFilter !== 'all' && item.store !== effectiveStoreFilter) return false
        if (normalizedSearch) {
          const hay = `${item.name} ${item.store} ${item.note ?? ''}`.toLocaleLowerCase('de')
          if (!hay.includes(normalizedSearch)) return false
        }
        return true
      }),
    [shoppingItems, hideCompleted, effectiveStageFilter, effectiveStoreFilter, normalizedSearch],
  )

  const groups = useMemo(() => {
    if (groupBy === 'store') {
      const order: string[] = []
      for (const item of filteredItems) {
        if (!order.includes(item.store)) order.push(item.store)
      }
      return order.map((storeName) => {
        const items = filteredItems.filter((i) => i.store === storeName)
        const allForStore = shoppingItems.filter((i) => i.store === storeName)
        const done = allForStore.filter((i) => i.bought).length
        const storeMeta = findStoreByName(stores, storeName)
        const dayEval = evaluateStoreForDay(storeMeta, 'sa')
        return {
          key: `store-${storeName}`,
          title: storeName,
          subtitle: dayEval.range
            ? `Sa ${dayEval.range.open}–${dayEval.range.close}`
            : dayEval.status === 'closed-day'
              ? 'Sa geschlossen'
              : undefined,
          subtitleWarn: dayEval.status === 'closed-day',
          isStoreGroup: true,
          done,
          total: allForStore.length,
          items,
        }
      })
    }

    const stageOrder = [
      UNASSIGNED_SHOPPING_STAGE,
      ...stages.map((s) => s.id),
    ]
    return stageOrder
      .map((stageId) => {
        const items = filteredItems.filter((i) => i.phase === stageId)
        if (items.length === 0) return null
        const allForStage = shoppingItems.filter((i) => i.phase === stageId)
        const stage = stageById.get(stageId)
        return {
          key: `stage-${stageId}`,
          title:
            stageId === UNASSIGNED_SHOPPING_STAGE
              ? 'Noch nicht eingeplant'
              : `${stage?.shortLabel ?? stageId} · ${stage?.title ?? ''}`,
          subtitle: stage?.dateLabel,
          subtitleWarn: false,
          isStoreGroup: false,
          done: allForStage.filter((i) => i.bought).length,
          total: allForStage.length,
          items,
        }
      })
      .filter((g): g is NonNullable<typeof g> => g !== null)
  }, [groupBy, filteredItems, shoppingItems, stores, stages, stageById])

  const hasFilters =
    normalizedSearch !== '' || effectiveStageFilter !== 'all' || effectiveStoreFilter !== 'all'

  function handleQuickAdd(event: FormEvent) {
    event.preventDefault()
    const trimmedName = quickName.trim()
    if (!trimmedName) return
    const targetStore = quickStore.trim() || (effectiveStoreFilter !== 'all' ? effectiveStoreFilter : 'Supermarkt')
    onQuickAddItem(trimmedName, targetStore, quickStage)
    setQuickName('')
  }

  function resetFilters() {
    setSearch('')
    setStageFilter('all')
    setStoreFilter('all')
  }

  return (
    <div data-testid="shopping-catalog" className="space-y-4">
      {/* Schnellerfassung (nur Planungsmodus) */}
      {!isLocked && (
        <form
          onSubmit={handleQuickAdd}
          className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 md:grid-cols-[minmax(0,1fr)_180px_190px_auto]"
        >
          <input
            type="text"
            data-testid="catalog-quick-add-name"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            placeholder="Schnell loggen, was noch gekauft werden muss…"
            aria-label="Neuen Einkaufsartikel loggen"
            className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
          />
          <input
            type="text"
            list="catalog-known-stores"
            data-testid="catalog-quick-add-store"
            value={quickStore}
            onChange={(e) => setQuickStore(e.target.value)}
            placeholder="Laden (z. B. IKEA)"
            aria-label="Laden für neuen Artikel"
            className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
          />
          <datalist id="catalog-known-stores">
            {allKnownStores.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <select
            data-testid="catalog-quick-add-stage"
            aria-label="Etappe für neuen Artikel"
            value={quickStage}
            onChange={(e) => setQuickStage(e.target.value)}
            className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-sm text-[var(--ink-primary)]"
          >
            <option value={UNASSIGNED_SHOPPING_STAGE}>Noch nicht eingeplant</option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortLabel} · {s.title}
              </option>
            ))}
          </select>
          <button
            type="submit"
            data-testid="catalog-quick-add-submit"
            disabled={!quickName.trim()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            Hinzufügen
          </button>
        </form>
      )}

      {/* Filter- & Gruppierungsleiste */}
      <section className="space-y-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_200px_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="catalog-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Artikel oder Laden suchen…"
              aria-label="Einkaufsliste durchsuchen"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pr-3 pl-9 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)] lg:min-h-[40px]"
            />
          </div>

          <select
            data-testid="catalog-filter-stage"
            aria-label="Nach Etappe filtern"
            value={effectiveStageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-sm text-[var(--ink-primary)] lg:min-h-[40px]"
          >
            <option value="all">Alle Etappen</option>
            <option value={UNASSIGNED_SHOPPING_STAGE}>
              Noch nicht eingeplant ({unassignedCount})
            </option>
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortLabel} · {s.title}
              </option>
            ))}
          </select>

          <select
            data-testid="catalog-filter-store"
            aria-label="Nach Laden filtern"
            value={effectiveStoreFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-sm text-[var(--ink-primary)] lg:min-h-[40px]"
          >
            <option value="all">Alle Läden ({allKnownStores.length})</option>
            {allKnownStores.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Gruppierung wählen"
            className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5"
          >
            <button
              type="button"
              data-testid="catalog-group-store"
              aria-pressed={groupBy === 'store'}
              onClick={() => setGroupBy('store')}
              className={`min-h-[40px] flex-1 rounded-md px-2.5 text-xs font-semibold transition-colors lg:min-h-[34px] ${
                groupBy === 'store'
                  ? 'bg-[var(--accent-plan)] text-white'
                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              Nach Laden
            </button>
            <button
              type="button"
              data-testid="catalog-group-stage"
              aria-pressed={groupBy === 'stage'}
              onClick={() => setGroupBy('stage')}
              className={`min-h-[40px] flex-1 rounded-md px-2.5 text-xs font-semibold transition-colors lg:min-h-[34px] ${
                groupBy === 'stage'
                  ? 'bg-[var(--accent-plan)] text-white'
                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              Nach Etappe
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <span className="tabular-nums">
            {filteredItems.length} von {shoppingItems.length} Artikeln angezeigt
            {unassignedCount > 0 && (
              <span className="ml-2 font-semibold text-[var(--signal-warn)]">
                · {unassignedCount} noch nicht eingeplant
              </span>
            )}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-semibold text-[var(--accent-plan)] hover:bg-[var(--accent-plan-tint)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Filter zurücksetzen
            </button>
          )}
        </div>
      </section>

      {/* Gruppierte Gesamtliste */}
      {groups.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-10 text-center">
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            Keine passenden Einkaufsartikel gefunden.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] px-4 text-sm font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Filter zurücksetzen
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const pct = group.total > 0 ? Math.round((group.done / group.total) * 100) : 0
            return (
              <section
                key={group.key}
                className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
              >
                <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      {group.isStoreGroup && onOpenStoreStop ? (
                        <button
                          type="button"
                          data-testid={`catalog-open-store-${group.title}`}
                          onClick={() => onOpenStoreStop(group.title)}
                          className="group inline-flex min-h-[36px] min-w-0 items-center gap-1.5 text-left text-sm font-bold text-[var(--ink-primary)] hover:text-[var(--accent-plan)]"
                        >
                          <Store
                            className="h-4 w-4 shrink-0 text-[var(--accent-plan)]"
                            aria-hidden="true"
                          />
                          <span className="truncate group-hover:underline">{group.title}</span>
                          <ChevronRight
                            className="h-4 w-4 shrink-0 text-[var(--ink-secondary)] group-hover:text-[var(--accent-plan)]"
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        <h3 className="inline-flex min-w-0 items-center gap-1.5 text-sm font-bold text-[var(--ink-primary)]">
                          {group.isStoreGroup && (
                            <Store
                              className="h-4 w-4 shrink-0 text-[var(--accent-plan)]"
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate">{group.title}</span>
                        </h3>
                      )}
                      {group.subtitle && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 tabular-nums text-[11px] font-medium ${
                            group.subtitleWarn
                              ? 'bg-[var(--signal-danger-tint)] text-[var(--signal-danger)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          {group.subtitle}
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--ink-secondary)]">
                      {group.done}/{group.total}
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
                  {group.items.map((item) => {
                    const isUnassigned = item.phase === UNASSIGNED_SHOPPING_STAGE
                    const itemStage = stageById.get(item.phase)
                    const stopExists = hasStopForItem(item, planTasks)
                    const storeMeta = findStoreByName(stores, item.store)
                    const stageDay = itemStage?.plannedDay
                    const dayClosed =
                      stageDay !== undefined &&
                      evaluateStoreForDay(storeMeta, stageDay).status === 'closed-day'

                    return (
                      <li
                        key={item.id}
                        data-testid={`catalog-item-${item.id}`}
                        className={`flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
                          item.bought ? 'bg-[var(--bg-canvas)]/60' : 'bg-[var(--bg-surface)]'
                        }`}
                      >
                        <button
                          type="button"
                          aria-pressed={item.bought}
                          onClick={() => onToggleItem(item.id)}
                          className="flex min-h-[44px] min-w-0 flex-1 items-start gap-3 text-left"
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
                            <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                              {groupBy === 'stage' && (
                                <span className="font-medium text-[var(--accent-plan)]">
                                  {item.store}
                                </span>
                              )}
                              {isLocked && (
                                <span>
                                  {isUnassigned
                                    ? 'Nicht eingeplant'
                                    : (itemStage?.shortLabel ?? item.phase)}
                                </span>
                              )}
                              {item.note && <span>{item.note}</span>}
                              {dayClosed && stageDay && (
                                <span className="font-semibold text-[var(--signal-danger)]">
                                  {WEEKDAY_LABELS[stageDay]} geschlossen
                                </span>
                              )}
                            </span>
                          </span>
                        </button>

                        {!isLocked && (
                          <div className="flex flex-wrap items-center gap-2 pl-9 sm:shrink-0 sm:pl-0">
                            {!isUnassigned && !stopExists && (
                              <button
                                type="button"
                                onClick={() => onPlanMissingStop(item.phase, item.store)}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--signal-warn)]/40 bg-[var(--signal-warn-tint)] px-2.5 text-[11px] font-semibold text-[var(--signal-warn)] hover:opacity-90"
                              >
                                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                                + Stopp
                              </button>
                            )}

                            <select
                              aria-label={`Etappe für ${item.name}`}
                              data-testid={`catalog-assign-stage-${item.id}`}
                              value={item.phase}
                              onChange={(e) => onAssignStage(item.id, e.target.value)}
                              className={`min-h-[38px] max-w-[165px] rounded-md border px-2 text-xs font-medium ${
                                isUnassigned
                                  ? 'border-[var(--signal-warn)]/50 bg-[var(--signal-warn-tint)]/55 text-[var(--signal-warn)]'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)]'
                              }`}
                            >
                              <option value={UNASSIGNED_SHOPPING_STAGE}>Nicht eingeplant</option>
                              {stages.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.shortLabel}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              data-testid={`edit-shopping-${item.id}`}
                              onClick={() => onEditItem(item)}
                              aria-label={`${item.name} bearbeiten`}
                              className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
