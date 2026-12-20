import type { Container, ItemSubType, PackingItem } from '../types.ts'

export const DEFAULT_SUBTYPE_ESTIMATES: Record<ItemSubType, { weightG: number; volumeL: number }> = {
  oberteil: { weightG: 300, volumeL: 1.2 },
  unterteil: { weightG: 450, volumeL: 1.6 },
  jacke: { weightG: 850, volumeL: 4.0 },
  schuhe: { weightG: 900, volumeL: 3.5 },
  'unterwaesche-socken': { weightG: 60, volumeL: 0.25 },
  accessoire: { weightG: 120, volumeL: 0.4 },
  elektronik: { weightG: 450, volumeL: 0.8 },
  'pflege-medizin': { weightG: 150, volumeL: 0.35 },
  dokument: { weightG: 60, volumeL: 0.1 },
  ausruestung: { weightG: 350, volumeL: 1.5 },
}

/**
 * Parst Mengen-Strings wie "10x", "2–3x", "1x Set" zu einem konservativen Multiplikator.
 */
export function parseQuantityMultiplier(quantity: string): number {
  const normalized = quantity.trim().toLowerCase()
  const rangeMatch = normalized.match(/^(\d+)\s*[–-]\s*(\d+)/)
  if (rangeMatch) {
    const upper = Number(rangeMatch[2])
    if (Number.isFinite(upper) && upper > 0) return upper
  }
  const singleMatch = normalized.match(/^(\d+)/)
  if (singleMatch) {
    const value = Number(singleMatch[1])
    if (Number.isFinite(value) && value > 0) return value
  }
  return 1
}

export function getDefaultItemEstimate(
  subType: ItemSubType,
  quantity: string,
): { weightG: number; volumeL: number } {
  const base = DEFAULT_SUBTYPE_ESTIMATES[subType]
  const multiplier = parseQuantityMultiplier(quantity)
  return {
    weightG: Math.round(base.weightG * multiplier),
    volumeL: Math.round(base.volumeL * multiplier * 10) / 10,
  }
}

export function getItemEstimate(item: PackingItem): {
  weightG: number
  volumeL: number
  isWeightCustom: boolean
  isVolumeCustom: boolean
} {
  const fallback = getDefaultItemEstimate(item.subType, item.quantity)
  const isWeightCustom = item.estimatedWeightG !== undefined
  const isVolumeCustom = item.estimatedVolumeL !== undefined
  return {
    weightG: isWeightCustom ? item.estimatedWeightG! : fallback.weightG,
    volumeL: isVolumeCustom ? item.estimatedVolumeL! : fallback.volumeL,
    isWeightCustom,
    isVolumeCustom,
  }
}

export type CapacityStatus = 'ok' | 'warn' | 'over'

function getCapacityStatus(ratio: number | null): CapacityStatus {
  if (ratio === null) return 'ok'
  if (ratio > 100) return 'over'
  if (ratio >= 85) return 'warn'
  return 'ok'
}

export interface ContainerEstimate {
  itemsWeightKg: number
  tareWeightKg: number
  totalWeightKg: number
  weightPercent: number | null
  weightStatus: CapacityStatus
  totalVolumeL: number
  volumePercent: number | null
  volumeStatus: CapacityStatus
}

export function getContainerEstimate(
  container: Container,
  items: PackingItem[],
): ContainerEstimate {
  let totalWeightG = 0
  let totalVolumeL = 0
  for (const item of items) {
    const est = getItemEstimate(item)
    totalWeightG += est.weightG
    totalVolumeL += est.volumeL
  }
  const itemsWeightKg = totalWeightG / 1000
  const tareWeightKg = container.tareWeightKg ?? 0
  const totalWeightKg = itemsWeightKg + tareWeightKg

  const weightPercent =
    container.maxWeightKg !== undefined && container.maxWeightKg > 0
      ? Math.round((totalWeightKg / container.maxWeightKg) * 100)
      : null
  const volumePercent =
    container.maxVolumeL !== undefined && container.maxVolumeL > 0
      ? Math.round((totalVolumeL / container.maxVolumeL) * 100)
      : null

  return {
    itemsWeightKg,
    tareWeightKg,
    totalWeightKg,
    weightPercent,
    weightStatus: getCapacityStatus(weightPercent),
    totalVolumeL: Math.round(totalVolumeL * 10) / 10,
    volumePercent,
    volumeStatus: getCapacityStatus(volumePercent),
  }
}

const kgFormatter = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const literFormatter = new Intl.NumberFormat('de-DE', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

export function formatKgDe(kg: number): string {
  return kgFormatter.format(kg)
}

export function formatLitersDe(liters: number): string {
  return literFormatter.format(liters)
}

export function formatItemWeightDe(weightG: number): string {
  if (weightG >= 1000) {
    return `${kgFormatter.format(weightG / 1000)} kg`
  }
  return `${Math.round(weightG)} g`
}
