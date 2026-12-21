import { useState } from 'react'
import type { DragEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react'
import {
  CONTAINER_CATEGORY_LABELS,
  ITEM_SUB_TYPE_LABELS,
  PACKING_PURPOSE_LABELS,
} from '../../types.ts'
import type { Container, PackingItem, PackingMode } from '../../types.ts'
import {
  formatItemWeightDe,
  formatKgDe,
  formatLitersDe,
  getContainerEstimate,
  getItemEstimate,
} from '../../utils/packingEstimates.ts'
import type { CapacityStatus } from '../../utils/packingEstimates.ts'
import { isItemPacked } from './packingFilters.ts'

interface PackingBoardViewProps {
  containers: Container[]
  visibleContainers: Container[]
  allItems: PackingItem[]
  filteredItems: PackingItem[]
  packingMode: PackingMode
  hasActiveFilter: boolean
  onToggleItem: (id: string) => void
  onMoveItem: (itemId: string, targetContainerId: string, targetItemId?: string) => void
  onReorderItem: (id: string, direction: 'up' | 'down') => void
  canManualReorder: boolean
  onEditItem: (item: PackingItem) => void
  onDeleteItem: (id: string) => void
  onAddItemToContainer: (containerId: string) => void
  onEditContainer: (container: Container) => void
  onDeleteContainer: (container: Container) => void
  onReorderContainer: (id: string, direction: 'up' | 'down') => void
}

function statusBarColor(status: CapacityStatus): string {
  if (status === 'over') return 'bg-[var(--signal-danger)]'
  if (status === 'warn') return 'bg-[var(--signal-warn)]'
  return 'bg-[var(--accent-plan)]'
}

function statusTextColor(status: CapacityStatus): string {
  if (status === 'over') return 'text-[var(--signal-danger)]'
  if (status === 'warn') return 'text-[var(--signal-warn)]'
  return 'text-[var(--ink-primary)]'
}

export function PackingBoardView({
  containers,
  visibleContainers,
  allItems,
  filteredItems,
  packingMode,
  hasActiveFilter,
  onToggleItem,
  onMoveItem,
  onReorderItem,
  canManualReorder,
  onEditItem,
  onDeleteItem,
  onAddItemToContainer,
  onEditContainer,
  onDeleteContainer,
  onReorderContainer,
}: PackingBoardViewProps) {
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null)
  const [dragOverContainerId, setDragOverContainerId] = useState<string | null>(null)
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null)

  function handleDragStart(event: DragEvent<HTMLElement>, itemId: string) {
    event.dataTransfer.setData('text/plain', itemId)
    event.dataTransfer.effectAllowed = 'move'
    setDraggedItemId(itemId)
  }

  function handleDragEnd() {
    setDraggedItemId(null)
    setDragOverContainerId(null)
    setDragOverItemId(null)
  }

  function handleDragOver(event: DragEvent<HTMLElement>, containerId: string) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (dragOverContainerId !== containerId) {
      setDragOverContainerId(containerId)
    }
  }

  function handleDragLeave(event: DragEvent<HTMLElement>, containerId: string) {
    const related = event.relatedTarget as Node | null
    if (related && event.currentTarget.contains(related)) return
    if (dragOverContainerId === containerId) {
      setDragOverContainerId(null)
    }
    setDragOverItemId(null)
  }

  function handleDrop(event: DragEvent<HTMLElement>, targetContainerId: string) {
    event.preventDefault()
    const itemId = event.dataTransfer.getData('text/plain') || draggedItemId
    setDragOverContainerId(null)
    setDragOverItemId(null)
    setDraggedItemId(null)
    if (!itemId) return
    onMoveItem(itemId, targetContainerId)
  }

  function handleItemDragOver(
    event: DragEvent<HTMLElement>,
    containerId: string,
    itemId: string,
  ) {
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'move'
    if (dragOverContainerId !== containerId) setDragOverContainerId(containerId)
    const nextTarget = canManualReorder && draggedItemId !== itemId ? itemId : null
    if (dragOverItemId !== nextTarget) setDragOverItemId(nextTarget)
  }

  function handleItemDrop(
    event: DragEvent<HTMLElement>,
    targetContainerId: string,
    targetItemId: string,
  ) {
    event.preventDefault()
    event.stopPropagation()
    const itemId = event.dataTransfer.getData('text/plain') || draggedItemId
    setDragOverContainerId(null)
    setDragOverItemId(null)
    setDraggedItemId(null)
    if (!itemId || itemId === targetItemId) return
    onMoveItem(itemId, targetContainerId, canManualReorder ? targetItemId : undefined)
  }

  const canDeleteContainer = containers.length > 1

  return (
    <div
      data-testid="packing-board"
      className="flex items-start gap-3 overflow-x-auto pb-2"
    >
      {visibleContainers.map((container) => {
        const containerAllItems = allItems.filter((item) => item.containerId === container.id)
        const containerFilteredItems = filteredItems.filter(
          (item) => item.containerId === container.id,
        )
        const doneCount = containerAllItems.filter((item) =>
          isItemPacked(item, packingMode),
        ).length
        const pct =
          containerAllItems.length > 0
            ? Math.round((doneCount / containerAllItems.length) * 100)
            : 0
        const est = getContainerEstimate(container, containerAllItems)
        const globalIndex = containers.findIndex((c) => c.id === container.id)
        const isDropTarget = dragOverContainerId === container.id

        return (
          <section
            key={container.id}
            data-testid={`board-column-${container.id}`}
            onDragOver={(e) => handleDragOver(e, container.id)}
            onDragLeave={(e) => handleDragLeave(e, container.id)}
            onDrop={(e) => handleDrop(e, container.id)}
            className={`flex w-[312px] shrink-0 flex-col overflow-hidden rounded-xl border transition-colors lg:max-h-[calc(100vh-250px)] ${
              isDropTarget
                ? 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)]/50 ring-2 ring-[var(--accent-plan)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55'
            }`}
          >
            {/* Sticky Spalten-Header */}
            <header className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                    {container.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                    <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium">
                      {CONTAINER_CATEGORY_LABELS[container.category]}
                    </span>
                    <span className="tabular-nums font-medium">
                      {doneCount}/{containerAllItems.length} gepackt
                    </span>
                    {hasActiveFilter && containerFilteredItems.length !== containerAllItems.length && (
                      <span className="tabular-nums font-medium text-[var(--accent-plan)]">
                        · {containerFilteredItems.length} Treffer
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={globalIndex <= 0}
                    onClick={() => onReorderContainer(container.id, 'up')}
                    aria-label={`${container.name} nach links`}
                    title="Nach links"
                    className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={globalIndex === -1 || globalIndex >= containers.length - 1}
                    onClick={() => onReorderContainer(container.id, 'down')}
                    aria-label={`${container.name} nach rechts`}
                    title="Nach rechts"
                    className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid={`edit-container-col-${container.id}`}
                    onClick={() => onEditContainer(container)}
                    aria-label={`${container.name} bearbeiten`}
                    title="Koffer bearbeiten"
                    className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={!canDeleteContainer}
                    data-testid={`delete-container-col-${container.id}`}
                    onClick={() => onDeleteContainer(container)}
                    aria-label={`${container.name} löschen`}
                    title="Koffer löschen"
                    className="rounded p-1 text-[var(--signal-danger)] hover:bg-[var(--signal-danger-tint)] disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {container.note && (
                <p className="mt-1.5 text-xs leading-snug text-[var(--ink-secondary)]">
                  {container.note}
                </p>
              )}

              {/* Gewicht & Volumen */}
              <div
                data-testid={`container-estimate-${container.id}`}
                className="mt-2.5 space-y-1.5 rounded-md bg-[var(--bg-canvas)]/80 px-2.5 py-2 text-[11px]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 tabular-nums font-semibold ${statusTextColor(est.weightStatus)}`}
                    >
                      <Scale className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                      ~{formatKgDe(est.totalWeightKg)}
                      {container.maxWeightKg !== undefined ? ` / ${formatKgDe(container.maxWeightKg)}` : ''}{' '}
                      kg
                    </span>
                    <span className="tabular-nums text-[var(--ink-secondary)]">
                      {est.weightStatus === 'over' && (
                        <strong className="mr-1 font-semibold text-[var(--signal-danger)]">
                          Überlimit
                        </strong>
                      )}
                      {est.tareWeightKg > 0 && `inkl. ${formatKgDe(est.tareWeightKg)} kg leer`}
                    </span>
                  </div>
                  {est.weightPercent !== null && (
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className={`h-full rounded-full transition-all ${statusBarColor(est.weightStatus)}`}
                        style={{ width: `${Math.min(100, est.weightPercent)}%` }}
                      />
                    </div>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 tabular-nums font-medium ${
                        container.maxVolumeL !== undefined
                          ? statusTextColor(est.volumeStatus)
                          : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      <Box className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />
                      ~{formatLitersDe(est.totalVolumeL)}
                      {container.maxVolumeL !== undefined
                        ? ` / ${formatLitersDe(container.maxVolumeL)}`
                        : ''}{' '}
                      L
                    </span>
                    {est.volumePercent !== null && (
                      <span
                        className={`tabular-nums ${
                          est.volumeStatus === 'over'
                            ? 'font-semibold text-[var(--signal-danger)]'
                            : 'text-[var(--ink-secondary)]'
                        }`}
                      >
                        {est.volumePercent}%
                      </span>
                    )}
                  </div>
                  {est.volumePercent !== null && (
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className={`h-full rounded-full transition-all ${statusBarColor(est.volumeStatus)}`}
                        style={{ width: `${Math.min(100, est.volumePercent)}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Packfortschritt */}
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-lock)] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </header>

            {/* Vertikal scrollbare Item-Liste */}
            <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto p-2">
              {containerFilteredItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-3 py-5 text-center text-xs text-[var(--ink-secondary)]">
                  {hasActiveFilter
                    ? 'Keine Treffer für aktive Filter.'
                    : 'Noch keine Artikel. Ziehe Artikel hierher oder lege neue an.'}
                </div>
              ) : (
                containerFilteredItems.map((item) => {
                  const packed = isItemPacked(item, packingMode)
                  const isDragging = draggedItemId === item.id
                  const isCardDropTarget = dragOverItemId === item.id && draggedItemId !== item.id
                  const containerIdx = containerAllItems.findIndex((i) => i.id === item.id)
                  const itemEst = getItemEstimate(item)

                  return (
                    <article
                      key={item.id}
                      draggable
                      data-testid={`packing-item-${item.id}`}
                      onDragStart={(e) => handleDragStart(e, item.id)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleItemDragOver(e, container.id, item.id)}
                      onDrop={(e) => handleItemDrop(e, container.id, item.id)}
                      className={`group/card rounded-lg border bg-[var(--bg-surface)] p-2 transition-opacity ${
                        isDragging
                          ? 'border-[var(--accent-plan)] opacity-50'
                          : isCardDropTarget
                            ? 'border-[var(--accent-plan)] ring-2 ring-[var(--accent-plan)]'
                            : 'border-[var(--border-hairline)] hover:border-[var(--accent-plan)]/45'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <GripVertical
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-grab text-[var(--ink-secondary)]/45"
                          aria-hidden="true"
                        />

                        <button
                          type="button"
                          onClick={() => onToggleItem(item.id)}
                          aria-pressed={packed}
                          aria-label={`${item.name} als ${packed ? 'offen' : 'gepackt'} markieren`}
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            packed
                              ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                              : 'border-[var(--ink-secondary)]/50 bg-[var(--bg-surface)] hover:border-[var(--accent-plan)]'
                          }`}
                        >
                          {packed && <Check className="h-3 w-3 stroke-[2.75]" aria-hidden="true" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`text-[13px] leading-snug font-medium ${
                                packed
                                  ? 'text-[var(--ink-secondary)] line-through'
                                  : 'text-[var(--ink-primary)]'
                              }`}
                            >
                              {item.name}
                            </span>
                            <span className="shrink-0 tabular-nums rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                              {item.quantity}
                            </span>
                          </div>

                          {item.note && (
                            <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                              {item.note}
                            </p>
                          )}

                          <div className="mt-1 flex flex-wrap items-center gap-1 text-[10px]">
                            <span className="rounded bg-[var(--accent-plan-tint)] px-1.5 py-0.5 font-medium text-[var(--accent-plan)]">
                              {ITEM_SUB_TYPE_LABELS[item.subType]}
                            </span>
                            <span className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 font-medium text-[var(--ink-secondary)]">
                              {PACKING_PURPOSE_LABELS[item.purpose]}
                            </span>
                            <span className="ml-auto tabular-nums text-[var(--ink-secondary)]">
                              {itemEst.isWeightCustom ? '' : '~'}
                              {formatItemWeightDe(itemEst.weightG)} ·{' '}
                              {itemEst.isVolumeCustom ? '' : '~'}
                              {formatLitersDe(itemEst.volumeL)} L
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-1.5 flex items-center gap-1 border-t border-[var(--border-hairline)]/60 pt-1.5 transition-opacity lg:opacity-65 lg:group-hover/card:opacity-100 lg:focus-within:opacity-100">
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            data-testid={`move-packing-up-${item.id}`}
                            disabled={!canManualReorder || containerIdx <= 0}
                            onClick={() => onReorderItem(item.id, 'up')}
                            aria-label={`${item.name} nach oben`}
                            title={
                              canManualReorder
                                ? 'Nach oben'
                                : 'Für manuelle Reihenfolge Sortierung auf „Manuell“ stellen'
                            }
                            className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            data-testid={`move-packing-down-${item.id}`}
                            disabled={
                              !canManualReorder ||
                              containerIdx === -1 ||
                              containerIdx >= containerAllItems.length - 1
                            }
                            onClick={() => onReorderItem(item.id, 'down')}
                            aria-label={`${item.name} nach unten`}
                            title={
                              canManualReorder
                                ? 'Nach unten'
                                : 'Für manuelle Reihenfolge Sortierung auf „Manuell“ stellen'
                            }
                            className="flex h-6 w-6 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>

                        <select
                          aria-label={`Koffer wechseln für ${item.name}`}
                          data-testid={`quick-move-${item.id}`}
                          value={item.containerId}
                          onChange={(e) => onMoveItem(item.id, e.target.value)}
                          className="min-h-[26px] min-w-0 flex-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 text-[11px] text-[var(--ink-primary)]"
                        >
                          {containers.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          data-testid={`edit-item-${item.id}`}
                          onClick={() => onEditItem(item)}
                          aria-label={`${item.name} bearbeiten`}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          data-testid={`delete-item-${item.id}`}
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`${item.name} löschen`}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--signal-danger)] hover:bg-[var(--signal-danger-tint)]"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  )
                })
              )}
            </div>

            <div className="shrink-0 border-t border-[var(--border-hairline)]/70 bg-[var(--bg-surface)]/80 p-2">
              <button
                type="button"
                data-testid={`add-item-col-${container.id}`}
                onClick={() => onAddItemToContainer(container.id)}
                className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-[var(--border-hairline)] bg-transparent text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-plan)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent-plan)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Artikel hinzufügen
              </button>
            </div>
          </section>
        )
      })}
    </div>
  )
}
