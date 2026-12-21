import { ITEM_SUB_TYPE_LABELS, PACKING_PURPOSE_LABELS } from '../../types.ts'
import type {
  Container,
  ItemSubType,
  PackingItem,
  PackingMode,
  PackingPurpose,
} from '../../types.ts'
import { getItemEstimate } from '../../utils/packingEstimates.ts'

export type PackingStatusFilter = 'all' | 'open' | 'packed'

export const PACKING_SORT_OPTIONS = [
  'manual',
  'name-asc',
  'weight-desc',
  'volume-desc',
  'subType',
  'purpose',
  'status-open',
] as const

export type PackingSortBy = (typeof PACKING_SORT_OPTIONS)[number]

export const PACKING_SORT_LABELS: Record<PackingSortBy, string> = {
  manual: 'Manuell (eigene Reihenfolge)',
  'name-asc': 'Name (A–Z)',
  'weight-desc': 'Gewicht (schwerste zuerst)',
  'volume-desc': 'Volumen (größte zuerst)',
  subType: 'Typ / Art',
  purpose: 'Zweck',
  'status-open': 'Status (Offen zuerst)',
}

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

export function sortPackingItems(
  items: PackingItem[],
  sortBy: PackingSortBy,
  mode: PackingMode,
): PackingItem[] {
  if (sortBy === 'manual') return items
  return items.slice().sort((a, b) => {
    switch (sortBy) {
      case 'name-asc':
        return a.name.localeCompare(b.name, 'de')
      case 'weight-desc':
        return (
          getItemEstimate(b).weightG - getItemEstimate(a).weightG ||
          a.name.localeCompare(b.name, 'de')
        )
      case 'volume-desc':
        return (
          getItemEstimate(b).volumeL - getItemEstimate(a).volumeL ||
          a.name.localeCompare(b.name, 'de')
        )
      case 'subType':
        return (
          ITEM_SUB_TYPE_LABELS[a.subType].localeCompare(ITEM_SUB_TYPE_LABELS[b.subType], 'de') ||
          a.name.localeCompare(b.name, 'de')
        )
      case 'purpose':
        return (
          PACKING_PURPOSE_LABELS[a.purpose].localeCompare(PACKING_PURPOSE_LABELS[b.purpose], 'de') ||
          a.name.localeCompare(b.name, 'de')
        )
      case 'status-open':
        return (
          Number(isItemPacked(a, mode)) - Number(isItemPacked(b, mode)) ||
          a.name.localeCompare(b.name, 'de')
        )
    }
  })
}
