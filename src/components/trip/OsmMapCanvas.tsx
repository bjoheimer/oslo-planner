import { useEffect, useRef } from 'react'
import type { GeoPoint } from '../../types.ts'
import type { RouteStopInput } from '../../utils/routeOptimizer.ts'

interface OsmMapCanvasProps {
  start: GeoPoint | null
  end: GeoPoint | null
  stops: RouteStopInput[]
  onSelectStop?: (taskId: string) => void
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function OsmMapCanvas({ start, end, stops, onSelectStop }: OsmMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const onSelectRef = useRef(onSelectStop)
  useEffect(() => {
    onSelectRef.current = onSelectStop
  }, [onSelectStop])

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined

    async function mountMap() {
      const [{ default: L }] = await Promise.all([
        import('leaflet'),
        import('leaflet/dist/leaflet.css'),
      ])
      if (cancelled || !containerRef.current) return

      const map = L.map(containerRef.current, {
        scrollWheelZoom: false,
      })

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap-Mitwirkende</a> (ODbL)',
      }).addTo(map)

      const points: [number, number][] = []

      function makeBadgeIcon(label: string, bg: string) {
        return L.divIcon({
          className: '',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          popupAnchor: [0, -14],
          html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(20,33,43,0.35);font-variant-numeric:tabular-nums;">${escapeHtml(label)}</div>`,
        })
      }

      if (start) {
        const pt: [number, number] = [start.lat, start.lng]
        points.push(pt)
        L.marker(pt, { icon: makeBadgeIcon('S', '#1f5e4b') })
          .addTo(map)
          .bindPopup(`<strong>Start:</strong> ${escapeHtml(start.label)}`)
      }

      stops.forEach((stop, index) => {
        const pt: [number, number] = [stop.lat, stop.lng]
        points.push(pt)
        const isStore = stop.isStoreStop !== false
        const marker = L.marker(pt, {
          icon: makeBadgeIcon(String(index + 1), isStore ? '#1d5d7a' : '#4e6170'),
        }).addTo(map)

        if (isStore) {
          const addressHtml = stop.address
            ? `<div style="color:#4e6170;font-size:11px;margin-top:2px;">${escapeHtml(stop.address)}</div>`
            : ''
          marker.bindPopup(
            `<div style="font-family:inherit;min-width:150px;">
              <strong style="font-size:13px;color:#14212b;">${index + 1}. ${escapeHtml(stop.storeName)}</strong>
              ${addressHtml}
              <div style="font-size:11px;color:#1d5d7a;font-weight:600;margin-top:4px;">${stop.itemCount.done}/${stop.itemCount.total} Artikel</div>
            </div>`,
          )
          marker.on('click', () => {
            onSelectRef.current?.(stop.taskId)
          })
        } else {
          const timeHtml = stop.timeWindow
            ? `<div style="color:#4e6170;font-size:11px;margin-top:2px;">${escapeHtml(stop.timeWindow)}</div>`
            : ''
          marker.bindPopup(
            `<div style="font-family:inherit;min-width:150px;">
              <strong style="font-size:13px;color:#14212b;">${index + 1}. ${escapeHtml(stop.title)}</strong>
              ${timeHtml}
              <div style="font-size:11px;color:#4e6170;font-weight:600;margin-top:4px;">Aufgabe</div>
            </div>`,
          )
        }
      })

      if (end) {
        const sameAsStart =
          start &&
          Math.abs(start.lat - end.lat) < 0.0001 &&
          Math.abs(start.lng - end.lng) < 0.0001
        const pt: [number, number] = [end.lat, end.lng]
        points.push(pt)
        if (!sameAsStart) {
          L.marker(pt, { icon: makeBadgeIcon('Z', '#14212b') })
            .addTo(map)
            .bindPopup(`<strong>Ziel:</strong> ${escapeHtml(end.label)}`)
        }
      }

      if (points.length >= 2) {
        L.polyline(points, {
          color: '#1d5d7a',
          weight: 3.5,
          opacity: 0.85,
          dashArray: '6 6',
        }).addTo(map)
      }

      if (points.length === 1) {
        map.setView(points[0], 13)
      } else if (points.length >= 2) {
        map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 14 })
      } else {
        map.setView([59.9139, 10.7522], 12)
      }

      cleanup = () => {
        map.remove()
      }
    }

    void mountMap()

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [start, end, stops])

  return (
    <div
      ref={containerRef}
      data-testid="osm-map-container"
      className="h-[320px] w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] sm:h-[380px]"
    />
  )
}
