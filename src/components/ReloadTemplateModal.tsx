import { useEffect } from 'react'
import { RotateCcw } from 'lucide-react'

interface ReloadTemplateModalProps {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function ReloadTemplateModal({ open, onCancel, onConfirm }: ReloadTemplateModalProps) {
  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reload-modal-title"
        className="pb-safe w-full max-w-md rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xl sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--signal-warn-tint)] text-[var(--signal-warn)]">
            <RotateCcw className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="reload-modal-title"
              className="text-base font-semibold text-[var(--ink-primary)]"
            >
              Standardvorlage neu laden?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Ungespeicherte Änderungen werden verworfen und durch die ursprüngliche Oslo-Vorlage
              (default-plan.json) ersetzt.
            </p>
          </div>
        </div>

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
            onClick={onConfirm}
            className="min-h-[44px] rounded-md bg-[var(--signal-danger)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Vorlage laden
          </button>
        </div>
      </div>
    </div>
  )
}
