import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { X } from 'lucide-react'
import { CONTAINER_CATEGORIES, CONTAINER_CATEGORY_LABELS } from '../../types.ts'
import type { Container, ContainerCategory } from '../../types.ts'

export interface ContainerPayload {
  name: string
  category: ContainerCategory
  maxWeightKg?: number
  tareWeightKg?: number
  maxVolumeL?: number
  note?: string
}

interface ContainerModalProps {
  open: boolean
  container: Container | null
  onClose: () => void
  onSave: (payload: ContainerPayload, existingId: string | null) => void
}

function parseOptionalPositive(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (trimmed === '') return undefined
  const num = Number(trimmed.replace(',', '.'))
  return Number.isFinite(num) && num > 0 ? num : undefined
}

function parseOptionalNonNegative(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (trimmed === '') return undefined
  const num = Number(trimmed.replace(',', '.'))
  return Number.isFinite(num) && num >= 0 ? num : undefined
}

function ContainerModalForm({
  container,
  onClose,
  onSave,
}: Omit<ContainerModalProps, 'open'>) {
  const [name, setName] = useState(container?.name ?? '')
  const [category, setCategory] = useState<ContainerCategory>(container?.category ?? 'checked')
  const [maxWeight, setMaxWeight] = useState(
    container?.maxWeightKg !== undefined ? String(container.maxWeightKg) : '',
  )
  const [tareWeight, setTareWeight] = useState(
    container?.tareWeightKg !== undefined ? String(container.tareWeightKg) : '',
  )
  const [maxVolume, setMaxVolume] = useState(
    container?.maxVolumeL !== undefined ? String(container.maxVolumeL) : '',
  )
  const [note, setNote] = useState(container?.note ?? '')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const trimmedName = name.trim()

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!trimmedName) return
    const payload: ContainerPayload = {
      name: trimmedName,
      category,
      maxWeightKg: parseOptionalPositive(maxWeight),
      tareWeightKg: parseOptionalNonNegative(tareWeight),
      maxVolumeL: parseOptionalPositive(maxVolume),
    }
    const trimmedNote = note.trim()
    if (trimmedNote !== '') {
      payload.note = trimmedNote
    } else if (container) {
      payload.note = ''
    }
    onSave(payload, container ? container.id : null)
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
        aria-labelledby="container-modal-title"
        className="w-full max-h-[90svh] max-w-md overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="container-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            {container ? 'Koffer bearbeiten' : 'Neuen Koffer anlegen'}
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
              htmlFor="container-name"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Name *
            </label>
            <input
              id="container-name"
              data-testid="container-modal-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="z. B. Aufgabekoffer 3"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="container-category"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Kategorie
              </label>
              <select
                id="container-category"
                data-testid="container-modal-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ContainerCategory)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              >
                {CONTAINER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CONTAINER_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="container-weight"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Max. Gewicht (kg)
              </label>
              <input
                id="container-weight"
                data-testid="container-modal-weight"
                type="number"
                min="1"
                step="0.5"
                value={maxWeight}
                onChange={(e) => setMaxWeight(e.target.value)}
                placeholder="z. B. 23"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="container-tare"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Eigengewicht leer (kg)
              </label>
              <input
                id="container-tare"
                data-testid="container-modal-tare"
                type="number"
                min="0"
                step="0.1"
                value={tareWeight}
                onChange={(e) => setTareWeight(e.target.value)}
                placeholder="z. B. 3.8"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="container-volume"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Max. Volumen (L)
              </label>
              <input
                id="container-volume"
                data-testid="container-modal-volume"
                type="number"
                min="1"
                step="1"
                value={maxVolume}
                onChange={(e) => setMaxVolume(e.target.value)}
                placeholder="z. B. 75"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="container-note"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Notiz (optional)
            </label>
            <textarea
              id="container-note"
              data-testid="container-modal-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Schwerpunkt & Zielgewicht"
              className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              data-testid="container-modal-submit"
              disabled={!trimmedName}
              className="min-h-[44px] rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
            >
              {container ? 'Speichern' : 'Koffer anlegen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ContainerModal(props: ContainerModalProps) {
  if (!props.open) return null
  const formKey = props.container ? `edit-${props.container.id}` : 'new-container'
  return (
    <ContainerModalForm
      key={formKey}
      container={props.container}
      onClose={props.onClose}
      onSave={props.onSave}
    />
  )
}
