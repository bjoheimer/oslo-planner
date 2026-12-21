import { useState } from 'react'
import {
  ArrowUpDown,
  Columns3,
  List,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import {
  ITEM_SUB_TYPE_LABELS,
  ITEM_SUB_TYPES,
  PACKING_PURPOSE_LABELS,
  PACKING_PURPOSES,
} from '../../types.ts'
import type {
  Container,
  ItemSubType,
  PackingItem,
  PackingMode,
  PackingPurpose,
} from '../../types.ts'
import {
  countActiveFilters,
  isItemPacked,
  PACKING_SORT_LABELS,
  PACKING_SORT_OPTIONS,
} from './packingFilters.ts'
import type { PackingFilters, PackingSortBy, PackingStatusFilter } from './packingFilters.ts'

interface PackingFilterBarProps {
  containers: Container[]
  packingItems: PackingItem[]
  packingMode: PackingMode
  filters: PackingFilters
  onChange: (next: PackingFilters) => void
  onReset: () => void
  sortBy: PackingSortBy
  onSortChange: (next: PackingSortBy) => void
  onApplySortOrder?: () => void
  matchedCount: number
  totalCount: number
  isLocked: boolean
  viewMode: 'board' | 'list'
  onViewModeChange: (mode: 'board' | 'list') => void
  onAddItem: () => void
  onOpenContainerManager: () => void
}

const STATUS_OPTIONS: { id: PackingStatusFilter; label: string }[] = [
  { id: 'all', label: 'Alle' },
  { id: 'open', label: 'Offen' },
  { id: 'packed', label: 'Gepackt' },
]

export function PackingFilterBar({
  containers,
  packingItems,
  packingMode,
  filters,
  onChange,
  onReset,
  sortBy,
  onSortChange,
  onApplySortOrder,
  matchedCount,
  totalCount,
  isLocked,
  viewMode,
  onViewModeChange,
  onAddItem,
  onOpenContainerManager,
}: PackingFilterBarProps) {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  const activeCount = countActiveFilters(filters)
  const secondaryActiveCount =
    (filters.purpose !== 'all' ? 1 : 0) +
    (filters.subType !== 'all' ? 1 : 0) +
    (filters.status !== 'all' ? 1 : 0) +
    (sortBy !== 'manual' ? 1 : 0)

  const totalDone = packingItems.filter((item) => isItemPacked(item, packingMode)).length

  function update(patch: Partial<PackingFilters>) {
    onChange({ ...filters, ...patch })
  }

  return (
    <div className="space-y-3">
      {/* Desktop: Permanente Filter-Toolbar (≥ 1024px) */}
      <div className="hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 lg:block">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="packing-search-input"
              value={filters.search}
              onChange={(e) => update({ search: e.target.value })}
              placeholder="Artikel, Notiz oder Tag suchen…"
              aria-label="Packliste durchsuchen"
              className="min-h-[38px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pr-8 pl-9 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => update({ search: '' })}
                aria-label="Suche leeren"
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <select
            data-testid="filter-container"
            aria-label="Nach Koffer filtern"
            value={filters.containerId}
            onChange={(e) => update({ containerId: e.target.value })}
            className="min-h-[38px] max-w-[220px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="all">Alle Koffer</option>
            {containers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            data-testid="filter-purpose"
            aria-label="Nach Zweck filtern"
            value={filters.purpose}
            onChange={(e) => update({ purpose: e.target.value as PackingPurpose | 'all' })}
            className="min-h-[38px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="all">Alle Zwecke</option>
            {PACKING_PURPOSES.map((p) => (
              <option key={p} value={p}>
                {PACKING_PURPOSE_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            data-testid="filter-subtype"
            aria-label="Nach Typ filtern"
            value={filters.subType}
            onChange={(e) => update({ subType: e.target.value as ItemSubType | 'all' })}
            className="min-h-[38px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="all">Alle Typen</option>
            {ITEM_SUB_TYPES.map((s) => (
              <option key={s} value={s}>
                {ITEM_SUB_TYPE_LABELS[s]}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Nach Status filtern"
            className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5"
          >
            {STATUS_OPTIONS.map((option) => {
              const active = filters.status === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  data-testid={`filter-status-${option.id}`}
                  aria-pressed={active}
                  onClick={() => update({ status: option.id })}
                  className={`min-h-[32px] rounded px-2.5 text-xs font-medium transition-colors ${
                    active
                      ? isLocked
                        ? 'bg-[var(--accent-lock)] text-white'
                        : 'bg-[var(--accent-plan)] text-white'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <span
              data-testid="packing-match-count"
              className="tabular-nums text-xs font-medium text-[var(--ink-secondary)]"
            >
              <strong className="font-semibold text-[var(--ink-primary)]">{matchedCount}</strong>{' '}
              von {totalCount} Artikeln
            </span>

            {activeCount > 0 && (
              <button
                type="button"
                data-testid="filter-reset-btn"
                onClick={onReset}
                className="inline-flex min-h-[28px] items-center gap-1 rounded px-2 text-xs font-medium text-[var(--accent-plan)] transition-colors hover:bg-[var(--accent-plan-tint)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Filter zurücksetzen
              </button>
            )}

            <div className="flex items-center gap-1.5 border-l border-[var(--border-hairline)] pl-3">
              <ArrowUpDown
                className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]"
                aria-hidden="true"
              />
              <label htmlFor="desktop-packing-sort" className="text-xs text-[var(--ink-secondary)]">
                Sortierung:
              </label>
              <select
                id="desktop-packing-sort"
                data-testid="packing-sort-select"
                aria-label="Artikel sortieren"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as PackingSortBy)}
                className="min-h-[30px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs font-medium text-[var(--ink-primary)]"
              >
                {PACKING_SORT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {PACKING_SORT_LABELS[opt]}
                  </option>
                ))}
              </select>
              {!isLocked && sortBy !== 'manual' && onApplySortOrder && (
                <button
                  type="button"
                  data-testid="packing-apply-sort-btn"
                  onClick={onApplySortOrder}
                  className="inline-flex min-h-[30px] items-center rounded-md border border-[var(--accent-plan)]/35 bg-[var(--accent-plan-tint)] px-2.5 text-xs font-semibold text-[var(--accent-plan)] transition-colors hover:bg-[var(--accent-plan)] hover:text-white"
                >
                  Als Reihenfolge übernehmen
                </button>
              )}
            </div>
          </div>

          {!isLocked && (
            <div className="flex items-center gap-2">
              <div
                role="group"
                aria-label="Ansicht wechseln"
                className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5"
              >
                <button
                  type="button"
                  data-testid="view-mode-board"
                  aria-pressed={viewMode === 'board'}
                  onClick={() => onViewModeChange('board')}
                  className={`inline-flex min-h-[30px] items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors ${
                    viewMode === 'board'
                      ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
                  Board
                </button>
                <button
                  type="button"
                  data-testid="view-mode-list"
                  aria-pressed={viewMode === 'list'}
                  onClick={() => onViewModeChange('list')}
                  className={`inline-flex min-h-[30px] items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-colors ${
                    viewMode === 'list'
                      ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" aria-hidden="true" />
                  Liste
                </button>
              </div>

              <button
                type="button"
                data-testid="manage-containers-btn"
                onClick={onOpenContainerManager}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                Koffer verwalten
              </button>

              <button
                type="button"
                data-testid="add-item-btn"
                onClick={onAddItem}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-3 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Artikel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile: Kompakte Koffer-Chips + aufklappbare Filter (< 1024px) */}
      <div className="space-y-2.5 lg:hidden">
        {/* Horizontal scrollbare Koffer-Chips */}
        <div
          role="tablist"
          aria-label="Koffer filtern"
          className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filters.containerId === 'all'}
            data-testid="mobile-chip-all"
            onClick={() => update({ containerId: 'all' })}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
              filters.containerId === 'all'
                ? isLocked
                  ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                  : 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
            }`}
          >
            Alle
            <span className="tabular-nums opacity-80">
              {totalDone}/{totalCount}
            </span>
          </button>

          {containers.map((container) => {
            const cItems = packingItems.filter((item) => item.containerId === container.id)
            const cDone = cItems.filter((item) => isItemPacked(item, packingMode)).length
            const selected = filters.containerId === container.id

            return (
              <button
                key={container.id}
                type="button"
                role="tab"
                aria-selected={selected}
                data-testid={`mobile-chip-${container.id}`}
                onClick={() => update({ containerId: selected ? 'all' : container.id })}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  selected
                    ? isLocked
                      ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                      : 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                }`}
              >
                <span className="whitespace-nowrap">{container.name}</span>
                <span className="tabular-nums opacity-80">
                  {cDone}/{cItems.length}
                </span>
              </button>
            )
          })}
        </div>

        {/* Suche + Filter-Toggle */}
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--ink-secondary)]"
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="mobile-packing-search"
              value={filters.search}
              onChange={(e) => update({ search: e.target.value })}
              placeholder="Suchen…"
              aria-label="Packliste durchsuchen"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] pr-8 pl-9 text-sm text-[var(--ink-primary)]"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => update({ search: '' })}
                aria-label="Suche leeren"
                className="absolute top-1/2 right-1.5 -translate-y-1/2 p-1.5 text-[var(--ink-secondary)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            aria-expanded={mobileDrawerOpen}
            onClick={() => setMobileDrawerOpen((prev) => !prev)}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
              mobileDrawerOpen || secondaryActiveCount > 0
                ? isLocked
                  ? 'border-[var(--accent-lock)] bg-[var(--accent-lock-tint)] text-[var(--accent-lock)]'
                  : 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filter
            {secondaryActiveCount > 0 && (
              <span className="tabular-nums rounded-full bg-current/15 px-1.5 py-0.5 text-[10px]">
                {secondaryActiveCount}
              </span>
            )}
          </button>
        </div>

        {/* Aufgeklappter Mobile-Filterbereich */}
        {mobileDrawerOpen && (
          <div className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="mobile-filter-purpose"
                  className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Zweck
                </label>
                <select
                  id="mobile-filter-purpose"
                  value={filters.purpose}
                  onChange={(e) => update({ purpose: e.target.value as PackingPurpose | 'all' })}
                  className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--ink-primary)]"
                >
                  <option value="all">Alle Zwecke</option>
                  {PACKING_PURPOSES.map((p) => (
                    <option key={p} value={p}>
                      {PACKING_PURPOSE_LABELS[p]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="mobile-filter-subtype"
                  className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Typ / Art
                </label>
                <select
                  id="mobile-filter-subtype"
                  value={filters.subType}
                  onChange={(e) => update({ subType: e.target.value as ItemSubType | 'all' })}
                  className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--ink-primary)]"
                >
                  <option value="all">Alle Typen</option>
                  {ITEM_SUB_TYPES.map((s) => (
                    <option key={s} value={s}>
                      {ITEM_SUB_TYPE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5">
              {STATUS_OPTIONS.map((option) => {
                const active = filters.status === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => update({ status: option.id })}
                    className={`min-h-[40px] rounded text-xs font-semibold transition-colors ${
                      active
                        ? isLocked
                          ? 'bg-[var(--accent-lock)] text-white'
                          : 'bg-[var(--accent-plan)] text-white'
                        : 'text-[var(--ink-secondary)]'
                    }`}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>

            <div className="space-y-2 border-t border-[var(--border-hairline)] pt-2.5">
              <div>
                <label
                  htmlFor="mobile-packing-sort"
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Sortierung
                </label>
                <select
                  id="mobile-packing-sort"
                  data-testid="mobile-packing-sort-select"
                  value={sortBy}
                  onChange={(e) => onSortChange(e.target.value as PackingSortBy)}
                  className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--ink-primary)]"
                >
                  {PACKING_SORT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {PACKING_SORT_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
              {!isLocked && sortBy !== 'manual' && onApplySortOrder && (
                <button
                  type="button"
                  data-testid="mobile-packing-apply-sort-btn"
                  onClick={onApplySortOrder}
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-md border border-[var(--accent-plan)]/35 bg-[var(--accent-plan-tint)] px-3 text-xs font-semibold text-[var(--accent-plan)]"
                >
                  Als Reihenfolge übernehmen
                </button>
              )}
            </div>
          </div>
        )}

        {/* Trefferzahl + Reset + (nur ungesperrt) Mobile-Aktionen */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="tabular-nums text-xs text-[var(--ink-secondary)]">
              <strong className="font-semibold text-[var(--ink-primary)]">{matchedCount}</strong> /{' '}
              {totalCount} Treffer
            </span>
            {activeCount > 0 && (
              <button
                type="button"
                onClick={onReset}
                className="inline-flex min-h-[36px] items-center gap-1 rounded px-2 text-xs font-medium text-[var(--accent-plan)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Zurücksetzen
              </button>
            )}
          </div>

          {!isLocked && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenContainerManager}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--ink-primary)]"
              >
                <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
                Koffer
              </button>
              <button
                type="button"
                onClick={onAddItem}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-3 text-xs font-medium text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Artikel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
