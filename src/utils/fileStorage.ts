import {
  CONTAINER_CATEGORIES,
  DEFAULT_ARRIVAL_STAGES,
  DEFAULT_SHOPPING_PHASES,
  ITEM_SUB_TYPES,
  PACKING_MODES,
  PACKING_PURPOSES,
} from '../types.ts'
import type {
  ArrivalStageConfig,
  Container,
  FileSystemFileHandleLike,
  ImportConflictReason,
  PackingItem,
  PlanTask,
  PlanValidationResult,
  PortablePlanFile,
  ShoppingItem,
  ShoppingPhaseConfig,
  WorkingCacheRecord,
} from '../types.ts'

const LOCAL_STORAGE_KEY = 'oslo-planner-working-cache-v1'
const IDB_NAME = 'oslo-planner-cache'
const IDB_STORE = 'working-state'
const IDB_KEY = 'current'
const IDB_HANDLE_KEY = 'file-handle'
const DEFAULT_FILE_NAME = 'oslo-plan.json'

interface FilePickerAcceptType {
  description?: string
  accept: Record<string, string[]>
}

interface WindowWithFileSystemAccess extends Window {
  showOpenFilePicker?: (options?: {
    multiple?: boolean
    types?: FilePickerAcceptType[]
    excludeAcceptAllOption?: boolean
  }) => Promise<FileSystemFileHandleLike[]>
  showSaveFilePicker?: (options?: {
    suggestedName?: string
    types?: FilePickerAcceptType[]
    excludeAcceptAllOption?: boolean
  }) => Promise<FileSystemFileHandleLike>
}

const JSON_PICKER_TYPES: FilePickerAcceptType[] = [
  {
    description: 'Oslo Plan JSON-Datei',
    accept: { 'application/json': ['.json'] },
  },
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isValidIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function isOneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
}

function ensureJsonExtension(name: string | null | undefined): string {
  const trimmed = name?.trim()
  if (!trimmed) return DEFAULT_FILE_NAME
  return trimmed.toLowerCase().endsWith('.json') ? trimmed : `${trimmed}.json`
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof DOMException && error.name === 'AbortError') ||
    (error instanceof Error && error.name === 'AbortError')
  )
}

export function validatePortablePlanFile(input: unknown): PlanValidationResult {
  const errors: string[] = []

  if (!isRecord(input)) {
    return { ok: false, errors: ['Die Datei enthält kein gültiges JSON-Objekt.'] }
  }

  if (input.schemaVersion !== 1) {
    errors.push(
      `Nicht unterstützte schemaVersion (${String(input.schemaVersion)}). Erwartet wird 1.`,
    )
  }

  if (!isNonEmptyString(input.planId)) {
    errors.push('Pflichtfeld "planId" fehlt oder ist leer.')
  }

  if (!isNonEmptyString(input.planTitle)) {
    errors.push('Pflichtfeld "planTitle" fehlt oder ist leer.')
  }

  if (!isValidIsoTimestamp(input.updatedAt)) {
    errors.push('Pflichtfeld "updatedAt" muss ein gültiger ISO-8601-Zeitstempel sein.')
  }

  if (typeof input.isPackingLocked !== 'boolean') {
    errors.push('Pflichtfeld "isPackingLocked" muss ein Boolean sein.')
  }

  if (input.lockedAt !== undefined && !isValidIsoTimestamp(input.lockedAt)) {
    errors.push('Optionales Feld "lockedAt" muss ein gültiger ISO-8601-Zeitstempel sein.')
  }

  if (!isOneOf(PACKING_MODES, input.packingMode)) {
    errors.push(`Ungültiger packingMode (${String(input.packingMode)}).`)
  }

  const containers: Container[] = []
  const containerIds = new Set<string>()
  if (!Array.isArray(input.containers)) {
    errors.push('Pflichtfeld "containers" muss ein Array sein.')
  } else {
    input.containers.forEach((raw, index) => {
      const prefix = `containers[${index}]`
      if (!isRecord(raw)) {
        errors.push(`${prefix} ist kein Objekt.`)
        return
      }
      if (!isNonEmptyString(raw.id)) {
        errors.push(`${prefix}.id fehlt oder ist leer.`)
        return
      }
      if (containerIds.has(raw.id)) {
        errors.push(`Doppelte Container-ID "${raw.id}".`)
        return
      }
      if (!isNonEmptyString(raw.name)) {
        errors.push(`${prefix}.name fehlt oder ist leer.`)
        return
      }
      if (!isOneOf(CONTAINER_CATEGORIES, raw.category)) {
        errors.push(`${prefix}.category ist ungültig (${String(raw.category)}).`)
        return
      }
      if (
        raw.maxWeightKg !== undefined &&
        (typeof raw.maxWeightKg !== 'number' || !Number.isFinite(raw.maxWeightKg) || raw.maxWeightKg <= 0)
      ) {
        errors.push(`${prefix}.maxWeightKg muss eine positive Zahl sein.`)
        return
      }
      if (
        raw.tareWeightKg !== undefined &&
        (typeof raw.tareWeightKg !== 'number' || !Number.isFinite(raw.tareWeightKg) || raw.tareWeightKg < 0)
      ) {
        errors.push(`${prefix}.tareWeightKg muss eine nicht-negative Zahl sein.`)
        return
      }
      if (
        raw.maxVolumeL !== undefined &&
        (typeof raw.maxVolumeL !== 'number' || !Number.isFinite(raw.maxVolumeL) || raw.maxVolumeL <= 0)
      ) {
        errors.push(`${prefix}.maxVolumeL muss eine positive Zahl sein.`)
        return
      }
      if (raw.note !== undefined && typeof raw.note !== 'string') {
        errors.push(`${prefix}.note muss ein String sein.`)
        return
      }
      if (typeof raw.order !== 'number' || !Number.isFinite(raw.order)) {
        errors.push(`${prefix}.order muss eine Zahl sein.`)
        return
      }

      containerIds.add(raw.id)
      const entry: Container = {
        id: raw.id,
        name: raw.name,
        category: raw.category,
        order: raw.order,
      }
      if (raw.maxWeightKg !== undefined) entry.maxWeightKg = raw.maxWeightKg
      if (raw.tareWeightKg !== undefined) entry.tareWeightKg = raw.tareWeightKg
      if (raw.maxVolumeL !== undefined) entry.maxVolumeL = raw.maxVolumeL
      if (raw.note !== undefined) entry.note = raw.note
      containers.push(entry)
    })
  }

  const packingItems: PackingItem[] = []
  const packingIds = new Set<string>()
  if (!Array.isArray(input.packingItems)) {
    errors.push('Pflichtfeld "packingItems" muss ein Array sein.')
  } else {
    input.packingItems.forEach((raw, index) => {
      const prefix = `packingItems[${index}]`
      if (!isRecord(raw)) {
        errors.push(`${prefix} ist kein Objekt.`)
        return
      }
      if (!isNonEmptyString(raw.id)) {
        errors.push(`${prefix}.id fehlt oder ist leer.`)
        return
      }
      if (packingIds.has(raw.id)) {
        errors.push(`Doppelte Packlisten-ID "${raw.id}".`)
        return
      }
      if (!isNonEmptyString(raw.name)) {
        errors.push(`${prefix}.name fehlt oder ist leer.`)
        return
      }
      if (!isNonEmptyString(raw.quantity)) {
        errors.push(`${prefix}.quantity fehlt oder ist leer.`)
        return
      }
      if (!isNonEmptyString(raw.containerId)) {
        errors.push(`${prefix}.containerId fehlt oder ist leer.`)
        return
      }
      if (!containerIds.has(raw.containerId)) {
        errors.push(
          `${prefix}.containerId ("${raw.containerId}") verweist auf keinen vorhandenen Container.`,
        )
        return
      }
      if (!isOneOf(PACKING_PURPOSES, raw.purpose)) {
        errors.push(`${prefix}.purpose ist ungültig (${String(raw.purpose)}).`)
        return
      }
      if (!isOneOf(ITEM_SUB_TYPES, raw.subType)) {
        errors.push(`${prefix}.subType ist ungültig (${String(raw.subType)}).`)
        return
      }
      if (
        raw.estimatedWeightG !== undefined &&
        (typeof raw.estimatedWeightG !== 'number' ||
          !Number.isFinite(raw.estimatedWeightG) ||
          raw.estimatedWeightG < 0)
      ) {
        errors.push(`${prefix}.estimatedWeightG muss eine nicht-negative Zahl sein.`)
        return
      }
      if (
        raw.estimatedVolumeL !== undefined &&
        (typeof raw.estimatedVolumeL !== 'number' ||
          !Number.isFinite(raw.estimatedVolumeL) ||
          raw.estimatedVolumeL < 0)
      ) {
        errors.push(`${prefix}.estimatedVolumeL muss eine nicht-negative Zahl sein.`)
        return
      }
      if (raw.note !== undefined && typeof raw.note !== 'string') {
        errors.push(`${prefix}.note muss ein String sein.`)
        return
      }
      if (typeof raw.packedOutbound !== 'boolean') {
        errors.push(`${prefix}.packedOutbound muss ein Boolean sein.`)
        return
      }
      if (typeof raw.packedReturn !== 'boolean') {
        errors.push(`${prefix}.packedReturn muss ein Boolean sein.`)
        return
      }

      packingIds.add(raw.id)
      const entry: PackingItem = {
        id: raw.id,
        name: raw.name,
        quantity: raw.quantity,
        containerId: raw.containerId,
        purpose: raw.purpose,
        subType: raw.subType,
        packedOutbound: raw.packedOutbound,
        packedReturn: raw.packedReturn,
      }
      if (raw.estimatedWeightG !== undefined) entry.estimatedWeightG = raw.estimatedWeightG
      if (raw.estimatedVolumeL !== undefined) entry.estimatedVolumeL = raw.estimatedVolumeL
      if (raw.note !== undefined) entry.note = raw.note
      packingItems.push(entry)
    })
  }

  const shoppingPhases: ShoppingPhaseConfig[] = []
  const shoppingPhaseIds = new Set<string>()
  if (input.shoppingPhases === undefined) {
    for (const phase of DEFAULT_SHOPPING_PHASES) {
      shoppingPhases.push({ ...phase })
      shoppingPhaseIds.add(phase.id)
    }
  } else if (!Array.isArray(input.shoppingPhases) || input.shoppingPhases.length === 0) {
    errors.push('Optionales Feld "shoppingPhases" muss ein nicht-leeres Array sein.')
  } else {
    input.shoppingPhases.forEach((raw, index) => {
      const prefix = `shoppingPhases[${index}]`
      if (!isRecord(raw)) {
        errors.push(`${prefix} ist kein Objekt.`)
        return
      }
      if (!isNonEmptyString(raw.id)) {
        errors.push(`${prefix}.id fehlt oder ist leer.`)
        return
      }
      if (shoppingPhaseIds.has(raw.id)) {
        errors.push(`Doppelte Einkaufs-Phasen-ID "${raw.id}".`)
        return
      }
      if (!isNonEmptyString(raw.shortLabel)) {
        errors.push(`${prefix}.shortLabel fehlt oder ist leer.`)
        return
      }
      if (!isNonEmptyString(raw.title)) {
        errors.push(`${prefix}.title fehlt oder ist leer.`)
        return
      }
      if (raw.subtitle !== undefined && typeof raw.subtitle !== 'string') {
        errors.push(`${prefix}.subtitle muss ein String sein.`)
        return
      }
      if (raw.hint !== undefined && typeof raw.hint !== 'string') {
        errors.push(`${prefix}.hint muss ein String sein.`)
        return
      }
      if (typeof raw.order !== 'number' || !Number.isFinite(raw.order)) {
        errors.push(`${prefix}.order muss eine Zahl sein.`)
        return
      }

      shoppingPhaseIds.add(raw.id)
      const entry: ShoppingPhaseConfig = {
        id: raw.id,
        shortLabel: raw.shortLabel,
        title: raw.title,
        order: raw.order,
      }
      if (raw.subtitle !== undefined && raw.subtitle.trim() !== '') entry.subtitle = raw.subtitle
      if (raw.hint !== undefined && raw.hint.trim() !== '') entry.hint = raw.hint
      shoppingPhases.push(entry)
    })
  }

  const shoppingItems: ShoppingItem[] = []
  const shoppingIds = new Set<string>()
  if (!Array.isArray(input.shoppingItems)) {
    errors.push('Pflichtfeld "shoppingItems" muss ein Array sein.')
  } else {
    input.shoppingItems.forEach((raw, index) => {
      const prefix = `shoppingItems[${index}]`
      if (!isRecord(raw)) {
        errors.push(`${prefix} ist kein Objekt.`)
        return
      }
      if (!isNonEmptyString(raw.id)) {
        errors.push(`${prefix}.id fehlt oder ist leer.`)
        return
      }
      if (shoppingIds.has(raw.id)) {
        errors.push(`Doppelte Einkaufs-ID "${raw.id}".`)
        return
      }
      if (!isNonEmptyString(raw.name)) {
        errors.push(`${prefix}.name fehlt oder ist leer.`)
        return
      }
      if (!isNonEmptyString(raw.phase) || !shoppingPhaseIds.has(raw.phase)) {
        errors.push(
          `${prefix}.phase ("${String(raw.phase)}") verweist auf keine vorhandene Einkaufs-Phase.`,
        )
        return
      }
      if (!isNonEmptyString(raw.store)) {
        errors.push(`${prefix}.store fehlt oder ist leer.`)
        return
      }
      if (raw.note !== undefined && typeof raw.note !== 'string') {
        errors.push(`${prefix}.note muss ein String sein.`)
        return
      }
      if (typeof raw.bought !== 'boolean') {
        errors.push(`${prefix}.bought muss ein Boolean sein.`)
        return
      }

      shoppingIds.add(raw.id)
      const entry: ShoppingItem = {
        id: raw.id,
        name: raw.name,
        phase: raw.phase,
        store: raw.store,
        bought: raw.bought,
      }
      if (raw.note !== undefined) entry.note = raw.note
      shoppingItems.push(entry)
    })
  }

  const arrivalStages: ArrivalStageConfig[] = []
  const arrivalStageIds = new Set<string>()
  if (input.arrivalStages === undefined) {
    for (const stage of DEFAULT_ARRIVAL_STAGES) {
      arrivalStages.push({ ...stage })
      arrivalStageIds.add(stage.id)
    }
  } else if (!Array.isArray(input.arrivalStages) || input.arrivalStages.length === 0) {
    errors.push('Optionales Feld "arrivalStages" muss ein nicht-leeres Array sein.')
  } else {
    input.arrivalStages.forEach((raw, index) => {
      const prefix = `arrivalStages[${index}]`
      if (!isRecord(raw)) {
        errors.push(`${prefix} ist kein Objekt.`)
        return
      }
      if (!isNonEmptyString(raw.id)) {
        errors.push(`${prefix}.id fehlt oder ist leer.`)
        return
      }
      if (raw.id === 'vorab') {
        errors.push(`${prefix}.id darf nicht "vorab" sein (reserviert).`)
        return
      }
      if (arrivalStageIds.has(raw.id)) {
        errors.push(`Doppelte Ankunfts-Abschnitts-ID "${raw.id}".`)
        return
      }
      if (!isNonEmptyString(raw.shortLabel)) {
        errors.push(`${prefix}.shortLabel fehlt oder ist leer.`)
        return
      }
      if (!isNonEmptyString(raw.title)) {
        errors.push(`${prefix}.title fehlt oder ist leer.`)
        return
      }
      if (raw.dateLabel !== undefined && typeof raw.dateLabel !== 'string') {
        errors.push(`${prefix}.dateLabel muss ein String sein.`)
        return
      }
      if (raw.hint !== undefined && typeof raw.hint !== 'string') {
        errors.push(`${prefix}.hint muss ein String sein.`)
        return
      }
      if (typeof raw.order !== 'number' || !Number.isFinite(raw.order)) {
        errors.push(`${prefix}.order muss eine Zahl sein.`)
        return
      }

      arrivalStageIds.add(raw.id)
      const entry: ArrivalStageConfig = {
        id: raw.id,
        shortLabel: raw.shortLabel,
        title: raw.title,
        order: raw.order,
      }
      if (raw.dateLabel !== undefined && raw.dateLabel.trim() !== '') entry.dateLabel = raw.dateLabel
      if (raw.hint !== undefined && raw.hint.trim() !== '') entry.hint = raw.hint
      arrivalStages.push(entry)
    })
  }

  const planTasks: PlanTask[] = []
  const taskIds = new Set<string>()
  if (!Array.isArray(input.planTasks)) {
    errors.push('Pflichtfeld "planTasks" muss ein Array sein.')
  } else {
    input.planTasks.forEach((raw, index) => {
      const prefix = `planTasks[${index}]`
      if (!isRecord(raw)) {
        errors.push(`${prefix} ist kein Objekt.`)
        return
      }
      if (!isNonEmptyString(raw.id)) {
        errors.push(`${prefix}.id fehlt oder ist leer.`)
        return
      }
      if (taskIds.has(raw.id)) {
        errors.push(`Doppelte Aufgaben-ID "${raw.id}".`)
        return
      }
      if (
        !isNonEmptyString(raw.stage) ||
        (raw.stage !== 'vorab' && !arrivalStageIds.has(raw.stage))
      ) {
        errors.push(
          `${prefix}.stage ("${String(raw.stage)}") verweist auf keinen vorhandenen Abschnitt.`,
        )
        return
      }
      if (raw.timeWindow !== undefined && typeof raw.timeWindow !== 'string') {
        errors.push(`${prefix}.timeWindow muss ein String sein.`)
        return
      }
      if (!isNonEmptyString(raw.title)) {
        errors.push(`${prefix}.title fehlt oder ist leer.`)
        return
      }
      if (raw.note !== undefined && typeof raw.note !== 'string') {
        errors.push(`${prefix}.note muss ein String sein.`)
        return
      }
      if (typeof raw.done !== 'boolean') {
        errors.push(`${prefix}.done muss ein Boolean sein.`)
        return
      }

      taskIds.add(raw.id)
      const entry: PlanTask = {
        id: raw.id,
        stage: raw.stage,
        title: raw.title,
        done: raw.done,
      }
      if (raw.timeWindow !== undefined) entry.timeWindow = raw.timeWindow
      if (raw.note !== undefined) entry.note = raw.note
      planTasks.push(entry)
    })
  }

  if (errors.length > 0) {
    return { ok: false, errors }
  }

  const data: PortablePlanFile = {
    schemaVersion: 1,
    planId: input.planId as string,
    planTitle: input.planTitle as string,
    updatedAt: input.updatedAt as string,
    isPackingLocked: input.isPackingLocked as boolean,
    packingMode: input.packingMode as PortablePlanFile['packingMode'],
    containers,
    packingItems,
    shoppingPhases,
    shoppingItems,
    arrivalStages,
    planTasks,
  }
  if (input.lockedAt !== undefined) {
    data.lockedAt = input.lockedAt as string
  }

  return { ok: true, data }
}

/**
 * Entfernt etwaige flüchtige oder fremde Felder, sodass nur PortablePlanFile
 * exportiert wird.
 */
export function sanitizePortablePlan(plan: PortablePlanFile): PortablePlanFile {
  const clean: PortablePlanFile = {
    schemaVersion: 1,
    planId: plan.planId,
    planTitle: plan.planTitle,
    updatedAt: plan.updatedAt,
    isPackingLocked: plan.isPackingLocked,
    packingMode: plan.packingMode,
    containers: plan.containers.map((c) => {
      const entry: Container = {
        id: c.id,
        name: c.name,
        category: c.category,
        order: c.order,
      }
      if (c.maxWeightKg !== undefined) entry.maxWeightKg = c.maxWeightKg
      if (c.tareWeightKg !== undefined) entry.tareWeightKg = c.tareWeightKg
      if (c.maxVolumeL !== undefined) entry.maxVolumeL = c.maxVolumeL
      if (c.note !== undefined && c.note !== '') entry.note = c.note
      return entry
    }),
    packingItems: plan.packingItems.map((item) => {
      const entry: PackingItem = {
        id: item.id,
        name: item.name,
        quantity: item.quantity,
        containerId: item.containerId,
        purpose: item.purpose,
        subType: item.subType,
        packedOutbound: item.packedOutbound,
        packedReturn: item.packedReturn,
      }
      if (item.estimatedWeightG !== undefined) entry.estimatedWeightG = item.estimatedWeightG
      if (item.estimatedVolumeL !== undefined) entry.estimatedVolumeL = item.estimatedVolumeL
      if (item.note !== undefined && item.note !== '') entry.note = item.note
      return entry
    }),
    shoppingItems: plan.shoppingItems.map((item) => {
      const entry: ShoppingItem = {
        id: item.id,
        name: item.name,
        phase: item.phase,
        store: item.store,
        bought: item.bought,
      }
      if (item.note !== undefined && item.note !== '') entry.note = item.note
      return entry
    }),
    planTasks: plan.planTasks.map((task) => {
      const entry: PlanTask = {
        id: task.id,
        stage: task.stage,
        title: task.title,
        done: task.done,
      }
      if (task.timeWindow !== undefined && task.timeWindow !== '') {
        entry.timeWindow = task.timeWindow
      }
      if (task.note !== undefined && task.note !== '') entry.note = task.note
      return entry
    }),
  }

  if (plan.shoppingPhases && plan.shoppingPhases.length > 0) {
    clean.shoppingPhases = plan.shoppingPhases
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((phase, index) => {
        const entry: ShoppingPhaseConfig = {
          id: phase.id,
          shortLabel: phase.shortLabel,
          title: phase.title,
          order: index,
        }
        if (phase.subtitle !== undefined && phase.subtitle.trim() !== '') {
          entry.subtitle = phase.subtitle.trim()
        }
        if (phase.hint !== undefined && phase.hint.trim() !== '') {
          entry.hint = phase.hint.trim()
        }
        return entry
      })
  }

  if (plan.arrivalStages && plan.arrivalStages.length > 0) {
    clean.arrivalStages = plan.arrivalStages
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((stage, index) => {
        const entry: ArrivalStageConfig = {
          id: stage.id,
          shortLabel: stage.shortLabel,
          title: stage.title,
          order: index,
        }
        if (stage.dateLabel !== undefined && stage.dateLabel.trim() !== '') {
          entry.dateLabel = stage.dateLabel.trim()
        }
        if (stage.hint !== undefined && stage.hint.trim() !== '') {
          entry.hint = stage.hint.trim()
        }
        return entry
      })
  }

  if (plan.lockedAt !== undefined) {
    clean.lockedAt = plan.lockedAt
  }

  return clean
}

export function serializePlan(plan: PortablePlanFile): string {
  return `${JSON.stringify(sanitizePortablePlan(plan), null, 2)}\n`
}

export function checkImportConflict(
  current: { plan: PortablePlanFile; isDirty: boolean },
  incoming: PortablePlanFile,
): ImportConflictReason | null {
  if (current.isDirty) {
    return 'dirty-local-changes'
  }
  const currentTime = Date.parse(current.plan.updatedAt)
  const incomingTime = Date.parse(incoming.updatedAt)
  if (Number.isFinite(currentTime) && Number.isFinite(incomingTime) && currentTime > incomingTime) {
    return 'local-newer'
  }
  return null
}

// --- File System Access API (Desktop Chromium) ---

export function supportsFileSystemAccess(): boolean {
  if (typeof window === 'undefined') return false
  const win = window as WindowWithFileSystemAccess
  return (
    typeof win.showOpenFilePicker === 'function' &&
    typeof win.showSaveFilePicker === 'function'
  )
}

export type OpenFileResult =
  | {
      status: 'ok'
      plan: PortablePlanFile
      fileName: string
      handle: FileSystemFileHandleLike | null
    }
  | { status: 'cancelled' }
  | { status: 'error'; errors: string[] }

export type SaveFileResult =
  | {
      status: 'saved'
      method: 'fsa' | 'share' | 'download'
      fileName: string
      savedAt: string
      plan: PortablePlanFile
      handle: FileSystemFileHandleLike | null
    }
  | { status: 'cancelled' }
  | { status: 'error'; message: string }

export async function parsePlanFromFile(file: File): Promise<OpenFileResult> {
  try {
    const text = await file.text()
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return {
        status: 'error',
        errors: ['Die ausgewählte Datei enthält kein gültiges JSON.'],
      }
    }
    const validation = validatePortablePlanFile(parsed)
    if (!validation.ok) {
      return { status: 'error', errors: validation.errors }
    }
    return {
      status: 'ok',
      plan: validation.data,
      fileName: file.name || DEFAULT_FILE_NAME,
      handle: null,
    }
  } catch (error) {
    return {
      status: 'error',
      errors: [
        error instanceof Error
          ? `Datei konnte nicht gelesen werden: ${error.message}`
          : 'Datei konnte nicht gelesen werden.',
      ],
    }
  }
}

export async function openPlanWithFSA(): Promise<OpenFileResult> {
  const win = window as WindowWithFileSystemAccess
  if (typeof win.showOpenFilePicker !== 'function') {
    return {
      status: 'error',
      errors: ['File System Access API wird von diesem Browser nicht unterstützt.'],
    }
  }

  try {
    const [handle] = await win.showOpenFilePicker({
      multiple: false,
      types: JSON_PICKER_TYPES,
    })
    if (!handle) {
      return { status: 'cancelled' }
    }
    const file = await handle.getFile()
    const result = await parsePlanFromFile(file)
    if (result.status !== 'ok') {
      return result
    }
    return {
      ...result,
      fileName: handle.name || result.fileName,
      handle,
    }
  } catch (error) {
    if (isAbortError(error)) {
      return { status: 'cancelled' }
    }
    return {
      status: 'error',
      errors: [
        error instanceof Error
          ? `Datei konnte nicht geöffnet werden: ${error.message}`
          : 'Datei konnte nicht geöffnet werden.',
      ],
    }
  }
}

async function ensureWritePermission(handle: FileSystemFileHandleLike): Promise<boolean> {
  if (typeof handle.queryPermission === 'function') {
    const current = await handle.queryPermission({ mode: 'readwrite' })
    if (current === 'granted') return true
  }
  if (typeof handle.requestPermission === 'function') {
    const requested = await handle.requestPermission({ mode: 'readwrite' })
    return requested === 'granted'
  }
  return true
}

export async function savePlanWithFSA(
  plan: PortablePlanFile,
  options: {
    fileHandle?: FileSystemFileHandleLike | null
    fileName?: string | null
    forcePicker?: boolean
  } = {},
): Promise<SaveFileResult> {
  const win = window as WindowWithFileSystemAccess
  if (typeof win.showSaveFilePicker !== 'function') {
    return {
      status: 'error',
      message: 'File System Access API wird von diesem Browser nicht unterstützt.',
    }
  }

  const savedAt = new Date().toISOString()
  const updatedPlan: PortablePlanFile = {
    ...sanitizePortablePlan(plan),
    updatedAt: savedAt,
  }
  const content = serializePlan(updatedPlan)

  try {
    let targetHandle = options.forcePicker ? null : (options.fileHandle ?? null)

    if (targetHandle) {
      const granted = await ensureWritePermission(targetHandle)
      if (!granted) {
        targetHandle = null
      }
    }

    if (!targetHandle) {
      targetHandle = await win.showSaveFilePicker({
        suggestedName: ensureJsonExtension(options.fileName),
        types: JSON_PICKER_TYPES,
      })
    }

    const writable = await targetHandle.createWritable()
    await writable.write(content)
    await writable.close()

    return {
      status: 'saved',
      method: 'fsa',
      fileName: targetHandle.name || ensureJsonExtension(options.fileName),
      savedAt,
      plan: updatedPlan,
      handle: targetHandle,
    }
  } catch (error) {
    if (isAbortError(error)) {
      return { status: 'cancelled' }
    }
    return {
      status: 'error',
      message:
        error instanceof Error
          ? `Speichern fehlgeschlagen: ${error.message}`
          : 'Speichern fehlgeschlagen.',
    }
  }
}

// --- Mobile / Safari / Firefox Fallback ---

export function downloadPlanJson(
  plan: PortablePlanFile,
  fileName?: string | null,
): SaveFileResult {
  const savedAt = new Date().toISOString()
  const targetName = ensureJsonExtension(fileName)
  const updatedPlan: PortablePlanFile = {
    ...sanitizePortablePlan(plan),
    updatedAt: savedAt,
  }
  const content = serializePlan(updatedPlan)

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = targetName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)

  return {
    status: 'saved',
    method: 'download',
    fileName: targetName,
    savedAt,
    plan: updatedPlan,
    handle: null,
  }
}

export async function exportPlanWithFallback(
  plan: PortablePlanFile,
  options: { fileName?: string | null; preferShare?: boolean } = {},
): Promise<SaveFileResult> {
  const targetName = ensureJsonExtension(options.fileName)
  const preferShare = options.preferShare ?? false

  if (
    preferShare &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    const savedAt = new Date().toISOString()
    const updatedPlan: PortablePlanFile = {
      ...sanitizePortablePlan(plan),
      updatedAt: savedAt,
    }
    const content = serializePlan(updatedPlan)
    const file = new File([content], targetName, { type: 'application/json' })

    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: updatedPlan.planTitle,
        })
        return {
          status: 'saved',
          method: 'share',
          fileName: targetName,
          savedAt,
          plan: updatedPlan,
          handle: null,
        }
      } catch (error) {
        if (isAbortError(error)) {
          return { status: 'cancelled' }
        }
        // Fallback auf direkten Download, falls Sharing fehlschlägt
      }
    }
  }

  return downloadPlanJson(plan, targetName)
}

export async function savePlanFile(
  plan: PortablePlanFile,
  options: {
    fileHandle?: FileSystemFileHandleLike | null
    fileName?: string | null
    forceDownload?: boolean
    preferShare?: boolean
    forcePicker?: boolean
  } = {},
): Promise<SaveFileResult> {
  if (!options.forceDownload && supportsFileSystemAccess()) {
    return savePlanWithFSA(plan, {
      fileHandle: options.fileHandle,
      fileName: options.fileName,
      forcePicker: options.forcePicker,
    })
  }
  return exportPlanWithFallback(plan, {
    fileName: options.fileName,
    preferShare: options.preferShare && !options.forceDownload,
  })
}

// --- Temporärer Offline-Working-Cache (localStorage + IndexedDB) ---

function parseWorkingCacheRecord(raw: unknown): WorkingCacheRecord | null {
  if (!isRecord(raw)) return null
  if (!isValidIsoTimestamp(raw.cachedAt)) return null
  if (typeof raw.isDirty !== 'boolean') return null
  if (raw.fileName !== null && typeof raw.fileName !== 'string') return null
  if (raw.lastSavedAt !== null && !isValidIsoTimestamp(raw.lastSavedAt)) return null

  const validation = validatePortablePlanFile(raw.plan)
  if (!validation.ok) return null

  return {
    plan: validation.data,
    fileName: raw.fileName,
    isDirty: raw.isDirty,
    lastSavedAt: raw.lastSavedAt,
    cachedAt: raw.cachedAt,
  }
}

function readLocalStorageCache(): WorkingCacheRecord | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY)
    if (!raw) return null
    return parseWorkingCacheRecord(JSON.parse(raw))
  } catch {
    return null
  }
}

function writeLocalStorageCache(record: WorkingCacheRecord): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(record))
  } catch {
    // Speicherlimit oder privater Modus: IndexedDB dient weiter als Puffer
  }
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, 1)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function readIdbCache(): Promise<WorkingCacheRecord | null> {
  const db = await openCacheDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly')
      const store = tx.objectStore(IDB_STORE)
      const request = store.get(IDB_KEY)
      request.onsuccess = () => {
        db.close()
        resolve(parseWorkingCacheRecord(request.result))
      }
      request.onerror = () => {
        db.close()
        resolve(null)
      }
    } catch {
      db.close()
      resolve(null)
    }
  })
}

async function writeIdbCache(record: WorkingCacheRecord): Promise<void> {
  const db = await openCacheDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      const store = tx.objectStore(IDB_STORE)
      store.put(record, IDB_KEY)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function loadWorkingCache(): Promise<WorkingCacheRecord | null> {
  const local = readLocalStorageCache()
  const idb = await readIdbCache()

  if (!local) return idb
  if (!idb) return local

  const localTime = Date.parse(local.cachedAt)
  const idbTime = Date.parse(idb.cachedAt)
  return idbTime > localTime ? idb : local
}

export async function saveWorkingCache(record: WorkingCacheRecord): Promise<void> {
  const cleanRecord: WorkingCacheRecord = {
    plan: sanitizePortablePlan(record.plan),
    fileName: record.fileName,
    isDirty: record.isDirty,
    lastSavedAt: record.lastSavedAt,
    cachedAt: record.cachedAt,
  }
  writeLocalStorageCache(cleanRecord)
  await writeIdbCache(cleanRecord)
}

export async function saveCachedFileHandle(
  handle: FileSystemFileHandleLike | null,
): Promise<void> {
  const db = await openCacheDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      const store = tx.objectStore(IDB_STORE)
      if (handle) {
        store.put(handle, IDB_HANDLE_KEY)
      } else {
        store.delete(IDB_HANDLE_KEY)
      }
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      // z. B. DataCloneError in Browsern ohne Handle-Serialisierung
      db.close()
      resolve()
    }
  })
}

export async function loadCachedFileHandle(): Promise<FileSystemFileHandleLike | null> {
  const db = await openCacheDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly')
      const store = tx.objectStore(IDB_STORE)
      const request = store.get(IDB_HANDLE_KEY)
      request.onsuccess = () => {
        db.close()
        const value = request.result as unknown
        if (
          typeof value === 'object' &&
          value !== null &&
          typeof (value as FileSystemFileHandleLike).getFile === 'function' &&
          typeof (value as FileSystemFileHandleLike).createWritable === 'function' &&
          typeof (value as FileSystemFileHandleLike).name === 'string'
        ) {
          resolve(value as FileSystemFileHandleLike)
        } else {
          resolve(null)
        }
      }
      request.onerror = () => {
        db.close()
        resolve(null)
      }
    } catch {
      db.close()
      resolve(null)
    }
  })
}

export async function clearWorkingCache(): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEY)
    } catch {
      // ignorieren
    }
  }
  const db = await openCacheDb()
  if (!db) return
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite')
      const store = tx.objectStore(IDB_STORE)
      store.delete(IDB_KEY)
      store.delete(IDB_HANDLE_KEY)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

// --- Startvorlage laden (public/default-plan.json) ---

export async function loadDefaultPlan(): Promise<PortablePlanFile> {
  const baseUrl = import.meta.env.BASE_URL || '/'
  const url = `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}default-plan.json`
  const response = await fetch(url)
  if (!response.ok) {
    throw new Error(`Startvorlage konnte nicht geladen werden (HTTP ${response.status}).`)
  }
  const json: unknown = await response.json()
  const validation = validatePortablePlanFile(json)
  if (!validation.ok) {
    throw new Error(`Startvorlage ist ungültig: ${validation.errors.join(' ')}`)
  }
  return validation.data
}
