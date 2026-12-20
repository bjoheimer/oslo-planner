import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import type { Container } from '../../types.ts'

interface DeleteContainerModalProps {
  container: Container | null
  itemCount: number
  otherContainers: Container[]
  onCancel: () => void
  onConfirm: (targetContainerId?: string) => void
}

function DeleteContainerDialog({
  container,
  itemCount,
  otherContainers,
  onCancel,
  onConfirm,
}: Omit<DeleteContainerModalProps, 'container'> & { container: Container }) {
  const [targetContainerId, setTargetContainerId] = useState(otherContainers[0]?.id ?? '')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onCancel])

  const needsMove = itemCount > 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-container-title"
        className="w-full max-w-md rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--signal-danger-tint)] text-[var(--signal-danger)]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="delete-container-title"
              className="text-base font-semibold text-[var(--ink-primary)]"
            >
              „{container.name}“ löschen?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {needsMove
                ? `Dieser Koffer enthält noch ${itemCount} Artikel. Wähle aus, wohin ${itemCount === 1 ? 'dieser verschoben werden soll' : 'diese verschoben werden sollen'}.`
                : 'Dieser Koffer ist leer und kann direkt entfernt werden.'}
            </p>
          </div>
        </div>

        {needsMove && (
          <div className="mt-4">
            <label
              htmlFor="delete-container-target"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Zielkoffer für die Artikel
            </label>
            <select
              id="delete-container-target"
              data-testid="delete-container-target"
              value={targetContainerId}
              onChange={(e) => setTargetContainerId(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            >
              {otherContainers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Abbrechen
          </button>
          <button
            type="button"
            data-testid="confirm-delete-container"
            disabled={needsMove && !targetContainerId}
            onClick={() => onConfirm(needsMove ? targetContainerId : undefined)}
            className="min-h-[44px] rounded-md bg-[var(--signal-danger)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {needsMove ? 'Artikel verschieben & löschen' : 'Koffer löschen'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function DeleteContainerModal(props: DeleteContainerModalProps) {
  if (!props.container) return null
  return (
    <DeleteContainerDialog
      key={props.container.id}
      container={props.container}
      itemCount={props.itemCount}
      otherContainers={props.otherContainers}
      onCancel={props.onCancel}
      onConfirm={props.onConfirm}
    />
  )
}
