import { useState } from 'react'
import type { DragEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import {
  CONTAINER_CATEGORY_LABELS,
  ITEM_SUB_TYPE_LABELS,
  PACKING_PURPOSE_LABELS,
} from '../../types.ts'
import type { Container, PackingItem, PackingMode } from '../../types.ts'
import { isItemPacked } from './packingFilters.ts'

interface PackingBoardViewProps {
  containers: Container[]
  visibleContainers: Container[]
  allItems: PackingItem[]
  filteredItems: PackingItem[]
  packingMode: PackingMode
  hasActiveFilter: boolean
  onToggleItem: (id: string) => void
  onMoveItem: (itemId: string, targetContainerId: string) => void
  onEditItem: (item: PackingItem) => void
  onDeleteItem: (id: string) => void
  onAddItemToContainer: (containerId: string) => void
  onEditContainer: (container: Container) => void
  onDeleteContainer: (container: Container) => void
  onReorderContainer: (id: string, direction: 'up' | 'down') => void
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
  onEditItem,
  onDeleteItem,
  onAddItemToContainer,
  onEditContainer,
  onDeleteContainer,
  onReorderContainer,
}: PackingBoardViewProps) {
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null)
  const [dragOverContainerId, setDragOverContainerId] = useState<string | null>(null)

  function handleDragStart(event: DragEvent<HTMLElement>, itemId: string) {
    event.dataTransfer.setData('text/plain', itemId)
    event.dataTransfer.effectAllowed = 'move'
    setDraggedItemId(itemId)
  }

  function handleDragEnd() {
    setDraggedItemId(null)
    setDragOverContainerId(null)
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
  }

  function handleDrop(event: DragEvent<HTMLElement>, targetContainerId: string) {
    event.preventDefault()
    const itemId = event.dataTransfer.getData('text/plain') || draggedItemId
    setDragOverContainerId(null)
    setDraggedItemId(null)
    if (!itemId) return
    onMoveItem(itemId, targetContainerId)
  }

  const canDeleteContainer = containers.length > 1

  return (
    <div
      data-testid="packing-board"
      className="flex items-start gap-3 overflow-x-auto pb-4"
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
        const globalIndex = containers.findIndex((c) => c.id === container.id)
        const isDropTarget = dragOverContainerId === container.id

        return (
          <section
            key={container.id}
            data-testid={`board-column-${container.id}`}
            onDragOver={(e) => handleDragOver(e, container.id)}
            onDragLeave={(e) => handleDragLeave(e, container.id)}
            onDrop={(e) => handleDrop(e, container.id)}
            className={`flex w-[316px] shrink-0 flex-col rounded-xl border transition-colors ${
              isDropTarget
                ? 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)]/50 ring-2 ring-[var(--accent-plan)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]/55'
            }`}
          >
            {/* Spalten-Header */}
            <header className="rounded-t-xl border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                    {container.name}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]">
                    <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-medium">
                      {CONTAINER_CATEGORY_LABELS[container.category]}
                    </span>
                    {container.maxWeightKg !== undefined && (
                      <span className="tabular-nums font-medium">
                        max. {container.maxWeightKg} kg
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

              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                  {doneCount} / {containerAllItems.length} gepackt
                </span>
                {hasActiveFilter && containerFilteredItems.length !== containerAllItems.length && (
                  <span className="tabular-nums text-[var(--accent-plan)]">
                    {containerFilteredItems.length} Treffer
                  </span>
                )}
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-plan)] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </header>

            {/* Items */}
            <div className="flex flex-col gap-2 p-2.5">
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

                  return (
                    <article
                      key={item.id}
                      draggable
                      data-testid={`packing-item-${item.id}`}
                      onDragStart={(e) => handleDragStart(e, item.id)}
                      onDragEnd={handleDragEnd}
                      className={`rounded-lg border bg-[var(--bg-surface)] p-2.5 transition-opacity ${
                        isDragging
                          ? 'border-[var(--accent-plan)] opacity-50'
                          : 'border-[var(--border-hairline)] hover:border-[var(--accent-plan)]/45'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <GripVertical
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-[var(--ink-secondary)]/55"
                          aria-hidden="true"
                        />

                        <button
                          type="button"
                          onClick={() => onToggleItem(item.id)}
                          aria-pressed={packed}
                          aria-label={`${item.name} als ${packed ? 'offen' : 'gepackt'} markieren`}
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                            packed
                              ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                              : 'border-[var(--ink-secondary)]/50 bg-[var(--bg-surface)] hover:border-[var(--accent-plan)]'
                          }`}
                        >
                          {packed && <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`text-sm leading-snug font-medium ${
                                packed
                                  ? 'text-[var(--ink-secondary)] line-through'
                                  : 'text-[var(--ink-primary)]'
                              }`}
                            >
                              {item.name}
                            </span>
                            <span className="shrink-0 tabular-nums rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                              {item.quantity}
                            </span>
                          </div>

                          {item.note && (
                            <p className="mt-1 text-xs leading-snug text-[var(--ink-secondary)]">
                              {item.note}
                            </p>
                          )}

                          <div className="mt-1.5 flex flex-wrap gap-1">
                            <span className="rounded bg-[var(--accent-plan-tint)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-plan)]">
                              {ITEM_SUB_TYPE_LABELS[item.subType]}
                            </span>
                            <span className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                              {PACKING_PURPOSE_LABELS[item.purpose]}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center gap-1.5 border-t border-[var(--border-hairline)]/70 pt-2">
                        <select
                          aria-label={`Koffer wechseln für ${item.name}`}
                          data-testid={`quick-move-${item.id}`}
                          value={item.containerId}
                          onChange={(e) => onMoveItem(item.id, e.target.value)}
                          className="min-h-[28px] min-w-0 flex-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 text-[11px] text-[var(--ink-primary)]"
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
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          data-testid={`delete-item-${item.id}`}
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`${item.name} löschen`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border-hairline)] text-[var(--signal-danger)] hover:bg-[var(--signal-danger-tint)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  )
                })
              )}

              <button
                type="button"
                data-testid={`add-item-col-${container.id}`}
                onClick={() => onAddItemToContainer(container.id)}
                className="mt-0.5 inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-[var(--border-hairline)] bg-transparent text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-plan)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent-plan)]"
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
