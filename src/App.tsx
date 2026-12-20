import { AlertCircle, RotateCcw } from 'lucide-react'
import { AppShell } from './components/AppShell.tsx'
import { usePlan } from './state/usePlan.ts'

function App() {
  const { state, reloadDefaultTemplate } = usePlan()

  if (state.status === 'loading') {
    return (
      <main className="flex min-h-[100svh] flex-col items-center justify-center bg-[var(--bg-canvas)] px-6 text-center">
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border-hairline)] border-t-[var(--accent-plan)]"
          aria-hidden="true"
        />
        <p className="mt-4 text-sm font-medium text-[var(--ink-secondary)]">
          Oslo Semester Planner wird geladen…
        </p>
      </main>
    )
  }

  if (state.status === 'error' || !state.plan) {
    return (
      <main className="flex min-h-[100svh] items-center justify-center bg-[var(--bg-canvas)] px-4">
        <section className="w-full max-w-md rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--signal-danger-tint)] text-[var(--signal-danger)]">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-[var(--ink-primary)]">
                Plan konnte nicht geladen werden
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                {state.errorMessage ?? 'Unbekannter Fehler beim Lesen der Daten.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void reloadDefaultTemplate()}
            className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Standardvorlage laden
          </button>
        </section>
      </main>
    )
  }

  return <AppShell />
}

export default App
