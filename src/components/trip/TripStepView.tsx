import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronRight,
  Clock,
  Info,
  MapPin,
  Pencil,
  Plus,
  Store,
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

interface TripStepViewProps {
  stages: TripStage[]
  activeStageId: string
  onSelectStage: (stageId: string) => void
  tasks: PlanTask[]
  shoppingItems: ShoppingItem[]
  stores: StoreLocation[]
  hideCompleted: boolean
  isLocked: boolean
  onToggleTask: (id: string) => void
  onReorderTask: (id: string, direction: 'up' | 'down') => void
  onOpenStop: (task: PlanTask) => void
  onEditTask: (task: PlanTask) => void
  onQuickAddTask: (stageId: string, title: string, timeWindow: string) => void
  onOpenAddTask: (stageId: string, prefill?: { title?: string; timeWindow?: string }) => void
  onOpenAddStop: (stageId: string) => void
}

export function TripStepView({
  stages,
  activeStageId,
  onSelectStage,
  tasks,
  shoppingItems,
  stores,
  hideCompleted,
  isLocked,
  onToggleTask,
  onReorderTask,
  onOpenStop,
  onEditTask,
  onQuickAddTask,
  onOpenAddTask,
  onOpenAddStop,
}: TripStepViewProps) {
  const [quickTime, setQuickTime] = useState('')
  const [quickTitle, setQuickTitle] = useState('')

  const activeStage = stages.find((s) => s.id === activeStageId) ?? stages[0]

  const stageStats = useMemo(() => {
    const map: Record<string, { done: number; total: number }> = {}
    for (const s of stages) map[s.id] = { done: 0, total: 0 }
    for (const task of tasks) {
      if (task.stage === 'vorab') continue
      if (!map[task.stage]) map[task.stage] = { done: 0, total: 0 }
      map[task.stage].total += 1
      if (isTaskEffectivelyDone(task, shoppingItems)) map[task.stage].done += 1
    }
    return map
  }, [stages, tasks, shoppingItems])

  const allStageTasks = useMemo(
    () => (activeStage ? tasks.filter((t) => t.stage === activeStage.id) : []),
    [tasks, activeStage],
  )

  const nextStepId = useMemo(
    () => allStageTasks.find((t) => !isTaskEffectivelyDone(t, shoppingItems))?.id ?? null,
    [allStageTasks, shoppingItems],
  )

  const visibleTasks = useMemo(
    () =>
      hideCompleted
        ? allStageTasks.filter((t) => !isTaskEffectivelyDone(t, shoppingItems))
        : allStageTasks,
    [allStageTasks, hideCompleted, shoppingItems],
  )

  function handleQuickAdd(event: FormEvent) {
    event.preventDefault()
    if (!activeStage) return
    const trimmed = quickTitle.trim()
    if (!trimmed) return
    onQuickAddTask(activeStage.id, trimmed, quickTime.trim())
    setQuickTitle('')
    setQuickTime('')
  }

  if (!activeStage) return null

  return (
    <div data-testid="trip-step-view" className="mx-auto max-w-3xl space-y-3">
      {/* Etappen-Auswahl */}
      <div
        role="tablist"
        aria-label="Etappe wählen"
        className={
          stages.length <= 4
            ? 'grid gap-1.5'
            : '-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 sm:mx-0 sm:px-0'
        }
        style={
          stages.length <= 4
            ? { gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }
            : undefined
        }
      >
        {stages.map((stage) => {
          const stats = stageStats[stage.id] ?? { done: 0, total: 0 }
          const active = stage.id === activeStage.id
          return (
            <button
              key={stage.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`trip-stage-tab-${stage.id}`}
              onClick={() => onSelectStage(stage.id)}
              className={`flex min-h-[48px] flex-col items-center justify-center rounded-lg border px-2 transition-colors ${
                stages.length > 4 ? 'min-w-[86px] shrink-0' : ''
              } ${
                active
                  ? isLocked
                    ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                    : 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <span className="whitespace-nowrap text-xs font-bold leading-tight">
                {stage.shortLabel}
              </span>
              <span className="mt-0.5 tabular-nums text-[11px] leading-tight opacity-85">
                {stats.done}/{stats.total}
              </span>
            </button>
          )
        })}
      </div>

      {/* Etappen-Kontext */}
      <div
        className={`flex items-start gap-2 rounded-lg border border-[var(--border-hairline)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)] ${
          isLocked ? 'bg-[var(--accent-lock-tint)]/55' : 'bg-[var(--accent-plan-tint)]/55'
        }`}
      >
        <Info
          className={`mt-0.5 h-4 w-4 shrink-0 ${
            isLocked ? 'text-[var(--accent-lock)]' : 'text-[var(--accent-plan)]'
          }`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {activeStage.shortLabel}
            {activeStage.dateLabel ? ` · ${activeStage.dateLabel}` : ''} — {activeStage.title}
          </p>
          {activeStage.hint && (
            <p className="mt-0.5 text-[var(--ink-secondary)]">{activeStage.hint}</p>
          )}
        </div>
      </div>

      {/* Quick-Add nur im Planungsmodus */}
      {!isLocked && (
        <form
          onSubmit={handleQuickAdd}
          className="space-y-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[120px_minmax(0,1fr)_auto]">
            <input
              type="text"
              value={quickTime}
              onChange={(e) => setQuickTime(e.target.value)}
              placeholder="Zeit (z. B. 14:00)"
              aria-label="Zeitfenster"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm tabular-nums text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
            />
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={`Neuer Schritt für ${activeStage.shortLabel}…`}
              aria-label="Neuen Schritt hinzufügen"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
            />
            <button
              type="submit"
              disabled={!quickTitle.trim()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-md bg-[var(--accent-plan)] px-3.5 text-sm font-medium text-white hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              Hinzufügen
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid={`step-add-task-details-${activeStage.id}`}
              onClick={() => {
                onOpenAddTask(activeStage.id, {
                  title: quickTitle.trim(),
                  timeWindow: quickTime.trim(),
                })
                setQuickTitle('')
                setQuickTime('')
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[var(--accent-plan)]" aria-hidden="true" />
              Aufgabe mit Ort
            </button>
            <button
              type="button"
              onClick={() => onOpenAddStop(activeStage.id)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[var(--accent-plan)]/35 bg-[var(--accent-plan-tint)]/65 px-2.5 text-xs font-semibold text-[var(--accent-plan)] transition-colors hover:bg-[var(--accent-plan-tint)]"
            >
              <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
              Laden-Stopp
            </button>
          </div>
        </form>
      )}

      {/* Lineare Schritt-für-Schritt-Liste */}
      {visibleTasks.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-10 text-center">
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            {hideCompleted && allStageTasks.length > 0
              ? `Alle Schritte für ${activeStage.shortLabel} erledigt!`
              : `Noch keine Schritte für ${activeStage.shortLabel}.`}
          </p>
        </div>
      ) : (
        <ul
          data-testid="trip-step-list"
          className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
        >
          {visibleTasks.map((task) => {
            const stageTaskIdx = allStageTasks.findIndex((t) => t.id === task.id)
            const isStoreStop = Boolean(task.linkedStore)
            const hasCustomCoords = task.lat !== undefined && task.lng !== undefined
            const linkedItems = getLinkedShoppingItems(task, shoppingItems)
            const linkedDone = linkedItems.filter((i) => i.bought).length
            const effectivelyDone = isTaskEffectivelyDone(task, shoppingItems)
            const isNext = task.id === nextStepId && !effectivelyDone
            const storeMeta = task.linkedStore
              ? findStoreByName(stores, task.linkedStore)
              : undefined
            const day = activeStage.plannedDay ?? 'sa'
            const dayEval = task.linkedStore ? evaluateStoreForDay(storeMeta, day) : null

            return (
              <li
                key={task.id}
                data-testid={`trip-step-${task.id}`}
                className={`flex flex-col transition-colors ${
                  effectivelyDone
                    ? 'bg-[var(--bg-canvas)]/60'
                    : isNext
                      ? isLocked
                        ? 'bg-[var(--accent-lock-tint)]/35'
                        : 'bg-[var(--accent-plan-tint)]/35'
                      : 'bg-[var(--bg-surface)]'
                }`}
              >
                {isStoreStop ? (
                  <button
                    type="button"
                    data-testid={`open-stop-${task.id}`}
                    onClick={() => onOpenStop(task)}
                    className="flex min-h-[68px] w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)]/40 active:bg-[var(--bg-subtle)]"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                        effectivelyDone
                          ? 'bg-[var(--accent-lock)] text-white'
                          : isLocked
                            ? 'bg-[var(--accent-lock-tint)] text-[var(--accent-lock)]'
                            : 'bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                      }`}
                      aria-hidden="true"
                    >
                      {effectivelyDone ? (
                        <Check className="h-5 w-5 stroke-[2.75]" />
                      ) : (
                        <Store className="h-5 w-5" />
                      )}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="mb-1 flex flex-wrap items-center gap-1.5">
                        {isNext && (
                          <span
                            data-testid="next-step-badge"
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase ${
                              isLocked ? 'bg-[var(--accent-lock)]' : 'bg-[var(--accent-plan)]'
                            }`}
                          >
                            Nächster Schritt
                          </span>
                        )}
                        {task.timeWindow && (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-subtle)] px-2 py-0.5 tabular-nums text-xs font-semibold text-[var(--ink-primary)]">
                            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            {task.timeWindow}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 tabular-nums text-xs font-semibold ${
                            effectivelyDone
                              ? 'bg-[var(--accent-lock-tint)] text-[var(--accent-lock)]'
                              : 'bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                          }`}
                        >
                          Einkaufsliste · {linkedDone}/{linkedItems.length} Artikel
                        </span>
                      </span>

                      <span
                        className={`block text-sm leading-snug font-bold ${
                          effectivelyDone
                            ? 'text-[var(--ink-secondary)] line-through'
                            : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {task.title}
                      </span>

                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                        <span>{task.linkedStore}</span>
                        {dayEval?.status === 'closed-day' && (
                          <span className="font-semibold text-[var(--signal-danger)]">
                            · {WEEKDAY_LABELS[day]} geschlossen
                          </span>
                        )}
                        {dayEval?.range && (
                          <span className="tabular-nums">
                            · {WEEKDAY_LABELS[day]} {dayEval.range.open}–{dayEval.range.close}
                          </span>
                        )}
                      </span>
                    </span>

                    <ChevronRight
                      className="h-5 w-5 shrink-0 text-[var(--ink-secondary)]"
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    aria-pressed={effectivelyDone}
                    onClick={() => onToggleTask(task.id)}
                    className="flex min-h-[64px] w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--bg-subtle)]/40 active:bg-[var(--bg-subtle)]"
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                        effectivelyDone
                          ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                          : 'border-[var(--ink-secondary)]/55 bg-[var(--bg-surface)]'
                      }`}
                      aria-hidden="true"
                    >
                      {effectivelyDone && <Check className="h-4 w-4 stroke-[2.75]" />}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="mb-1 flex flex-wrap items-center gap-1.5">
                        {isNext && (
                          <span
                            data-testid="next-step-badge"
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase ${
                              isLocked ? 'bg-[var(--accent-lock)]' : 'bg-[var(--accent-plan)]'
                            }`}
                          >
                            Nächster Schritt
                          </span>
                        )}
                        {task.timeWindow && (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--accent-plan-tint)] px-2 py-0.5 tabular-nums text-xs font-semibold text-[var(--accent-plan)]">
                            <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                            {task.timeWindow}
                          </span>
                        )}
                        {hasCustomCoords && (
                          <span
                            title={`${task.lat!.toFixed(4)}, ${task.lng!.toFixed(4)}`}
                            className="inline-flex items-center gap-0.5 rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]"
                          >
                            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                            Ort
                          </span>
                        )}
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
                      {task.note && (
                        <span className="mt-1 block max-w-[68ch] text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {task.note}
                        </span>
                      )}
                    </span>
                  </button>
                )}

                {!isLocked && (
                  <div className="flex items-center justify-between border-t border-[var(--border-hairline)]/60 bg-[var(--bg-canvas)]/45 px-3 py-1">
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        data-testid={`move-task-up-${task.id}`}
                        disabled={stageTaskIdx <= 0}
                        onClick={() => onReorderTask(task.id, 'up')}
                        aria-label={`${task.title} nach oben`}
                        className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid={`move-task-down-${task.id}`}
                        disabled={stageTaskIdx === -1 || stageTaskIdx >= allStageTasks.length - 1}
                        onClick={() => onReorderTask(task.id, 'down')}
                        aria-label={`${task.title} nach unten`}
                        className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <button
                      type="button"
                      data-testid={`edit-task-${task.id}`}
                      onClick={() => onEditTask(task)}
                      aria-label={`${task.title} bearbeiten`}
                      className="inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Bearbeiten
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
