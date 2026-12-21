import { useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  GripVertical,
  Pencil,
  Plus,
  Store,
  Trash2,
} from 'lucide-react'
import type { ShoppingItem, ShoppingPhaseConfig } from '../../types.ts'

interface ShoppingBoardViewProps {
  phases: ShoppingPhaseConfig[]
  items: ShoppingItem[]
  allItemsByPhase: Record<string, { done: number; total: number; percent: number }>
  selectedStore: string
  allKnownStores: string[]
  hideCompleted: boolean
  onToggleItem: (id: string) => void
  onMoveItem: (id: string, targetPhaseId: string) => void
  onEditItem: (item: ShoppingItem) => void
  onDeleteItem: (id: string) => void
  onQuickAddItem: (phaseId: string, name: string, store: string) => void
  onEditPhase: (phase: ShoppingPhaseConfig) => void
  onDeletePhase: (phase: ShoppingPhaseConfig) => void
  onReorderPhase: (id: string, direction: 'up' | 'down') => void
  onAddPhase: () => void
}

export function ShoppingBoardView({
  phases,
  items,
  allItemsByPhase,
  selectedStore,
  allKnownStores,
  hideCompleted,
  onToggleItem,
  onMoveItem,
  onEditItem,
  onDeleteItem,
  onQuickAddItem,
  onEditPhase,
  onDeletePhase,
  onReorderPhase,
  onAddPhase,
}: ShoppingBoardViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetPhaseId, setDropTargetPhaseId] = useState<string | null>(null)
  const [draftByPhase, setDraftByPhase] = useState<Record<string, { name: string; store: string }>>(
    {},
  )

  function handleDragStart(event: DragEvent<HTMLElement>, itemId: string) {
    setDraggingId(itemId)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', itemId)
  }

  function handleDragEnd() {
    setDraggingId(null)
    setDropTargetPhaseId(null)
  }

  function handleColumnDragOver(event: DragEvent<HTMLElement>, phaseId: string) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (dropTargetPhaseId !== phaseId) {
      setDropTargetPhaseId(phaseId)
    }
  }

  function handleColumnDragLeave(event: DragEvent<HTMLElement>, phaseId: string) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      if (dropTargetPhaseId === phaseId) {
        setDropTargetPhaseId(null)
      }
    }
  }

  function handleColumnDrop(event: DragEvent<HTMLElement>, targetPhaseId: string) {
    event.preventDefault()
    const itemId = event.dataTransfer.getData('text/plain') || draggingId
    setDraggingId(null)
    setDropTargetPhaseId(null)
    if (!itemId) return
    onMoveItem(itemId, targetPhaseId)
  }

  function handleQuickAddSubmit(event: FormEvent, phaseId: string, fallbackStore: string) {
    event.preventDefault()
    const draft = draftByPhase[phaseId]
    const name = draft?.name.trim() ?? ''
    if (!name) return
    const store = draft?.store.trim() || fallbackStore
    onQuickAddItem(phaseId, name, store)
    setDraftByPhase((prev) => ({
      ...prev,
      [phaseId]: { name: '', store: prev[phaseId]?.store ?? '' },
    }))
  }

  return (
    <div
      data-testid="shopping-board"
      className="flex items-start gap-4 overflow-x-auto pb-4"
    >
      {phases.map((phase, phaseIndex) => {
        const phaseItems = items.filter((item) => item.phase === phase.id)
        const stats = allItemsByPhase[phase.id] ?? { done: 0, total: 0, percent: 0 }
        const isDropTarget = dropTargetPhaseId === phase.id
        const defaultStore =
          selectedStore !== 'all'
            ? selectedStore
            : (phaseItems[0]?.store ?? allKnownStores[0] ?? 'Supermarkt')
        const draft = draftByPhase[phase.id] ?? { name: '', store: '' }

        return (
          <section
            key={phase.id}
            data-testid={`shopping-board-col-${phase.id}`}
            onDragOver={(e) => handleColumnDragOver(e, phase.id)}
            onDragLeave={(e) => handleColumnDragLeave(e, phase.id)}
            onDrop={(e) => handleColumnDrop(e, phase.id)}
            className={`flex w-[312px] shrink-0 flex-col overflow-hidden rounded-xl border bg-[var(--bg-subtle)]/55 transition-shadow lg:max-h-[calc(100vh-270px)] ${
              isDropTarget
                ? 'border-[var(--accent-plan)] ring-2 ring-[var(--accent-plan)]/40'
                : 'border-[var(--border-hairline)]'
            }`}
          >
            {/* Sticky Header */}
            <header className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-[var(--ink-primary)]">
                    {phase.shortLabel} · {phase.title}
                  </h3>
                  {phase.subtitle && (
                    <p className="mt-0.5 truncate text-[11px] text-[var(--ink-secondary)]">
                      {phase.subtitle}
                    </p>
                  )}
                </div>
                <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--ink-secondary)]">
                  {stats.done}/{stats.total}
                </span>
              </div>

              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-plan)] transition-all"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between gap-1">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={phaseIndex === 0}
                    onClick={() => onReorderPhase(phase.id, 'up')}
                    aria-label={`${phase.shortLabel} nach links`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={phaseIndex === phases.length - 1}
                    onClick={() => onReorderPhase(phase.id, 'down')}
                    aria-label={`${phase.shortLabel} nach rechts`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    data-testid={`edit-shopping-phase-col-${phase.id}`}
                    onClick={() => onEditPhase(phase)}
                    aria-label={`${phase.shortLabel} bearbeiten`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid={`delete-shopping-phase-col-${phase.id}`}
                    disabled={phases.length <= 1}
                    onClick={() => onDeletePhase(phase)}
                    aria-label={`${phase.shortLabel} löschen`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)] disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </header>

            {/* Scrollable Item List */}
            <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
              {phaseItems.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-3 py-5 text-center text-xs text-[var(--ink-secondary)]">
                  {hideCompleted && stats.total > 0
                    ? 'Alle passenden Artikel erledigt.'
                    : selectedStore !== 'all'
                      ? `Keine Artikel für „${selectedStore}“.`: 'Artikel hierher ziehen oder unten ergänzen.'}
                </div>
              ) : (
                phaseItems.map((item) => {
                  const isDragging = draggingId === item.id
                  return (
                    <article
                      key={item.id}
                      data-testid={`shopping-card-${item.id}`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, item.id)}
                      onDragEnd={handleDragEnd}
                      className={`group/card rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 shadow-xs transition-all ${
                        isDragging ? 'opacity-45 ring-2 ring-[var(--accent-plan)]' : ''
                      } ${item.bought ? 'bg-[var(--bg-canvas)]/75' : ''}`}
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className="mt-1 hidden shrink-0 cursor-grab text-[var(--ink-secondary)]/50 active:cursor-grabbing lg:inline-flex"
                          aria-hidden="true"
                        >
                          <GripVertical className="h-3.5 w-3.5" />
                        </span>

                        <button
                          type="button"
                          onClick={() => onToggleItem(item.id)}
                          aria-pressed={item.bought}
                          aria-label={
                            item.bought
                              ? `${item.name} als offen markieren`
                              : `${item.name} als gekauft markieren`
                          }
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors ${
                            item.bought
                              ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                              : 'border-[var(--ink-secondary)]/55 bg-[var(--bg-surface)] hover:border-[var(--accent-plan)]'
                          }`}
                        >
                          {item.bought && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm leading-snug font-medium ${
                              item.bought
                                ? 'text-[var(--ink-secondary)] line-through'
                                : 'text-[var(--ink-primary)]'
                            }`}
                          >
                            {item.name}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex max-w-full items-center gap-1 rounded bg-[var(--accent-plan-tint)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-plan)]">
                              <Store className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{item.store}</span>
                            </span>
                          </div>
                          {item.note && (
                            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                              {item.note}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Ruhige Aktionszeile */}
                      <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-[var(--border-hairline)]/60 pt-2 transition-opacity lg:opacity-65 lg:group-hover/card:opacity-100 lg:focus-within:opacity-100">
                        <select
                          aria-label={`${item.name} in andere Phase verschieben`}
                          data-testid={`quick-move-shop-${item.id}`}
                          value={item.phase}
                          onChange={(e) => onMoveItem(item.id, e.target.value)}
                          className="h-7 min-w-0 flex-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 text-[11px] font-medium text-[var(--ink-primary)]"
                        >
                          {phases.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.shortLabel}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          aria-label={`${item.name} bearbeiten`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`${item.name} löschen`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </article>
                  )
                })
              )}
            </div>

            {/* Sticky Footer Inline Quick-Add */}
            <form
              onSubmit={(e) => handleQuickAddSubmit(e, phase.id, defaultStore)}
              className="shrink-0 space-y-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5"
            >
              <div className="flex gap-1.5">
                <input
                  type="text"
                  data-testid={`board-shop-quick-add-${phase.id}`}
                  value={draft.name}
                  onChange={(e) =>
                    setDraftByPhase((prev) => ({
                      ...prev,
                      [phase.id]: { name: e.target.value, store: prev[phase.id]?.store ?? '' },
                    }))
                  }
                  placeholder="+ Artikel…"
                  aria-label={`Neuer Artikel für ${phase.shortLabel}`}
                  className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
                />
                <button
                  type="submit"
                  disabled={!draft.name.trim()}
                  aria-label={`Artikel zu ${phase.shortLabel} hinzufügen`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--accent-plan)] text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <input
                type="text"
                list="board-known-shopping-stores"
                value={draft.store}
                onChange={(e) =>
                  setDraftByPhase((prev) => ({
                    ...prev,
                    [phase.id]: { name: prev[phase.id]?.name ?? '', store: e.target.value },
                  }))
                }
                placeholder={`Laden (${defaultStore})`}
                aria-label={`Laden für neuen Artikel in ${phase.shortLabel}`}
                className="h-7 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-[11px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
              />
            </form>
          </section>
        )
      })}

      {/* Spalte für neue Phase */}
      <button
        type="button"
        data-testid="board-add-shopping-phase-btn"
        onClick={onAddPhase}
        className="flex min-h-[120px] w-[240px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/45 px-4 py-6 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-plan)] hover:bg-[var(--accent-plan-tint)]/40 hover:text-[var(--accent-plan)]"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        Neue Phase
      </button>

      <datalist id="board-known-shopping-stores">
        {allKnownStores.map((store) => (
          <option key={store} value={store} />
        ))}
      </datalist>
    </div>
  )
}
