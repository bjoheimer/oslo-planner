import { ITEM_SUB_TYPE_LABELS, PACKING_PURPOSE_LABELS } from '../../types.ts'
import type {
  Container,
  ItemSubType,
  PackingItem,
  PackingMode,
  PackingPurpose,
} from '../../types.ts'

export type PackingStatusFilter = 'all' | 'open' | 'packed'

export interface PackingFilters {
  containerId: string
  purpose: PackingPurpose | 'all'
  subType: ItemSubType | 'all'
  status: PackingStatusFilter
  search: string
}

export const DEFAULT_PACKING_FILTERS: PackingFilters = {
  containerId: 'all',
  purpose: 'all',
  subType: 'all',
  status: 'all',
  search: '',
}

export function isItemPacked(item: PackingItem, mode: PackingMode): boolean {
  return mode === 'return' ? item.packedReturn : item.packedOutbound
}

export function countActiveFilters(filters: PackingFilters): number {
  let count = 0
  if (filters.containerId !== 'all') count += 1
  if (filters.purpose !== 'all') count += 1
  if (filters.subType !== 'all') count += 1
  if (filters.status !== 'all') count += 1
  if (filters.search.trim() !== '') count += 1
  return count
}

export function filterPackingItems(
  items: PackingItem[],
  containers: Container[],
  filters: PackingFilters,
  mode: PackingMode,
  hideCompleted: boolean,
): PackingItem[] {
  const query = filters.search.trim().toLowerCase()
  const containerNameById = new Map(containers.map((c) => [c.id, c.name.toLowerCase()]))

  return items.filter((item) => {
    const packed = isItemPacked(item, mode)

    if (hideCompleted && packed) return false
    if (filters.containerId !== 'all' && item.containerId !== filters.containerId) return false
    if (filters.purpose !== 'all' && item.purpose !== filters.purpose) return false
    if (filters.subType !== 'all' && item.subType !== filters.subType) return false
    if (filters.status === 'open' && packed) return false
    if (filters.status === 'packed' && !packed) return false

    if (query !== '') {
      const containerName = containerNameById.get(item.containerId) ?? ''
      const haystack = [
        item.name,
        item.quantity,
        item.note ?? '',
        containerName,
        PACKING_PURPOSE_LABELS[item.purpose],
        ITEM_SUB_TYPE_LABELS[item.subType],
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(query)) return false
    }

    return true
  })
}
