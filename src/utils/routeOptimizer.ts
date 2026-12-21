import type { GeoPoint } from '../types.ts'

export const OSLO_WAYPOINT_PRESETS: readonly GeoPoint[] = [
  { label: 'Oslo S / Zentrum', lat: 59.9114, lng: 10.7504 },
  { label: 'IKEA Furuset', lat: 59.9369, lng: 10.8962 },
  { label: 'Blindern / UiO', lat: 59.9403, lng: 10.7224 },
  { label: 'Flughafen Gardermoen', lat: 60.1939, lng: 11.1004 },
]

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const sinLat = Math.sin(dLat / 2)
  const sinLng = Math.sin(dLng / 2)
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)))
  return R * c
}

export function estimateRoadKm(airKm: number): number {
  return airKm * 1.3
}

export function estimateDriveMinutes(roadKm: number): number {
  if (roadKm <= 0.05) return 0
  return Math.max(2, Math.round((roadKm / 35) * 60) + 3)
}

export interface RouteStopInput {
  taskId: string
  storeName: string
  title: string
  lat: number
  lng: number
  isStoreStop?: boolean
  timeWindow?: string
  address?: string
  estimatedDurationMin?: number
  itemCount: { done: number; total: number }
}

export interface RouteLeg {
  fromLabel: string
  toLabel: string
  airKm: number
  roadKm: number
  driveMin: number
}

export interface OptimizedRouteResult {
  orderedStops: RouteStopInput[]
  legs: RouteLeg[]
  totalAirKm: number
  totalRoadKm: number
  totalDriveMin: number
  totalShoppingMin: number
  baselineRoadKm: number
  savedKm: number
  orderChanged: boolean
}

function pathAirDistance(
  start: GeoPoint | null,
  end: GeoPoint | null,
  stops: RouteStopInput[],
): number {
  let dist = 0
  let prev: { lat: number; lng: number } | null = start
  for (const s of stops) {
    if (prev) dist += haversineKm(prev, s)
    prev = s
  }
  if (end && prev) {
    dist += haversineKm(prev, end)
  }
  return dist
}

function findBestPermutation(
  start: GeoPoint | null,
  end: GeoPoint | null,
  stops: RouteStopInput[],
): RouteStopInput[] {
  const n = stops.length
  if (n <= 1) return stops.slice()

  let bestOrder = stops.slice()
  let bestDist = pathAirDistance(start, end, stops)

  const used = new Array<boolean>(n).fill(false)
  const current: RouteStopInput[] = []

  function backtrack(accDist: number) {
    if (accDist >= bestDist) return
    if (current.length === n) {
      const total = end ? accDist + haversineKm(current[n - 1], end) : accDist
      if (total < bestDist) {
        bestDist = total
        bestOrder = current.slice()
      }
      return
    }
    const prev = current.length > 0 ? current[current.length - 1] : start
    for (let i = 0; i < n; i++) {
      if (used[i]) continue
      used[i] = true
      const step = prev ? haversineKm(prev, stops[i]) : 0
      current.push(stops[i])
      backtrack(accDist + step)
      current.pop()
      used[i] = false
    }
  }

  backtrack(0)
  return bestOrder
}

function nearestNeighborPlus2Opt(
  start: GeoPoint | null,
  end: GeoPoint | null,
  stops: RouteStopInput[],
): RouteStopInput[] {
  const remaining = stops.slice()
  const order: RouteStopInput[] = []
  let current: { lat: number; lng: number } | null = start

  while (remaining.length > 0) {
    let bestIdx = 0
    if (current) {
      let bestD = Infinity
      for (let i = 0; i < remaining.length; i++) {
        const d = haversineKm(current, remaining[i])
        if (d < bestD) {
          bestD = d
          bestIdx = i
        }
      }
    }
    const [picked] = remaining.splice(bestIdx, 1)
    order.push(picked)
    current = picked
  }

  let improved = true
  let bestDist = pathAirDistance(start, end, order)
  while (improved) {
    improved = false
    for (let i = 0; i < order.length - 1; i++) {
      for (let j = i + 1; j < order.length; j++) {
        const candidate = order.slice()
        const reversed = candidate.slice(i, j + 1).reverse()
        candidate.splice(i, j - i + 1, ...reversed)
        const d = pathAirDistance(start, end, candidate)
        if (d + 1e-6 < bestDist) {
          bestDist = d
          order.splice(0, order.length, ...candidate)
          improved = true
        }
      }
    }
  }

  return order
}

export function optimizeStageRoute(params: {
  start?: GeoPoint | null
  end?: GeoPoint | null
  stops: RouteStopInput[]
}): OptimizedRouteResult {
  const start = params.start ?? null
  const end = params.end ?? null
  const stops = params.stops

  const baselineAirKm = pathAirDistance(start, end, stops)
  const baselineRoadKm = estimateRoadKm(baselineAirKm)

  const orderedStops =
    stops.length <= 8
      ? findBestPermutation(start, end, stops)
      : nearestNeighborPlus2Opt(start, end, stops)

  const legs: RouteLeg[] = []
  let totalAirKm = 0
  let totalRoadKm = 0
  let totalDriveMin = 0

  const waypoints: { label: string; lat: number; lng: number }[] = []
  if (start) waypoints.push({ label: start.label, lat: start.lat, lng: start.lng })
  for (const s of orderedStops) {
    waypoints.push({ label: s.storeName, lat: s.lat, lng: s.lng })
  }
  if (end) waypoints.push({ label: end.label, lat: end.lat, lng: end.lng })

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i]
    const b = waypoints[i + 1]
    const airKm = haversineKm(a, b)
    const roadKm = estimateRoadKm(airKm)
    const driveMin = estimateDriveMinutes(roadKm)
    legs.push({ fromLabel: a.label, toLabel: b.label, airKm, roadKm, driveMin })
    totalAirKm += airKm
    totalRoadKm += roadKm
    totalDriveMin += driveMin
  }

  const totalShoppingMin = orderedStops.reduce(
    (sum, s) => sum + (s.estimatedDurationMin ?? 0),
    0,
  )

  const savedKm = Math.max(0, baselineRoadKm - totalRoadKm)
  const orderChanged = orderedStops.some((s, i) => s.taskId !== stops[i]?.taskId)

  return {
    orderedStops,
    legs,
    totalAirKm,
    totalRoadKm,
    totalDriveMin,
    totalShoppingMin,
    baselineRoadKm,
    savedKm,
    orderChanged,
  }
}

export function formatKm(km: number): string {
  return `${km.toFixed(1).replace('.', ',')} km`
}
