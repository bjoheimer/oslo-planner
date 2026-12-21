import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  EyeOff,
  Map as MapIcon,
  MapPin,
  Navigation,
  RotateCw,
  Route,
  Sparkles,
  Store,
  WifiOff,
  X,
} from 'lucide-react'
import type {
  GeoPoint,
  PlanTask,
  ShoppingItem,
  StoreLocation,
  TripStage,
} from '../../types.ts'
import { findStoreByName, formatDuration } from '../../utils/storeHours.ts'
import {
  formatKm,
  optimizeStageRoute,
  OSLO_WAYPOINT_PRESETS,
} from '../../utils/routeOptimizer.ts'
import type { RouteStopInput } from '../../utils/routeOptimizer.ts'
import { getLinkedShoppingItems } from '../../utils/tripSync.ts'
import { OsmMapCanvas } from './OsmMapCanvas.tsx'

interface TripRouteModalProps {
  open: boolean
  stages: TripStage[]
  activeStageId: string
  onSelectStage: (stageId: string) => void
  tasks: PlanTask[]
  shoppingItems: ShoppingItem[]
  stores: StoreLocation[]
  isLocked: boolean
  onClose: () => void
  onOpenStop: (taskId: string) => void
  onEditStore: (storeName: string) => void
  onApplyOrder: (stageId: string, orderedTaskIds: string[]) => void
  onUpdateStageWaypoints: (
    stageId: string,
    patch: { startPoint?: GeoPoint; endPoint?: GeoPoint },
  ) => void
}

function TripRouteModalContent({
  stages,
  activeStageId,
  onSelectStage,
  tasks,
  shoppingItems,
  stores,
  isLocked,
  onClose,
  onOpenStop,
  onEditStore,
  onApplyOrder,
  onUpdateStageWaypoints,
}: Omit<TripRouteModalProps, 'open'>) {
  const [osmConsent, setOsmConsent] = useState(false)
  const [isOffline, setIsOffline] = useState(
    () => (typeof navigator !== 'undefined' ? !navigator.onLine : false),
  )

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    const goOffline = () => setIsOffline(true)
    const goOnline = () => setIsOffline(false)
    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('offline', goOffline)
    window.addEventListener('online', goOnline)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('offline', goOffline)
      window.removeEventListener('online', goOnline)
    }
  }, [onClose])

  const activeStage = stages.find((s) => s.id === activeStageId) ?? stages[0]
  const startPoint = activeStage?.startPoint ?? null
  const endPoint = activeStage?.endPoint ?? null

  const { stopsWithCoords, stopsMissingCoords } = useMemo(() => {
    if (!activeStage) {
      return { stopsWithCoords: [] as RouteStopInput[], stopsMissingCoords: [] as string[] }
    }
    const withCoords: RouteStopInput[] = []
    const missing: string[] = []
    const stageTasks = tasks.filter((t) => t.stage === activeStage.id)
    for (const task of stageTasks) {
      const isStoreStop = Boolean(task.linkedStore && task.linkedStore.trim() !== '')
      const storeName = isStoreStop ? task.linkedStore!.trim() : ''
      const storeMeta = isStoreStop ? findStoreByName(stores, storeName) : undefined
      const hasTaskCoords = task.lat !== undefined && task.lng !== undefined
      const hasStoreCoords = storeMeta?.lat !== undefined && storeMeta?.lng !== undefined
      const lat = hasTaskCoords ? task.lat : hasStoreCoords ? storeMeta?.lat : undefined
      const lng = hasTaskCoords ? task.lng : hasStoreCoords ? storeMeta?.lng : undefined

      if (lat !== undefined && lng !== undefined) {
        const linked = isStoreStop ? getLinkedShoppingItems(task, shoppingItems) : []
        withCoords.push({
          taskId: task.id,
          storeName: isStoreStop ? storeName : task.title,
          title: task.title,
          lat,
          lng,
          isStoreStop,
          timeWindow: task.timeWindow,
          address: storeMeta?.address,
          estimatedDurationMin: storeMeta?.estimatedDurationMin,
          itemCount: isStoreStop
            ? {
                done: linked.filter((i) => i.bought).length,
                total: linked.length,
              }
            : { done: 0, total: 0 },
        })
      } else if (isStoreStop && !missing.includes(storeName)) {
        missing.push(storeName)
      }
    }
    return { stopsWithCoords: withCoords, stopsMissingCoords: missing }
  }, [activeStage, tasks, stores, shoppingItems])

  const route = useMemo(
    () =>
      optimizeStageRoute({
        start: startPoint,
        end: endPoint,
        stops: stopsWithCoords,
      }),
    [startPoint, endPoint, stopsWithCoords],
  )

  if (!activeStage) return null

  const isRoundTrip =
    startPoint !== null &&
    endPoint !== null &&
    Math.abs(startPoint.lat - endPoint.lat) < 0.0001 &&
    Math.abs(startPoint.lng - endPoint.lng) < 0.0001

  function handlePresetSelect(kind: 'start' | 'end', label: string) {
    if (!label) {
      onUpdateStageWaypoints(
        activeStage.id,
        kind === 'start' ? { startPoint: undefined } : { endPoint: undefined },
      )
      return
    }
    const preset = OSLO_WAYPOINT_PRESETS.find((p) => p.label === label)
    if (!preset) return
    onUpdateStageWaypoints(
      activeStage.id,
      kind === 'start' ? { startPoint: { ...preset } } : { endPoint: { ...preset } },
    )
  }

  function handleRoundTripToggle() {
    if (!startPoint) return
    if (isRoundTrip) {
      onUpdateStageWaypoints(activeStage.id, { endPoint: undefined })
    } else {
      onUpdateStageWaypoints(activeStage.id, { endPoint: { ...startPoint } })
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="trip-route-modal"
        aria-labelledby="trip-route-modal-title"
        className="flex max-h-[92svh] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5">
          <div className="min-w-0">
            <h2
              id="trip-route-modal-title"
              className="inline-flex items-center gap-2 text-base font-bold text-[var(--ink-primary)]"
            >
              <Route className="h-4 w-4 shrink-0 text-[var(--accent-plan)]" aria-hidden="true" />
              Route & Karte
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Lokale Rundweg-Optimierung (offline) & optionale 2-Klick-OpenStreetMap-Karte.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollbarer Inhalt */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {/* Etappenwahl */}
          <div
            role="tablist"
            aria-label="Etappe für Route wählen"
            className="flex flex-wrap gap-1.5"
          >
            {stages.map((stage) => {
              const active = stage.id === activeStage.id
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`route-stage-${stage.id}`}
                  onClick={() => onSelectStage(stage.id)}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors lg:min-h-[36px] ${
                    active
                      ? isLocked
                        ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                        : 'border-[var(--accent-plan)] bg-[var(--accent-plan)] text-white'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <span>{stage.shortLabel}</span>
                  <span className="hidden opacity-85 sm:inline">· {stage.title}</span>
                </button>
              )
            })}
          </div>

          {/* Start / Ziel (kompakt) */}
          <section className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5">
            {!isLocked ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                <div>
                  <label
                    htmlFor="route-start-select"
                    className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                  >
                    Startpunkt
                  </label>
                  <select
                    id="route-start-select"
                    data-testid="route-start-select"
                    value={startPoint?.label ?? ''}
                    onChange={(e) => handlePresetSelect('start', e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-sm text-[var(--ink-primary)] lg:min-h-[38px]"
                  >
                    <option value="">Kein Startpunkt</option>
                    {startPoint &&
                      !OSLO_WAYPOINT_PRESETS.some((p) => p.label === startPoint.label) && (
                        <option value={startPoint.label}>{startPoint.label}</option>
                      )}
                    {OSLO_WAYPOINT_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="route-end-select"
                    className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
                  >
                    Zielpunkt
                  </label>
                  <select
                    id="route-end-select"
                    data-testid="route-end-select"
                    value={endPoint?.label ?? ''}
                    onChange={(e) => handlePresetSelect('end', e.target.value)}
                    className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-sm text-[var(--ink-primary)] lg:min-h-[38px]"
                  >
                    <option value="">Kein Zielpunkt</option>
                    {endPoint &&
                      !OSLO_WAYPOINT_PRESETS.some((p) => p.label === endPoint.label) && (
                        <option value={endPoint.label}>{endPoint.label}</option>
                      )}
                    {OSLO_WAYPOINT_PRESETS.map((p) => (
                      <option key={p.label} value={p.label}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={!startPoint}
                  aria-pressed={isRoundTrip}
                  data-testid="route-roundtrip-toggle"
                  onClick={handleRoundTripToggle}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors disabled:opacity-45 lg:min-h-[38px] ${
                    isRoundTrip
                      ? 'border-[var(--accent-plan)] bg-[var(--accent-plan-tint)] text-[var(--accent-plan)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <RotateCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Rundweg
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
                <span>
                  <strong className="text-[var(--ink-primary)]">Start:</strong>{' '}
                  {startPoint?.label ?? '—'}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  <strong className="text-[var(--ink-primary)]">Ziel:</strong>{' '}
                  {endPoint?.label ?? '—'}
                </span>
              </div>
            )}

            {/* Kennzahlen */}
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] pt-3 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-semibold text-[var(--ink-primary)]">
                <Navigation className="h-3.5 w-3.5 text-[var(--accent-plan)]" aria-hidden="true" />
                ca. {formatKm(route.totalRoadKm)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-semibold text-[var(--ink-primary)]">
                <Clock className="h-3.5 w-3.5 text-[var(--accent-plan)]" aria-hidden="true" />
                Fahrt ca. {formatDuration(route.totalDriveMin)}
              </span>
              {route.totalShoppingMin > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--ink-secondary)]">
                  <Store className="h-3.5 w-3.5" aria-hidden="true" />
                  Einkauf ca. {formatDuration(route.totalShoppingMin)}
                </span>
              )}
              {route.savedKm >= 0.3 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-lock-tint)] px-2.5 py-1 font-semibold text-[var(--accent-lock)]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  −{formatKm(route.savedKm)} kürzer
                </span>
              )}
            </div>
          </section>

          {/* Hinweis bei Stopps ohne Koordinaten */}
          {stopsMissingCoords.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--signal-warn)]/35 bg-[var(--signal-warn-tint)]/75 px-3.5 py-2.5 text-xs">
              <p className="inline-flex items-center gap-2 font-medium text-[var(--ink-primary)]">
                <AlertTriangle
                  className="h-4 w-4 shrink-0 text-[var(--signal-warn)]"
                  aria-hidden="true"
                />
                <span>
                  Ohne Koordinaten (nicht in Route):{' '}
                  <strong>{stopsMissingCoords.join(', ')}</strong>
                </span>
              </p>
              {!isLocked && (
                <div className="flex flex-wrap gap-1.5">
                  {stopsMissingCoords.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => onEditStore(name)}
                      className="min-h-[32px] rounded-md border border-[var(--signal-warn)]/35 bg-white px-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-canvas)]"
                    >
                      Koordinaten für {name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Optimierte Stopp-Reihenfolge (100% offline) */}
          <section className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 py-2.5">
              <h3 className="text-xs font-semibold text-[var(--ink-secondary)]">
                Optimierte Reihenfolge ({route.orderedStops.length} Stopps)
              </h3>
              {!isLocked && route.orderChanged && (
                <button
                  type="button"
                  data-testid="apply-optimized-route-btn"
                  onClick={() =>
                    onApplyOrder(
                      activeStage.id,
                      route.orderedStops.map((s) => s.taskId),
                    )
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Optimierte Reihenfolge übernehmen
                </button>
              )}
            </div>

            {route.orderedStops.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-[var(--ink-secondary)]">
                Keine Stopps oder Aufgaben mit Koordinaten in {activeStage.shortLabel}.
              </p>
            ) : (
              <ol data-testid="route-stop-list" className="divide-y divide-[var(--border-hairline)]">
                {startPoint && (
                  <li className="flex items-center gap-3 bg-[var(--accent-lock-tint)]/35 px-4 py-2.5 text-xs">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-lock)] text-[11px] font-bold text-white">
                      S
                    </span>
                    <span className="min-w-0 flex-1 font-semibold text-[var(--ink-primary)]">
                      Start: {startPoint.label}
                    </span>
                  </li>
                )}

                {route.orderedStops.map((stop, idx) => {
                  const leg = startPoint ? route.legs[idx] : idx > 0 ? route.legs[idx - 1] : null
                  const isStore = stop.isStoreStop !== false
                  return (
                    <li key={stop.taskId} className="px-4 py-2.5">
                      {leg && (
                        <p className="mb-1.5 pl-9 tabular-nums text-[11px] text-[var(--ink-secondary)]">
                          ↓ ca. {formatKm(leg.roadKm)} · ~{formatDuration(leg.driveMin)}
                        </p>
                      )}
                      {isStore ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose()
                            onOpenStop(stop.taskId)
                          }}
                          className="flex min-h-[44px] w-full items-center gap-3 text-left transition-colors hover:opacity-85"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent-plan)] tabular-nums text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-[var(--ink-primary)]">
                              {stop.storeName}
                            </span>
                            {stop.address && (
                              <span className="block truncate text-xs text-[var(--ink-secondary)]">
                                {stop.address}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 tabular-nums text-xs font-semibold text-[var(--accent-plan)]">
                            {stop.itemCount.done}/{stop.itemCount.total} Artikel
                          </span>
                        </button>
                      ) : (
                        <div className="flex min-h-[44px] w-full items-center gap-3 text-left">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#4e6170] tabular-nums text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-[var(--ink-primary)]">
                              {stop.title}
                            </span>
                            {stop.timeWindow && (
                              <span className="block truncate tabular-nums text-xs text-[var(--ink-secondary)]">
                                {stop.timeWindow}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                            Aufgabe
                          </span>
                        </div>
                      )}
                    </li>
                  )
                })}

                {endPoint && (
                  <li className="bg-[var(--bg-canvas)]/70 px-4 py-2.5 text-xs">
                    {route.legs.length > 0 && (
                      <p className="mb-1.5 pl-9 tabular-nums text-[11px] text-[var(--ink-secondary)]">
                        ↓ ca. {formatKm(route.legs[route.legs.length - 1].roadKm)} · ~
                        {formatDuration(route.legs[route.legs.length - 1].driveMin)}
                      </p>
                    )}
                    <div className="flex items-center gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--ink-primary)] text-[11px] font-bold text-white">
                        Z
                      </span>
                      <span className="min-w-0 flex-1 font-semibold text-[var(--ink-primary)]">
                        Ziel: {endPoint.label}
                      </span>
                    </div>
                  </li>
                )}
              </ol>
            )}
          </section>

          {/* 2-Klick-OpenStreetMap-Karte */}
          <section className="space-y-2.5">
            {!osmConsent ? (
              <div
                data-testid="osm-privacy-gate"
                className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-7 text-center"
              >
                <MapPin
                  className="h-6 w-6 text-[var(--accent-plan)]"
                  aria-hidden="true"
                />
                <div className="max-w-md space-y-1">
                  <h3 className="text-sm font-semibold text-[var(--ink-primary)]">
                    Optionale OpenStreetMap-Karte (2-Klick-Lösung)
                  </h3>
                  <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                    Erst nach deinem Klick werden Kartenkacheln von{' '}
                    <code className="rounded bg-[var(--bg-subtle)] px-1 py-0.5 text-[11px]">
                      tile.openstreetmap.org
                    </code>{' '}
                    geladen (Übermittlung deiner IP-Adresse an die OpenStreetMap Foundation, keine
                    Cookies durch diese App).
                  </p>
                </div>
                {isOffline ? (
                  <p className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signal-warn-tint)] px-3 py-1.5 text-xs font-semibold text-[var(--signal-warn)]">
                    <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Offline – Karte benötigt eine Internetverbindung
                  </p>
                ) : (
                  <button
                    type="button"
                    data-testid="load-osm-map-btn"
                    onClick={() => setOsmConsent(true)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent-plan)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
                  >
                    <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    OpenStreetMap-Karte laden
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <OsmMapCanvas
                  start={startPoint}
                  end={endPoint}
                  stops={route.orderedStops}
                  onSelectStop={(taskId) => {
                    onClose()
                    onOpenStop(taskId)
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
                  <span>Kartendaten © OpenStreetMap-Mitwirkende (ODbL) · Luftlinie × 1,3</span>
                  <button
                    type="button"
                    data-testid="unload-osm-map-btn"
                    onClick={() => setOsmConsent(false)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    Karte ausblenden
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

export function TripRouteModal(props: TripRouteModalProps) {
  if (!props.open) return null
  return (
    <TripRouteModalContent
      stages={props.stages}
      activeStageId={props.activeStageId}
      onSelectStage={props.onSelectStage}
      tasks={props.tasks}
      shoppingItems={props.shoppingItems}
      stores={props.stores}
      isLocked={props.isLocked}
      onClose={props.onClose}
      onOpenStop={props.onOpenStop}
      onEditStore={props.onEditStore}
      onApplyOrder={props.onApplyOrder}
      onUpdateStageWaypoints={props.onUpdateStageWaypoints}
    />
  )
}
