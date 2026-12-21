import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Trash2, X } from 'lucide-react'
import { UNASSIGNED_SHOPPING_STAGE } from '../../types.ts'
import type { ShoppingItem, ShoppingPhase, TripStage } from '../../types.ts'

export interface ShoppingItemPatch {
  name: string
  phase: ShoppingPhase
  store: string
  note?: string
}

interface ShoppingItemModalProps {
  open: boolean
  item: ShoppingItem | null
  stages: TripStage[]
  existingStores: string[]
  onClose: () => void
  onSave: (id: string, patch: ShoppingItemPatch) => void
  onDelete: (id: string) => void
}

function ShoppingItemModalForm({
  item,
  stages,
  existingStores,
  onClose,
  onSave,
  onDelete,
}: Omit<ShoppingItemModalProps, 'open' | 'item'> & { item: ShoppingItem }) {
  const [name, setName] = useState(item.name)
  const [phase, setPhase] = useState<ShoppingPhase>(item.phase)
  const [store, setStore] = useState(item.store)
  const [note, setNote] = useState(item.note ?? '')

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
    const patch: ShoppingItemPatch = {
      name: trimmedName,
      phase,
      store: store.trim() || 'Supermarkt',
    }
    const trimmedNote = note.trim()
    patch.note = trimmedNote === '' ? '' : trimmedNote
    onSave(item.id, patch)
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
        aria-labelledby="shopping-item-modal-title"
        className="w-full max-h-[90svh] max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="shopping-item-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            Einkaufsartikel bearbeiten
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
              htmlFor="shop-edit-name"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Artikel *
            </label>
            <input
              id="shop-edit-name"
              data-testid="shopping-modal-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="shop-edit-phase"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Etappe
              </label>
              <select
                id="shop-edit-phase"
                data-testid="shopping-modal-phase"
                value={phase}
                onChange={(e) => setPhase(e.target.value as ShoppingPhase)}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              >
                <option value={UNASSIGNED_SHOPPING_STAGE}>Noch nicht eingeplant</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.shortLabel} · {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="shop-edit-store"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Laden / Hub
              </label>
              <input
                id="shop-edit-store"
                data-testid="shopping-modal-store"
                type="text"
                list="shopping-modal-stores"
                value={store}
                onChange={(e) => setStore(e.target.value)}
                placeholder="z. B. IKEA Furuset"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              />
              <datalist id="shopping-modal-stores">
                {existingStores.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label
              htmlFor="shop-edit-note"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Notiz (optional)
            </label>
            <textarea
              id="shop-edit-note"
              data-testid="shopping-modal-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Maß, Marke oder Alternative"
              className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              data-testid="shopping-modal-delete"
              onClick={() => {
                onDelete(item.id)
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
                data-testid="shopping-modal-submit"
                disabled={!trimmedName}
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

export function ShoppingItemModal(props: ShoppingItemModalProps) {
  if (!props.open || !props.item) return null
  return (
    <ShoppingItemModalForm
      key={props.item.id}
      item={props.item}
      stages={props.stages}
      existingStores={props.existingStores}
      onClose={props.onClose}
      onSave={props.onSave}
      onDelete={props.onDelete}
    />
  )
}
