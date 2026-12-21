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

export type ShoppingPhase = string

export interface ShoppingPhaseConfig {
  id: string
  shortLabel: string
  title: string
  subtitle?: string
  hint?: string
  plannedDay?: Weekday
  windowStart?: string
  windowEnd?: string
  order: number
}

export const DEFAULT_SHOPPING_PHASES: readonly ShoppingPhaseConfig[] = [
  {
    id: 'A-sa-vormittag',
    shortLabel: 'Phase A',
    title: 'Sa Vormittag',
    subtitle: '02.01., 09:00–11:40 · Vor Schlüssel',
    hint: 'Cluster Furuset / Alnabru (IKEA Furuset ab 10:00, Coop Obs ab 08:00, Normal im Furuset Senter ab 10:00).',
    plannedDay: 'sa',
    windowStart: '09:00',
    windowEnd: '11:40',
    order: 0,
  },
  {
    id: 'B-sa-nachmittag',
    shortLabel: 'Phase B',
    title: 'Sa Nachmittag',
    subtitle: '02.01., 15:00–18:00 · Nach Zimmer-Check',
    hint: 'Erst im Wohnheim prüfen, was da ist – Supermarkt-Einkauf ist Pflicht vor dem geschlossenen Sonntag!',
    plannedDay: 'sa',
    windowStart: '15:00',
    windowEnd: '18:00',
    order: 1,
  },
  {
    id: 'C-woche-1',
    shortLabel: 'Phase C',
    title: 'Erste Woche',
    subtitle: '04.–10.01. · Winter & Sport',
    hint: 'Brodder bei Glätte + Supplements (Online-Shops oder vor Ort in Oslo).',
    plannedDay: 'mo',
    windowStart: '10:00',
    windowEnd: '18:00',
    order: 2,
  },
  {
    id: 'D-sommer',
    shortLabel: 'Phase D',
    title: 'Sommer',
    subtitle: 'Mai/Juni · Nordnorwegen-Roadtrip',
    hint: 'Erst kurz vor dem Sommer-Roadtrip besorgen.',
    plannedDay: 'sa',
    windowStart: '10:00',
    windowEnd: '16:00',
    order: 3,
  },
]

export const SHOPPING_PHASES = [
  'A-sa-vormittag',
  'B-sa-nachmittag',
  'C-woche-1',
  'D-sommer',
] as const

export const SHOPPING_PHASE_LABELS: Record<string, string> = {
  'A-sa-vormittag': 'Phase A · Sa Vormittag',
  'B-sa-nachmittag': 'Phase B · Sa Nachmittag',
  'C-woche-1': 'Phase C · Woche 1',
  'D-sommer': 'Phase D · Sommer',
}

export interface ShoppingItem {
  id: string
  name: string
  phase: ShoppingPhase
  store: string
  note?: string
  bought: boolean
}

export type PlanStage = string

export interface ArrivalStageConfig {
  id: string
  shortLabel: string
  dateLabel?: string
  title: string
  hint?: string
  order: number
}

export const DEFAULT_ARRIVAL_STAGES: readonly ArrivalStageConfig[] = [
  {
    id: 'tag-1-einzug',
    shortLabel: 'Tag 1',
    dateLabel: 'Sa, 02.01.',
    title: 'Einzug & Shopping',
    hint: 'Letzter regulärer Einkaufstag vor dem geschlossenen Sonntag – gültigen Ausweis/Reisepass zur SiO-Schlüsselabholung mitnehmen.',
    order: 0,
  },
  {
    id: 'tag-2-sonntag',
    shortLabel: 'Tag 2',
    dateLabel: 'So, 03.01.',
    title: 'Ankommen & Online-Orga',
    hint: 'Fast alle regulären Geschäfte sind geschlossen (nur kleine Søndagsåpent-Supermärkte wie Joker/Bunnpris offen).',
    order: 1,
  },
  {
    id: 'woche-1',
    shortLabel: 'Woche 1',
    dateLabel: '04.–10.01.',
    title: 'Uni, UDI & Alltag',
    hint: 'Für den UDI-Termin: Ausweis/Reisepass, Zulassungsbescheid, Mietvertrag, EHIC/Auslands-KV & Grant Agreement bereithalten.',
    order: 2,
  },
]

export const PLAN_STAGES = [
  'vorab',
  'tag-1-einzug',
  'tag-2-sonntag',
  'woche-1',
] as const

export const PLAN_STAGE_LABELS: Record<string, string> = {
  vorab: 'Vorab (bis 31.12.)',
  'tag-1-einzug': 'Tag 1 · Einzug (02.01.)',
  'tag-2-sonntag': 'Tag 2 · Sonntag (03.01.)',
  'woche-1': 'Woche 1 (04.–10.01.)',
}

export interface PlanTask {
  id: string
  stage: PlanStage
  timeWindow?: string
  title: string
  note?: string
  done: boolean
}

export const PACKING_MODES = ['outbound', 'return'] as const

export type PackingMode = (typeof PACKING_MODES)[number]

export const APP_PHASES = ['vorab', 'packen', 'einkaufen', 'ankunft'] as const

export type AppPhase = (typeof APP_PHASES)[number]

export const APP_PHASE_LABELS: Record<AppPhase, string> = {
  vorab: 'Vorab',
  packen: 'Packen',
  einkaufen: 'Einkaufen',
  ankunft: 'Ankunft',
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
  shoppingPhases?: ShoppingPhaseConfig[]
  stores?: StoreLocation[]
  shoppingItems: ShoppingItem[]
  arrivalStages?: ArrivalStageConfig[]
  planTasks: PlanTask[]
}

export function getSortedShoppingPhases(plan: PortablePlanFile): ShoppingPhaseConfig[] {
  const source =
    plan.shoppingPhases && plan.shoppingPhases.length > 0
      ? plan.shoppingPhases
      : DEFAULT_SHOPPING_PHASES
  return source
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((phase, index) => ({ ...phase, order: index }))
}

export function getSortedArrivalStages(plan: PortablePlanFile): ArrivalStageConfig[] {
  const source =
    plan.arrivalStages && plan.arrivalStages.length > 0
      ? plan.arrivalStages
      : DEFAULT_ARRIVAL_STAGES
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
