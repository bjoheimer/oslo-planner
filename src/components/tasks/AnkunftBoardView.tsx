import { useState } from 'react'
import type { DragEvent, FormEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import type { ArrivalStageConfig, PlanTask } from '../../types.ts'

interface AnkunftBoardViewProps {
  stages: ArrivalStageConfig[]
  tasks: PlanTask[]
  allTasksByStage: Record<string, { done: number; total: number; percent: number }>
  hideCompleted: boolean
  onToggleTask: (id: string) => void
  onMoveTask: (id: string, targetStageId: string) => void
  onEditTask: (task: PlanTask) => void
  onDeleteTask: (id: string) => void
  onQuickAddTask: (stageId: string, title: string, timeWindow: string) => void
  onEditStage: (stage: ArrivalStageConfig) => void
  onDeleteStage: (stage: ArrivalStageConfig) => void
  onReorderStage: (id: string, direction: 'up' | 'down') => void
  onAddStage: () => void
}

export function AnkunftBoardView({
  stages,
  tasks,
  allTasksByStage,
  hideCompleted,
  onToggleTask,
  onMoveTask,
  onEditTask,
  onDeleteTask,
  onQuickAddTask,
  onEditStage,
  onDeleteStage,
  onReorderStage,
  onAddStage,
}: AnkunftBoardViewProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTargetStageId, setDropTargetStageId] = useState<string | null>(null)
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
    }
  }

  function handleColumnDrop(event: DragEvent<HTMLElement>, targetStageId: string) {
    event.preventDefault()
    const taskId = event.dataTransfer.getData('text/plain') || draggingId
    setDraggingId(null)
    setDropTargetStageId(null)
    if (!taskId) return
    onMoveTask(taskId, targetStageId)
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
      data-testid="ankunft-board"
      className="flex items-start gap-4 overflow-x-auto pb-4"
    >
      {stages.map((stage, stageIndex) => {
        const stageTasks = tasks.filter((task) => task.stage === stage.id)
        const stats = allTasksByStage[stage.id] ?? { done: 0, total: 0, percent: 0 }
        const isDropTarget = dropTargetStageId === stage.id
        const draft = draftByStage[stage.id] ?? { timeWindow: '', title: '' }

        return (
          <section
            key={stage.id}
            data-testid={`ankunft-board-col-${stage.id}`}
            onDragOver={(e) => handleColumnDragOver(e, stage.id)}
            onDragLeave={(e) => handleColumnDragLeave(e, stage.id)}
            onDrop={(e) => handleColumnDrop(e, stage.id)}
            className={`flex w-[336px] shrink-0 flex-col overflow-hidden rounded-xl border bg-[var(--bg-subtle)]/55 transition-shadow lg:max-h-[calc(100vh-270px)] ${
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
                  {stats.done}/{stats.total}
                </span>
              </div>

              {stage.hint && (
                <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                  {stage.hint}
                </p>
              )}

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
                    data-testid={`edit-arrival-stage-col-${stage.id}`}
                    onClick={() => onEditStage(stage)}
                    aria-label={`${stage.shortLabel} bearbeiten`}
                    className="flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid={`delete-arrival-stage-col-${stage.id}`}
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

            {/* Scrollable Task List */}
            <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
              {stageTasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 px-3 py-5 text-center text-xs text-[var(--ink-secondary)]">
                  {hideCompleted && stats.total > 0
                    ? `Alle Aufgaben für ${stage.shortLabel} erledigt.`
                    : 'Aufgaben hierher ziehen oder unten ergänzen.'}
                </div>
              ) : (
                stageTasks.map((task) => {
                  const isDragging = draggingId === task.id
                  return (
                    <article
                      key={task.id}
                      data-testid={`ankunft-card-${task.id}`}
                      draggable
                      onDragStart={(e) => handleDragStart(e, task.id)}
                      onDragEnd={handleDragEnd}
                      className={`group/card rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 shadow-xs transition-all ${
                        isDragging ? 'opacity-45 ring-2 ring-[var(--accent-plan)]' : ''
                      } ${task.done ? 'bg-[var(--bg-canvas)]/75' : ''}`}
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
                          onClick={() => onToggleTask(task.id)}
                          aria-pressed={task.done}
                          aria-label={
                            task.done
                              ? `${task.title} als offen markieren`
                              : `${task.title} als erledigt markieren`
                          }
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors ${
                            task.done
                              ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                              : 'border-[var(--ink-secondary)]/55 bg-[var(--bg-surface)] hover:border-[var(--accent-plan)]'
                          }`}
                        >
                          {task.done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                        </button>

                        <div className="min-w-0 flex-1">
                          {task.timeWindow && (
                            <span className="mb-1 inline-flex items-center gap-1 rounded bg-[var(--accent-plan-tint)] px-1.5 py-0.5 tabular-nums text-[11px] font-semibold text-[var(--accent-plan)]">
                              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                              {task.timeWindow}
                            </span>
                          )}
                          <p
                            className={`text-sm leading-snug font-semibold ${
                              task.done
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

                      {/* Ruhige Aktionszeile */}
                      <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-[var(--border-hairline)]/60 pt-2 transition-opacity lg:opacity-65 lg:group-hover/card:opacity-100 lg:focus-within:opacity-100">
                        <select
                          aria-label={`${task.title} in anderen Abschnitt verschieben`}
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

            {/* Sticky Footer Inline Quick-Add */}
            <form
              onSubmit={(e) => handleQuickAddSubmit(e, stage.id)}
              className="shrink-0 space-y-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5"
            >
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
                placeholder="Zeit (optional, z. B. 14:00)"
                aria-label={`Zeitfenster für ${stage.shortLabel}`}
                className="h-7 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 tabular-nums text-[11px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  data-testid={`board-ankunft-quick-add-${stage.id}`}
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
                  placeholder="+ Aufgabe…"
                  aria-label={`Neue Aufgabe für ${stage.shortLabel}`}
                  className="h-8 min-w-0 flex-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
                />
                <button
                  type="submit"
                  disabled={!draft.title.trim()}
                  aria-label={`Aufgabe zu ${stage.shortLabel} hinzufügen`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[var(--accent-plan)] text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </section>
        )
      })}

      {/* Spalte für neuen Abschnitt */}
      <button
        type="button"
        data-testid="board-add-arrival-stage-btn"
        onClick={onAddStage}
        className="flex min-h-[120px] w-[240px] shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)]/45 px-4 py-6 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--accent-plan)] hover:bg-[var(--accent-plan-tint)]/40 hover:text-[var(--accent-plan)]"
      >
        <Plus className="h-5 w-5" aria-hidden="true" />
        Neuer Abschnitt
      </button>
    </div>
  )
}
