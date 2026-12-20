import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileJson,
  FolderOpen,
  RotateCcw,
  Save,
  Share,
  Upload,
} from 'lucide-react'
import { usePlan } from '../state/usePlan.ts'
import { formatTimestampDe } from '../utils/phaseStats.ts'

interface FileStatusPanelProps {
  compact?: boolean
  onTriggerFileInput: () => void
  onRequestReload: () => void
  onActionComplete?: () => void
}

export function FileStatusPanel({
  compact = false,
  onTriggerFileInput,
  onRequestReload,
  onActionComplete,
}: FileStatusPanelProps) {
  const { state, hasFileSystemAccess, openFileWithFSA, saveFile, exportJsonCopy } = usePlan()
  const [moreOpen, setMoreOpen] = useState(false)

  const displayName = state.fileName ?? 'Entwurf'
  const lastSavedText = state.lastSavedAt ? formatTimestampDe(state.lastSavedAt) : null

  async function handleSave() {
    await saveFile()
    onActionComplete?.()
  }

  async function handleSaveAs() {
    setMoreOpen(false)
    await saveFile({ forcePicker: true })
    onActionComplete?.()
  }

  async function handleOpen() {
    if (hasFileSystemAccess) {
      await openFileWithFSA()
    } else {
      onTriggerFileInput()
    }
    onActionComplete?.()
  }

  async function handleDownloadCopy() {
    setMoreOpen(false)
    await exportJsonCopy({ preferShare: false })
    onActionComplete?.()
  }

  function handleImportClick() {
    setMoreOpen(false)
    onTriggerFileInput()
    onActionComplete?.()
  }

  function handleReload() {
    setMoreOpen(false)
    onRequestReload()
    onActionComplete?.()
  }

  return (
    <section
      aria-label="Dateistatus"
      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <FileJson
            className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
            aria-hidden="true"
          />
          <span
            className="truncate text-sm font-semibold text-[var(--ink-primary)]"
            title={displayName}
          >
            {displayName}
          </span>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {state.isDirty ? (
          <span
            data-testid="file-dirty-badge"
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signal-warn-tint)] px-2 py-0.5 font-medium text-[var(--signal-warn)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--signal-warn)]" aria-hidden="true" />
            Ungespeichert
          </span>
        ) : (
          <span
            data-testid="file-saved-badge"
            className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-lock-tint)] px-2 py-0.5 font-medium text-[var(--accent-lock)]"
          >
            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            Gespeichert
          </span>
        )}
        {lastSavedText && (
          <span className="tabular-nums text-[var(--ink-secondary)]">Stand {lastSavedText}</span>
        )}
      </div>

      {state.isDirty && (
        <p className="mt-1.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
          Lokal gepuffert – mit Speichern in Datei sichern.
        </p>
      )}

      <div className="mt-3 grid grid-cols-1 gap-2">
        <button
          type="button"
          data-testid="file-primary-save-btn"
          onClick={() => void handleSave()}
          className={`flex w-full items-center justify-between gap-2 rounded-md px-3 text-sm font-medium text-white transition-colors ${
            compact ? 'min-h-[44px]' : 'min-h-[38px]'
          } ${
            state.isDirty
              ? 'bg-[var(--accent-plan)] hover:bg-[var(--accent-plan-hover)]'
              : 'bg-[var(--ink-primary)] hover:opacity-90'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {hasFileSystemAccess ? (
              <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Share className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            {hasFileSystemAccess ? 'Speichern' : 'Plan sichern / teilen'}
          </span>
          {!compact && hasFileSystemAccess && (
            <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans text-[11px] font-medium text-white/90">
              ⌘S
            </kbd>
          )}
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-testid="file-open-btn"
            onClick={() => void handleOpen()}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] ${
              compact ? 'min-h-[44px]' : 'min-h-[34px]'
            }`}
          >
            <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Öffnen
          </button>

          <button
            type="button"
            data-testid="file-more-actions-btn"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((prev) => !prev)}
            className={`inline-flex items-center justify-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] ${
              compact ? 'min-h-[44px]' : 'min-h-[34px]'
            }`}
          >
            Weitere
            {moreOpen ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>

        {moreOpen && (
          <div className="flex flex-col divide-y divide-[var(--border-hairline)]/70 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70">
            {hasFileSystemAccess && (
              <button
                type="button"
                onClick={() => void handleSaveAs()}
                className={`flex items-center gap-2 px-3 text-left text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] ${
                  compact ? 'min-h-[44px]' : 'min-h-[34px]'
                }`}
              >
                <Save className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
                Speichern unter…
              </button>
            )}

            <button
              type="button"
              data-testid="export-json-btn"
              onClick={() => void handleDownloadCopy()}
              className={`flex items-center gap-2 px-3 text-left text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] ${
                compact ? 'min-h-[44px]' : 'min-h-[34px]'
              }`}
            >
              <Download className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
              {hasFileSystemAccess ? 'JSON-Kopie exportieren' : 'Als .json herunterladen'}
            </button>

            {hasFileSystemAccess && (
              <button
                type="button"
                onClick={handleImportClick}
                className={`flex items-center gap-2 px-3 text-left text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] ${
                  compact ? 'min-h-[44px]' : 'min-h-[34px]'
                }`}
              >
                <Upload className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
                JSON importieren
              </button>
            )}

            <button
              type="button"
              onClick={handleReload}
              className={`flex items-center gap-2 px-3 text-left text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] ${
                compact ? 'min-h-[44px]' : 'min-h-[34px]'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" aria-hidden="true" />
              Vorlage neu laden
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
