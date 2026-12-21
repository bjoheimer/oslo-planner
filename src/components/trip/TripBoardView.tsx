import { useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronRight,
  Clock,
  GripVertical,
  MapPin,
  Pencil,
  Plus,
  Store,
  Trash2,
} from 'lucide-react'
import { WEEKDAY_LABELS } from '../../types.ts'
import type {
  PlanTask,
  ShoppingItem,
  StoreLocation,
  TripStage,
} from '../../types.ts'
import { evaluateStoreForDay, findStoreByName } from '../../utils/storeHours.ts'
import { getLinkedShoppingItems, isTaskEffectivelyDone } from '../../utils/tripSync.ts'

interface TripBoardViewProps {
  stages: TripStage[]
  tasks: PlanTask[]
  shoppingItems: ShoppingItem[]
  stores: StoreLocation[]
  hideCompleted: boolean
  onToggleTask: (id: string) => void
  onOpenStop: (task: PlanTask) => void
  onMoveTask: (id: string, targetStageId: string, targetTaskId?: string) => void
  onReorderTask: (id: string, direction: 'up' | 'down') => void
  onEditTask: (task: PlanTask) => void
  onDeleteTask: (id: string) => void
  onQuickAddTask: (stageId: string, title: string, timeWindow: string) => void
  onOpenAddTask: (stageId: string, prefill?: { title?: string; timeWindow?: string }) => void
  onOpenAddStop: (stageId: string) => void
  onEditStage: (stage: TripStage) => void
  onDeleteStage: (stage: TripStage) => void
  onReorderStage: (id: string, direction: 'up' | 'down') => void
  onAddStage: () => void
}

export function TripBoardView({
  stages,
  tasks,
  shoppingItems,
  stores,
  hideCompleted,
  onToggleTask,
  onOpenStop,
  onMoveTask,
  onReorderTask,
  onEditTask,
  onDeleteTask,
  onQuickAddTask,
  onOpenAddTask,
  onOpenAddStop,
  onEditStage,
  onDeleteStage,
  onReorderStage,
  onAddStage,
}: TripBoardViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetStageId, setDropTargetStageId] = useState<string | null>(null)
  const [dropTargetTaskId, setDropTargetTaskId] = useState<string | null>(null)
  const [draftByStage, setDraftByStage] = useState<
    Record<string, { timeWindow: string; title: string }>
  >({})

  function handleDragStart(event: DragEvent<HTMLElement>, taskId: string) {
    setDraggingId(taskId)
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', taskId)
  }

  function handleDragEnd() {
    setDraggingId(null)
    setDropTargetStageId(null)
    setDropTargetTaskId(null)
  }

  function handleColumnDragOver(event: DragEvent<HTMLElement>, stageId: string) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (dropTargetStageId !== stageId) {
      setDropTargetStageId(stageId)
    }
  }

  function handleColumnDragLeave(event: DragEvent<HTMLElement>, stageId: string) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      if (dropTargetStageId === stageId) {
        setDropTargetStageId(null)
      }
      setDropTargetTaskId(null)
    }
  }

  function handleColumnDrop(event: DragEvent<HTMLElement>, targetStageId: string) {
    event.preventDefault()
    const taskId = event.dataTransfer.getData('text/plain') || draggingId
    setDraggingId(null)
    setDropTargetStageId(null)
    setDropTargetTaskId(null)
    if (!taskId) return
    onMoveTask(taskId, targetStageId)
  }

  function handleCardDragOver(event: DragEvent<HTMLElement>, stageId: string, taskId: string) {
    event.preventDefault()
    event.stopPropagation()
    event.dataTransfer.dropEffect = 'move'
    if (dropTargetStageId !== stageId) setDropTargetStageId(stageId)
    const nextTarget = draggingId === taskId ? null : taskId
    if (dropTargetTaskId !== nextTarget) setDropTargetTaskId(nextTarget)
  }

  function handleCardDrop(event: DragEvent<HTMLElement>, targetStageId: string, targetTaskId: string) {
    event.preventDefault()
    event.stopPropagation()
    const taskId = event.dataTransfer.getData('text/plain') || draggingId
    setDraggingId(null)
    setDropTargetStageId(null)
    setDropTargetTaskId(null)
    if (!taskId || taskId === targetTaskId) return
    onMoveTask(taskId, targetStageId, targetTaskId)
  }

  function handleQuickAddSubmit(event: FormEvent, stageId: string) {
    event.preventDefault()
    const draft = draftByStage[stageId]
    const title = draft?.title.trim() ?? ''
    if (!title) return
    onQuickAddTask(stageId, title, draft?.timeWindow.trim() ?? '')
    setDraftByStage((prev) => ({
      ...prev,
      [stageId]: { timeWindow: '', title: '' },
    }))
  }

  return (
    <div
      data-testid="trip-board"
      className="flex items-start gap-4 overflow-x-auto pb-4"
    >
      {stages.map((stage, stageIndex) => {
        const allStageTasks = tasks.filter((task) => task.stage === stage.id)
        const doneCount = allStageTasks.filter((t) =>
          isTaskEffectivelyDone(t, shoppingItems),
        ).length
        const totalCount = allStageTasks.length
        const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0
        const visibleTasks = hideCompleted
          ? allStageTasks.filter((t) => !isTaskEffectivelyDone(t, shoppingItems))
          : allStageTasks

        const isDropTarget = dropTargetStageId === stage.id
        const draft = draftByStage[stage.id] ?? { timeWindow: '', title: '' }

        return (
          <section
            key={stage.id}
            data-testid={`trip-board-col-${stage.id}`}
            onDragOver={(e) => handleColumnDragOver(e, stage.id)}
            onDragLeave={(e) => handleColumnDragLeave(e, stage.id)}
            onDrop={(e) => handleColumnDrop(e, stage.id)}
            className={`flex w-[336px] shrink-0 flex-col overflow-hidden rounded-xl border bg-[var(--bg-subtle)]/55 transition-shadow lg:max-h-[calc(100vh-285px)] ${
              isDropTarget
                ? 'border-[var(--accent-plan)] ring-2 ring-[var(--accent-plan)]/40'
                : 'border-[var(--border-hairline)]'
            }`}
          >
            {/* Sticky Header */}
            <header className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-1.5">
                    <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                      {stage.shortLabel}
                    </h3>
                    {stage.dateLabel && (
                      <span className="tabular-nums text-[11px] font-medium text-[var(--accent-plan)]">
                        {stage.dateLabel}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-xs font-medium text-[var(--ink-secondary)]">
                    {stage.title}
                  </p>
                </div>
                <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--ink-secondary)]">
                  {doneCount}/{totalCount}
                </span>
              </div>

              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--accent-plan)] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="mt-2 flex items-center justify-between gap-1">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={stageIndex === 0}
                    onClick={() => onReorderStage(stage.id, 'up')}
                    aria-label={`${stage.shortLabel} nach links`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={stageIndex === stages.length - 1}
                    onClick={() => onReorderStage(stage.id, 'down')}
                    aria-label={`${stage.shortLabel} nach rechts`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                  >
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    data-testid={`edit-trip-stage-col-${stage.id}`}
                    onClick={() => onEditStage(stage)}
                    aria-label={`${stage.shortLabel} bearbeiten`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid={`delete-trip-stage-col-${stage.id}`}
                    disabled={stages.length <= 1}
                    onClick={() => onDeleteStage(stage)}
                    aria-label={`${stage.shortLabel} löschen`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)] disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </header>

            {/* Scrollable Step List */}
            <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
              {visibleTasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-3 py-5 text-center text-xs text-[var(--ink-secondary)]">
                  {hideCompleted && totalCount > 0
                    ? `Alle Schritte in ${stage.shortLabel} erledigt.`
                    : 'Schritte hierher ziehen oder unten ergänzen.'}
                </div>
              ) : (
                visibleTasks.map((task) => {
                  const isDragging = draggingId === task.id
                  const isCardDropTarget = dropTargetTaskId === task.id && draggingId !== task.id
                  const stageTaskIdx = allStageTasks.findIndex((t) => t.id === task.id)
                  const isStoreStop = Boolean(task.linkedStore)
                  const hasCustomCoords = task.lat !== undefined && task.lng !== undefined
                  const linkedItems = getLinkedShoppingItems(task, shoppingItems)
                  const linkedDone = linkedItems.filter((i) => i.bought).length
                  const effectivelyDone = isTaskEffectivelyDone(task, shoppingItems)
                  const storeMeta = task.linkedStore
                    ? findStoreByName(stores, task.linkedStore)
                    : undefined
                  const day = stage.plannedDay ?? 'sa'
                  const dayEval = task.linkedStore
                    ? evaluateStoreForDay(storeMeta, day)
                    : null

                  return (
                    <article
                      key={task.id}
                      data-testid={`trip-card-${task.id}`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={handleDragEnd}
                      onDragOver={(e) => handleCardDragOver(e, stage.id, task.id)}
                      onDrop={(e) => handleCardDrop(e, stage.id, task.id)}
                      className={`group/card rounded-lg border p-2.5 shadow-xs transition-all ${
                        isDragging ? 'opacity-45 ring-2 ring-[var(--accent-plan)]' : ''
                      } ${
                        isCardDropTarget
                          ? 'border-[var(--accent-plan)] ring-2 ring-[var(--accent-plan)]'
                          : effectivelyDone
                            ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75'
                            : isStoreStop
                              ? 'border-[var(--accent-plan)]/30 bg-[var(--bg-surface)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)]'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className="mt-1 hidden shrink-0 cursor-grab text-[var(--ink-secondary)]/50 active:cursor-grabbing lg:inline-flex"
                          aria-hidden="true"
                        >
                          <GripVertical className="h-3.5 w-3.5" />
                        </span>

                        {isStoreStop ? (
                          <button
                            type="button"
                            data-testid={`open-stop-${task.id}`}
                            onClick={() => onOpenStop(task)}
                            className="flex min-w-0 flex-1 items-start gap-2 text-left"
                          >
                            <span
                              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                                effectivelyDone
                                  ? 'bg-[var(--accent-lock)] text-white'
                                  : 'bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                              }`}
                              aria-hidden="true"
                            >
                              {effectivelyDone ? (
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              ) : (
                                <Store className="h-3.5 w-3.5" />
                              )}
                            </span>

                            <span className="min-w-0 flex-1">
                              <span className="mb-1 flex flex-wrap items-center gap-1">
                                {task.timeWindow && (
                                  <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 tabular-nums text-[11px] font-semibold text-[var(--ink-secondary)]">
                                    <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    {task.timeWindow}
                                  </span>
                                )}
                                <span
                                  className={`rounded-full px-1.5 py-0.5 tabular-nums text-[11px] font-semibold ${
                                    effectivelyDone
                                      ? 'bg-[var(--accent-lock-tint)] text-[var(--accent-lock)]'
                                      : 'bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                                  }`}
                                >
                                  {linkedDone}/{linkedItems.length} Artikel
                                </span>
                              </span>

                              <span
                                className={`block text-sm leading-snug font-semibold ${
                                  effectivelyDone
                                    ? 'text-[var(--ink-secondary)] line-through'
                                    : 'text-[var(--ink-primary)]'
                                }`}
                              >
                                {task.title}
                              </span>

                              <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="font-medium text-[var(--accent-plan)]">
                                  {task.linkedStore}
                                </span>
                                {dayEval?.status === 'closed-day' && (
                                  <span className="rounded bg-[var(--signal-danger-tint)] px-1.5 py-0.5 font-semibold text-[var(--signal-danger)]">
                                    {WEEKDAY_LABELS[day]} zu
                                  </span>
                                )}
                                {dayEval?.range && (
                                  <span className="tabular-nums text-[var(--ink-secondary)]">
                                    {WEEKDAY_LABELS[day]} {dayEval.range.open}–{dayEval.range.close}
                                  </span>
                                )}
                              </span>
                            </span>

                            <ChevronRight
                              className="mt-1 h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                              aria-hidden="true"
                            />
                          </button>
                        ) : (
                          <div className="flex min-w-0 flex-1 items-start gap-2">
                            <button
                              type="button"
                              onClick={() => onToggleTask(task.id)}
                              aria-pressed={effectivelyDone}
                              aria-label={
                                effectivelyDone
                                  ? `${task.title} als offen markieren`
                                  : `${task.title} als erledigt markieren`
                              }
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors ${
                                effectivelyDone
                                  ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                                  : 'border-[var(--ink-secondary)]/55 bg-[var(--bg-surface)] hover:border-[var(--accent-plan)]'
                              }`}
                            >
                              {effectivelyDone && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                            </button>

                            <div className="min-w-0 flex-1">
                              {(task.timeWindow || hasCustomCoords) && (
                                <div className="mb-1 flex flex-wrap items-center gap-1">
                                  {task.timeWindow && (
                                    <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-plan-tint)] px-1.5 py-0.5 tabular-nums text-[11px] font-semibold text-[var(--accent-plan)]">
                                      <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      {task.timeWindow}
                                    </span>
                                  )}
                                  {hasCustomCoords && (
                                    <span
                                      title={`${task.lat!.toFixed(4)}, ${task.lng!.toFixed(4)}`}
                                      className="inline-flex items-center gap-0.5 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]"
                                    >
                                      <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                                      Ort
                                    </span>
                                  )}
                                </div>
                              )}
                              <p
                                className={`text-sm leading-snug font-semibold ${
                                  effectivelyDone
                                    ? 'text-[var(--ink-secondary)] line-through'
                                    : 'text-[var(--ink-primary)]'
                                }`}
                              >
                                {task.title}
                              </p>
                              {task.note && (
                                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                                  {task.note}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Ruhige Aktionszeile */}
                      <div className="mt-2 flex items-center justify-between gap-1 border-t border-[var(--border-hairline)]/60 pt-2 transition-opacity lg:opacity-65 lg:group-hover/card:opacity-100 lg:focus-within:opacity-100">
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            data-testid={`move-task-up-${task.id}`}
                            disabled={stageTaskIdx <= 0}
                            onClick={() => onReorderTask(task.id, 'up')}
                            aria-label={`${task.title} nach oben`}
                            className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            data-testid={`move-task-down-${task.id}`}
                            disabled={stageTaskIdx === -1 || stageTaskIdx >= allStageTasks.length - 1}
                            onClick={() => onReorderTask(task.id, 'down')}
                            aria-label={`${task.title} nach unten`}
                            className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <select
                          aria-label={`${task.title} in andere Etappe verschieben`}
                          data-testid={`quick-move-task-${task.id}`}
                          value={task.stage}
                          onChange={(e) => onMoveTask(task.id, e.target.value)}
                          className="h-7 min-w-0 flex-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-1.5 text-[11px] font-medium text-[var(--ink-primary)]"
                        >
                          {stages.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.shortLabel}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`${task.title} bearbeiten`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`${task.title} löschen`}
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

            {/* Sticky Footer Inline Quick-Add + Laden-Stopp */}
            <form
              onSubmit={(e) => handleQuickAddSubmit(e, stage.id)}
              className="shrink-0 space-y-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5"
            >
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={draft.timeWindow}
                  onChange={(e) =>
                    setDraftByStage((prev) => ({
                      ...prev,
                      [stage.id]: {
                        timeWindow: e.target.value,
                        title: prev[stage.id]?.title ?? '',
                      },
                    }))
                  }
                  placeholder="Zeit (z. B. 14:00)"
                  aria-label={`Zeitfenster für ${stage.shortLabel}`}
                  className="h-7 w-[112px] shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 tabular-nums text-[11px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
                />
                <button
                  type="button"
                  data-testid={`board-add-stop-${stage.id}`}
                  onClick={() => onOpenAddStop(stage.id)}
                  className="inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-md border border-[var(--accent-plan)]/35 bg-[var(--accent-plan-tint)]/75 px-2 text-[11px] font-semibold text-[var(--accent-plan)] transition-colors hover:bg-[var(--accent-plan-tint)]"
                >
                  <Store className="h-3 w-3 shrink-0" aria-hidden="true" />
                  + Laden-Stopp
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  data-testid={`board-trip-quick-add-${stage.id}`}
                  value={draft.title}
                  onChange={(e) =>
                    setDraftByStage((prev) => ({
                      ...prev,
                      [stage.id]: {
                        timeWindow: prev[stage.id]?.timeWindow ?? '',
                        title: e.target.value,
                      },
                    }))
                  }
                  placeholder="+ Schritt / Aufgabe…"
                  aria-label={`Neuer Schritt für ${stage.shortLabel}`}
                  className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
                />
                <button
                  type="button"
                  data-testid={`board-add-task-details-${stage.id}`}
                  onClick={() => {
                    onOpenAddTask(stage.id, {
                      title: draft.title.trim(),
                      timeWindow: draft.timeWindow.trim(),
                    })
                    setDraftByStage((prev) => ({
                      ...prev,
                      [stage.id]: { timeWindow: '', title: '' },
                    }))
                  }}
                  title="Mit Koordinaten / Details anlegen"
                  aria-label="Aufgabe mit Koordinaten oder Details anlegen"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--accent-plan)]"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="submit"
                  disabled={!draft.title.trim()}
                  aria-label={`Schritt zu ${stage.shortLabel} hinzufügen`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--accent-plan)] text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </section>
        )
      })}

      {/* Spalte für neue Etappe */}
      <button
        type="button"
        data-testid="board-add-trip-stage-btn"
        onClick={onAddStage}
        className="flex min-h-[120px] w-[240px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/45 px-4 py-6 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-plan)] hover:bg-[var(--accent-plan-tint)]/40 hover:text-[var(--accent-plan)]"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        Neue Etappe
      </button>
    </div>
  )
}
