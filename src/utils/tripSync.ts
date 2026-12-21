import { getSortedTripStages, UNASSIGNED_SHOPPING_STAGE } from '../types.ts'
import type { PlanTask, PortablePlanFile, ShoppingItem } from '../types.ts'

export function normalizeStoreKey(store: string): string {
  return store.trim().toLocaleLowerCase('de')
}

export function getLinkedShoppingItems(
  task: PlanTask,
  shoppingItems: ShoppingItem[],
): ShoppingItem[] {
  if (!task.linkedStore || task.linkedStore.trim() === '') return []
  const storeKey = normalizeStoreKey(task.linkedStore)
  return shoppingItems.filter(
    (item) => item.phase === task.stage && normalizeStoreKey(item.store) === storeKey,
  )
}

export function isTaskEffectivelyDone(
  task: PlanTask,
  shoppingItems: ShoppingItem[],
): boolean {
  const linked = getLinkedShoppingItems(task, shoppingItems)
  if (linked.length > 0) {
    return linked.every((item) => item.bought)
  }
  return task.done
}

export interface UnscheduledStoreGroup {
  stageId: string
  stageLabel: string
  store: string
  items: ShoppingItem[]
  openCount: number
}

export interface ShoppingCoverage {
  totalItems: number
  boughtItems: number
  unassignedItems: ShoppingItem[]
  unscheduledStoreGroups: UnscheduledStoreGroup[]
  unscheduledItemCount: number
  missingCount: number
  isFullyPlanned: boolean
}

export function getShoppingCoverage(plan: PortablePlanFile): ShoppingCoverage {
  const stages = getSortedTripStages(plan)
  const stageLabelById = new Map<string, string>()
  for (const s of stages) {
    stageLabelById.set(s.id, s.shortLabel)
  }

  const totalItems = plan.shoppingItems.length
  const boughtItems = plan.shoppingItems.filter((i) => i.bought).length
  const unassignedItems = plan.shoppingItems.filter(
    (i) => i.phase === UNASSIGNED_SHOPPING_STAGE,
  )

  const scheduledStopKeys = new Set<string>()
  for (const task of plan.planTasks) {
    if (task.stage === 'vorab' || !task.linkedStore || task.linkedStore.trim() === '') continue
    scheduledStopKeys.add(`${task.stage}::${normalizeStoreKey(task.linkedStore)}`)
  }

  const groupMap = new Map<string, UnscheduledStoreGroup>()
  let unscheduledItemCount = 0

  for (const item of plan.shoppingItems) {
    if (item.phase === UNASSIGNED_SHOPPING_STAGE) continue
    const key = `${item.phase}::${normalizeStoreKey(item.store)}`
    if (scheduledStopKeys.has(key)) continue
    unscheduledItemCount += 1
    let group = groupMap.get(key)
    if (!group) {
      group = {
        stageId: item.phase,
        stageLabel: stageLabelById.get(item.phase) ?? item.phase,
        store: item.store,
        items: [],
        openCount: 0,
      }
      groupMap.set(key, group)
    }
    group.items.push(item)
    if (!item.bought) group.openCount += 1
  }

  const stageOrder = new Map(stages.map((s, idx) => [s.id, idx]))
  const unscheduledStoreGroups = Array.from(groupMap.values()).sort((a, b) => {
    const orderDiff = (stageOrder.get(a.stageId) ?? 999) - (stageOrder.get(b.stageId) ?? 999)
    if (orderDiff !== 0) return orderDiff
    return a.store.localeCompare(b.store, 'de')
  })

  const missingCount = unassignedItems.length + unscheduledItemCount

  return {
    totalItems,
    boughtItems,
    unassignedItems,
    unscheduledStoreGroups,
    unscheduledItemCount,
    missingCount,
    isFullyPlanned: missingCount === 0,
  }
}

export function hasStopForItem(
  item: ShoppingItem,
  planTasks: PlanTask[],
): boolean {
  if (item.phase === UNASSIGNED_SHOPPING_STAGE) return false
  const storeKey = normalizeStoreKey(item.store)
  return planTasks.some(
    (task) =>
      task.stage === item.phase &&
      task.linkedStore !== undefined &&
      normalizeStoreKey(task.linkedStore) === storeKey,
  )
}
