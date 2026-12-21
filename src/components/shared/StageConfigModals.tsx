import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react'
import { WEEKDAYS, WEEKDAY_LONG_LABELS } from '../../types.ts'
import type { Weekday } from '../../types.ts'
import { parseTimeToMinutes } from '../../utils/storeHours.ts'

export interface StageConfigEntry {
  id: string
  shortLabel: string
  title: string
  secondary?: string
  hint?: string
  plannedDay?: Weekday
  windowStart?: string
  windowEnd?: string
  order: number
}

export interface StageConfigPayload {
  shortLabel: string
  title: string
  secondary?: string
  hint?: string
  plannedDay?: Weekday
  windowStart?: string
  windowEnd?: string
}

interface StageEditModalProps {
  open: boolean
  mode: 'create' | 'edit'
  initial?: StageConfigEntry | null
  entityLabel: string
  shortLabelPlaceholder: string
  titlePlaceholder: string
  secondaryLabel: string
  secondaryPlaceholder: string
  hintPlaceholder: string
  enableTimeWindow?: boolean
  onClose: () => void
  onSubmit: (payload: StageConfigPayload, id?: string) => void
}

function StageEditModalForm({
  mode,
  initial,
  entityLabel,
  shortLabelPlaceholder,
  titlePlaceholder,
  secondaryLabel,
  secondaryPlaceholder,
  hintPlaceholder,
  enableTimeWindow = false,
  onClose,
  onSubmit,
}: Omit<StageEditModalProps, 'open'>) {
  const [shortLabel, setShortLabel] = useState(initial?.shortLabel ?? '')
  const [title, setTitle] = useState(initial?.title ?? '')
  const [secondary, setSecondary] = useState(initial?.secondary ?? '')
  const [hint, setHint] = useState(initial?.hint ?? '')
  const [plannedDay, setPlannedDay] = useState<Weekday | ''>(initial?.plannedDay ?? '')
  const [windowStart, setWindowStart] = useState(initial?.windowStart ?? '')
  const [windowEnd, setWindowEnd] = useState(initial?.windowEnd ?? '')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const trimmedShort = shortLabel.trim()
  const trimmedTitle = title.trim()
  const startVal = windowStart.trim()
  const endVal = windowEnd.trim()

  let timeWindowError = ''
  if (enableTimeWindow && (startVal !== '' || endVal !== '')) {
    if (startVal === '' || endVal === '') {
      timeWindowError = 'Bitte Start- und Endzeit angeben oder beide Felder leer lassen.'
    } else {
      const s = parseTimeToMinutes(startVal)
      const e = parseTimeToMinutes(endVal)
      if (s === null || e === null || e <= s) {
        timeWindowError = 'Die Endzeit muss nach der Startzeit liegen.'
      }
    }
  }

  const canSubmit = trimmedShort.length > 0 && trimmedTitle.length > 0 && timeWindowError === ''

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canSubmit) return
    const payload: StageConfigPayload = {
      shortLabel: trimmedShort,
      title: trimmedTitle,
      secondary: secondary.trim(),
      hint: hint.trim(),
    }
    if (enableTimeWindow) {
      payload.plannedDay = plannedDay === '' ? undefined : plannedDay
      payload.windowStart = startVal
      payload.windowEnd = endVal
    }
    onSubmit(payload, initial?.id)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage-edit-modal-title"
        className="w-full max-h-[90svh] max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="stage-edit-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            {mode === 'create' ? `${entityLabel} anlegen` : `${entityLabel} bearbeiten`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_minmax(0,1fr)]">
            <div>
              <label
                htmlFor="stage-edit-short"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Kurzname *
              </label>
              <input
                id="stage-edit-short"
                data-testid="stage-modal-short"
                type="text"
                required
                autoFocus
                value={shortLabel}
                onChange={(e) => setShortLabel(e.target.value)}
                placeholder={shortLabelPlaceholder}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="stage-edit-title"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Titel *
              </label>
              <input
                id="stage-edit-title"
                data-testid="stage-modal-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={titlePlaceholder}
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="stage-edit-secondary"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              {secondaryLabel} (optional)
            </label>
            <input
              id="stage-edit-secondary"
              data-testid="stage-modal-secondary"
              type="text"
              value={secondary}
              onChange={(e) => setSecondary(e.target.value)}
              placeholder={secondaryPlaceholder}
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="stage-edit-hint"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Hinweis (optional)
            </label>
            <textarea
              id="stage-edit-hint"
              data-testid="stage-modal-hint"
              rows={3}
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              placeholder={hintPlaceholder}
              className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </div>

          {enableTimeWindow && (
            <fieldset className="space-y-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3">
              <legend className="px-1 text-xs font-semibold text-[var(--ink-secondary)]">
                Geplantes Zeitfenster (optional)
              </legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="stage-edit-day"
                    className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                  >
                    Wochentag
                  </label>
                  <select
                    id="stage-edit-day"
                    data-testid="stage-modal-day"
                    value={plannedDay}
                    onChange={(e) => setPlannedDay(e.target.value as Weekday | '')}
                    className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm text-[var(--ink-primary)]"
                  >
                    <option value="">Keiner</option>
                    {WEEKDAYS.map((day) => (
                      <option key={day} value={day}>
                        {WEEKDAY_LONG_LABELS[day]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="stage-edit-window-start"
                    className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                  >
                    Von
                  </label>
                  <input
                    id="stage-edit-window-start"
                    data-testid="stage-modal-window-start"
                    type="time"
                    value={windowStart}
                    onChange={(e) => setWindowStart(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm tabular-nums text-[var(--ink-primary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="stage-edit-window-end"
                    className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                  >
                    Bis
                  </label>
                  <input
                    id="stage-edit-window-end"
                    data-testid="stage-modal-window-end"
                    type="time"
                    value={windowEnd}
                    onChange={(e) => setWindowEnd(e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-sm tabular-nums text-[var(--ink-primary)]"
                  />
                </div>
              </div>
              {timeWindowError && (
                <p role="alert" className="text-xs font-medium text-[var(--signal-danger)]">
                  {timeWindowError}
                </p>
              )}
            </fieldset>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              data-testid="stage-modal-submit"
              disabled={!canSubmit}
              className="min-h-[44px] rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
            >
              {mode === 'create' ? 'Anlegen' : 'Speichern'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function StageEditModal(props: StageEditModalProps) {
  if (!props.open) return null
  const formKey = props.mode === 'edit' ? (props.initial?.id ?? 'edit') : 'create'
  return (
    <StageEditModalForm
      key={formKey}
      mode={props.mode}
      initial={props.initial}
      entityLabel={props.entityLabel}
      shortLabelPlaceholder={props.shortLabelPlaceholder}
      titlePlaceholder={props.titlePlaceholder}
      secondaryLabel={props.secondaryLabel}
      secondaryPlaceholder={props.secondaryPlaceholder}
      hintPlaceholder={props.hintPlaceholder}
      enableTimeWindow={props.enableTimeWindow}
      onClose={props.onClose}
      onSubmit={props.onSubmit}
    />
  )
}

interface DeleteStageModalProps {
  open: boolean
  stage: StageConfigEntry | null
  allStages: StageConfigEntry[]
  itemCount: number
  entityLabel: string
  itemLabelSingular: string
  itemLabelPlural: string
  onClose: () => void
  onConfirm: (stageId: string, targetStageId?: string) => void
}

function DeleteStageModalBody({
  stage,
  allStages,
  itemCount,
  entityLabel,
  itemLabelSingular,
  itemLabelPlural,
  onClose,
  onConfirm,
}: Omit<DeleteStageModalProps, 'open' | 'stage'> & { stage: StageConfigEntry }) {
  const alternatives = allStages.filter((s) => s.id !== stage.id)
  const [targetId, setTargetId] = useState(alternatives[0]?.id ?? '')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const needsMigration = itemCount > 0
  const canConfirm = alternatives.length > 0 && (!needsMigration || targetId !== '')

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-stage-modal-title"
        className="w-full max-h-[90svh] max-w-md overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2
            id="delete-stage-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            {entityLabel} löschen?
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
          „<strong className="text-[var(--ink-primary)]">{stage.shortLabel} · {stage.title}</strong>“
          wird dauerhaft entfernt.
        </p>

        {needsMigration ? (
          <div className="mt-4 space-y-2 rounded-lg border border-[var(--signal-warn)]/35 bg-[var(--signal-warn-tint)]/70 p-3">
            <p className="text-xs leading-relaxed text-[var(--ink-primary)]">
              Enthält{' '}
              <strong className="tabular-nums">
                {itemCount} {itemCount === 1 ? itemLabelSingular : itemLabelPlural}
              </strong>
              . Bitte wähle das Ziel für den Umzug:
            </p>
            <label htmlFor="delete-stage-target-select" className="sr-only">
              Ziel wählen
            </label>
            <select
              id="delete-stage-target-select"
              data-testid="delete-stage-target"
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            >
              {alternatives.map((alt) => (
                <option key={alt.id} value={alt.id}>
                  {alt.shortLabel} · {alt.title}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <p className="mt-3 text-xs text-[var(--ink-secondary)]">
            Diese Spalte enthält keine Einträge und kann direkt gelöscht werden.
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Abbrechen
          </button>
          <button
            type="button"
            data-testid="confirm-delete-stage"
            disabled={!canConfirm}
            onClick={() => {
              onConfirm(stage.id, needsMigration ? targetId : undefined)
              onClose()
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--signal-danger)] px-4 text-sm font-medium text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Löschen
          </button>
        </div>
      </div>
    </div>
  )
}

export function DeleteStageModal(props: DeleteStageModalProps) {
  if (!props.open || !props.stage) return null
  return (
    <DeleteStageModalBody
      key={props.stage.id}
      stage={props.stage}
      allStages={props.allStages}
      itemCount={props.itemCount}
      entityLabel={props.entityLabel}
      itemLabelSingular={props.itemLabelSingular}
      itemLabelPlural={props.itemLabelPlural}
      onClose={props.onClose}
      onConfirm={props.onConfirm}
    />
  )
}

interface StageManagerModalProps {
  open: boolean
  title: string
  entityLabel: string
  stages: StageConfigEntry[]
  itemCounts: Record<string, number>
  onClose: () => void
  onAdd: () => void
  onEdit: (stage: StageConfigEntry) => void
  onDelete: (stage: StageConfigEntry) => void
  onReorder: (id: string, direction: 'up' | 'down') => void
}

export function StageManagerModal({
  open,
  title,
  entityLabel,
  stages,
  itemCounts,
  onClose,
  onAdd,
  onEdit,
  onDelete,
  onReorder,
}: StageManagerModalProps) {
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stage-manager-modal-title"
        className="w-full max-h-[90svh] max-w-xl overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="stage-manager-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <ul className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50">
          {stages.map((stage, index) => {
            const count = itemCounts[stage.id] ?? 0
            return (
              <li
                key={stage.id}
                data-testid={`manage-stage-row-${stage.id}`}
                className="flex items-center gap-2 px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                    {stage.shortLabel} · {stage.title}
                  </p>
                  <p className="truncate text-xs text-[var(--ink-secondary)]">
                    {stage.secondary ? `${stage.secondary} · ` : ''}
                    <span className="tabular-nums">{count} Einträge</span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => onReorder(stage.id, 'up')}
                    aria-label={`${stage.shortLabel} nach oben`}
                    className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === stages.length - 1}
                    onClick={() => onReorder(stage.id, 'down')}
                    aria-label={`${stage.shortLabel} nach unten`}
                    className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)] disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid={`manage-edit-stage-${stage.id}`}
                    onClick={() => onEdit(stage)}
                    aria-label={`${stage.shortLabel} bearbeiten`}
                    className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid={`manage-delete-stage-${stage.id}`}
                    disabled={stages.length <= 1}
                    onClick={() => onDelete(stage)}
                    aria-label={`${stage.shortLabel} löschen`}
                    className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)] disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            )
          })}
        </ul>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="add-stage-btn"
            onClick={onAdd}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {entityLabel} hinzufügen
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Fertig
          </button>
        </div>
      </div>
    </div>
  )
}
