import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Store, Trash2, X } from 'lucide-react'
import type { PlanStage, PlanTask } from '../../types.ts'

export interface PlanTaskPatch {
  title: string
  stage: PlanStage
  timeWindow?: string
  linkedStore?: string
  note?: string
}

export interface StageOption {
  id: string
  label: string
}

interface PlanTaskModalProps {
  open: boolean
  mode?: 'create' | 'edit'
  task?: PlanTask | null
  stageOptions: StageOption[]
  existingStores?: string[]
  defaultStage?: string
  defaultLinkedStore?: string
  defaultTitle?: string
  onClose: () => void
  onSave: (id: string, patch: PlanTaskPatch) => void
  onCreate?: (task: PlanTaskPatch) => void
  onDelete?: (id: string) => void
}

function PlanTaskModalForm({
  mode,
  task,
  stageOptions,
  existingStores = [],
  defaultStage,
  defaultLinkedStore,
  defaultTitle,
  onClose,
  onSave,
  onCreate,
  onDelete,
}: Omit<PlanTaskModalProps, 'open'> & { mode: 'create' | 'edit' }) {
  const isVorabOnly = stageOptions.length === 1 && stageOptions[0]?.id === 'vorab'
  const [title, setTitle] = useState(task?.title ?? defaultTitle ?? '')
  const [stage, setStage] = useState<PlanStage>(
    task?.stage ?? defaultStage ?? stageOptions[0]?.id ?? 'vorab',
  )
  const [timeWindow, setTimeWindow] = useState(task?.timeWindow ?? '')
  const [linkedStore, setLinkedStore] = useState(task?.linkedStore ?? defaultLinkedStore ?? '')
  const [note, setNote] = useState(task?.note ?? '')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const trimmedTitle = title.trim()
  const trimmedStore = linkedStore.trim()
  const effectiveTitle = trimmedTitle || (trimmedStore ? `Stopp: ${trimmedStore}` : '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!effectiveTitle) return
    const patch: PlanTaskPatch = {
      title: effectiveTitle,
      stage,
      timeWindow: timeWindow.trim(),
      note: note.trim(),
    }
    if (!isVorabOnly) {
      patch.linkedStore = trimmedStore
    }
    if (mode === 'edit' && task) {
      onSave(task.id, patch)
    } else if (onCreate) {
      onCreate(patch)
    }
    onClose()
  }

  const heading =
    mode === 'create'
      ? defaultLinkedStore
        ? 'Einkaufs-Stopp einplanen'
        : 'Schritt / Stopp anlegen'
      : task?.linkedStore
        ? 'Einkaufs-Stopp bearbeiten'
        : 'Aufgabe bearbeiten'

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
            {heading}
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
          {!isVorabOnly && (
            <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--accent-plan-tint)]/45 p-3">
              <label
                htmlFor="task-edit-linked-store"
                className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]"
              >
                <Store className="h-3.5 w-3.5 text-[var(--accent-plan)]" aria-hidden="true" />
                Verknüpfter Laden (für Einkaufs-Stopp, optional)
              </label>
              <input
                id="task-edit-linked-store"
                data-testid="task-modal-linked-store"
                type="text"
                list="task-modal-stores"
                value={linkedStore}
                onChange={(e) => {
                  const val = e.target.value
                  setLinkedStore(val)
                  if (!title.trim() && val.trim()) {
                    setTitle(`Stopp: ${val.trim()}`)
                  }
                }}
                placeholder="z. B. IKEA Furuset (leer = normale Aufgabe)"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              />
              <datalist id="task-modal-stores">
                {existingStores.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <p className="mt-1.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                Tippt man diesen Stopp im Ablauf an, öffnet sich automatisch die Einkaufsliste
                dieses Ladens in der gewählten Etappe.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="task-edit-title"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Titel *
            </label>
            <input
              id="task-edit-title"
              data-testid="task-modal-title"
              type="text"
              required
              autoFocus={!defaultLinkedStore}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={trimmedStore ? `Stopp: ${trimmedStore}` : 'z. B. Schlüsselabholung'}
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div
            className={`grid grid-cols-1 gap-3 ${stageOptions.length > 1 ? 'sm:grid-cols-2' : ''}`}
          >
            {stageOptions.length > 1 && (
              <div>
                <label
                  htmlFor="task-edit-stage"
                  className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                >
                  Etappe
                </label>
                <select
                  id="task-edit-stage"
                  data-testid="task-modal-stage"
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                  className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
                >
                  {stageOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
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
            {mode === 'edit' && task && onDelete ? (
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
            ) : (
              <span />
            )}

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
                disabled={!effectiveTitle}
                className="min-h-[44px] rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
              >
                {mode === 'create' ? 'Anlegen' : 'Speichern'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

export function PlanTaskModal(props: PlanTaskModalProps) {
  if (!props.open) return null
  const mode = props.mode ?? (props.task ? 'edit' : 'create')
  if (mode === 'edit' && !props.task) return null
  const key =
    mode === 'edit'
      ? props.task!.id
      : `create-${props.defaultStage ?? ''}-${props.defaultLinkedStore ?? ''}`
  return (
    <PlanTaskModalForm
      key={key}
      mode={mode}
      task={props.task}
      stageOptions={props.stageOptions}
      existingStores={props.existingStores}
      defaultStage={props.defaultStage}
      defaultLinkedStore={props.defaultLinkedStore}
      defaultTitle={props.defaultTitle}
      onClose={props.onClose}
      onSave={props.onSave}
      onCreate={props.onCreate}
      onDelete={props.onDelete}
    />
  )
}
