import {
  getSortedArrivalStages,
  getSortedShoppingPhases,
} from '../types.ts'
import type {
  ArrivalStageConfig,
  Container,
  FileSystemFileHandleLike,
  PackingItem,
  PackingMode,
  PendingImportConflict,
  PlanTask,
  PortablePlanFile,
  ShoppingItem,
  ShoppingPhaseConfig,
  StoreLocation,
} from '../types.ts'

export type ToastTone = 'info' | 'success' | 'warning' | 'error'

export interface ToastAction {
  label: string
  onAction: () => void
}

export interface ToastMessage {
  id: number
  message: string
  tone: ToastTone
  action?: ToastAction
}

export interface PlanState {
  plan: PortablePlanFile | null
  status: 'loading' | 'ready' | 'error'
  errorMessage: string | null
  fileName: string | null
  fileHandle: FileSystemFileHandleLike | null
  isDirty: boolean
  lastSavedAt: string | null
  pendingConflict: PendingImportConflict | null
  toast: ToastMessage | null
}

export const initialPlanState: PlanState = {
  plan: null,
  status: 'loading',
  errorMessage: null,
  fileName: null,
  fileHandle: null,
  isDirty: false,
  lastSavedAt: null,
  pendingConflict: null,
  toast: null,
}

export function createId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${Date.now().toString(36)}-${random}`
}

export type PlanAction =
  | {
      type: 'INIT_SUCCESS'
      plan: PortablePlanFile
      fileName: string | null
      fileHandle?: FileSystemFileHandleLike | null
      isDirty: boolean
      lastSavedAt: string | null
    }
  | { type: 'INIT_ERROR'; message: string }
  | {
      type: 'LOAD_PLAN'
      plan: PortablePlanFile
      fileName: string | null
      fileHandle: FileSystemFileHandleLike | null
      isDirty: boolean
      lastSavedAt: string | null
    }
  | {
      type: 'MARK_SAVED'
      plan: PortablePlanFile
      fileName: string
      fileHandle: FileSystemFileHandleLike | null
      savedAt: string
    }
  | { type: 'SET_PENDING_CONFLICT'; conflict: PendingImportConflict }
  | { type: 'CLEAR_PENDING_CONFLICT' }
  | { type: 'SET_TOAST'; toast: ToastMessage }
  | { type: 'CLEAR_TOAST'; id?: number }
  | { type: 'LOCK_PACKING' }
  | { type: 'UNLOCK_PACKING' }
  | { type: 'SET_PACKING_MODE'; mode: PackingMode }
  | { type: 'ADD_CONTAINER'; container: Omit<Container, 'id' | 'order'> & { id?: string } }
  | { type: 'UPDATE_CONTAINER'; id: string; patch: Partial<Omit<Container, 'id' | 'order'>> }
  | { type: 'REORDER_CONTAINER'; id: string; direction: 'up' | 'down' }
  | { type: 'DELETE_CONTAINER'; id: string; targetContainerId?: string }
  | { type: 'TOGGLE_PACKING_ITEM'; id: string }
  | { type: 'ADD_PACKING_ITEM'; item: Omit<PackingItem, 'id' | 'packedOutbound' | 'packedReturn'> & { id?: string } }
  | { type: 'UPDATE_PACKING_ITEM'; id: string; patch: Partial<Omit<PackingItem, 'id'>> }
  | { type: 'MOVE_PACKING_ITEM'; id: string; targetContainerId: string }
  | { type: 'DELETE_PACKING_ITEM'; id: string }
  | { type: 'RESTORE_PACKING_ITEM'; item: PackingItem; index: number }
  | {
      type: 'ADD_SHOPPING_PHASE'
      phase: Omit<ShoppingPhaseConfig, 'id' | 'order'> & { id?: string }
    }
  | {
      type: 'UPDATE_SHOPPING_PHASE'
      id: string
      patch: Partial<Omit<ShoppingPhaseConfig, 'id' | 'order'>>
    }
  | { type: 'REORDER_SHOPPING_PHASE'; id: string; direction: 'up' | 'down' }
  | { type: 'DELETE_SHOPPING_PHASE'; id: string; targetPhaseId?: string }
  | {
      type: 'UPSERT_STORE'
      store: Omit<StoreLocation, 'id'> & { id?: string }
      previousName?: string
    }
  | { type: 'DELETE_STORE'; id: string }
  | { type: 'TOGGLE_SHOPPING_ITEM'; id: string }
  | { type: 'ADD_SHOPPING_ITEM'; item: Omit<ShoppingItem, 'id' | 'bought'> & { id?: string } }
  | { type: 'UPDATE_SHOPPING_ITEM'; id: string; patch: Partial<Omit<ShoppingItem, 'id'>> }
  | { type: 'MOVE_SHOPPING_ITEM'; id: string; targetPhaseId: string }
  | { type: 'DELETE_SHOPPING_ITEM'; id: string }
  | { type: 'RESTORE_SHOPPING_ITEM'; item: ShoppingItem; index: number }
  | {
      type: 'ADD_ARRIVAL_STAGE'
      stage: Omit<ArrivalStageConfig, 'id' | 'order'> & { id?: string }
    }
  | {
      type: 'UPDATE_ARRIVAL_STAGE'
      id: string
      patch: Partial<Omit<ArrivalStageConfig, 'id' | 'order'>>
    }
  | { type: 'REORDER_ARRIVAL_STAGE'; id: string; direction: 'up' | 'down' }
  | { type: 'DELETE_ARRIVAL_STAGE'; id: string; targetStageId?: string }
  | { type: 'TOGGLE_PLAN_TASK'; id: string }
  | { type: 'ADD_PLAN_TASK'; task: Omit<PlanTask, 'id' | 'done'> & { id?: string } }
  | { type: 'UPDATE_PLAN_TASK'; id: string; patch: Partial<Omit<PlanTask, 'id'>> }
  | { type: 'MOVE_PLAN_TASK'; id: string; targetStageId: string }
  | { type: 'DELETE_PLAN_TASK'; id: string }
  | { type: 'RESTORE_PLAN_TASK'; task: PlanTask; index: number }

function touchPlan(state: PlanState, nextPlan: PortablePlanFile): PlanState {
  return {
    ...state,
    plan: {
      ...nextPlan,
      updatedAt: new Date().toISOString(),
    },
    isDirty: true,
  }
}

function normalizeContainerOrder(containers: Container[]): Container[] {
  return containers
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((c, index) => ({ ...c, order: index }))
}

export function planReducer(state: PlanState, action: PlanAction): PlanState {
  switch (action.type) {
    case 'INIT_SUCCESS':
      return {
        ...state,
        status: 'ready',
        errorMessage: null,
        plan: action.plan,
        fileName: action.fileName,
        fileHandle: action.fileHandle ?? null,
        isDirty: action.isDirty,
        lastSavedAt: action.lastSavedAt,
      }

    case 'INIT_ERROR':
      return {
        ...state,
        status: 'error',
        errorMessage: action.message,
      }

    case 'LOAD_PLAN':
      return {
        ...state,
        status: 'ready',
        errorMessage: null,
        plan: action.plan,
        fileName: action.fileName,
        fileHandle: action.fileHandle,
        isDirty: action.isDirty,
        lastSavedAt: action.lastSavedAt,
        pendingConflict: null,
      }

    case 'MARK_SAVED':
      return {
        ...state,
        plan: action.plan,
        fileName: action.fileName,
        fileHandle: action.fileHandle,
        isDirty: false,
        lastSavedAt: action.savedAt,
      }

    case 'SET_PENDING_CONFLICT':
      return {
        ...state,
        pendingConflict: action.conflict,
      }

    case 'CLEAR_PENDING_CONFLICT':
      return {
        ...state,
        pendingConflict: null,
      }

    case 'SET_TOAST':
      return {
        ...state,
        toast: action.toast,
      }

    case 'CLEAR_TOAST':
      if (action.id !== undefined && state.toast?.id !== action.id) {
        return state
      }
      return {
        ...state,
        toast: null,
      }

    case 'LOCK_PACKING': {
      if (!state.plan || state.plan.isPackingLocked) return state
      return touchPlan(state, {
        ...state.plan,
        isPackingLocked: true,
        lockedAt: new Date().toISOString(),
      })
    }

    case 'UNLOCK_PACKING': {
      if (!state.plan || !state.plan.isPackingLocked) return state
      const { lockedAt: _removed, ...rest } = state.plan
      void _removed
      return touchPlan(state, {
        ...rest,
        isPackingLocked: false,
      })
    }

    case 'SET_PACKING_MODE': {
      if (!state.plan || state.plan.packingMode === action.mode) return state
      return touchPlan(state, {
        ...state.plan,
        packingMode: action.mode,
      })
    }

    case 'ADD_CONTAINER': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const nextOrder = state.plan.containers.length
      const newContainer: Container = {
        id: action.container.id ?? createId('cnt'),
        name: action.container.name.trim(),
        category: action.container.category,
        order: nextOrder,
      }
      if (action.container.maxWeightKg !== undefined) {
        newContainer.maxWeightKg = action.container.maxWeightKg
      }
      if (action.container.tareWeightKg !== undefined) {
        newContainer.tareWeightKg = action.container.tareWeightKg
      }
      if (action.container.maxVolumeL !== undefined) {
        newContainer.maxVolumeL = action.container.maxVolumeL
      }
      if (action.container.note !== undefined && action.container.note.trim() !== '') {
        newContainer.note = action.container.note.trim()
      }
      return touchPlan(state, {
        ...state.plan,
        containers: normalizeContainerOrder([...state.plan.containers, newContainer]),
      })
    }

    case 'UPDATE_CONTAINER': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const updated = state.plan.containers.map((container) => {
        if (container.id !== action.id) return container
        const next: Container = {
          ...container,
          ...action.patch,
        }
        if (action.patch.name !== undefined) {
          next.name = action.patch.name.trim()
        }
        if (action.patch.maxWeightKg === undefined && 'maxWeightKg' in action.patch) {
          delete next.maxWeightKg
        }
        if (action.patch.tareWeightKg === undefined && 'tareWeightKg' in action.patch) {
          delete next.tareWeightKg
        }
        if (action.patch.maxVolumeL === undefined && 'maxVolumeL' in action.patch) {
          delete next.maxVolumeL
        }
        if (action.patch.note !== undefined && action.patch.note.trim() === '') {
          delete next.note
        } else if (action.patch.note !== undefined) {
          next.note = action.patch.note.trim()
        }
        return next
      })
      return touchPlan(state, {
        ...state.plan,
        containers: updated,
      })
    }

    case 'REORDER_CONTAINER': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const sorted = state.plan.containers.slice().sort((a, b) => a.order - b.order)
      const index = sorted.findIndex((c) => c.id === action.id)
      if (index === -1) return state
      const targetIndex = action.direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= sorted.length) return state
      const [moved] = sorted.splice(index, 1)
      sorted.splice(targetIndex, 0, moved)
      return touchPlan(state, {
        ...state.plan,
        containers: sorted.map((c, order) => ({ ...c, order })),
      })
    }

    case 'DELETE_CONTAINER': {
      if (!state.plan || state.plan.isPackingLocked) return state
      if (state.plan.containers.length <= 1) return state
      const remainingContainers = state.plan.containers.filter((c) => c.id !== action.id)
      if (remainingContainers.length === state.plan.containers.length) return state

      const itemsInContainer = state.plan.packingItems.filter(
        (item) => item.containerId === action.id,
      )
      if (itemsInContainer.length > 0) {
        const targetExists =
          action.targetContainerId !== undefined &&
          remainingContainers.some((c) => c.id === action.targetContainerId)
        if (!targetExists) {
          return state
        }
      }

      const nextItems =
        itemsInContainer.length > 0 && action.targetContainerId
          ? state.plan.packingItems.map((item) =>
              item.containerId === action.id
                ? { ...item, containerId: action.targetContainerId as string }
                : item,
            )
          : state.plan.packingItems

      return touchPlan(state, {
        ...state.plan,
        containers: normalizeContainerOrder(remainingContainers),
        packingItems: nextItems,
      })
    }

    case 'TOGGLE_PACKING_ITEM': {
      if (!state.plan) return state
      const isReturn = state.plan.packingMode === 'return'
      const packingItems = state.plan.packingItems.map((item) => {
        if (item.id !== action.id) return item
        return isReturn
          ? { ...item, packedReturn: !item.packedReturn }
          : { ...item, packedOutbound: !item.packedOutbound }
      })
      return touchPlan(state, { ...state.plan, packingItems })
    }

    case 'ADD_PACKING_ITEM': {
      if (!state.plan || state.plan.isPackingLocked) return state
      if (!state.plan.containers.some((c) => c.id === action.item.containerId)) {
        return state
      }
      const newItem: PackingItem = {
        id: action.item.id ?? createId('pack'),
        name: action.item.name.trim(),
        quantity: action.item.quantity.trim() || '1x',
        containerId: action.item.containerId,
        purpose: action.item.purpose,
        subType: action.item.subType,
        packedOutbound: false,
        packedReturn: false,
      }
      if (action.item.estimatedWeightG !== undefined) {
        newItem.estimatedWeightG = action.item.estimatedWeightG
      }
      if (action.item.estimatedVolumeL !== undefined) {
        newItem.estimatedVolumeL = action.item.estimatedVolumeL
      }
      if (action.item.note !== undefined && action.item.note.trim() !== '') {
        newItem.note = action.item.note.trim()
      }
      return touchPlan(state, {
        ...state.plan,
        packingItems: [...state.plan.packingItems, newItem],
      })
    }

    case 'UPDATE_PACKING_ITEM': {
      if (!state.plan || state.plan.isPackingLocked) return state
      if (
        action.patch.containerId !== undefined &&
        !state.plan.containers.some((c) => c.id === action.patch.containerId)
      ) {
        return state
      }
      const packingItems = state.plan.packingItems.map((item) => {
        if (item.id !== action.id) return item
        const next: PackingItem = { ...item, ...action.patch }
        if (action.patch.name !== undefined) next.name = action.patch.name.trim()
        if (action.patch.quantity !== undefined) next.quantity = action.patch.quantity.trim() || '1x'
        if (action.patch.estimatedWeightG === undefined && 'estimatedWeightG' in action.patch) {
          delete next.estimatedWeightG
        }
        if (action.patch.estimatedVolumeL === undefined && 'estimatedVolumeL' in action.patch) {
          delete next.estimatedVolumeL
        }
        if (action.patch.note !== undefined && action.patch.note.trim() === '') {
          delete next.note
        } else if (action.patch.note !== undefined) {
          next.note = action.patch.note.trim()
        }
        return next
      })
      return touchPlan(state, { ...state.plan, packingItems })
    }

    case 'MOVE_PACKING_ITEM': {
      if (!state.plan || state.plan.isPackingLocked) return state
      if (!state.plan.containers.some((c) => c.id === action.targetContainerId)) {
        return state
      }
      let changed = false
      const packingItems = state.plan.packingItems.map((item) => {
        if (item.id !== action.id || item.containerId === action.targetContainerId) {
          return item
        }
        changed = true
        return { ...item, containerId: action.targetContainerId }
      })
      if (!changed) return state
      return touchPlan(state, { ...state.plan, packingItems })
    }

    case 'DELETE_PACKING_ITEM': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const packingItems = state.plan.packingItems.filter((item) => item.id !== action.id)
      if (packingItems.length === state.plan.packingItems.length) return state
      return touchPlan(state, { ...state.plan, packingItems })
    }

    case 'RESTORE_PACKING_ITEM': {
      if (!state.plan || state.plan.isPackingLocked) return state
      if (state.plan.packingItems.some((item) => item.id === action.item.id)) return state
      if (!state.plan.containers.some((c) => c.id === action.item.containerId)) return state
      const packingItems = state.plan.packingItems.slice()
      const targetIndex = Math.max(0, Math.min(action.index, packingItems.length))
      packingItems.splice(targetIndex, 0, action.item)
      return touchPlan(state, { ...state.plan, packingItems })
    }

    case 'ADD_SHOPPING_PHASE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const phases = getSortedShoppingPhases(state.plan)
      const shortLabel = action.phase.shortLabel.trim()
      const title = action.phase.title.trim()
      if (!shortLabel || !title) return state
      const newPhase: ShoppingPhaseConfig = {
        id: action.phase.id ?? createId('sphase'),
        shortLabel,
        title,
        order: phases.length,
      }
      if (action.phase.subtitle !== undefined && action.phase.subtitle.trim() !== '') {
        newPhase.subtitle = action.phase.subtitle.trim()
      }
      if (action.phase.hint !== undefined && action.phase.hint.trim() !== '') {
        newPhase.hint = action.phase.hint.trim()
      }
      if (action.phase.plannedDay !== undefined) {
        newPhase.plannedDay = action.phase.plannedDay
      }
      if (
        action.phase.windowStart !== undefined &&
        action.phase.windowStart.trim() !== '' &&
        action.phase.windowEnd !== undefined &&
        action.phase.windowEnd.trim() !== ''
      ) {
        newPhase.windowStart = action.phase.windowStart.trim()
        newPhase.windowEnd = action.phase.windowEnd.trim()
      }
      return touchPlan(state, {
        ...state.plan,
        shoppingPhases: [...phases, newPhase],
      })
    }

    case 'UPDATE_SHOPPING_PHASE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const phases = getSortedShoppingPhases(state.plan)
      if (!phases.some((p) => p.id === action.id)) return state
      const updated = phases.map((phase) => {
        if (phase.id !== action.id) return phase
        const next: ShoppingPhaseConfig = { ...phase, ...action.patch }
        if (action.patch.shortLabel !== undefined) {
          next.shortLabel = action.patch.shortLabel.trim() || phase.shortLabel
        }
        if (action.patch.title !== undefined) {
          next.title = action.patch.title.trim() || phase.title
        }
        if ('subtitle' in action.patch) {
          if (action.patch.subtitle !== undefined && action.patch.subtitle.trim() !== '') {
            next.subtitle = action.patch.subtitle.trim()
          } else {
            delete next.subtitle
          }
        }
        if ('hint' in action.patch) {
          if (action.patch.hint !== undefined && action.patch.hint.trim() !== '') {
            next.hint = action.patch.hint.trim()
          } else {
            delete next.hint
          }
        }
        if ('plannedDay' in action.patch) {
          if (action.patch.plannedDay !== undefined) {
            next.plannedDay = action.patch.plannedDay
          } else {
            delete next.plannedDay
          }
        }
        if ('windowStart' in action.patch || 'windowEnd' in action.patch) {
          const start = action.patch.windowStart?.trim() ?? ''
          const end = action.patch.windowEnd?.trim() ?? ''
          if (start !== '' && end !== '') {
            next.windowStart = start
            next.windowEnd = end
          } else {
            delete next.windowStart
            delete next.windowEnd
          }
        }
        return next
      })
      return touchPlan(state, {
        ...state.plan,
        shoppingPhases: updated,
      })
    }

    case 'REORDER_SHOPPING_PHASE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const sorted = getSortedShoppingPhases(state.plan)
      const index = sorted.findIndex((p) => p.id === action.id)
      if (index === -1) return state
      const targetIndex = action.direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= sorted.length) return state
      const [moved] = sorted.splice(index, 1)
      sorted.splice(targetIndex, 0, moved)
      return touchPlan(state, {
        ...state.plan,
        shoppingPhases: sorted.map((p, order) => ({ ...p, order })),
      })
    }

    case 'DELETE_SHOPPING_PHASE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const phases = getSortedShoppingPhases(state.plan)
      if (phases.length <= 1) return state
      const remaining = phases.filter((p) => p.id !== action.id)
      if (remaining.length === phases.length) return state

      const itemsInPhase = state.plan.shoppingItems.filter((item) => item.phase === action.id)
      if (itemsInPhase.length > 0) {
        const targetExists =
          action.targetPhaseId !== undefined &&
          remaining.some((p) => p.id === action.targetPhaseId)
        if (!targetExists) return state
      }

      const nextItems =
        itemsInPhase.length > 0 && action.targetPhaseId
          ? state.plan.shoppingItems.map((item) =>
              item.phase === action.id
                ? { ...item, phase: action.targetPhaseId as string }
                : item,
            )
          : state.plan.shoppingItems

      return touchPlan(state, {
        ...state.plan,
        shoppingPhases: remaining.map((p, order) => ({ ...p, order })),
        shoppingItems: nextItems,
      })
    }

    case 'UPSERT_STORE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const trimmedName = action.store.name.trim()
      if (!trimmedName) return state
      const currentStores = state.plan.stores ? state.plan.stores.slice() : []
      const nameLower = trimmedName.toLocaleLowerCase('de')

      let existingIndex = action.store.id
        ? currentStores.findIndex((s) => s.id === action.store.id)
        : -1
      if (existingIndex === -1) {
        existingIndex = currentStores.findIndex(
          (s) => s.name.trim().toLocaleLowerCase('de') === nameLower,
        )
      }

      const cleanStore: StoreLocation = {
        id:
          existingIndex !== -1
            ? currentStores[existingIndex].id
            : (action.store.id ?? createId('store')),
        name: trimmedName,
      }
      if (action.store.address !== undefined && action.store.address.trim() !== '') {
        cleanStore.address = action.store.address.trim()
      }
      if (action.store.openingHours && Object.keys(action.store.openingHours).length > 0) {
        cleanStore.openingHours = action.store.openingHours
      }
      if (
        action.store.estimatedDurationMin !== undefined &&
        Number.isFinite(action.store.estimatedDurationMin) &&
        action.store.estimatedDurationMin > 0
      ) {
        cleanStore.estimatedDurationMin = action.store.estimatedDurationMin
      }
      if (action.store.lat !== undefined) cleanStore.lat = action.store.lat
      if (action.store.lng !== undefined) cleanStore.lng = action.store.lng
      if (action.store.note !== undefined && action.store.note.trim() !== '') {
        cleanStore.note = action.store.note.trim()
      }

      if (existingIndex !== -1) {
        currentStores[existingIndex] = cleanStore
      } else {
        currentStores.push(cleanStore)
      }

      let nextItems = state.plan.shoppingItems
      const prevName = action.previousName?.trim()
      if (prevName && prevName !== trimmedName) {
        nextItems = state.plan.shoppingItems.map((item) =>
          item.store === prevName ? { ...item, store: trimmedName } : item,
        )
      }

      return touchPlan(state, {
        ...state.plan,
        stores: currentStores,
        shoppingItems: nextItems,
      })
    }

    case 'DELETE_STORE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      if (!state.plan.stores || state.plan.stores.length === 0) return state
      const remaining = state.plan.stores.filter((s) => s.id !== action.id)
      if (remaining.length === state.plan.stores.length) return state
      const nextPlan: PortablePlanFile = {
        ...state.plan,
        stores: remaining.length > 0 ? remaining : undefined,
      }
      if (nextPlan.stores === undefined) {
        delete nextPlan.stores
      }
      return touchPlan(state, nextPlan)
    }

    case 'TOGGLE_SHOPPING_ITEM': {
      if (!state.plan) return state
      const shoppingItems = state.plan.shoppingItems.map((item) =>
        item.id === action.id ? { ...item, bought: !item.bought } : item,
      )
      return touchPlan(state, { ...state.plan, shoppingItems })
    }

    case 'ADD_SHOPPING_ITEM': {
      if (!state.plan) return state
      const phases = getSortedShoppingPhases(state.plan)
      if (!phases.some((p) => p.id === action.item.phase)) return state
      const newItem: ShoppingItem = {
        id: action.item.id ?? createId('shop'),
        name: action.item.name.trim(),
        phase: action.item.phase,
        store: action.item.store.trim() || 'Supermarkt',
        bought: false,
      }
      if (action.item.note !== undefined && action.item.note.trim() !== '') {
        newItem.note = action.item.note.trim()
      }
      return touchPlan(state, {
        ...state.plan,
        shoppingItems: [...state.plan.shoppingItems, newItem],
      })
    }

    case 'UPDATE_SHOPPING_ITEM': {
      if (!state.plan) return state
      if (action.patch.phase !== undefined) {
        const phases = getSortedShoppingPhases(state.plan)
        if (!phases.some((p) => p.id === action.patch.phase)) return state
      }
      const shoppingItems = state.plan.shoppingItems.map((item) => {
        if (item.id !== action.id) return item
        const next: ShoppingItem = { ...item, ...action.patch }
        if (action.patch.name !== undefined) next.name = action.patch.name.trim()
        if (action.patch.store !== undefined) next.store = action.patch.store.trim() || 'Supermarkt'
        if (action.patch.note !== undefined && action.patch.note.trim() === '') {
          delete next.note
        } else if (action.patch.note !== undefined) {
          next.note = action.patch.note.trim()
        }
        return next
      })
      return touchPlan(state, { ...state.plan, shoppingItems })
    }

    case 'MOVE_SHOPPING_ITEM': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const phases = getSortedShoppingPhases(state.plan)
      if (!phases.some((p) => p.id === action.targetPhaseId)) return state
      let changed = false
      const shoppingItems = state.plan.shoppingItems.map((item) => {
        if (item.id !== action.id || item.phase === action.targetPhaseId) return item
        changed = true
        return { ...item, phase: action.targetPhaseId }
      })
      if (!changed) return state
      return touchPlan(state, { ...state.plan, shoppingItems })
    }

    case 'DELETE_SHOPPING_ITEM': {
      if (!state.plan) return state
      const shoppingItems = state.plan.shoppingItems.filter((item) => item.id !== action.id)
      if (shoppingItems.length === state.plan.shoppingItems.length) return state
      return touchPlan(state, { ...state.plan, shoppingItems })
    }

    case 'RESTORE_SHOPPING_ITEM': {
      if (!state.plan) return state
      if (state.plan.shoppingItems.some((item) => item.id === action.item.id)) return state
      const phases = getSortedShoppingPhases(state.plan)
      if (!phases.some((p) => p.id === action.item.phase)) return state
      const shoppingItems = state.plan.shoppingItems.slice()
      const targetIndex = Math.max(0, Math.min(action.index, shoppingItems.length))
      shoppingItems.splice(targetIndex, 0, action.item)
      return touchPlan(state, { ...state.plan, shoppingItems })
    }

    case 'ADD_ARRIVAL_STAGE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const stages = getSortedArrivalStages(state.plan)
      const shortLabel = action.stage.shortLabel.trim()
      const title = action.stage.title.trim()
      if (!shortLabel || !title) return state
      const id = action.stage.id ?? createId('stage')
      if (id === 'vorab' || stages.some((s) => s.id === id)) return state
      const newStage: ArrivalStageConfig = {
        id,
        shortLabel,
        title,
        order: stages.length,
      }
      if (action.stage.dateLabel !== undefined && action.stage.dateLabel.trim() !== '') {
        newStage.dateLabel = action.stage.dateLabel.trim()
      }
      if (action.stage.hint !== undefined && action.stage.hint.trim() !== '') {
        newStage.hint = action.stage.hint.trim()
      }
      return touchPlan(state, {
        ...state.plan,
        arrivalStages: [...stages, newStage],
      })
    }

    case 'UPDATE_ARRIVAL_STAGE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const stages = getSortedArrivalStages(state.plan)
      if (!stages.some((s) => s.id === action.id)) return state
      const updated = stages.map((stage) => {
        if (stage.id !== action.id) return stage
        const next: ArrivalStageConfig = { ...stage, ...action.patch }
        if (action.patch.shortLabel !== undefined) {
          next.shortLabel = action.patch.shortLabel.trim() || stage.shortLabel
        }
        if (action.patch.title !== undefined) {
          next.title = action.patch.title.trim() || stage.title
        }
        if ('dateLabel' in action.patch) {
          if (action.patch.dateLabel !== undefined && action.patch.dateLabel.trim() !== '') {
            next.dateLabel = action.patch.dateLabel.trim()
          } else {
            delete next.dateLabel
          }
        }
        if ('hint' in action.patch) {
          if (action.patch.hint !== undefined && action.patch.hint.trim() !== '') {
            next.hint = action.patch.hint.trim()
          } else {
            delete next.hint
          }
        }
        return next
      })
      return touchPlan(state, {
        ...state.plan,
        arrivalStages: updated,
      })
    }

    case 'REORDER_ARRIVAL_STAGE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const sorted = getSortedArrivalStages(state.plan)
      const index = sorted.findIndex((s) => s.id === action.id)
      if (index === -1) return state
      const targetIndex = action.direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= sorted.length) return state
      const [moved] = sorted.splice(index, 1)
      sorted.splice(targetIndex, 0, moved)
      return touchPlan(state, {
        ...state.plan,
        arrivalStages: sorted.map((s, order) => ({ ...s, order })),
      })
    }

    case 'DELETE_ARRIVAL_STAGE': {
      if (!state.plan || state.plan.isPackingLocked) return state
      const stages = getSortedArrivalStages(state.plan)
      if (stages.length <= 1) return state
      const remaining = stages.filter((s) => s.id !== action.id)
      if (remaining.length === stages.length) return state

      const tasksInStage = state.plan.planTasks.filter((task) => task.stage === action.id)
      if (tasksInStage.length > 0) {
        const targetExists =
          action.targetStageId !== undefined &&
          remaining.some((s) => s.id === action.targetStageId)
        if (!targetExists) return state
      }

      const nextTasks =
        tasksInStage.length > 0 && action.targetStageId
          ? state.plan.planTasks.map((task) =>
              task.stage === action.id
                ? { ...task, stage: action.targetStageId as string }
                : task,
            )
          : state.plan.planTasks

      return touchPlan(state, {
        ...state.plan,
        arrivalStages: remaining.map((s, order) => ({ ...s, order })),
        planTasks: nextTasks,
      })
    }

    case 'TOGGLE_PLAN_TASK': {
      if (!state.plan) return state
      const planTasks = state.plan.planTasks.map((task) =>
        task.id === action.id ? { ...task, done: !task.done } : task,
      )
      return touchPlan(state, { ...state.plan, planTasks })
    }

    case 'ADD_PLAN_TASK': {
      if (!state.plan) return state
      if (action.task.stage !== 'vorab') {
        const stages = getSortedArrivalStages(state.plan)
        if (!stages.some((s) => s.id === action.task.stage)) return state
      }
      const newTask: PlanTask = {
        id: action.task.id ?? createId('task'),
        stage: action.task.stage,
        title: action.task.title.trim(),
        done: false,
      }
      if (action.task.timeWindow !== undefined && action.task.timeWindow.trim() !== '') {
        newTask.timeWindow = action.task.timeWindow.trim()
      }
      if (action.task.note !== undefined && action.task.note.trim() !== '') {
        newTask.note = action.task.note.trim()
      }
      return touchPlan(state, {
        ...state.plan,
        planTasks: [...state.plan.planTasks, newTask],
      })
    }

    case 'UPDATE_PLAN_TASK': {
      if (!state.plan) return state
      if (action.patch.stage !== undefined && action.patch.stage !== 'vorab') {
        const stages = getSortedArrivalStages(state.plan)
        if (!stages.some((s) => s.id === action.patch.stage)) return state
      }
      const planTasks = state.plan.planTasks.map((task) => {
        if (task.id !== action.id) return task
        const next: PlanTask = { ...task, ...action.patch }
        if (action.patch.title !== undefined) next.title = action.patch.title.trim()
        if (action.patch.timeWindow !== undefined && action.patch.timeWindow.trim() === '') {
          delete next.timeWindow
        } else if (action.patch.timeWindow !== undefined) {
          next.timeWindow = action.patch.timeWindow.trim()
        }
        if (action.patch.note !== undefined && action.patch.note.trim() === '') {
          delete next.note
        } else if (action.patch.note !== undefined) {
          next.note = action.patch.note.trim()
        }
        return next
      })
      return touchPlan(state, { ...state.plan, planTasks })
    }

    case 'MOVE_PLAN_TASK': {
      if (!state.plan || state.plan.isPackingLocked) return state
      if (action.targetStageId !== 'vorab') {
        const stages = getSortedArrivalStages(state.plan)
        if (!stages.some((s) => s.id === action.targetStageId)) return state
      }
      let changed = false
      const planTasks = state.plan.planTasks.map((task) => {
        if (task.id !== action.id || task.stage === action.targetStageId) return task
        changed = true
        return { ...task, stage: action.targetStageId }
      })
      if (!changed) return state
      return touchPlan(state, { ...state.plan, planTasks })
    }

    case 'DELETE_PLAN_TASK': {
      if (!state.plan) return state
      const planTasks = state.plan.planTasks.filter((task) => task.id !== action.id)
      if (planTasks.length === state.plan.planTasks.length) return state
      return touchPlan(state, { ...state.plan, planTasks })
    }

    case 'RESTORE_PLAN_TASK': {
      if (!state.plan) return state
      if (state.plan.planTasks.some((task) => task.id === action.task.id)) return state
      if (action.task.stage !== 'vorab') {
        const stages = getSortedArrivalStages(state.plan)
        if (!stages.some((s) => s.id === action.task.stage)) return state
      }
      const planTasks = state.plan.planTasks.slice()
      const targetIndex = Math.max(0, Math.min(action.index, planTasks.length))
      planTasks.splice(targetIndex, 0, action.task)
      return touchPlan(state, { ...state.plan, planTasks })
    }
  }
}
