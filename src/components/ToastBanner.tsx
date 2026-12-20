import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { usePlan } from '../state/usePlan.ts'
import type { ToastTone } from '../state/planReducer.ts'

const TONE_STYLES: Record<ToastTone, string> = {
  info: 'border-[var(--border-hairline)] bg-[var(--ink-primary)] text-white',
  success: 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white',
  warning: 'border-[var(--signal-warn)] bg-[var(--signal-warn)] text-white',
  error: 'border-[var(--signal-danger)] bg-[var(--signal-danger)] text-white',
}

function ToneIcon({ tone }: { tone: ToastTone }) {
  switch (tone) {
    case 'success':
      return <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
    case 'warning':
      return <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
    case 'error':
      return <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
    case 'info':
      return <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
  }
}

export function ToastBanner() {
  const { state, dismissToast } = usePlan()
  const toast = state.toast

  if (!toast) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex justify-center lg:inset-x-auto lg:right-5 lg:bottom-5 lg:justify-end"
    >
      <div
        className={`pointer-events-auto flex max-w-md items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-medium shadow-lg ${TONE_STYLES[toast.tone]}`}
      >
        <ToneIcon tone={toast.tone} />
        <span className="leading-snug">{toast.message}</span>
        {toast.action && (
          <button
            type="button"
            data-testid="toast-undo-btn"
            onClick={() => {
              toast.action?.onAction()
              dismissToast()
            }}
            className="ml-1 min-h-[34px] shrink-0 rounded-md bg-white/15 px-2.5 text-xs font-semibold text-white underline-offset-2 transition-colors hover:bg-white/25"
          >
            {toast.action.label}
          </button>
        )}
        <button
          type="button"
          onClick={dismissToast}
          aria-label="Meldung schließen"
          className="ml-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/80 transition-colors hover:bg-white/15 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
