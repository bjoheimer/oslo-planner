import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Trash2, X } from 'lucide-react'
import { PLAN_STAGE_LABELS } from '../../types.ts'
import type { PlanStage, PlanTask } from '../../types.ts'

export interface PlanTaskPatch {
  title: string
  stage: PlanStage
  timeWindow?: string
  note?: string
}

interface PlanTaskModalProps {
  open: boolean
  task: PlanTask | null
  allowedStages: readonly PlanStage[]
  onClose: () => void
  onSave: (id: string, patch: PlanTaskPatch) => void
  onDelete: (id: string) => void
}

function PlanTaskModalForm({
  task,
  allowedStages,
  onClose,
  onSave,
  onDelete,
}: Omit<PlanTaskModalProps, 'open' | 'task'> & { task: PlanTask }) {
  const [title, setTitle] = useState(task.title)
  const [stage, setStage] = useState<PlanStage>(task.stage)
  const [timeWindow, setTimeWindow] = useState(task.timeWindow ?? '')
  const [note, setNote] = useState(task.note ?? '')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const trimmedTitle = title.trim()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!trimmedTitle) return
    const patch: PlanTaskPatch = {
      title: trimmedTitle,
      stage,
      timeWindow: timeWindow.trim(),
      note: note.trim(),
    }
    onSave(task.id, patch)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="plan-task-modal-title"
        className="w-full max-h-[90svh] max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="plan-task-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            Aufgabe bearbeiten
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="task-edit-title"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Aufgabe *
            </label>
            <input
              id="task-edit-title"
              data-testid="task-modal-title"
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${allowedStages.length > 1 ? 'sm:grid-cols-2' : ''}`}
          >
            {allowedStages.length > 1 && (
              <div>
                <label
                  htmlFor="task-edit-stage"
                  className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Abschnitt
                </label>
                <select
                  id="task-edit-stage"
                  data-testid="task-modal-stage"
                  value={stage}
                  onChange={(e) => setStage(e.target.value as PlanStage)}
                  className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
                >
                  {allowedStages.map((s) => (
                    <option key={s} value={s}>
                      {PLAN_STAGE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="task-edit-time"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Zeitfenster / Frist (optional)
              </label>
              <input
                id="task-edit-time"
                data-testid="task-modal-time"
                type="text"
                value={timeWindow}
                onChange={(e) => setTimeWindow(e.target.value)}
                placeholder="z. B. 10:00–11:15 oder Bis 25.12."
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="task-edit-note"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Notiz (optional)
            </label>
            <textarea
              id="task-edit-note"
              data-testid="task-modal-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Adresse, Dokumente oder Hinweise"
              className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              data-testid="task-modal-delete"
              onClick={() => {
                onDelete(task.id)
                onClose()
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--signal-danger)]/35 px-3 text-sm font-medium text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Löschen
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                data-testid="task-modal-submit"
                disabled={!trimmedTitle}
                className="min-h-[44px] rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
              >
                Speichern
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

export function PlanTaskModal(props: PlanTaskModalProps) {
  if (!props.open || !props.task) return null
  return (
    <PlanTaskModalForm
      key={props.task.id}
      task={props.task}
      allowedStages={props.allowedStages}
      onClose={props.onClose}
      onSave={props.onSave}
      onDelete={props.onDelete}
    />
  )
}
