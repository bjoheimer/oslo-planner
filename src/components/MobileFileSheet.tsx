import { useEffect } from 'react'
import { Lock, LockOpen, X } from 'lucide-react'
import { usePlan } from '../state/usePlan.ts'
import { FileStatusPanel } from './FileStatusPanel.tsx'
import type { LegalTab } from './LegalModal.tsx'

interface MobileFileSheetProps {
  open: boolean
  onClose: () => void
  onTriggerFileInput: () => void
  onRequestReload: () => void
  onToggleLock: () => void
  onOpenLegal: (tab: LegalTab) => void
}

export function MobileFileSheet({
  open,
  onClose,
  onTriggerFileInput,
  onRequestReload,
  onToggleLock,
  onOpenLegal,
}: MobileFileSheetProps) {
  const { state } = usePlan()
  const isLocked = state.plan?.isPackingLocked ?? false

  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-[#14212b]/45 lg:hidden"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mobile-sheet-title"
        className="w-full max-h-[88svh] overflow-y-auto rounded-t-2xl border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border-hairline)]" aria-hidden="true" />

        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2
              id="mobile-sheet-title"
              className="text-base font-semibold text-[var(--ink-primary)]"
            >
              Datei &amp; Modus
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              {state.plan?.planTitle ?? 'Oslo Semester Planner'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <FileStatusPanel
          compact
          onTriggerFileInput={onTriggerFileInput}
          onRequestReload={onRequestReload}
          onActionComplete={onClose}
        />

        <div className="mt-4 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--ink-secondary)]">Packlisten-Modus</span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                isLocked
                  ? 'bg-[var(--accent-lock-tint)] text-[var(--accent-lock)]'
                  : 'bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
              }`}
            >
              {isLocked ? (
                <>
                  <Lock className="h-3 w-3" aria-hidden="true" /> Fixiert
                </>
              ) : (
                <>
                  <LockOpen className="h-3 w-3" aria-hidden="true" /> Planungsmodus
                </>
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose()
              onToggleLock()
            }}
            className={`flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors ${
              isLocked
                ? 'border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                : 'bg-[var(--accent-lock)] text-white hover:bg-[var(--accent-lock-hover)]'
            }`}
          >
            {isLocked ? (
              <>
                <LockOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                Zum Bearbeiten entsperren
              </>
            ) : (
              <>
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                Packplan fixieren
              </>
            )}
          </button>
        </div>

        <div className="mt-4 flex items-center justify-center gap-4 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--ink-secondary)]">
          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenLegal('impressum')
            }}
            className="min-h-[36px] px-1 font-medium hover:text-[var(--ink-primary)]"
          >
            Impressum
          </button>
          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenLegal('privacy')
            }}
            className="min-h-[36px] px-1 font-medium hover:text-[var(--ink-primary)]"
          >
            Datenschutz
          </button>
          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenLegal('licenses')
            }}
            className="min-h-[36px] px-1 font-medium hover:text-[var(--ink-primary)]"
          >
            Lizenzen
          </button>
        </div>
      </div>
    </div>
  )
}
