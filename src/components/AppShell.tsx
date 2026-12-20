import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, ComponentType } from 'react'
import {
  CheckCircle2,
  ClipboardList,
  Compass,
  Eye,
  EyeOff,
  FolderOpen,
  Lock,
  LockOpen,
  Luggage,
  ShoppingBag,
  WifiOff,
  X,
} from 'lucide-react'
import { usePlan } from '../state/usePlan.ts'
import { APP_PHASE_LABELS } from '../types.ts'
import type { AppPhase } from '../types.ts'
import { getAllPhaseProgress } from '../utils/phaseStats.ts'
import { FileStatusPanel } from './FileStatusPanel.tsx'
import { ImportConflictModal } from './ImportConflictModal.tsx'
import { LegalModal } from './LegalModal.tsx'
import type { LegalTab } from './LegalModal.tsx'
import { MobileFileSheet } from './MobileFileSheet.tsx'
import { PackingView } from './packing/PackingView.tsx'
import { ReloadTemplateModal } from './ReloadTemplateModal.tsx'
import { ShoppingView } from './shopping/ShoppingView.tsx'
import { AnkunftView } from './tasks/AnkunftView.tsx'
import { VorabView } from './tasks/VorabView.tsx'
import { ToastBanner } from './ToastBanner.tsx'
import { UnlockConfirmModal } from './UnlockConfirmModal.tsx'

interface PhaseMeta {
  id: AppPhase
  shortLabel: string
  heading: string
  subtitle: string
  timeframe: string
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
}

const PHASE_META: PhaseMeta[] = [
  {
    id: 'vorab',
    shortLabel: 'Vorab',
    heading: 'Vorab erledigen',
    subtitle: 'Deadlines, Apps, Finanzen & Dokumente vor der Abreise.',
    timeframe: 'bis 31.12.',
    Icon: ClipboardList,
  },
  {
    id: 'packen',
    shortLabel: 'Packen',
    heading: 'Packliste',
    subtitle: 'Handgepäck, Aufgabekoffer & Nachlieferung für Hin- und Rückreise.',
    timeframe: 'Hin & Rück',
    Icon: Luggage,
  },
  {
    id: 'einkaufen',
    shortLabel: 'Einkaufen',
    heading: 'Einkaufen in Oslo',
    subtitle: 'Phasen A–D nach Stopps im Cluster Furuset / Alnabru und online.',
    timeframe: 'Oslo Laden',
    Icon: ShoppingBag,
  },
  {
    id: 'ankunft',
    shortLabel: 'Ankunft',
    heading: 'Ankunft & Start',
    subtitle: 'Einzug am 02.01., ruhiger Sonntag und erste Uni-Woche.',
    timeframe: '02.–10.01.',
    Icon: Compass,
  },
]

export function AppShell() {
  const {
    state,
    dispatch,
    hasFileSystemAccess,
    openFileWithFSA,
    importFileObject,
    reloadDefaultTemplate,
    showToast,
  } = usePlan()
  const plan = state.plan!

  // Flüchtiger lokaler UI-Zustand (nicht in PortablePlanFile gespeichert)
  const [activePhase, setActivePhase] = useState<AppPhase>('packen')
  const [hideCompleted, setHideCompleted] = useState(false)
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)
  const [unlockModalOpen, setUnlockModalOpen] = useState(false)
  const [reloadModalOpen, setReloadModalOpen] = useState(false)
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false)
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null)
  const [isOffline, setIsOffline] = useState(
    () => (typeof navigator !== 'undefined' ? !navigator.onLine : false),
  )

  useEffect(() => {
    const goOffline = () => setIsOffline(true)
    const goOnline = () => setIsOffline(false)
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [])

  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const allProgress = getAllPhaseProgress(plan)
  const currentMeta = PHASE_META.find((meta) => meta.id === activePhase) ?? PHASE_META[1]
  const currentProgress = allProgress[activePhase]
  const isLocked = plan.isPackingLocked

  function triggerFileInput() {
    fileInputRef.current?.click()
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    void importFileObject(file)
  }

  function handleRequestLockToggle() {
    if (isLocked) {
      setUnlockModalOpen(true)
    } else {
      dispatch({ type: 'LOCK_PACKING' })
      showToast('Packplan fixiert – Bearbeiten ist jetzt gesperrt.', 'success')
    }
  }

  function handleConfirmUnlock() {
    setUnlockModalOpen(false)
    dispatch({ type: 'UNLOCK_PACKING' })
    showToast('Packplan zum Bearbeiten entsperrt.', 'info')
  }

  function handleRequestReload() {
    if (state.isDirty) {
      setReloadModalOpen(true)
    } else {
      void reloadDefaultTemplate()
    }
  }

  function handleConfirmReload() {
    setReloadModalOpen(false)
    void reloadDefaultTemplate()
  }

  const filePillLabel = state.fileName ?? 'Entwurf'
  const showDemoBanner =
    plan.planId === 'oslo-demo' && state.fileName === null && !demoBannerDismissed

  function handleBannerOpen() {
    if (hasFileSystemAccess) {
      void openFileWithFSA()
    } else {
      triggerFileInput()
    }
  }

  return (
    <div className="min-h-[100svh] bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      {/* Versteckter File-Input für Upload-Fallback (iOS-freundlich inkl. text/plain) */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json,text/plain"
        data-testid="json-file-input"
        onChange={handleFileChange}
        className="sr-only"
      />

      {/* Desktop-Sidebar (≥ 1024px) */}
      <aside
        aria-label="Hauptnavigation"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[276px] lg:flex-col lg:border-r lg:border-[var(--border-hairline)] lg:bg-[var(--bg-surface)]"
      >
        <div className="border-b border-[var(--border-hairline)] px-4 pt-5 pb-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                Oslo 2027
              </h1>
              <p className="text-xs text-[var(--ink-secondary)]">Auslandssemester Jan–Jul</p>
            </div>
            <span
              data-testid="desktop-mode-badge"
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                isLocked
                  ? 'bg-[var(--accent-lock-tint)] text-[var(--accent-lock)]'
                  : 'bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
              }`}
            >
              {isLocked ? (
                <>
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Fixiert
                </>
              ) : (
                <>
                  <LockOpen className="h-3 w-3" aria-hidden="true" />
                  Planung
                </>
              )}
            </span>
          </div>
          {isOffline && (
            <div
              data-testid="offline-badge-desktop"
              className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[var(--signal-warn-tint)] px-2.5 py-1 text-xs font-semibold text-[var(--signal-warn)]"
            >
              <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Offline-Modus aktiv
            </div>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Phasen">
          {PHASE_META.map(({ id, heading, timeframe, Icon }) => {
            const progress = allProgress[id]
            const isActive = activePhase === id
            const accentClass =
              isLocked && id === 'packen' ? 'bg-[var(--accent-lock)]' : 'bg-[var(--accent-plan)]'

            return (
              <button
                key={id}
                type="button"
                onClick={() => setActivePhase(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group flex w-full flex-col rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  isActive
                    ? isLocked && id === 'packen'
                      ? 'border-[var(--accent-lock)]/30 bg-[var(--accent-lock-tint)] text-[var(--ink-primary)]'
                      : 'border-[var(--accent-plan)]/30 bg-[var(--accent-plan-tint)] text-[var(--ink-primary)]'
                    : 'border-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-[var(--ink-primary)]">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive
                          ? isLocked && id === 'packen'
                            ? 'text-[var(--accent-lock)]'
                            : 'text-[var(--accent-plan)]'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                      aria-hidden={true}
                    />
                    <span className="truncate">{APP_PHASE_LABELS[id]}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-xs font-medium text-[var(--ink-secondary)]">
                    {progress.done}/{progress.total}
                  </span>
                </div>
                <span className="mt-0.5 pl-6 text-xs text-[var(--ink-secondary)]" title={heading}>
                  {timeframe}
                </span>
                <div className="mt-2 ml-6 h-1 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className={`h-full rounded-full transition-all ${accentClass}`}
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </button>
            )
          })}
        </nav>

        <div className="space-y-3 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3">
          <FileStatusPanel
            onTriggerFileInput={triggerFileInput}
            onRequestReload={handleRequestReload}
          />

          <button
            type="button"
            data-testid="desktop-lock-toggle"
            onClick={handleRequestLockToggle}
            className={`flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors ${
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

          <div
            aria-label="Rechtliche Hinweise"
            className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--ink-secondary)]"
          >
            <button
              type="button"
              data-testid="legal-link-impressum"
              onClick={() => setLegalTab('impressum')}
              className="rounded px-1 py-0.5 font-medium transition-colors hover:text-[var(--ink-primary)]"
            >
              Impressum
            </button>
            <button
              type="button"
              data-testid="legal-link-privacy"
              onClick={() => setLegalTab('privacy')}
              className="rounded px-1 py-0.5 font-medium transition-colors hover:text-[var(--ink-primary)]"
            >
              Datenschutz
            </button>
            <button
              type="button"
              data-testid="legal-link-licenses"
              onClick={() => setLegalTab('licenses')}
              className="rounded px-1 py-0.5 font-medium transition-colors hover:text-[var(--ink-primary)]"
            >
              Lizenzen
            </button>
          </div>
        </div>
      </aside>

      {/* Rechter Inhaltsbereich */}
      <div className="flex min-h-[100svh] min-w-0 flex-col lg:pl-[276px]">
        {/* Mobile Sticky Header (< 1024px) */}
        <header className="pt-safe sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:hidden">
          <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="min-w-0 truncate text-lg font-bold tracking-tight text-[var(--ink-primary)]">
                {currentMeta.heading}
              </h1>
              {isOffline && (
                <span
                  data-testid="offline-badge"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--signal-warn-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--signal-warn)]"
                >
                  <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                  Offline
                </span>
              )}
            </div>

            <button
              type="button"
              data-testid="mobile-file-button"
              onClick={() => setMobileSheetOpen(true)}
              aria-label={`Datei und Modus öffnen (${filePillLabel})`}
              className="inline-flex min-h-[44px] max-w-[52vw] shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--ink-primary)]"
            >
              {isLocked && (
                <Lock
                  className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lock)]"
                  aria-hidden="true"
                />
              )}
              {state.isDirty ? (
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-[var(--signal-warn)]"
                  aria-label="Ungespeichert"
                />
              ) : (
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-[var(--accent-lock)]"
                  aria-hidden="true"
                />
              )}
              <span className="truncate">{filePillLabel}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 px-3 pb-2">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                <span className="tabular-nums font-medium text-[var(--ink-primary)]">
                  {currentProgress.done} / {currentProgress.total} erledigt
                </span>
                <span className="tabular-nums">{currentProgress.percent}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className={`h-full rounded-full transition-all ${
                    isLocked && activePhase === 'packen'
                      ? 'bg-[var(--accent-lock)]'
                      : 'bg-[var(--accent-plan)]'
                  }`}
                  style={{ width: `${currentProgress.percent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setHideCompleted((prev) => !prev)}
              aria-pressed={hideCompleted}
              aria-label={activePhase === 'einkaufen' ? 'Gekaufte ausblenden' : 'Erledigte ausblenden'}
              className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md border px-2.5 text-xs font-medium transition-colors ${
                hideCompleted
                  ? 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]'
              }`}
            >
              {hideCompleted ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {isLocked && activePhase === 'packen' && (
            <div className="flex items-center gap-1.5 border-t border-[var(--accent-lock)]/20 bg-[var(--accent-lock-tint)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-lock)]">
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Fixiert · Ausführungsmodus
            </div>
          )}
        </header>

        {/* Desktop Sticky Phase Header (≥ 1024px) */}
        <header className="sticky top-0 z-20 hidden items-center justify-between gap-6 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/95 px-6 py-4 backdrop-blur lg:flex">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
                {currentMeta.heading}
              </h2>
              {isLocked && activePhase === 'packen' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-lock-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-lock)]">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Fixiert · Ausführungsmodus
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-[var(--ink-secondary)]">{currentMeta.subtitle}</p>
          </div>

          <div className="flex shrink-0 items-center gap-5">
            <div className="w-52">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                  {currentProgress.done} / {currentProgress.total} erledigt
                </span>
                <span className="tabular-nums text-[var(--ink-secondary)]">
                  {currentProgress.percent}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className={`h-full rounded-full transition-all ${
                    isLocked && activePhase === 'packen'
                      ? 'bg-[var(--accent-lock)]'
                      : 'bg-[var(--accent-plan)]'
                  }`}
                  style={{ width: `${currentProgress.percent}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setHideCompleted((prev) => !prev)}
              aria-pressed={hideCompleted}
              className={`inline-flex min-h-[38px] items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors ${
                hideCompleted
                  ? 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {hideCompleted ? (
                <EyeOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {activePhase === 'einkaufen' ? 'Gekaufte ausblenden' : 'Erledigte ausblenden'}
            </button>
          </div>
        </header>

        {/* Hauptbereich */}
        <main className="min-w-0 flex-1 px-3 pt-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:px-6 lg:py-5">
          {showDemoBanner && (
            <div
              data-testid="demo-banner"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--accent-plan)]/25 bg-[var(--accent-plan-tint)]/75 px-3.5 py-2 text-xs text-[var(--ink-primary)]"
            >
              <span className="min-w-0 flex-1 leading-snug">
                <strong>Demo-Vorlage aktiv</strong> – öffne deine eigene{' '}
                <code className="rounded bg-white/70 px-1 py-0.5 font-mono text-[11px]">
                  oslo-plan.json
                </code>{' '}
                oder passe den Plan direkt an.
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleBannerOpen}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-[var(--accent-plan)]/30 bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--accent-plan)] transition-colors hover:bg-white"
                >
                  <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  Öffnen
                </button>
                <button
                  type="button"
                  data-testid="demo-banner-dismiss"
                  aria-label="Demo-Hinweis schließen"
                  onClick={() => setDemoBannerDismissed(true)}
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-white/70 hover:text-[var(--ink-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          {activePhase === 'vorab' && <VorabView hideCompleted={hideCompleted} />}
          {activePhase === 'packen' && (
            <PackingView
              hideCompleted={hideCompleted}
              onRequestUnlock={() => setUnlockModalOpen(true)}
            />
          )}
          {activePhase === 'einkaufen' && (
            <ShoppingView
              hideCompleted={hideCompleted}
              onToggleHideCompleted={() => setHideCompleted((prev) => !prev)}
            />
          )}
          {activePhase === 'ankunft' && <AnkunftView hideCompleted={hideCompleted} />}

          <footer
            aria-label="Rechtliche Hinweise"
            className="mt-6 flex items-center justify-center gap-4 border-t border-[var(--border-hairline)] pt-3 text-xs text-[var(--ink-secondary)] lg:hidden"
          >
            <button
              type="button"
              data-testid="mobile-legal-impressum"
              onClick={() => setLegalTab('impressum')}
              className="min-h-[36px] px-1 font-medium"
            >
              Impressum
            </button>
            <button
              type="button"
              data-testid="mobile-legal-privacy"
              onClick={() => setLegalTab('privacy')}
              className="min-h-[36px] px-1 font-medium"
            >
              Datenschutz
            </button>
            <button
              type="button"
              data-testid="mobile-legal-licenses"
              onClick={() => setLegalTab('licenses')}
              className="min-h-[36px] px-1 font-medium"
            >
              Lizenzen
            </button>
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Navigation (< 1024px) */}
      <nav
        aria-label="Phasen-Navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:hidden"
      >
        <div className="grid grid-cols-4">
          {PHASE_META.map(({ id, shortLabel, Icon }) => {
            const isActive = activePhase === id
            const progress = allProgress[id]
            const activeColor =
              isLocked && id === 'packen'
                ? 'border-[var(--accent-lock)] text-[var(--accent-lock)]'
                : 'border-[var(--accent-plan)] text-[var(--accent-plan)]'

            return (
              <button
                key={id}
                type="button"
                onClick={() => setActivePhase(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[58px] min-w-[44px] flex-col items-center justify-center gap-0.5 border-t-2 px-1 transition-colors ${
                  isActive
                    ? activeColor
                    : 'border-transparent text-[var(--ink-secondary)]'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden={true} />
                <span className="truncate text-[11px] font-semibold leading-tight">
                  {shortLabel}
                </span>
                <span className="tabular-nums text-[10px] leading-tight opacity-75">
                  {progress.done}/{progress.total}
                </span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Modals, Mobile Sheet & Toast */}
      <MobileFileSheet
        open={mobileSheetOpen}
        onClose={() => setMobileSheetOpen(false)}
        onTriggerFileInput={triggerFileInput}
        onRequestReload={handleRequestReload}
        onToggleLock={handleRequestLockToggle}
        onOpenLegal={(tab) => setLegalTab(tab)}
      />
      <LegalModal
        open={legalTab !== null}
        initialTab={legalTab ?? 'impressum'}
        onClose={() => setLegalTab(null)}
      />
      <ImportConflictModal />
      <UnlockConfirmModal
        open={unlockModalOpen}
        onCancel={() => setUnlockModalOpen(false)}
        onConfirm={handleConfirmUnlock}
      />
      <ReloadTemplateModal
        open={reloadModalOpen}
        onCancel={() => setReloadModalOpen(false)}
        onConfirm={handleConfirmReload}
      />
      <ToastBanner />
    </div>
  )
}
