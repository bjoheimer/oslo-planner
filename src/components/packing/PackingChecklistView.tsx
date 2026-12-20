import { Check, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { ITEM_SUB_TYPE_LABELS, PACKING_PURPOSE_LABELS } from '../../types.ts'
import type { Container, PackingItem, PackingMode } from '../../types.ts'
import {
  formatItemWeightDe,
  formatKgDe,
  formatLitersDe,
  getContainerEstimate,
  getItemEstimate,
} from '../../utils/packingEstimates.ts'
import { isItemPacked } from './packingFilters.ts'

interface PackingChecklistViewProps {
  containers: Container[]
  visibleContainers: Container[]
  allItems: PackingItem[]
  filteredItems: PackingItem[]
  packingMode: PackingMode
  isLocked: boolean
  hasActiveFilter: boolean
  onResetFilters: () => void
  onToggleItem: (id: string) => void
  onMoveItem?: (itemId: string, targetContainerId: string) => void
  onEditItem?: (item: PackingItem) => void
  onDeleteItem?: (id: string) => void
  showDesktopInlineActions?: boolean
}

export function PackingChecklistView({
  containers,
  visibleContainers,
  allItems,
  filteredItems,
  packingMode,
  isLocked,
  hasActiveFilter,
  onResetFilters,
  onToggleItem,
  onMoveItem,
  onEditItem,
  onDeleteItem,
  showDesktopInlineActions = false,
}: PackingChecklistViewProps) {
  if (filteredItems.length === 0) {
    return (
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-10 text-center">
        <p className="text-sm font-semibold text-[var(--ink-primary)]">
          Keine Artikel passen zu den aktuellen Filtern.
        </p>
        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
          Ändere die Auswahl oder setze alle Filter zurück.
        </p>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Filter zurücksetzen
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {visibleContainers.map((container) => {
        const containerFilteredItems = filteredItems.filter(
          (item) => item.containerId === container.id,
        )
        if (containerFilteredItems.length === 0) return null

        const containerAllItems = allItems.filter((item) => item.containerId === container.id)
        const doneCount = containerAllItems.filter((item) =>
          isItemPacked(item, packingMode),
        ).length
        const pct =
          containerAllItems.length > 0
            ? Math.round((doneCount / containerAllItems.length) * 100)
            : 0
        const est = getContainerEstimate(container, containerAllItems)
        const weightColor =
          est.weightStatus === 'over'
            ? 'text-[var(--signal-danger)] font-semibold'
            : est.weightStatus === 'warn'
              ? 'text-[var(--signal-warn)] font-semibold'
              : 'text-[var(--ink-secondary)]'

        return (
          <section
            key={container.id}
            data-testid={`checklist-group-${container.id}`}
            className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
          >
            <header className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">{container.name}</h3>
                <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--ink-secondary)]">
                  {doneCount} / {containerAllItems.length}
                </span>
              </div>

              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className={`tabular-nums ${weightColor}`}>
                  ~{formatKgDe(est.totalWeightKg)}
                  {container.maxWeightKg !== undefined ? ` / ${formatKgDe(container.maxWeightKg)}` : ''}{' '}
                  kg
                </span>
                <span className="tabular-nums text-[var(--ink-secondary)]">
                  · ~{formatLitersDe(est.totalVolumeL)}
                  {container.maxVolumeL !== undefined
                    ? ` / ${formatLitersDe(container.maxVolumeL)}`
                    : ''}{' '}
                  L
                </span>
                {container.note && (
                  <span className="text-[var(--ink-secondary)]">· {container.note}</span>
                )}
              </div>

              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className={`h-full rounded-full transition-all ${
                    isLocked ? 'bg-[var(--accent-lock)]' : 'bg-[var(--accent-plan)]'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </header>

            <ul className="divide-y divide-[var(--border-hairline)]">
              {containerFilteredItems.map((item) => {
                const packed = isItemPacked(item, packingMode)
                const itemEst = getItemEstimate(item)

                return (
                  <li
                    key={item.id}
                    data-testid={`checklist-item-${item.id}`}
                    className={`flex items-stretch transition-colors ${
                      packed ? 'bg-[var(--bg-canvas)]/60' : 'bg-[var(--bg-surface)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleItem(item.id)}
                      aria-pressed={packed}
                      className="flex min-h-[54px] min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left transition-colors active:bg-[var(--bg-subtle)]"
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                          packed
                            ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                            : 'border-[var(--ink-secondary)]/55 bg-[var(--bg-surface)]'
                        }`}
                        aria-hidden="true"
                      >
                        {packed && <Check className="h-4 w-4 stroke-[2.75]" />}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span
                            className={`text-sm leading-snug font-medium ${
                              packed
                                ? 'text-[var(--ink-secondary)] line-through'
                                : 'text-[var(--ink-primary)]'
                            }`}
                          >
                            {item.name}
                          </span>
                          <span className="shrink-0 tabular-nums rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
                            {item.quantity}
                          </span>
                        </span>

                        {item.note && (
                          <span className="mt-1 block text-xs leading-snug text-[var(--ink-secondary)]">
                            {item.note}
                          </span>
                        )}

                        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                            {ITEM_SUB_TYPE_LABELS[item.subType]}
                          </span>
                          <span className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                            {PACKING_PURPOSE_LABELS[item.purpose]}
                          </span>
                          <span className="ml-auto tabular-nums text-[11px] text-[var(--ink-secondary)]">
                            {itemEst.isWeightCustom ? '' : '~'}
                            {formatItemWeightDe(itemEst.weightG)} ·{' '}
                            {itemEst.isVolumeCustom ? '' : '~'}
                            {formatLitersDe(itemEst.volumeL)} L
                          </span>
                        </span>
                      </span>
                    </button>

                    {/* Strikte Lock-Regel: Im fixierten Modus keinerlei Edit/Move/Delete Controls im DOM */}
                    {!isLocked && onEditItem && (
                      <div className="flex shrink-0 items-center gap-1 pr-2">
                        {showDesktopInlineActions && onMoveItem && (
                          <select
                            aria-label={`Koffer wechseln für ${item.name}`}
                            data-testid={`quick-move-${item.id}`}
                            value={item.containerId}
                            onChange={(e) => onMoveItem(item.id, e.target.value)}
                            className="hidden min-h-[34px] max-w-[180px] rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 text-xs text-[var(--ink-primary)] lg:block"
                          >
                            {containers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          data-testid={`edit-item-${item.id}`}
                          onClick={() => onEditItem(item)}
                          aria-label={`${item.name} bearbeiten`}
                          className="flex h-11 w-11 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        {showDesktopInlineActions && onDeleteItem && (
                          <button
                            type="button"
                            data-testid={`delete-item-${item.id}`}
                            onClick={() => onDeleteItem(item.id)}
                            aria-label={`${item.name} löschen`}
                            className="hidden h-9 w-9 items-center justify-center rounded-md text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)] lg:flex"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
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
  )
}
