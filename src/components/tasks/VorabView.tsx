import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarClock, Check, Info, Pencil, Plus } from 'lucide-react'
import { usePlan } from '../../state/usePlan.ts'
import type { PlanTask } from '../../types.ts'
import { PlanTaskModal } from './PlanTaskModal.tsx'
import type { PlanTaskPatch } from './PlanTaskModal.tsx'

const VORAB_STAGE_OPTIONS = [{ id: 'vorab', label: 'Vorab' }]

interface VorabViewProps {
  hideCompleted: boolean
}

export function VorabView({ hideCompleted }: VorabViewProps) {
  const { state, dispatch, showToast } = usePlan()
  const plan = state.plan!

  const [quickTitle, setQuickTitle] = useState('')
  const [quickTime, setQuickTime] = useState('')
  const [editingTask, setEditingTask] = useState<PlanTask | null>(null)

  const allVorabTasks = useMemo(
    () => plan.planTasks.filter((task) => task.stage === 'vorab'),
    [plan.planTasks],
  )

  const visibleTasks = useMemo(
    () => (hideCompleted ? allVorabTasks.filter((task) => !task.done) : allVorabTasks),
    [allVorabTasks, hideCompleted],
  )

  function handleQuickAdd(event: FormEvent) {
    event.preventDefault()
    const trimmedTitle = quickTitle.trim()
    if (!trimmedTitle) return
    const payload: { stage: 'vorab'; title: string; timeWindow?: string } = {
      stage: 'vorab',
      title: trimmedTitle,
    }
    const trimmedTime = quickTime.trim()
    if (trimmedTime !== '') payload.timeWindow = trimmedTime
    dispatch({ type: 'ADD_PLAN_TASK', task: payload })
    setQuickTitle('')
    setQuickTime('')
    showToast(`„${trimmedTitle}“ hinzugefügt.`, 'success')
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

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 px-4 py-3 text-xs leading-relaxed text-[var(--ink-primary)]">
        <Info
          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
          aria-hidden="true"
        />
        <p>
          Wichtige Fristen, Apps und Vorbereitung vor der Abreise bis 31.12.2026. Do 31.12.
          (Silvester) schließen Läden früh; Fr 01.01. (Neujahr) ist alles geschlossen.
        </p>
      </div>

      {/* Quick-Add */}
      <form
        onSubmit={handleQuickAdd}
        className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:grid-cols-[150px_minmax(0,1fr)_auto]"
      >
        <input
          type="text"
          data-testid="vorab-quick-add-time"
          value={quickTime}
          onChange={(e) => setQuickTime(e.target.value)}
          placeholder="Frist (optional)"
          aria-label="Frist oder Termin"
          className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm tabular-nums text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
        />
        <input
          type="text"
          data-testid="vorab-quick-add-title"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder="Neue Vorab-Aufgabe…"
          aria-label="Neue Vorab-Aufgabe"
          className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
        />
        <button
          type="submit"
          data-testid="vorab-quick-add-submit"
          disabled={!quickTitle.trim()}
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          Hinzufügen
        </button>
      </form>

      {/* Checkliste */}
      {visibleTasks.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-10 text-center">
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            {hideCompleted && allVorabTasks.length > 0
              ? 'Alle Vorab-Aufgaben sind erledigt!'
              : 'Noch keine Vorab-Aufgaben angelegt.'}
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
                      <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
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

      <PlanTaskModal
        open={editingTask !== null}
        task={editingTask}
        stageOptions={VORAB_STAGE_OPTIONS}
        onClose={() => setEditingTask(null)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />
    </div>
  )
}
