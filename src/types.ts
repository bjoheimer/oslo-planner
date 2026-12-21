export const CONTAINER_CATEGORIES = [
  'on-body',
  'carry-on',
  'checked',
  'parents-later',
] as const

export type ContainerCategory = (typeof CONTAINER_CATEGORIES)[number]

export const CONTAINER_CATEGORY_LABELS: Record<ContainerCategory, string> = {
  'on-body': 'Am Körper',
  'carry-on': 'Handgepäck',
  checked: 'Aufgabekoffer',
  'parents-later': 'Nachlieferung',
}

export interface Container {
  id: string
  name: string
  category: ContainerCategory
  maxWeightKg?: number
  tareWeightKg?: number
  maxVolumeL?: number
  note?: string
  order: number
}

export const PACKING_PURPOSES = [
  'alltag',
  'technik-uni',
  'wohnen',
  'kosmetik-medizin',
  'sport-sauna',
  'wandern',
  'dokumente',
] as const

export type PackingPurpose = (typeof PACKING_PURPOSES)[number]

export const PACKING_PURPOSE_LABELS: Record<PackingPurpose, string> = {
  alltag: 'Alltag',
  'technik-uni': 'Technik / Uni',
  wohnen: 'Wohnen',
  'kosmetik-medizin': 'Kosmetik / Medizin',
  'sport-sauna': 'Sport / Sauna',
  wandern: 'Wandern',
  dokumente: 'Dokumente',
}

export const ITEM_SUB_TYPES = [
  'oberteil',
  'unterteil',
  'jacke',
  'schuhe',
  'unterwaesche-socken',
  'accessoire',
  'elektronik',
  'pflege-medizin',
  'dokument',
  'ausruestung',
] as const

export type ItemSubType = (typeof ITEM_SUB_TYPES)[number]

export const ITEM_SUB_TYPE_LABELS: Record<ItemSubType, string> = {
  oberteil: 'Oberteil',
  unterteil: 'Unterteil',
  jacke: 'Jacke / Mantel',
  schuhe: 'Schuhe',
  'unterwaesche-socken': 'Unterwäsche & Socken',
  accessoire: 'Accessoire',
  elektronik: 'Elektronik',
  'pflege-medizin': 'Pflege / Medizin',
  dokument: 'Dokument',
  ausruestung: 'Ausrüstung',
}

export interface PackingItem {
  id: string
  name: string
  quantity: string
  containerId: string
  purpose: PackingPurpose
  subType: ItemSubType
  estimatedWeightG?: number
  estimatedVolumeL?: number
  note?: string
  packedOutbound: boolean
  packedReturn: boolean
}

export const WEEKDAYS = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'] as const

export type Weekday = (typeof WEEKDAYS)[number]

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mo: 'Mo',
  tu: 'Di',
  we: 'Mi',
  th: 'Do',
  fr: 'Fr',
  sa: 'Sa',
  su: 'So',
}

export const WEEKDAY_LONG_LABELS: Record<Weekday, string> = {
  mo: 'Montag',
  tu: 'Dienstag',
  we: 'Mittwoch',
  th: 'Donnerstag',
  fr: 'Freitag',
  sa: 'Samstag',
  su: 'Sonntag',
}

export interface TimeRange {
  open: string
  close: string
}

export interface StoreLocation {
  id: string
  name: string
  address?: string
  openingHours?: Partial<Record<Weekday, TimeRange | null>>
  estimatedDurationMin?: number
  lat?: number
  lng?: number
  note?: string
}

export const UNASSIGNED_SHOPPING_STAGE = 'unassigned' as const

export type ShoppingPhase = string

export interface GeoPoint {
  label: string
  lat: number
  lng: number
}

export interface TripStage {
  id: string
  shortLabel: string
  title: string
  dateLabel?: string
  hint?: string
  plannedDay?: Weekday
  windowStart?: string
  windowEnd?: string
  startPoint?: GeoPoint
  endPoint?: GeoPoint
  order: number
}

export const DEFAULT_TRIP_STAGES: readonly TripStage[] = [
  {
    id: 'tag-1-einzug',
    shortLabel: 'Tag 1',
    dateLabel: 'Sa, 02.01.',
    title: 'Einzug & Shopping',
    hint: 'Letzter regulärer Einkaufstag vor dem geschlossenen Sonntag – gültigen Ausweis/Reisepass zur Schlüsselabholung mitnehmen.',
    plannedDay: 'sa',
    windowStart: '09:00',
    windowEnd: '18:00',
    order: 0,
  },
  {
    id: 'tag-2-sonntag',
    shortLabel: 'Tag 2',
    dateLabel: 'So, 03.01.',
    title: 'Ankommen & Online-Orga',
    hint: 'Fast alle regulären Geschäfte sind geschlossen (nur kleine Søndagsåpent-Supermärkte offen).',
    plannedDay: 'su',
    order: 1,
  },
  {
    id: 'woche-1',
    shortLabel: 'Woche 1',
    dateLabel: '04.–10.01.',
    title: 'Uni, Behörden & Alltag',
    hint: 'Für Termine bereithalten: Ausweis/Reisepass, Zulassungsbescheid, Mietvertrag, EHIC/Auslands-KV & Grant Agreement.',
    plannedDay: 'mo',
    windowStart: '10:00',
    windowEnd: '18:00',
    order: 2,
  },
  {
    id: 'sommer',
    shortLabel: 'Sommer',
    dateLabel: 'Mai/Juni',
    title: 'Roadtrip & Später',
    hint: 'Erst kurz vor dem Sommer-Roadtrip oder für spätere Besorgungen.',
    plannedDay: 'sa',
    windowStart: '10:00',
    windowEnd: '16:00',
    order: 3,
  },
]

export interface ShoppingItem {
  id: string
  name: string
  phase: ShoppingPhase
  store: string
  note?: string
  bought: boolean
}

export type PlanStage = string

export interface PlanTask {
  id: string
  stage: PlanStage
  timeWindow?: string
  title: string
  linkedStore?: string
  lat?: number
  lng?: number
  note?: string
  done: boolean
}

export const PACKING_MODES = ['outbound', 'return'] as const

export type PackingMode = (typeof PACKING_MODES)[number]

export const APP_PHASES = ['vorab', 'packen', 'fahrplan'] as const

export type AppPhase = (typeof APP_PHASES)[number]

export const APP_PHASE_LABELS: Record<AppPhase, string> = {
  vorab: 'Vorab',
  packen: 'Packen',
  fahrplan: 'Fahrplan',
}

/** Portable Datei – Source of Truth (oslo-plan.json) */
export interface PortablePlanFile {
  schemaVersion: 1
  planId: string
  planTitle: string
  updatedAt: string
  isPackingLocked: boolean
  lockedAt?: string
  packingMode: PackingMode
  containers: Container[]
  packingItems: PackingItem[]
  tripStages?: TripStage[]
  stores?: StoreLocation[]
  shoppingItems: ShoppingItem[]
  planTasks: PlanTask[]
}

export function getSortedTripStages(plan: PortablePlanFile): TripStage[] {
  const source =
    plan.tripStages && plan.tripStages.length > 0 ? plan.tripStages : DEFAULT_TRIP_STAGES
  return source
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((stage, index) => ({ ...stage, order: index }))
}

// --- Storage- & UI-Hilfstypen (nicht Teil von PortablePlanFile) ---

export type PlanValidationResult =
  | { ok: true; data: PortablePlanFile }
  | { ok: false; errors: string[] }

export interface WorkingCacheRecord {
  plan: PortablePlanFile
  fileName: string | null
  isDirty: boolean
  lastSavedAt: string | null
  cachedAt: string
}

export type ImportConflictReason = 'dirty-local-changes' | 'local-newer'

export interface FileSystemWritableFileStreamLike {
  write(data: string | Blob): Promise<void>
  close(): Promise<void>
}

export interface FileSystemFileHandleLike {
  readonly name: string
  getFile(): Promise<File>
  createWritable(): Promise<FileSystemWritableFileStreamLike>
  queryPermission?: (descriptor?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>
  requestPermission?: (descriptor?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>
}

export interface PendingImportConflict {
  reason: ImportConflictReason
  localUpdatedAt: string
  incomingUpdatedAt: string
  incomingFileName: string
  incomingPlan: PortablePlanFile
  incomingHandle: FileSystemFileHandleLike | null
}
