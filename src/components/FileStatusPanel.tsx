import {
  CheckCircle2,
  Download,
  FileJson,
  FolderOpen,
  RotateCcw,
  Save,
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
  const displayName = state.fileName ?? 'Entwurf'
  const lastSavedText = state.lastSavedAt ? formatTimestampDe(state.lastSavedAt) : null

  async function handleSave() {
    await saveFile()
    onActionComplete?.()
  }

  async function handleSaveAs() {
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

  async function handleExport() {
    await exportJsonCopy({ preferShare: !hasFileSystemAccess })
    onActionComplete?.()
  }

  function handleImportClick() {
    onTriggerFileInput()
    onActionComplete?.()
  }

  function handleReload() {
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

      <div className={`mt-3 grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1'}`}>
        <button
          type="button"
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
            <Save className="h-4 w-4 shrink-0" aria-hidden="true" />
            {hasFileSystemAccess ? 'Speichern' : 'Speichern / Exportieren'}
          </span>
          {!compact && (
            <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-sans text-[11px] font-medium text-white/90">
              ⌘S
            </kbd>
          )}
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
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
            onClick={() => void handleExport()}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] ${
              compact ? 'min-h-[44px]' : 'min-h-[34px]'
            }`}
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Exportieren
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5">
          {hasFileSystemAccess && (
            <>
              <button
                type="button"
                onClick={() => void handleSaveAs()}
                className={`inline-flex items-center gap-1.5 rounded px-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] ${
                  compact ? 'min-h-[44px]' : 'min-h-[28px]'
                }`}
              >
                <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Speichern unter…
              </button>
              <button
                type="button"
                onClick={handleImportClick}
                className={`inline-flex items-center gap-1.5 rounded px-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] ${
                  compact ? 'min-h-[44px]' : 'min-h-[28px]'
                }`}
              >
                <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                JSON importieren
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleReload}
            className={`inline-flex items-center gap-1.5 rounded px-1.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] ${
              compact ? 'min-h-[44px]' : 'min-h-[28px]'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Vorlage neu laden
          </button>
        </div>
      </div>
    </section>
  )
}
