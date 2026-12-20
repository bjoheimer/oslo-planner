import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Clock, Info, Pencil, Plus } from 'lucide-react'
import { usePlan } from '../../state/usePlan.ts'
import type { PlanTask } from '../../types.ts'
import { PlanTaskModal } from './PlanTaskModal.tsx'
import type { PlanTaskPatch } from './PlanTaskModal.tsx'

const ARRIVAL_STAGES = ['tag-1-einzug', 'tag-2-sonntag', 'woche-1'] as const
type ArrivalStage = (typeof ARRIVAL_STAGES)[number]

interface StageMeta {
  id: ArrivalStage
  shortLabel: string
  dateLabel: string
  title: string
  hint: string
}

const STAGE_META: StageMeta[] = [
  {
    id: 'tag-1-einzug',
    shortLabel: 'Tag 1',
    dateLabel: 'Sa, 02.01.',
    title: 'Einzug & Shopping',
    hint: 'Letzter regulärer Einkaufstag vor dem geschlossenen Sonntag – gültigen Ausweis/Reisepass zur SiO-Schlüsselabholung mitnehmen.',
  },
  {
    id: 'tag-2-sonntag',
    shortLabel: 'Tag 2',
    dateLabel: 'So, 03.01.',
    title: 'Ankommen & Online-Orga',
    hint: 'Fast alle regulären Geschäfte sind geschlossen (nur kleine Søndagsåpent-Supermärkte wie Joker/Bunnpris offen).',
  },
  {
    id: 'woche-1',
    shortLabel: 'Woche 1',
    dateLabel: '04.–10.01.',
    title: 'Uni, UDI & Alltag',
    hint: 'Für den UDI-Termin: Ausweis/Reisepass, Zulassungsbescheid, Mietvertrag, EHIC/Auslands-KV & Grant Agreement bereithalten.',
  },
]

interface AnkunftViewProps {
  hideCompleted: boolean
}

export function AnkunftView({ hideCompleted }: AnkunftViewProps) {
  const { state, dispatch, showToast } = usePlan()
  const plan = state.plan!

  const [activeStage, setActiveStage] = useState<ArrivalStage>('tag-1-einzug')
  const [quickTime, setQuickTime] = useState('')
  const [quickTitle, setQuickTitle] = useState('')
  const [editingTask, setEditingTask] = useState<PlanTask | null>(null)

  const currentMeta = STAGE_META.find((m) => m.id === activeStage) ?? STAGE_META[0]

  const stageStats = useMemo(() => {
    const map: Record<ArrivalStage, { done: number; total: number; percent: number }> = {
      'tag-1-einzug': { done: 0, total: 0, percent: 0 },
      'tag-2-sonntag': { done: 0, total: 0, percent: 0 },
      'woche-1': { done: 0, total: 0, percent: 0 },
    }
    for (const task of plan.planTasks) {
      if (task.stage === 'vorab') continue
      map[task.stage].total += 1
      if (task.done) map[task.stage].done += 1
    }
    for (const s of ARRIVAL_STAGES) {
      const { done, total } = map[s]
      map[s].percent = total > 0 ? Math.round((done / total) * 100) : 0
    }
    return map
  }, [plan.planTasks])

  const stageTasks = useMemo(
    () => plan.planTasks.filter((task) => task.stage === activeStage),
    [plan.planTasks, activeStage],
  )

  const visibleTasks = useMemo(
    () => (hideCompleted ? stageTasks.filter((task) => !task.done) : stageTasks),
    [stageTasks, hideCompleted],
  )

  function handleQuickAdd(event: FormEvent) {
    event.preventDefault()
    const trimmedTitle = quickTitle.trim()
    if (!trimmedTitle) return
    const payload: { stage: ArrivalStage; title: string; timeWindow?: string } = {
      stage: activeStage,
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

  const currentStats = stageStats[activeStage]

  return (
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
            {STAGE_META.map((meta) => {
              const stats = stageStats[meta.id]
              const active = meta.id === activeStage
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
                    <span className="text-sm font-semibold text-[var(--ink-primary)]">
                      {meta.shortLabel} · {meta.dateLabel}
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

        <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 p-3.5 text-xs leading-relaxed text-[var(--ink-primary)]">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
            aria-hidden="true"
          />
          <p>{currentMeta.hint}</p>
        </div>
      </aside>

      {/* Rechte Arbeitsfläche (und Mobile Fokus-Ansicht) */}
      <div className="min-w-0 space-y-3">
        {/* Mobile: 3-Tab-Abschnitts-Stepper */}
        <div
          role="tablist"
          aria-label="Ankunfts-Abschnitt wählen"
          className="grid grid-cols-3 gap-1.5 lg:hidden"
        >
          {STAGE_META.map((meta) => {
            const stats = stageStats[meta.id]
            const active = meta.id === activeStage
            return (
              <button
                key={meta.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`mobile-stage-${meta.id}`}
                onClick={() => setActiveStage(meta.id)}
                className={`flex min-h-[52px] flex-col items-center justify-center rounded-lg border px-1.5 transition-colors ${
                  active
                    ? 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]'
                }`}
              >
                <span className="text-xs font-bold leading-tight">{meta.shortLabel}</span>
                <span className="mt-0.5 tabular-nums text-[11px] leading-tight opacity-85">
                  {stats.done}/{stats.total}
                </span>
              </button>
            )
          })}
        </div>

        {/* Mobile: Abschnitts-Hinweis */}
        <div className="flex items-start gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/55 px-3 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)] lg:hidden">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-plan)]"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              {currentMeta.shortLabel} · {currentMeta.dateLabel} — {currentMeta.title}
            </p>
            <p className="mt-0.5 text-[var(--ink-secondary)]">{currentMeta.hint}</p>
          </div>
        </div>

        {/* Abschnitts-Kopf + Quick-Add */}
        <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
          <div className="flex items-baseline justify-between gap-2 pb-3">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              {currentMeta.shortLabel} ({currentMeta.dateLabel}) · {currentMeta.title}
            </h3>
            <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--ink-secondary)]">
              {currentStats.done} / {currentStats.total} erledigt
            </span>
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
              placeholder={`Neue Aufgabe für ${currentMeta.shortLabel}…`}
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
                ? `Alle Aufgaben für ${currentMeta.shortLabel} sind erledigt!`
                : `Noch keine Aufgaben für ${currentMeta.shortLabel}.`}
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

      <PlanTaskModal
        open={editingTask !== null}
        task={editingTask}
        allowedStages={ARRIVAL_STAGES}
        onClose={() => setEditingTask(null)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />
    </div>
  )
}
