import { useEffect } from 'react'
import { LockOpen } from 'lucide-react'

interface UnlockConfirmModalProps {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function UnlockConfirmModal({ open, onCancel, onConfirm }: UnlockConfirmModalProps) {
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
        aria-labelledby="unlock-modal-title"
        className="pb-safe w-full max-w-md rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 shadow-xl sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]">
            <LockOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="unlock-modal-title"
              className="text-base font-semibold text-[var(--ink-primary)]"
            >
              Packplan zum Bearbeiten entsperren?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              Im Planungsmodus werden Koffer- und Artikel-Bearbeitungen wieder eingeblendet. Bereits
              abgehakte Einträge bleiben erhalten.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Fixiert lassen
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
          >
            Zum Bearbeiten entsperren
          </button>
        </div>
      </div>
    </div>
  )
}
