import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  MapPin,
  Pencil,
  Settings2,
  Store,
} from 'lucide-react'
import { UNASSIGNED_SHOPPING_STAGE, WEEKDAYS, WEEKDAY_LABELS, WEEKDAY_LONG_LABELS } from '../../types.ts'
import type {
  ShoppingItem,
  StoreLocation,
  TripStage,
  Weekday,
} from '../../types.ts'
import {
  computePhaseTimeline,
  formatDuration,
  formatMinutesToTime,
} from '../../utils/storeHours.ts'

interface ShoppingTimelineViewProps {
  stages: TripStage[]
  activePhaseId: string
  onSelectPhase: (phaseId: string) => void
  items: ShoppingItem[]
  stores: StoreLocation[]
  hideCompleted: boolean
  isLocked: boolean
  onSelectStoreInFocus: (storeName: string) => void
  onEditStore: (storeName: string) => void
  onEditPhaseWindow: (stage: TripStage) => void
  onOpenStoreManager: () => void
}

export function ShoppingTimelineView({
  stages,
  activePhaseId,
  onSelectPhase,
  items,
  stores,
  hideCompleted,
  isLocked,
  onSelectStoreInFocus,
  onEditStore,
  onEditPhaseWindow,
  onOpenStoreManager,
}: ShoppingTimelineViewProps) {
  const [dayOverride, setDayOverride] = useState<{ phaseId: string; day: Weekday } | null>(null)

  const activePhase = stages.find((p) => p.id === activePhaseId) ?? stages[0]
  const activeDay: Weekday =
    dayOverride && activePhase && dayOverride.phaseId === activePhase.id
      ? dayOverride.day
      : (activePhase?.plannedDay ?? 'sa')

  const phaseItems = useMemo(
    () =>
      activePhase
        ? items.filter((i) => i.phase !== UNASSIGNED_SHOPPING_STAGE && i.phase === activePhase.id)
        : [],
    [items, activePhase],
  )

  const itemCounts = useMemo(() => {
    const map: Record<string, { done: number; total: number }> = {}
    for (const item of phaseItems) {
      if (!map[item.store]) map[item.store] = { done: 0, total: 0 }
      map[item.store].total += 1
      if (item.bought) map[item.store].done += 1
    }
    return map
  }, [phaseItems])

  const storeNames = useMemo(() => {
    const names: string[] = []
    for (const item of phaseItems) {
      if (hideCompleted && item.bought) continue
      if (!names.includes(item.store)) names.push(item.store)
    }
    if (!hideCompleted) return names
    // Falls alle Artikel eines Ladens gekauft sind, ausgeblendet lassen
    return names
  }, [phaseItems, hideCompleted])

  const timeline = useMemo(() => {
    if (!activePhase) return null
    return computePhaseTimeline({
      phase: activePhase,
      day: activeDay,
      storeNames,
      stores,
      itemCounts,
    })
  }, [activePhase, activeDay, storeNames, stores, itemCounts])

  if (!activePhase || !timeline) return null

  const totalSpan = Math.max(60, timeline.axisEndMin - timeline.axisStartMin)
  const toPercent = (min: number) =>
    Math.max(0, Math.min(100, ((min - timeline.axisStartMin) / totalSpan) * 100))

  const hourTicks: number[] = []
  const stepHours = totalSpan > 12 * 60 ? 2 : 1
  for (let m = timeline.axisStartMin; m <= timeline.axisEndMin; m += stepHours * 60) {
    hourTicks.push(m)
  }

  return (
    <div className="space-y-4">
      {/* Steuerung: Phasen + Wochentag */}
      <section className="space-y-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Einkaufs-Phase wählen"
            className="flex flex-wrap gap-1.5"
          >
            {stages.map((phase) => {
              const active = phase.id === activePhase.id
              return (
                <button
                  key={phase.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`timeline-phase-${phase.id}`}
                  onClick={() => onSelectPhase(phase.id)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors lg:min-h-[36px] ${
                    active
                      ? 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <span>{phase.shortLabel}</span>
                  <span className="hidden opacity-85 sm:inline">· {phase.title}</span>
                </button>
              )
            })}
          </div>

          {!isLocked && (
            <button
              type="button"
              onClick={onOpenStoreManager}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              <Settings2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Läden & Zeiten
            </button>
          )}
        </div>

        {/* Wochentag-Umschalter */}
        <div
          role="group"
          aria-label="Wochentag für Öffnungszeiten wählen"
          className="grid grid-cols-7 gap-1"
        >
          {WEEKDAYS.map((day) => {
            const active = day === activeDay
            const isPlanned = activePhase.plannedDay === day
            const isSunday = day === 'su'
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                data-testid={`timeline-day-${day}`}
                onClick={() => setDayOverride({ phaseId: activePhase.id, day })}
                className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-lg border text-xs font-semibold transition-colors lg:min-h-[38px] ${
                  active
                    ? 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                    : isSunday
                      ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <span>{WEEKDAY_LABELS[day]}</span>
                {isPlanned && (
                  <span
                    className={`mt-0.5 h-1 w-1 rounded-full ${
                      active ? 'bg-[var(--accent-plan)]' : 'bg-[var(--ink-secondary)]/60'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            )
          })}
        </div>

        {/* Summary Bar */}
        <div
          data-testid="timeline-summary"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3"
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
              <CalendarClock className="h-4 w-4 shrink-0 text-[var(--accent-plan)]" aria-hidden="true" />
              {timeline.phaseWindow ? (
                <span className="tabular-nums">
                  {WEEKDAY_LABELS[activeDay]} · {timeline.phaseWindow.start}–{timeline.phaseWindow.end}{' '}
                  <span className="font-normal text-[var(--ink-secondary)]">
                    ({formatDuration(timeline.phaseWindowDurationMin)})
                  </span>
                </span>
              ) : (
                <span>{WEEKDAY_LONG_LABELS[activeDay]} · Kein Zeitfenster gesetzt</span>
              )}
            </span>

            {timeline.totalEstimatedMin > 0 && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 tabular-nums font-semibold ${
                  timeline.exceedsPhaseWindow
                    ? 'bg-[var(--signal-warn-tint)] text-[var(--signal-warn)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Stopps ca. {formatDuration(timeline.totalEstimatedMin)}
                {timeline.exceedsPhaseWindow && ' (knapp)'}
              </span>
            )}

            {timeline.closedCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signal-danger-tint)] px-2 py-0.5 font-semibold text-[var(--signal-danger)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {timeline.closedCount} geschlossen
              </span>
            )}

            {timeline.conflictCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--signal-warn-tint)] px-2 py-0.5 font-semibold text-[var(--signal-warn)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {timeline.conflictCount} Konflikt{timeline.conflictCount === 1 ? '' : 'e'}
              </span>
            )}
          </div>

          {!isLocked && (
            <button
              type="button"
              data-testid="timeline-edit-phase-window"
              onClick={() => onEditPhaseWindow(activePhase)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Zeitfenster bearbeiten
            </button>
          )}
        </div>
      </section>

      {timeline.rows.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-10 text-center">
          <p className="text-sm font-semibold text-[var(--ink-primary)]">
            {hideCompleted
              ? 'Alle Einkäufe in dieser Phase sind erledigt!'
              : 'Keine Läden in dieser Phase.'}
          </p>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Ergänze Artikel im Board oder in der Fokus-Ansicht, um ihre Öffnungszeiten zu vergleichen.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Gantt Timeline */}
          <div
            data-testid="shopping-timeline"
            className="hidden overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] lg:block"
          >
            {/* Stunden-Lineal */}
            <div className="grid grid-cols-[270px_minmax(0,1fr)] border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/80">
              <div className="flex items-center px-4 py-2.5 text-xs font-semibold text-[var(--ink-secondary)]">
                Laden & erlaubte Zeit ({WEEKDAY_LABELS[activeDay]})
              </div>
              <div className="relative h-9 border-l border-[var(--border-hairline)] px-3">
                <div className="relative h-full">
                  {hourTicks.map((tick) => {
                    const left = toPercent(tick)
                    return (
                      <div
                        key={tick}
                        className="absolute top-0 bottom-0 flex flex-col justify-end"
                        style={{ left: `${left}%` }}
                      >
                        <span
                          className={`mb-1 tabular-nums text-[11px] font-medium text-[var(--ink-secondary)] ${
                            left === 0
                              ? 'translate-x-0'
                              : left >= 99
                                ? '-translate-x-full'
                                : '-translate-x-1/2'
                          }`}
                        >
                          {formatMinutesToTime(tick)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Zeilen */}
            <div className="divide-y divide-[var(--border-hairline)]">
              {timeline.rows.map((row) => {
                const { evaluation, store, itemCount, suggestedSlot } = row
                const phaseLeft = timeline.phaseWindow
                  ? toPercent(timeline.phaseWindow.startMin)
                  : 0
                const phaseWidth = timeline.phaseWindow
                  ? toPercent(timeline.phaseWindow.endMin) - phaseLeft
                  : 0
                const openLeft =
                  evaluation.openMin !== null ? toPercent(evaluation.openMin) : 0
                const openWidth =
                  evaluation.openMin !== null && evaluation.closeMin !== null
                    ? Math.max(1.5, toPercent(evaluation.closeMin) - openLeft)
                    : 0
                const overlapLeft =
                  evaluation.overlapStartMin !== null ? toPercent(evaluation.overlapStartMin) : 0
                const overlapWidth =
                  evaluation.overlapStartMin !== null && evaluation.overlapEndMin !== null
                    ? Math.max(1.5, toPercent(evaluation.overlapEndMin) - overlapLeft)
                    : 0
                const slotLeft = suggestedSlot ? toPercent(suggestedSlot.startMin) : 0
                const slotWidth = suggestedSlot
                  ? Math.max(1, toPercent(suggestedSlot.endMin) - slotLeft)
                  : 0

                const isTight = evaluation.status === 'tight'
                const accentBarClass = isTight
                  ? 'bg-[var(--signal-warn)]'
                  : isLocked
                    ? 'bg-[var(--accent-lock)]'
                    : 'bg-[var(--accent-plan)]'

                return (
                  <div
                    key={row.storeName}
                    data-testid={`timeline-store-${row.storeName}`}
                    className="grid grid-cols-[270px_minmax(0,1fr)] items-stretch hover:bg-[var(--bg-canvas)]/45"
                  >
                    {/* Linke Spalte */}
                    <div className="flex items-start justify-between gap-2 px-4 py-3.5">
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onSelectStoreInFocus(row.storeName)}
                          className="group inline-flex max-w-full items-center gap-1.5 text-left text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent-plan)]"
                        >
                          <Store
                            className="h-3.5 w-3.5 shrink-0 text-[var(--accent-plan)]"
                            aria-hidden="true"
                          />
                          <span className="truncate group-hover:underline">{row.storeName}</span>
                        </button>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 tabular-nums text-[11px] text-[var(--ink-secondary)]">
                          <span>
                            {itemCount.done}/{itemCount.total} erledigt
                          </span>
                          {store?.estimatedDurationMin !== undefined && (
                            <span>~{formatDuration(store.estimatedDurationMin)}</span>
                          )}
                        </div>

                        {store?.address && (
                          <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[var(--ink-secondary)]">
                            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{store.address}</span>
                          </p>
                        )}
                      </div>

                      {!isLocked && (
                        <button
                          type="button"
                          data-testid={`timeline-edit-store-${row.storeName}`}
                          onClick={() => onEditStore(row.storeName)}
                          aria-label={`Öffnungszeiten für ${row.storeName} bearbeiten`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    {/* Rechte Zeitschiene */}
                    <div className="relative flex flex-col justify-center border-l border-[var(--border-hairline)] px-3 py-3">
                      <div className="relative h-10 w-full overflow-hidden rounded-md bg-[var(--bg-canvas)]">
                        {/* Stundengitter */}
                        {hourTicks.map((tick) => (
                          <div
                            key={tick}
                            className="pointer-events-none absolute top-0 bottom-0 w-px bg-[var(--border-hairline)]/65"
                            style={{ left: `${toPercent(tick)}%` }}
                          />
                        ))}

                        {/* Phasen-Zeitfenster (schattiertes Band) */}
                        {timeline.phaseWindow && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute top-0 bottom-0 border-x border-[var(--accent-plan)]/40 bg-[var(--accent-plan-tint)]/80"
                            style={{ left: `${phaseLeft}%`, width: `${phaseWidth}%` }}
                          />
                        )}

                        {/* Laden-Öffnungszeit (neutraler Hintergrundbalken) */}
                        {evaluation.openMin !== null && evaluation.closeMin !== null && (
                          <div
                            aria-hidden="true"
                            title={`Geöffnet: ${evaluation.range?.open}–${evaluation.range?.close}`}
                            className="absolute top-2.5 bottom-2.5 rounded bg-[var(--ink-secondary)]/20"
                            style={{ left: `${openLeft}%`, width: `${openWidth}%` }}
                          />
                        )}

                        {/* Erlaubte Überlappung */}
                        {(evaluation.status === 'open' || evaluation.status === 'tight') && (
                          <div
                            aria-hidden="true"
                            className={`absolute top-2 bottom-2 rounded shadow-xs ${accentBarClass}`}
                            style={{ left: `${overlapLeft}%`, width: `${overlapWidth}%` }}
                          />
                        )}

                        {/* Vorgeschlagener Besuchs-Slot (feiner Unterbalken) */}
                        {suggestedSlot && (
                          <div
                            aria-hidden="true"
                            title={`Vorschlag: ${formatMinutesToTime(suggestedSlot.startMin)}–${formatMinutesToTime(suggestedSlot.endMin)}`}
                            className="absolute bottom-0.5 h-1 rounded-full bg-white/90"
                            style={{ left: `${slotLeft}%`, width: `${slotWidth}%` }}
                          />
                        )}

                        {/* Status-Label für geschlossene / unbekannte / außerhalb liegende Läden */}
                        {evaluation.status === 'closed-day' && (
                          <div className="absolute inset-0 flex items-center justify-center px-2">
                            <span className="rounded-full bg-[var(--signal-danger-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--signal-danger)]">
                              Geschlossen am {WEEKDAY_LABELS[activeDay]}
                            </span>
                          </div>
                        )}
                        {evaluation.status === 'outside-window' && (
                          <div className="absolute inset-0 flex items-center justify-center px-2">
                            <span className="rounded-full bg-[var(--signal-warn-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--signal-warn)]">
                              Außerhalb Zeitfenster ({evaluation.range?.open}–{evaluation.range?.close})
                            </span>
                          </div>
                        )}
                        {evaluation.status === 'unknown' && (
                          <div className="absolute inset-0 flex items-center justify-center px-2">
                            <span className="rounded-full bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                              Öffnungszeiten fehlen
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Präzise Textzeile unter dem Balken */}
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                        <span className="text-[var(--ink-secondary)]">
                          {evaluation.range
                            ? `Geöffnet ${WEEKDAY_LABELS[activeDay]}: ${evaluation.range.open}–${evaluation.range.close}`
                            : evaluation.status === 'closed-day'
                              ? `Am ${WEEKDAY_LONG_LABELS[activeDay]} geschlossen`
                              : 'Keine Öffnungszeiten hinterlegt'}
                        </span>

                        {(evaluation.status === 'open' || evaluation.status === 'tight') &&
                          evaluation.overlapStartMin !== null &&
                          evaluation.overlapEndMin !== null && (
                            <span
                              className={`font-semibold ${
                                isTight
                                  ? 'text-[var(--signal-warn)]'
                                  : isLocked
                                    ? 'text-[var(--accent-lock)]'
                                    : 'text-[var(--accent-plan)]'
                              }`}
                            >
                              Erlaubt: {formatMinutesToTime(evaluation.overlapStartMin)}–
                              {formatMinutesToTime(evaluation.overlapEndMin)} (
                              {formatDuration(evaluation.allowedMinutes)})
                              {isTight && ' · Zeit knapp'}
                              {suggestedSlot && (
                                <span className="ml-2 font-normal text-[var(--ink-secondary)]">
                                  · Vorschlag {formatMinutesToTime(suggestedSlot.startMin)}–
                                  {formatMinutesToTime(suggestedSlot.endMin)}
                                </span>
                              )}
                            </span>
                          )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Legende */}
            <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 px-4 py-2 text-[11px] text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-sm border border-[var(--accent-plan)]/40 bg-[var(--accent-plan-tint)]" />
                Phasen-Zeitfenster
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-sm bg-[var(--ink-secondary)]/20" />
                Reguläre Öffnungszeit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-4 rounded-sm ${
                    isLocked ? 'bg-[var(--accent-lock)]' : 'bg-[var(--accent-plan)]'
                  }`}
                />
                Erlaubte Einkaufszeit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-4 rounded-sm bg-[var(--signal-warn)]" />
                Zeit knapp
              </span>
            </div>
          </div>

          {/* Mobile: Gestapelte Zeitplan-Karten (kein horizontaler Overflow) */}
          <div data-testid="mobile-shopping-timeline" className="space-y-3 lg:hidden">
            {timeline.rows.map((row) => {
              const { evaluation, store, itemCount, suggestedSlot } = row
              const openLeft =
                evaluation.openMin !== null ? toPercent(evaluation.openMin) : 0
              const openWidth =
                evaluation.openMin !== null && evaluation.closeMin !== null
                  ? Math.max(2, toPercent(evaluation.closeMin) - openLeft)
                  : 0
              const overlapLeft =
                evaluation.overlapStartMin !== null ? toPercent(evaluation.overlapStartMin) : 0
              const overlapWidth =
                evaluation.overlapStartMin !== null && evaluation.overlapEndMin !== null
                  ? Math.max(2, toPercent(evaluation.overlapEndMin) - overlapLeft)
                  : 0
              const phaseLeft = timeline.phaseWindow
                ? toPercent(timeline.phaseWindow.startMin)
                : 0
              const phaseWidth = timeline.phaseWindow
                ? toPercent(timeline.phaseWindow.endMin) - phaseLeft
                : 0

              const badge = (() => {
                switch (evaluation.status) {
                  case 'closed-day':
                    return {
                      text: `Geschlossen (${WEEKDAY_LABELS[activeDay]})`,
                      cls: 'bg-[var(--signal-danger-tint)] text-[var(--signal-danger)]',
                    }
                  case 'outside-window':
                    return {
                      text: 'Außerhalb Fenster',
                      cls: 'bg-[var(--signal-warn-tint)] text-[var(--signal-warn)]',
                    }
                  case 'tight':
                    return {
                      text: 'Zeit knapp',
                      cls: 'bg-[var(--signal-warn-tint)] text-[var(--signal-warn)]',
                    }
                  case 'unknown':
                    return {
                      text: 'Keine Zeiten',
                      cls: 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]',
                    }
                  case 'open':
                    return {
                      text: `${formatDuration(evaluation.allowedMinutes)}`,
                      cls: isLocked
                        ? 'bg-[var(--accent-lock-tint)] text-[var(--accent-lock)]'
                        : 'bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]',
                    }
                }
              })()

              return (
                <article
                  key={row.storeName}
                  data-testid={`mobile-timeline-store-${row.storeName}`}
                  className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`mobile-timeline-open-${row.storeName}`}
                          onClick={() => onSelectStoreInFocus(row.storeName)}
                          className="group inline-flex min-h-[32px] max-w-full items-center gap-1.5 text-left text-sm font-bold text-[var(--ink-primary)] hover:text-[var(--accent-plan)]"
                        >
                          <Store
                            className="h-3.5 w-3.5 shrink-0 text-[var(--accent-plan)]"
                            aria-hidden="true"
                          />
                          <span className="truncate group-hover:underline">{row.storeName}</span>
                        </button>
                        <span
                          className={`rounded-full px-2 py-0.5 tabular-nums text-[11px] font-semibold ${badge.cls}`}
                        >
                          {badge.text}
                        </span>
                      </div>
                      <p className="mt-1 tabular-nums text-xs text-[var(--ink-secondary)]">
                        {itemCount.done}/{itemCount.total} erledigt
                        {store?.estimatedDurationMin !== undefined
                          ? ` · ~${formatDuration(store.estimatedDurationMin)}`
                          : ''}
                      </p>
                    </div>

                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => onEditStore(row.storeName)}
                        aria-label={`Öffnungszeiten für ${row.storeName} bearbeiten`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* Mini-Zeitbalken */}
                  <div className="mt-3">
                    <div className="relative h-5 w-full overflow-hidden rounded bg-[var(--bg-canvas)]">
                      {timeline.phaseWindow && (
                        <div
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 border-x border-[var(--accent-plan)]/35 bg-[var(--accent-plan-tint)]"
                          style={{ left: `${phaseLeft}%`, width: `${phaseWidth}%` }}
                        />
                      )}
                      {evaluation.openMin !== null && evaluation.closeMin !== null && (
                        <div
                          aria-hidden="true"
                          className="absolute top-1.5 bottom-1.5 rounded bg-[var(--ink-secondary)]/25"
                          style={{ left: `${openLeft}%`, width: `${openWidth}%` }}
                        />
                      )}
                      {(evaluation.status === 'open' || evaluation.status === 'tight') && (
                        <div
                          aria-hidden="true"
                          className={`absolute top-1 bottom-1 rounded ${
                            evaluation.status === 'tight'
                              ? 'bg-[var(--signal-warn)]'
                              : isLocked
                                ? 'bg-[var(--accent-lock)]'
                                : 'bg-[var(--accent-plan)]'
                          }`}
                          style={{ left: `${overlapLeft}%`, width: `${overlapWidth}%` }}
                        />
                      )}
                    </div>
                    <div className="mt-1 flex justify-between tabular-nums text-[10px] text-[var(--ink-secondary)]">
                      <span>{formatMinutesToTime(timeline.axisStartMin)}</span>
                      <span>
                        {formatMinutesToTime(
                          Math.round((timeline.axisStartMin + timeline.axisEndMin) / 2),
                        )}
                      </span>
                      <span>{formatMinutesToTime(timeline.axisEndMin)}</span>
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-0.5 text-xs tabular-nums">
                    <p className="text-[var(--ink-secondary)]">
                      {evaluation.range
                        ? `Öffnung ${WEEKDAY_LABELS[activeDay]}: ${evaluation.range.open}–${evaluation.range.close}`
                        : evaluation.status === 'closed-day'
                          ? `Am ${WEEKDAY_LONG_LABELS[activeDay]} geschlossen.`
                          : 'Keine Öffnungszeiten hinterlegt.'}
                    </p>
                    {(evaluation.status === 'open' || evaluation.status === 'tight') &&
                      evaluation.overlapStartMin !== null &&
                      evaluation.overlapEndMin !== null && (
                        <p className="font-semibold text-[var(--ink-primary)]">
                          Erlaubt: {formatMinutesToTime(evaluation.overlapStartMin)}–
                          {formatMinutesToTime(evaluation.overlapEndMin)} (
                          {formatDuration(evaluation.allowedMinutes)})
                          {suggestedSlot
                            ? ` · Vorschlag ${formatMinutesToTime(suggestedSlot.startMin)}–${formatMinutesToTime(suggestedSlot.endMin)}`
                            : ''}
                        </p>
                      )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectStoreInFocus(row.storeName)}
                    className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors active:bg-[var(--bg-subtle)]"
                  >
                    <Store className="h-3.5 w-3.5 text-[var(--accent-plan)]" aria-hidden="true" />
                    Artikel in {row.storeName} öffnen
                  </button>
                </article>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
