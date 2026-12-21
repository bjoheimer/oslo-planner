import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Check,
  Clock,
  Columns3,
  Info,
  ListChecks,
  Pencil,
  Plus,
  Settings2,
} from 'lucide-react'
import { usePlan } from '../../state/usePlan.ts'
import { getSortedArrivalStages } from '../../types.ts'
import type { ArrivalStageConfig, PlanTask } from '../../types.ts'
import {
  DeleteStageModal,
  StageEditModal,
  StageManagerModal,
} from '../shared/StageConfigModals.tsx'
import type { StageConfigEntry, StageConfigPayload } from '../shared/StageConfigModals.tsx'
import { AnkunftBoardView } from './AnkunftBoardView.tsx'
import { PlanTaskModal } from './PlanTaskModal.tsx'
import type { PlanTaskPatch, StageOption } from './PlanTaskModal.tsx'

interface AnkunftViewProps {
  hideCompleted: boolean
}

function toStageEntry(stage: ArrivalStageConfig): StageConfigEntry {
  return {
    id: stage.id,
    shortLabel: stage.shortLabel,
    title: stage.title,
    secondary: stage.dateLabel,
    hint: stage.hint,
    order: stage.order,
  }
}

export function AnkunftView({ hideCompleted }: AnkunftViewProps) {
  const { state, dispatch, showToast } = usePlan()
  const plan = state.plan!
  const isLocked = plan.isPackingLocked

  const stages = useMemo(() => getSortedArrivalStages(plan), [plan])

  const [viewMode, setViewMode] = useState<'board' | 'focus'>('board')
  const [activeStage, setActiveStage] = useState<string>(stages[0]?.id ?? '')
  const [quickTime, setQuickTime] = useState('')
  const [quickTitle, setQuickTitle] = useState('')
  const [editingTask, setEditingTask] = useState<PlanTask | null>(null)

  const [managerOpen, setManagerOpen] = useState(false)
  const [stageModalState, setStageModalState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    entry: StageConfigEntry | null
  }>({ open: false, mode: 'create', entry: null })
  const [deleteStageTarget, setDeleteStageTarget] = useState<StageConfigEntry | null>(null)

  const effectiveActiveStage = stages.some((s) => s.id === activeStage)
    ? activeStage
    : (stages[0]?.id ?? '')
  const currentMeta = stages.find((s) => s.id === effectiveActiveStage) ?? stages[0]

  const stageStats = useMemo(() => {
    const map: Record<string, { done: number; total: number; percent: number }> = {}
    for (const s of stages) {
      map[s.id] = { done: 0, total: 0, percent: 0 }
    }
    for (const task of plan.planTasks) {
      if (task.stage === 'vorab') continue
      if (!map[task.stage]) {
        map[task.stage] = { done: 0, total: 0, percent: 0 }
      }
      map[task.stage].total += 1
      if (task.done) map[task.stage].done += 1
    }
    for (const s of stages) {
      const { done, total } = map[s.id]
      map[s.id].percent = total > 0 ? Math.round((done / total) * 100) : 0
    }
    return map
  }, [stages, plan.planTasks])

  const taskCountsByStage = useMemo(() => {
    const map: Record<string, number> = {}
    for (const s of stages) map[s.id] = 0
    for (const task of plan.planTasks) {
      if (task.stage === 'vorab') continue
      map[task.stage] = (map[task.stage] ?? 0) + 1
    }
    return map
  }, [stages, plan.planTasks])

  const arrivalTasks = useMemo(
    () =>
      plan.planTasks.filter((task) => {
        if (task.stage === 'vorab') return false
        if (hideCompleted && task.done) return false
        return true
      }),
    [plan.planTasks, hideCompleted],
  )

  const stageTasks = useMemo(
    () => plan.planTasks.filter((task) => task.stage === effectiveActiveStage),
    [plan.planTasks, effectiveActiveStage],
  )

  const visibleTasks = useMemo(
    () => (hideCompleted ? stageTasks.filter((task) => !task.done) : stageTasks),
    [stageTasks, hideCompleted],
  )

  const stageOptions = useMemo<StageOption[]>(
    () =>
      stages.map((s) => ({
        id: s.id,
        label: s.dateLabel ? `${s.shortLabel} · ${s.dateLabel} — ${s.title}` : `${s.shortLabel} · ${s.title}`,
      })),
    [stages],
  )

  const stageEntries = useMemo(() => stages.map(toStageEntry), [stages])
  const showBoardOnDesktop = !isLocked && viewMode === 'board'
  const currentStats = stageStats[effectiveActiveStage] ?? { done: 0, total: 0, percent: 0 }

  function handleQuickAdd(event: FormEvent) {
    event.preventDefault()
    const trimmedTitle = quickTitle.trim()
    if (!trimmedTitle) return
    const payload: { stage: string; title: string; timeWindow?: string } = {
      stage: effectiveActiveStage,
      title: trimmedTitle,
    }
    const trimmedTime = quickTime.trim()
    if (trimmedTime !== '') payload.timeWindow = trimmedTime
    dispatch({ type: 'ADD_PLAN_TASK', task: payload })
    setQuickTitle('')
    setQuickTime('')
    showToast(`„${trimmedTitle}“ hinzugefügt.`, 'success')
  }

  function handleBoardQuickAdd(stageId: string, title: string, timeWindow: string) {
    const payload: { stage: string; title: string; timeWindow?: string } = {
      stage: stageId,
      title,
    }
    if (timeWindow !== '') payload.timeWindow = timeWindow
    dispatch({ type: 'ADD_PLAN_TASK', task: payload })
    showToast(`„${title}“ hinzugefügt.`, 'success')
  }

  function handleMoveTask(id: string, targetStageId: string) {
    const task = plan.planTasks.find((t) => t.id === id)
    if (!task || task.stage === targetStageId) return
    const target = stages.find((s) => s.id === targetStageId)
    dispatch({ type: 'MOVE_PLAN_TASK', id, targetStageId })
    if (target) {
      showToast(`„${task.title}“ nach ${target.shortLabel} verschoben.`, 'info')
    }
  }

  function handleSaveTask(id: string, patch: PlanTaskPatch) {
    dispatch({ type: 'UPDATE_PLAN_TASK', id, patch })
    showToast(`„${patch.title}“ aktualisiert.`, 'success')
  }

  function handleDeleteTask(id: string) {
    const index = plan.planTasks.findIndex((t) => t.id === id)
    if (index === -1) return
    const task = plan.planTasks[index]
    dispatch({ type: 'DELETE_PLAN_TASK', id })
    showToast(`„${task.title}“ gelöscht.`, 'info', {
      label: 'Rückgängig',
      onAction: () => dispatch({ type: 'RESTORE_PLAN_TASK', task, index }),
    })
  }

  function handleSubmitStageModal(payload: StageConfigPayload, id?: string) {
    if (stageModalState.mode === 'create' || !id) {
      dispatch({
        type: 'ADD_ARRIVAL_STAGE',
        stage: {
          shortLabel: payload.shortLabel,
          title: payload.title,
          dateLabel: payload.secondary,
          hint: payload.hint,
        },
      })
      showToast(`Abschnitt „${payload.shortLabel} · ${payload.title}“ angelegt.`, 'success')
    } else {
      dispatch({
        type: 'UPDATE_ARRIVAL_STAGE',
        id,
        patch: {
          shortLabel: payload.shortLabel,
          title: payload.title,
          dateLabel: payload.secondary,
          hint: payload.hint,
        },
      })
      showToast(`Abschnitt „${payload.shortLabel} · ${payload.title}“ aktualisiert.`, 'success')
    }
  }

  function handleConfirmDeleteStage(stageId: string, targetStageId?: string) {
    const target = stages.find((s) => s.id === stageId)
    dispatch({ type: 'DELETE_ARRIVAL_STAGE', id: stageId, targetStageId })
    if (effectiveActiveStage === stageId && targetStageId) {
      setActiveStage(targetStageId)
    }
    showToast(
      target ? `Abschnitt „${target.shortLabel}“ gelöscht.` : 'Abschnitt gelöscht.',
      'info',
    )
  }

  function handleReorderStage(id: string, direction: 'up' | 'down') {
    dispatch({ type: 'REORDER_ARRIVAL_STAGE', id, direction })
  }

  const focusViewContent = (
    <div className="lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start lg:gap-6">
      {/* Desktop Split-View: Linke Abschnitts-Navigation */}
      <aside className="hidden lg:sticky lg:top-[88px] lg:flex lg:flex-col lg:gap-4">
        <section
          aria-label="Ankunfts-Abschnitte"
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
        >
          <h3 className="px-2 pb-2 text-xs font-semibold text-[var(--ink-secondary)]">
            Zeitplan-Abschnitte
          </h3>
          <div className="space-y-1">
            {stages.map((meta) => {
              const stats = stageStats[meta.id] ?? { done: 0, total: 0, percent: 0 }
              const active = meta.id === effectiveActiveStage
              return (
                <button
                  key={meta.id}
                  type="button"
                  data-testid={`desktop-stage-${meta.id}`}
                  aria-pressed={active}
                  onClick={() => setActiveStage(meta.id)}
                  className={`flex w-full flex-col rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--accent-plan)]/35 bg-[var(--accent-plan-tint)]'
                      : 'border-transparent hover:bg-[var(--bg-canvas)]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                      {meta.shortLabel}
                      {meta.dateLabel ? ` · ${meta.dateLabel}` : ''}
                    </span>
                    <span className="shrink-0 tabular-nums text-xs font-medium text-[var(--ink-secondary)]">
                      {stats.done}/{stats.total}
                    </span>
                  </div>
                  <span className="mt-0.5 text-xs text-[var(--ink-secondary)]">{meta.title}</span>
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

        {currentMeta?.hint && (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 p-3.5 text-xs leading-relaxed text-[var(--ink-primary)]">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
              aria-hidden="true"
            />
            <p>{currentMeta.hint}</p>
          </div>
        )}
      </aside>

      {/* Rechte Arbeitsfläche (und Mobile Fokus-Ansicht) */}
      <div className="min-w-0 space-y-3">
        {/* Mobile: Abschnitts-Stepper */}
        <div
          role="tablist"
          aria-label="Ankunfts-Abschnitt wählen"
          className={
            stages.length <= 3
              ? 'grid gap-1.5 lg:hidden'
              : '-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 lg:hidden'
          }
          style={
            stages.length <= 3
              ? { gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` }
              : undefined
          }
        >
          {stages.map((meta) => {
            const stats = stageStats[meta.id] ?? { done: 0, total: 0, percent: 0 }
            const active = meta.id === effectiveActiveStage
            return (
              <button
                key={meta.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mobile-stage-${meta.id}`}
                onClick={() => setActiveStage(meta.id)}
                className={`flex min-h-[52px] flex-col items-center justify-center rounded-lg border px-2 transition-colors ${
                  stages.length > 3 ? 'shrink-0 min-w-[84px]' : ''
                } ${
                  active
                    ? 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                }`}
              >
                <span className="whitespace-nowrap text-xs font-bold leading-tight">
                  {meta.shortLabel}
                </span>
                <span className="mt-0.5 tabular-nums text-[11px] leading-tight opacity-85">
                  {stats.done}/{stats.total}
                </span>
              </button>
            )
          })}
        </div>

        {/* Mobile: Abschnitts-Hinweis */}
        {currentMeta && (
          <div className="flex items-start gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)] lg:hidden">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {currentMeta.shortLabel}
                {currentMeta.dateLabel ? ` · ${currentMeta.dateLabel}` : ''} — {currentMeta.title}
              </p>
              {currentMeta.hint && (
                <p className="mt-0.5 text-[var(--ink-secondary)]">{currentMeta.hint}</p>
              )}
            </div>
          </div>
        )}

        {/* Abschnitts-Kopf + Quick-Add */}
        <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                {currentMeta?.shortLabel}
                {currentMeta?.dateLabel ? ` (${currentMeta.dateLabel})` : ''} · {currentMeta?.title}
              </h3>
              <span className="tabular-nums text-xs font-semibold text-[var(--ink-secondary)]">
                {currentStats.done} / {currentStats.total} erledigt
              </span>
            </div>

            {!isLocked && (
              <button
                type="button"
                onClick={() => setManagerOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:hidden"
              >
                <Settings2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                Abschnitte
              </button>
            )}
          </div>

          <form
            onSubmit={handleQuickAdd}
            className="grid grid-cols-1 gap-2 border-t border-[var(--border-hairline)] pt-3 sm:grid-cols-[150px_minmax(0,1fr)_auto]"
          >
            <input
              type="text"
              data-testid="ankunft-quick-add-time"
              value={quickTime}
              onChange={(e) => setQuickTime(e.target.value)}
              placeholder="Zeit (z. B. 14:00)"
              aria-label="Zeitfenster"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm tabular-nums text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
            />
            <input
              type="text"
              data-testid="ankunft-quick-add-title"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={`Neue Aufgabe für ${currentMeta?.shortLabel ?? 'Abschnitt'}…`}
              aria-label="Neue Aufgabe hinzufügen"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
            />
            <button
              type="submit"
              data-testid="ankunft-quick-add-submit"
              disabled={!quickTitle.trim()}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              Hinzufügen
            </button>
          </form>
        </section>

        {/* Aufgabenliste */}
        {visibleTasks.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-10 text-center">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              {hideCompleted && stageTasks.length > 0
                ? `Alle Aufgaben für ${currentMeta?.shortLabel ?? 'diesen Abschnitt'} sind erledigt!`
                : `Noch keine Aufgaben für ${currentMeta?.shortLabel ?? 'diesen Abschnitt'}.`}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            {visibleTasks.map((task) => (
              <li
                key={task.id}
                data-testid={`plan-task-${task.id}`}
                className={`flex items-stretch transition-colors ${
                  task.done ? 'bg-[var(--bg-canvas)]/60' : 'bg-[var(--bg-surface)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'TOGGLE_PLAN_TASK', id: task.id })}
                  aria-pressed={task.done}
                  className="flex min-h-[60px] min-w-0 flex-1 items-start gap-3 px-4 py-3.5 text-left transition-colors active:bg-[var(--bg-subtle)]"
                >
                  <span
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                      task.done
                        ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                        : 'border-[var(--ink-secondary)]/55 bg-[var(--bg-surface)]'
                    }`}
                    aria-hidden="true"
                  >
                    {task.done && <Check className="h-4 w-4 stroke-[2.75]" />}
                  </span>

                  <span className="min-w-0 flex-1">
                    {task.timeWindow && (
                      <span className="mb-1 inline-flex items-center gap-1 rounded bg-[var(--accent-plan-tint)] px-2 py-0.5 tabular-nums text-xs font-semibold text-[var(--accent-plan)]">
                        <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                        {task.timeWindow}
                      </span>
                    )}
                    <span
                      className={`block text-sm leading-snug font-semibold ${
                        task.done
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

                <button
                  type="button"
                  data-testid={`edit-task-${task.id}`}
                  onClick={() => setEditingTask(task)}
                  aria-label={`${task.title} bearbeiten`}
                  className="mr-2 flex h-11 w-11 shrink-0 self-center items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      {/* Desktop Toolbar (nur im Planungsmodus) */}
      {!isLocked && (
        <div className="hidden flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 lg:flex">
          <div
            role="group"
            aria-label="Ansicht wechseln"
            className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5"
          >
            <button
              type="button"
              data-testid="ankunft-view-board"
              aria-pressed={viewMode === 'board'}
              onClick={() => setViewMode('board')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                viewMode === 'board'
                  ? 'bg-[var(--accent-plan)] text-white'
                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Columns3 className="h-3.5 w-3.5" aria-hidden="true" />
              Board
            </button>
            <button
              type="button"
              data-testid="ankunft-view-focus"
              aria-pressed={viewMode === 'focus'}
              onClick={() => setViewMode('focus')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors ${
                viewMode === 'focus'
                  ? 'bg-[var(--accent-plan)] text-white'
                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              Fokus
            </button>
          </div>

          <button
            type="button"
            data-testid="manage-arrival-stages-btn"
            onClick={() => setManagerOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            Abschnitte verwalten
          </button>
        </div>
      )}

      {/* Desktop Board-Ansicht (nur entsperrt + Desktop) */}
      {showBoardOnDesktop && (
        <div className="hidden lg:block">
          <AnkunftBoardView
            stages={stages}
            tasks={arrivalTasks}
            allTasksByStage={stageStats}
            hideCompleted={hideCompleted}
            onToggleTask={(id) => dispatch({ type: 'TOGGLE_PLAN_TASK', id })}
            onMoveTask={handleMoveTask}
            onEditTask={(task) => setEditingTask(task)}
            onDeleteTask={handleDeleteTask}
            onQuickAddTask={handleBoardQuickAdd}
            onEditStage={(stage) =>
              setStageModalState({ open: true, mode: 'edit', entry: toStageEntry(stage) })
            }
            onDeleteStage={(stage) => setDeleteStageTarget(toStageEntry(stage))}
            onReorderStage={handleReorderStage}
            onAddStage={() => setStageModalState({ open: true, mode: 'create', entry: null })}
          />
        </div>
      )}

      {/* Fokus-Ansicht */}
      <div className={showBoardOnDesktop ? 'lg:hidden' : 'block'}>{focusViewContent}</div>

      <PlanTaskModal
        open={editingTask !== null}
        task={editingTask}
        stageOptions={stageOptions}
        onClose={() => setEditingTask(null)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      {!isLocked && (
        <>
          <StageManagerModal
            open={managerOpen}
            title="Ankunfts-Abschnitte verwalten"
            entityLabel="Abschnitt"
            stages={stageEntries}
            itemCounts={taskCountsByStage}
            onClose={() => setManagerOpen(false)}
            onAdd={() => setStageModalState({ open: true, mode: 'create', entry: null })}
            onEdit={(entry) => setStageModalState({ open: true, mode: 'edit', entry })}
            onDelete={(entry) => setDeleteStageTarget(entry)}
            onReorder={handleReorderStage}
          />

          <StageEditModal
            open={stageModalState.open}
            mode={stageModalState.mode}
            initial={stageModalState.entry}
            entityLabel="Abschnitt"
            shortLabelPlaceholder="z. B. Woche 2"
            titlePlaceholder="z. B. Alltag & Orientierung"
            secondaryLabel="Datum / Zeitraum"
            secondaryPlaceholder="z. B. 11.–17.01."
            hintPlaceholder="Kurzer Hinweis für diesen Zeitplan-Abschnitt"
            onClose={() => setStageModalState((prev) => ({ ...prev, open: false }))}
            onSubmit={handleSubmitStageModal}
          />

          <DeleteStageModal
            open={deleteStageTarget !== null}
            stage={deleteStageTarget}
            allStages={stageEntries}
            itemCount={deleteStageTarget ? (taskCountsByStage[deleteStageTarget.id] ?? 0) : 0}
            entityLabel="Abschnitt"
            itemLabelSingular="Aufgabe"
            itemLabelPlural="Aufgaben"
            onClose={() => setDeleteStageTarget(null)}
            onConfirm={handleConfirmDeleteStage}
          />
        </>
      )}
    </div>
  )
}
