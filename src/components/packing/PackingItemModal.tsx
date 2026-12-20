import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Trash2, X } from 'lucide-react'
import {
  ITEM_SUB_TYPE_LABELS,
  ITEM_SUB_TYPES,
  PACKING_PURPOSE_LABELS,
  PACKING_PURPOSES,
} from '../../types.ts'
import type { Container, ItemSubType, PackingItem, PackingPurpose } from '../../types.ts'
import {
  formatItemWeightDe,
  formatLitersDe,
  getDefaultItemEstimate,
} from '../../utils/packingEstimates.ts'

export interface PackingItemPayload {
  name: string
  quantity: string
  containerId: string
  purpose: PackingPurpose
  subType: ItemSubType
  estimatedWeightG?: number
  estimatedVolumeL?: number
  note?: string
}

interface PackingItemModalProps {
  open: boolean
  item: PackingItem | null
  defaultContainerId: string
  containers: Container[]
  onClose: () => void
  onSave: (payload: PackingItemPayload, existingId: string | null) => void
  onDelete?: (id: string) => void
}

function parseOptionalNonNegative(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (trimmed === '') return undefined
  const num = Number(trimmed.replace(',', '.'))
  return Number.isFinite(num) && num >= 0 ? num : undefined
}

function PackingItemModalForm({
  item,
  defaultContainerId,
  containers,
  onClose,
  onSave,
  onDelete,
}: Omit<PackingItemModalProps, 'open'>) {
  const initialContainer = item
    ? item.containerId
    : containers.some((c) => c.id === defaultContainerId)
      ? defaultContainerId
      : (containers[0]?.id ?? '')

  const [name, setName] = useState(item?.name ?? '')
  const [quantity, setQuantity] = useState(item?.quantity ?? '1x')
  const [containerId, setContainerId] = useState(initialContainer)
  const [purpose, setPurpose] = useState<PackingPurpose>(item?.purpose ?? 'alltag')
  const [subType, setSubType] = useState<ItemSubType>(item?.subType ?? 'oberteil')
  const [weightG, setWeightG] = useState(
    item?.estimatedWeightG !== undefined ? String(item.estimatedWeightG) : '',
  )
  const [volumeL, setVolumeL] = useState(
    item?.estimatedVolumeL !== undefined ? String(item.estimatedVolumeL) : '',
  )
  const [note, setNote] = useState(item?.note ?? '')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const trimmedName = name.trim()
  const defaultEst = getDefaultItemEstimate(subType, quantity || '1x')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!trimmedName || !containerId) return
    const payload: PackingItemPayload = {
      name: trimmedName,
      quantity: quantity.trim() || '1x',
      containerId,
      purpose,
      subType,
      estimatedWeightG: parseOptionalNonNegative(weightG),
      estimatedVolumeL: parseOptionalNonNegative(volumeL),
    }
    const trimmedNote = note.trim()
    if (trimmedNote !== '') {
      payload.note = trimmedNote
    } else if (item) {
      payload.note = ''
    }
    onSave(payload, item ? item.id : null)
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
        aria-labelledby="packing-item-modal-title"
        className="w-full max-h-[90svh] max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="packing-item-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            {item ? 'Artikel bearbeiten' : 'Neuen Artikel anlegen'}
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_112px]">
            <div>
              <label
                htmlFor="item-name"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Artikelname *
              </label>
              <input
                id="item-name"
                data-testid="item-modal-name"
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z. B. Merino-Longsleeve"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="item-quantity"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Menge
              </label>
              <input
                id="item-quantity"
                data-testid="item-modal-quantity"
                type="text"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="1x"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="item-container"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Koffer / Gepäckstück
            </label>
            <select
              id="item-container"
              data-testid="item-modal-container"
              value={containerId}
              onChange={(e) => setContainerId(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            >
              {containers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="item-purpose"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Zweck
              </label>
              <select
                id="item-purpose"
                data-testid="item-modal-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value as PackingPurpose)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              >
                {PACKING_PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {PACKING_PURPOSE_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="item-subtype"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Typ / Art
              </label>
              <select
                id="item-subtype"
                data-testid="item-modal-subtype"
                value={subType}
                onChange={(e) => setSubType(e.target.value as ItemSubType)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              >
                {ITEM_SUB_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {ITEM_SUB_TYPE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="item-weight"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Gewicht gesamt (g)
              </label>
              <input
                id="item-weight"
                data-testid="item-modal-weight"
                type="number"
                min="0"
                step="10"
                value={weightG}
                onChange={(e) => setWeightG(e.target.value)}
                placeholder={`~${formatItemWeightDe(defaultEst.weightG)}`}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="item-volume"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Volumen gesamt (L)
              </label>
              <input
                id="item-volume"
                data-testid="item-modal-volume"
                type="number"
                min="0"
                step="0.1"
                value={volumeL}
                onChange={(e) => setVolumeL(e.target.value)}
                placeholder={`~${formatLitersDe(defaultEst.volumeL)} L`}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="item-note"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Notiz (optional)
            </label>
            <textarea
              id="item-note"
              data-testid="item-modal-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Auslaufsicher verpacken oder Alternative"
              className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div>
              {item && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(item.id)
                    onClose()
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--signal-danger)]/35 px-3 text-sm font-medium text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Löschen
                </button>
              )}
            </div>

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
                data-testid="item-modal-submit"
                disabled={!trimmedName}
                className="min-h-[44px] rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
              >
                {item ? 'Speichern' : 'Artikel hinzufügen'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

export function PackingItemModal(props: PackingItemModalProps) {
  if (!props.open) return null
  const formKey = props.item ? `edit-${props.item.id}` : `new-${props.defaultContainerId}`
  return (
    <PackingItemModalForm
      key={formKey}
      item={props.item}
      defaultContainerId={props.defaultContainerId}
      containers={props.containers}
      onClose={props.onClose}
      onSave={props.onSave}
      onDelete={props.onDelete}
    />
  )
}
