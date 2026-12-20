import { useEffect } from 'react'
import { AlertTriangle } from 'lucide-react'
import { usePlan } from '../state/usePlan.ts'
import { formatTimestampDe } from '../utils/phaseStats.ts'

export function ImportConflictModal() {
  const { state, confirmPendingImport, cancelPendingImport } = usePlan()
  const conflict = state.pendingConflict

  useEffect(() => {
    if (!conflict) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        cancelPendingImport()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [conflict, cancelPendingImport])

  if (!conflict) return null

  const isDirtyConflict = conflict.reason === 'dirty-local-changes'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={cancelPendingImport}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-conflict-title"
        className="pb-safe w-full max-w-md rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xl sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--signal-warn-tint)] text-[var(--signal-warn)]">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="import-conflict-title"
              className="text-base font-semibold text-[var(--ink-primary)]"
            >
              {isDirtyConflict
                ? 'Ungespeicherte Änderungen verwerfen?'
                : 'Lokaler Stand ist neuer'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {isDirtyConflict
                ? `Im Browser liegen ungespeicherte Änderungen. Wenn du "${conflict.incomingFileName}" lädst, werden diese ersetzt.`
                : `Die Datei "${conflict.incomingFileName}" hat einen älteren Zeitstempel als der aktuelle Arbeitsstand.`}
            </p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs">
          <div>
            <dt className="font-medium text-[var(--ink-secondary)]">Aktueller Stand</dt>
            <dd className="mt-0.5 tabular-nums font-semibold text-[var(--ink-primary)]">
              {formatTimestampDe(conflict.localUpdatedAt)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-[var(--ink-secondary)]">Neue Datei</dt>
            <dd className="mt-0.5 tabular-nums font-semibold text-[var(--ink-primary)]">
              {formatTimestampDe(conflict.incomingUpdatedAt)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={cancelPendingImport}
            className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Abbrechen
          </button>
          <button
            type="button"
            onClick={confirmPendingImport}
            className="min-h-[44px] rounded-md bg-[var(--signal-warn)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Datei trotzdem laden
          </button>
        </div>
      </div>
    </div>
  )
}
