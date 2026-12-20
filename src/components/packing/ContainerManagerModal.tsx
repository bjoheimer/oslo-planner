import { useEffect } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react'
import { CONTAINER_CATEGORY_LABELS } from '../../types.ts'
import type { Container } from '../../types.ts'

interface ContainerManagerModalProps {
  open: boolean
  containers: Container[]
  itemCountByContainer: Record<string, number>
  onClose: () => void
  onAddContainer: () => void
  onEditContainer: (container: Container) => void
  onDeleteContainer: (container: Container) => void
  onReorderContainer: (id: string, direction: 'up' | 'down') => void
}

export function ContainerManagerModal({
  open,
  containers,
  itemCountByContainer,
  onClose,
  onAddContainer,
  onEditContainer,
  onDeleteContainer,
  onReorderContainer,
}: ContainerManagerModalProps) {
  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  const canDelete = containers.length > 1

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="container-manager-title"
        className="flex max-h-[88svh] w-full max-w-xl flex-col rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pb-[env(safe-area-inset-bottom)] shadow-xl sm:rounded-xl sm:pb-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline)] px-5 py-4">
          <div>
            <h2
              id="container-manager-title"
              className="text-base font-semibold text-[var(--ink-primary)]"
            >
              Koffer &amp; Gepäckstücke verwalten
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Reihenfolge festlegen, bearbeiten oder neue Gepäckstücke hinzufügen.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <ul className="flex-1 divide-y divide-[var(--border-hairline)] overflow-y-auto px-5 py-2">
          {containers.map((container, index) => {
            const count = itemCountByContainer[container.id] ?? 0
            return (
              <li
                key={container.id}
                data-testid={`manage-container-${container.id}`}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                      {container.name}
                    </span>
                    <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                      {CONTAINER_CATEGORY_LABELS[container.category]}
                    </span>
                  </div>
                  <p className="mt-0.5 tabular-nums text-xs text-[var(--ink-secondary)]">
                    {count} {count === 1 ? 'Artikel' : 'Artikel'}
                    {container.maxWeightKg !== undefined ? ` · max. ${container.maxWeightKg} kg` : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onReorderContainer(container.id, 'up')}
                    aria-label={`${container.name} nach oben`}
                    className="flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-35"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === containers.length - 1}
                    onClick={() => onReorderContainer(container.id, 'down')}
                    aria-label={`${container.name} nach unten`}
                    className="flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-35"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid={`edit-container-btn-${container.id}`}
                    onClick={() => onEditContainer(container)}
                    aria-label={`${container.name} bearbeiten`}
                    className="flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={!canDelete}
                    data-testid={`delete-container-btn-${container.id}`}
                    onClick={() => onDeleteContainer(container)}
                    aria-label={`${container.name} löschen`}
                    className="flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)] disabled:opacity-35"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 px-5 py-3.5 sm:rounded-b-xl">
          <button
            type="button"
            data-testid="add-container-btn"
            onClick={onAddContainer}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Neuer Koffer
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Fertig
          </button>
        </div>
      </div>
    </div>
  )
}
