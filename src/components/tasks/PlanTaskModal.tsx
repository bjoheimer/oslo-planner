import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { MapPin, Store, Trash2, X } from 'lucide-react'
import type { PlanStage, PlanTask } from '../../types.ts'

export interface PlanTaskPatch {
  title: string
  stage: PlanStage
  timeWindow?: string
  linkedStore?: string
  lat?: number
  lng?: number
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
  defaultTimeWindow?: string
  onClose: () => void
  onSave: (id: string, patch: PlanTaskPatch) => void
  onCreate?: (task: PlanTaskPatch) => void
  onDelete?: (id: string) => void
}

function parseCoordinateInput(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (trimmed === '') return null
  const num = Number(trimmed)
  return Number.isFinite(num) ? num : Number.NaN
}

function PlanTaskModalForm({
  mode,
  task,
  stageOptions,
  existingStores = [],
  defaultStage,
  defaultLinkedStore,
  defaultTitle,
  defaultTimeWindow,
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
  const [timeWindow, setTimeWindow] = useState(task?.timeWindow ?? defaultTimeWindow ?? '')
  const [linkedStore, setLinkedStore] = useState(task?.linkedStore ?? defaultLinkedStore ?? '')
  const [latInput, setLatInput] = useState(task?.lat !== undefined ? String(task.lat) : '')
  const [lngInput, setLngInput] = useState(task?.lng !== undefined ? String(task.lng) : '')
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

  const parsedLat = parseCoordinateInput(latInput)
  const parsedLng = parseCoordinateInput(lngInput)
  const coordsError =
    !isVorabOnly &&
    ((parsedLat === null) !== (parsedLng === null) ||
      (parsedLat !== null && (Number.isNaN(parsedLat) || parsedLat < -90 || parsedLat > 90)) ||
      (parsedLng !== null && (Number.isNaN(parsedLng) || parsedLng < -180 || parsedLng > 180)))

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!effectiveTitle || coordsError) return
    const patch: PlanTaskPatch = {
      title: effectiveTitle,
      stage,
      timeWindow: timeWindow.trim(),
      note: note.trim(),
    }
    if (!isVorabOnly) {
      patch.linkedStore = trimmedStore
      patch.lat = parsedLat !== null && !Number.isNaN(parsedLat) ? parsedLat : undefined
      patch.lng = parsedLng !== null && !Number.isNaN(parsedLng) ? parsedLng : undefined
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

          {!isVorabOnly && (
            <details
              open={task?.lat !== undefined && task?.lng !== undefined}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-3 py-2"
            >
              <summary className="flex cursor-pointer list-none items-center gap-1.5 py-1 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--accent-plan)]" aria-hidden="true" />
                Standort-Koordinaten (optional für Karte & Route)
              </summary>
              <div className="mt-2.5 space-y-2 pb-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="task-edit-lat"
                      className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]"
                    >
                      Breitengrad (Lat)
                    </label>
                    <input
                      id="task-edit-lat"
                      data-testid="task-modal-lat"
                      type="text"
                      inputMode="decimal"
                      value={latInput}
                      onChange={(e) => setLatInput(e.target.value)}
                      placeholder="z. B. 59.9537"
                      className="min-h-[40px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm tabular-nums text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="task-edit-lng"
                      className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]"
                    >
                      Längengrad (Lng)
                    </label>
                    <input
                      id="task-edit-lng"
                      data-testid="task-modal-lng"
                      type="text"
                      inputMode="decimal"
                      value={lngInput}
                      onChange={(e) => setLngInput(e.target.value)}
                      placeholder="z. B. 10.7289"
                      className="min-h-[40px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm tabular-nums text-[var(--ink-primary)]"
                    />
                  </div>
                </div>
                <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                  Optional: erscheint dann automatisch in Route &amp; Karte. Bei verknüpftem Laden
                  werden sonst die Laden-Koordinaten genutzt.
                </p>
                {coordsError && (
                  <p className="text-[11px] font-semibold text-[var(--signal-danger)]">
                    Bitte beide Koordinaten gültig angeben (Lat −90 bis 90, Lng −180 bis 180) oder
                    beide Felder leer lassen.
                  </p>
                )}
              </div>
            </details>
          )}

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
                disabled={!effectiveTitle || coordsError}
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
      : `create-${props.defaultStage ?? ''}-${props.defaultLinkedStore ?? ''}-${props.defaultTitle ?? ''}-${props.defaultTimeWindow ?? ''}`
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
      defaultTimeWindow={props.defaultTimeWindow}
      onClose={props.onClose}
      onSave={props.onSave}
      onCreate={props.onCreate}
      onDelete={props.onDelete}
    />
  )
}
