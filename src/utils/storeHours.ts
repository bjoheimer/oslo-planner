import type {
  ShoppingPhaseConfig,
  StoreLocation,
  TimeRange,
  Weekday,
} from '../types.ts'
import { WEEKDAYS } from '../types.ts'

const STRICT_TIME_RE = /^(\d{2}):(\d{2})$/

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = STRICT_TIME_RE.exec(hhmm.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null
  if (hours === 24 && minutes === 0) return 1440
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  return hours * 60 + minutes
}

export function formatMinutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(minutes)))
  const h = Math.floor(clamped / 60)
  const m = clamped % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function formatDuration(minutes: number): string {
  const rounded = Math.max(0, Math.round(minutes))
  const hours = Math.floor(rounded / 60)
  const mins = rounded % 60
  if (hours === 0) return `${mins} Min.`
  if (mins === 0) return `${hours} Std.`
  return `${hours} Std. ${mins} Min.`
}

export function isValidTimeRange(range: TimeRange): boolean {
  const openMin = parseTimeToMinutes(range.open)
  const closeMin = parseTimeToMinutes(range.close)
  return openMin !== null && closeMin !== null && closeMin > openMin
}

export function findStoreByName(
  stores: StoreLocation[] | undefined,
  name: string,
): StoreLocation | undefined {
  if (!stores || stores.length === 0) return undefined
  const needle = name.trim().toLocaleLowerCase('de')
  return stores.find((s) => s.name.trim().toLocaleLowerCase('de') === needle)
}

export function hasConfiguredHours(store: StoreLocation | undefined): boolean {
  if (!store?.openingHours) return false
  return Object.keys(store.openingHours).length > 0
}

export function summarizeOpeningHours(store: StoreLocation | undefined): string {
  if (!store?.openingHours) return 'Keine Zeiten hinterlegt'
  const entries = WEEKDAYS.map((day) => ({
    day,
    range: store.openingHours?.[day] ?? null,
  }))
  const configured = entries.filter((e) => store.openingHours && e.day in store.openingHours)
  if (configured.length === 0) return 'Keine Zeiten hinterlegt'

  const openDays = entries.filter((e) => e.range !== null)
  if (openDays.length === 0) return 'Täglich geschlossen'

  const firstKey = `${openDays[0].range!.open}–${openDays[0].range!.close}`
  const allSame = openDays.every((e) => `${e.range!.open}–${e.range!.close}` === firstKey)
  if (allSame && openDays.length === 7) {
    return firstKey === '00:00–23:59' || firstKey === '00:00–24:00'
      ? 'Täglich 24/7'
      : `Mo–So ${firstKey}`
  }
  const monSatOpen = entries.slice(0, 6).every((e) => e.range !== null)
  const sunClosed = entries[6].range === null
  if (allSame && monSatOpen && sunClosed) {
    return `Mo–Sa ${firstKey} · So zu`
  }
  const first = openDays[0]
  return `${openDays.length} Tage/Woche · z. B. ${first.range!.open}–${first.range!.close}`
}

export type StoreDayStatus =
  | 'open'
  | 'tight'
  | 'outside-window'
  | 'closed-day'
  | 'unknown'

export interface StoreDayEvaluation {
  status: StoreDayStatus
  range: TimeRange | null
  openMin: number | null
  closeMin: number | null
  overlapStartMin: number | null
  overlapEndMin: number | null
  allowedMinutes: number
  estimatedDurationMin?: number
}

export function evaluateStoreForDay(
  store: StoreLocation | undefined,
  day: Weekday,
  phaseWindow?: { startMin: number; endMin: number } | null,
): StoreDayEvaluation {
  const estimatedDurationMin = store?.estimatedDurationMin

  if (!hasConfiguredHours(store)) {
    return {
      status: 'unknown',
      range: null,
      openMin: null,
      closeMin: null,
      overlapStartMin: null,
      overlapEndMin: null,
      allowedMinutes: 0,
      estimatedDurationMin,
    }
  }

  const range = store?.openingHours?.[day] ?? null
  if (!range || !isValidTimeRange(range)) {
    return {
      status: 'closed-day',
      range: null,
      openMin: null,
      closeMin: null,
      overlapStartMin: null,
      overlapEndMin: null,
      allowedMinutes: 0,
      estimatedDurationMin,
    }
  }

  const openMin = parseTimeToMinutes(range.open)!
  const closeMin = parseTimeToMinutes(range.close)!

  let overlapStartMin = openMin
  let overlapEndMin = closeMin
  if (phaseWindow) {
    overlapStartMin = Math.max(openMin, phaseWindow.startMin)
    overlapEndMin = Math.min(closeMin, phaseWindow.endMin)
  }

  const allowedMinutes = Math.max(0, overlapEndMin - overlapStartMin)

  if (phaseWindow && allowedMinutes <= 0) {
    return {
      status: 'outside-window',
      range,
      openMin,
      closeMin,
      overlapStartMin: null,
      overlapEndMin: null,
      allowedMinutes: 0,
      estimatedDurationMin,
    }
  }

  if (estimatedDurationMin !== undefined && allowedMinutes < estimatedDurationMin) {
    return {
      status: 'tight',
      range,
      openMin,
      closeMin,
      overlapStartMin,
      overlapEndMin,
      allowedMinutes,
      estimatedDurationMin,
    }
  }

  return {
    status: 'open',
    range,
    openMin,
    closeMin,
    overlapStartMin,
    overlapEndMin,
    allowedMinutes,
    estimatedDurationMin,
  }
}

export interface TimelineStoreRow {
  storeName: string
  store?: StoreLocation
  itemCount: { done: number; total: number }
  evaluation: StoreDayEvaluation
  suggestedSlot?: { startMin: number; endMin: number }
}

export interface PhaseTimelineResult {
  phaseWindow: { startMin: number; endMin: number; start: string; end: string } | null
  phaseWindowDurationMin: number
  axisStartMin: number
  axisEndMin: number
  rows: TimelineStoreRow[]
  totalEstimatedMin: number
  exceedsPhaseWindow: boolean
  closedCount: number
  conflictCount: number
  unconfiguredCount: number
}

export function computePhaseTimeline(params: {
  phase: ShoppingPhaseConfig
  day: Weekday
  storeNames: string[]
  stores: StoreLocation[]
  itemCounts: Record<string, { done: number; total: number }>
}): PhaseTimelineResult {
  const { phase, day, storeNames, stores, itemCounts } = params

  const startMin = phase.windowStart ? parseTimeToMinutes(phase.windowStart) : null
  const endMin = phase.windowEnd ? parseTimeToMinutes(phase.windowEnd) : null
  const phaseWindow =
    startMin !== null && endMin !== null && endMin > startMin
      ? {
          startMin,
          endMin,
          start: phase.windowStart!,
          end: phase.windowEnd!,
        }
      : null

  const rows: TimelineStoreRow[] = storeNames.map((storeName) => {
    const store = findStoreByName(stores, storeName)
    const evaluation = evaluateStoreForDay(store, day, phaseWindow)
    return {
      storeName,
      store,
      itemCount: itemCounts[storeName] ?? { done: 0, total: 0 },
      evaluation,
    }
  })

  // Achsenbereich sinnvoll über Phasenfenster & relevante Ladenzeiten spannen
  let minBound = phaseWindow ? phaseWindow.startMin : 7 * 60
  let maxBound = phaseWindow ? phaseWindow.endMin : 22 * 60
  for (const row of rows) {
    if (row.evaluation.openMin !== null && row.evaluation.closeMin !== null) {
      // Für 24/7-Einträge (00:00–23:59/24:00) die Achse nicht unnötig komplett strecken
      const isAllDay = row.evaluation.openMin === 0 && row.evaluation.closeMin >= 1439
      if (!isAllDay) {
        minBound = Math.min(minBound, row.evaluation.openMin)
        maxBound = Math.max(maxBound, row.evaluation.closeMin)
      }
    }
  }
  const axisStartMin = Math.max(0, Math.floor(minBound / 60) * 60)
  const axisEndMin = Math.min(1440, Math.max(axisStartMin + 60, Math.ceil(maxBound / 60) * 60))

  // Greedy-Sequenz für vorgeschlagene Besuchs-Slots innerhalb der erlaubten Zeit
  const schedulable = rows
    .filter(
      (r) =>
        (r.evaluation.status === 'open' || r.evaluation.status === 'tight') &&
        r.evaluation.overlapStartMin !== null &&
        r.evaluation.overlapEndMin !== null &&
        r.evaluation.allowedMinutes > 0,
    )
    .slice()
    .sort((a, b) => {
      const startDiff = (a.evaluation.overlapStartMin ?? 0) - (b.evaluation.overlapStartMin ?? 0)
      if (startDiff !== 0) return startDiff
      return (a.evaluation.overlapEndMin ?? 0) - (b.evaluation.overlapEndMin ?? 0)
    })

  let cursor = phaseWindow ? phaseWindow.startMin : axisStartMin
  for (const row of schedulable) {
    const overlapStart = row.evaluation.overlapStartMin!
    const overlapEnd = row.evaluation.overlapEndMin!
    const desired = row.evaluation.estimatedDurationMin ?? 20
    const slotStart = Math.max(cursor, overlapStart)
    if (slotStart < overlapEnd) {
      const slotEnd = Math.min(overlapEnd, slotStart + desired)
      if (slotEnd > slotStart) {
        row.suggestedSlot = { startMin: slotStart, endMin: slotEnd }
        cursor = slotEnd
      }
    }
  }

  let totalEstimatedMin = 0
  let closedCount = 0
  let conflictCount = 0
  let unconfiguredCount = 0

  for (const row of rows) {
    if (row.evaluation.status === 'closed-day') closedCount += 1
    if (row.evaluation.status === 'outside-window' || row.evaluation.status === 'tight') {
      conflictCount += 1
    }
    if (row.evaluation.status === 'unknown') unconfiguredCount += 1
    if (row.store?.estimatedDurationMin !== undefined) {
      totalEstimatedMin += row.store.estimatedDurationMin
    }
  }

  const phaseWindowDurationMin = phaseWindow ? phaseWindow.endMin - phaseWindow.startMin : 0
  const exceedsPhaseWindow =
    phaseWindow !== null && totalEstimatedMin > 0 && totalEstimatedMin > phaseWindowDurationMin

  return {
    phaseWindow,
    phaseWindowDurationMin,
    axisStartMin,
    axisEndMin,
    rows,
    totalEstimatedMin,
    exceedsPhaseWindow,
    closedCount,
    conflictCount,
    unconfiguredCount,
  }
}
