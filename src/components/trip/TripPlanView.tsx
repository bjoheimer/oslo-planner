import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Route,
  Settings2,
  ShoppingBag,
  Store,
} from 'lucide-react'
import { usePlan } from '../../state/usePlan.ts'
import { getSortedTripStages, UNASSIGNED_SHOPPING_STAGE } from '../../types.ts'
import type { GeoPoint, PlanTask, ShoppingItem, StoreLocation, TripStage } from '../../types.ts'
import {
  DeleteStageModal,
  StageEditModal,
  StageManagerModal,
} from '../shared/StageConfigModals.tsx'
import type { StageConfigEntry, StageConfigPayload } from '../shared/StageConfigModals.tsx'
import { ShoppingItemModal } from '../shopping/ShoppingItemModal.tsx'
import type { ShoppingItemPatch } from '../shopping/ShoppingItemModal.tsx'
import { StoreEditModal, StoreManagerModal } from '../shopping/StoreConfigModal.tsx'
import type { StoreUpsertPayload } from '../shopping/StoreConfigModal.tsx'
import { PlanTaskModal } from '../tasks/PlanTaskModal.tsx'
import type { PlanTaskPatch, StageOption } from '../tasks/PlanTaskModal.tsx'
import { findStoreByName } from '../../utils/storeHours.ts'
import { getShoppingCoverage, normalizeStoreKey } from '../../utils/tripSync.ts'
import { ShoppingCatalogView } from './ShoppingCatalogView.tsx'
import { StoreStopSheet } from './StoreStopSheet.tsx'
import { TripBoardView } from './TripBoardView.tsx'
import { TripRouteModal } from './TripRouteModal.tsx'
import { TripStepView } from './TripStepView.tsx'
import { TripTimelineModal } from './TripTimelineModal.tsx'

interface TripPlanViewProps {
  hideCompleted: boolean
}

function toStageEntry(stage: TripStage): StageConfigEntry {
  return {
    id: stage.id,
    shortLabel: stage.shortLabel,
    title: stage.title,
    secondary: stage.dateLabel,
    hint: stage.hint,
    plannedDay: stage.plannedDay,
    windowStart: stage.windowStart,
    windowEnd: stage.windowEnd,
    order: stage.order,
  }
}

export function TripPlanView({ hideCompleted }: TripPlanViewProps) {
  const { state, dispatch, showToast } = usePlan()
  const plan = state.plan!
  const isLocked = plan.isPackingLocked

  const stages = useMemo(() => getSortedTripStages(plan), [plan])
  const stores = useMemo(() => plan.stores ?? [], [plan.stores])

  const [planningTab, setPlanningTab] = useState<'ablauf' | 'einkauf'>('ablauf')
  const [lockedShowCatalog, setLockedShowCatalog] = useState(false)
  const [activeStageId, setActiveStageId] = useState<string>(stages[0]?.id ?? '')
  const [coverageExpanded, setCoverageExpanded] = useState(false)
  const [catalogInitFilter, setCatalogInitFilter] = useState<{
    key: number
    stage: string
    store: string
  }>({ key: 0, stage: 'all', store: 'all' })

  const [activeStopTaskId, setActiveStopTaskId] = useState<string | null>(null)
  const [timelineOpen, setTimelineOpen] = useState(false)
  const [routeModalOpen, setRouteModalOpen] = useState(false)

  const [taskModalState, setTaskModalState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    task: PlanTask | null
    defaultStage?: string
    defaultLinkedStore?: string
    defaultTitle?: string
    defaultTimeWindow?: string
  }>({ open: false, mode: 'create', task: null })

  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null)

  const [stageManagerOpen, setStageManagerOpen] = useState(false)
  const [stageModalState, setStageModalState] = useState<{
    open: boolean
    mode: 'create' | 'edit'
    entry: StageConfigEntry | null
  }>({ open: false, mode: 'create', entry: null })
  const [deleteStageTarget, setDeleteStageTarget] = useState<StageConfigEntry | null>(null)

  const [storeManagerOpen, setStoreManagerOpen] = useState(false)
  const [storeModalState, setStoreModalState] = useState<{
    open: boolean
    store: StoreLocation | null
    initialName: string
  }>({ open: false, store: null, initialName: '' })

  const effectiveStageId = stages.some((s) => s.id === activeStageId)
    ? activeStageId
    : (stages[0]?.id ?? '')

  const coverage = useMemo(() => getShoppingCoverage(plan), [plan])

  const allKnownStores = useMemo(() => {
    const names: string[] = []
    for (const s of stores) {
      if (!names.includes(s.name)) names.push(s.name)
    }
    for (const item of plan.shoppingItems) {
      if (!names.includes(item.store)) names.push(item.store)
    }
    for (const task of plan.planTasks) {
      if (task.linkedStore && !names.includes(task.linkedStore)) names.push(task.linkedStore)
    }
    return names
  }, [stores, plan.shoppingItems, plan.planTasks])

  const itemCountsByStore = useMemo(() => {
    const map: Record<string, number> = {}
    for (const item of plan.shoppingItems) {
      map[item.store] = (map[item.store] ?? 0) + 1
    }
    return map
  }, [plan.shoppingItems])

  const combinedCountsByStage = useMemo(() => {
    const map: Record<string, number> = {}
    for (const s of stages) map[s.id] = 0
    for (const task of plan.planTasks) {
      if (task.stage === 'vorab') continue
      map[task.stage] = (map[task.stage] ?? 0) + 1
    }
    for (const item of plan.shoppingItems) {
      if (item.phase === UNASSIGNED_SHOPPING_STAGE) continue
      map[item.phase] = (map[item.phase] ?? 0) + 1
    }
    return map
  }, [stages, plan.planTasks, plan.shoppingItems])

  const stageOptions = useMemo<StageOption[]>(
    () =>
      stages.map((s) => ({
        id: s.id,
        label: s.dateLabel
          ? `${s.shortLabel} · ${s.dateLabel} — ${s.title}`
          : `${s.shortLabel} · ${s.title}`,
      })),
    [stages],
  )

  const stageEntries = useMemo(() => stages.map(toStageEntry), [stages])
  const tripTasks = useMemo(
    () => plan.planTasks.filter((t) => t.stage !== 'vorab'),
    [plan.planTasks],
  )

  const activeStopTask = activeStopTaskId
    ? (plan.planTasks.find((t) => t.id === activeStopTaskId) ?? null)
    : null
  const activeStopStage = activeStopTask
    ? (stages.find((s) => s.id === activeStopTask.stage) ?? null)
    : null

  const showCatalog = isLocked ? lockedShowCatalog : planningTab === 'einkauf'

  function openCatalogFiltered(stageFilter: string, storeFilter = 'all') {
    setCatalogInitFilter((prev) => ({
      key: prev.key + 1,
      stage: stageFilter,
      store: storeFilter,
    }))
    if (isLocked) {
      setLockedShowCatalog(true)
    } else {
      setPlanningTab('einkauf')
    }
  }

  function handleOpenStoreStop(storeName: string, preferredStageId?: string) {
    const key = normalizeStoreKey(storeName)
    const inPreferred = preferredStageId
      ? plan.planTasks.find(
          (t) =>
            t.stage === preferredStageId &&
            t.linkedStore !== undefined &&
            normalizeStoreKey(t.linkedStore) === key,
        )
      : undefined
    const anyStop =
      inPreferred ??
      plan.planTasks.find(
        (t) =>
          t.stage !== 'vorab' &&
          t.linkedStore !== undefined &&
          normalizeStoreKey(t.linkedStore) === key,
      )
    if (anyStop) {
      setActiveStopTaskId(anyStop.id)
      return
    }
    openCatalogFiltered(preferredStageId ?? 'all', storeName)
  }

  function handleQuickAddTask(stageId: string, title: string, timeWindow: string) {
    const payload: { stage: string; title: string; timeWindow?: string } = {
      stage: stageId,
      title,
    }
    if (timeWindow !== '') payload.timeWindow = timeWindow
    dispatch({ type: 'ADD_PLAN_TASK', task: payload })
    showToast(`„${title}“ hinzugefügt.`, 'success')
  }

  function handleCreateTask(patch: PlanTaskPatch) {
    dispatch({ type: 'ADD_PLAN_TASK', task: patch })
    showToast(`„${patch.title}“ angelegt.`, 'success')
  }

  function handleSaveTask(id: string, patch: PlanTaskPatch) {
    dispatch({ type: 'UPDATE_PLAN_TASK', id, patch })
    showToast(`„${patch.title}“ aktualisiert.`, 'success')
  }

  function handleDeleteTask(id: string) {
    const index = plan.planTasks.findIndex((t) => t.id === id)
    if (index === -1) return
    const task = plan.planTasks[index]
    dispatch({ type: 'DELETE_PLAN_TASK', id })
    showToast(`„${task.title}“ gelöscht.`, 'info', {
      label: 'Rückgängig',
      onAction: () => dispatch({ type: 'RESTORE_PLAN_TASK', task, index }),
    })
  }

  function handleMoveTask(id: string, targetStageId: string, targetTaskId?: string) {
    const task = plan.planTasks.find((t) => t.id === id)
    if (!task) return
    if (task.stage === targetStageId) {
      if (targetTaskId && targetTaskId !== id) {
        dispatch({ type: 'MOVE_PLAN_TASK', id, targetStageId, targetTaskId })
      }
      return
    }
    const target = stages.find((s) => s.id === targetStageId)
    dispatch({ type: 'MOVE_PLAN_TASK', id, targetStageId, targetTaskId })
    if (target) {
      showToast(`„${task.title}“ nach ${target.shortLabel} verschoben.`, 'info')
    }
  }

  function handleQuickAddShoppingItem(name: string, store: string, stageId: string) {
    dispatch({
      type: 'ADD_SHOPPING_ITEM',
      item: { name, store, phase: stageId },
    })
    showToast(`„${name}“ (${store}) hinzugefügt.`, 'success')
  }

  function handleSaveShoppingItem(id: string, patch: ShoppingItemPatch) {
    dispatch({ type: 'UPDATE_SHOPPING_ITEM', id, patch })
    showToast(`„${patch.name}“ aktualisiert.`, 'success')
  }

  function handleDeleteShoppingItem(id: string) {
    const index = plan.shoppingItems.findIndex((i) => i.id === id)
    if (index === -1) return
    const item = plan.shoppingItems[index]
    dispatch({ type: 'DELETE_SHOPPING_ITEM', id })
    showToast(`„${item.name}“ gelöscht.`, 'info', {
      label: 'Rückgängig',
      onAction: () => dispatch({ type: 'RESTORE_SHOPPING_ITEM', item, index }),
    })
  }

  function handlePlanMissingStop(stageId: string, storeName: string) {
    dispatch({
      type: 'ADD_PLAN_TASK',
      task: {
        stage: stageId,
        title: `Stopp: ${storeName}`,
        linkedStore: storeName,
      },
    })
    const stage = stages.find((s) => s.id === stageId)
    showToast(
      `Stopp „${storeName}“ in ${stage?.shortLabel ?? stageId} eingeplant.`,
      'success',
    )
  }

  function handleSubmitStageModal(payload: StageConfigPayload, id?: string) {
    if (stageModalState.mode === 'create' || !id) {
      dispatch({
        type: 'ADD_TRIP_STAGE',
        stage: {
          shortLabel: payload.shortLabel,
          title: payload.title,
          dateLabel: payload.secondary,
          hint: payload.hint,
          plannedDay: payload.plannedDay,
          windowStart: payload.windowStart,
          windowEnd: payload.windowEnd,
        },
      })
      showToast(`Etappe „${payload.shortLabel} · ${payload.title}“ angelegt.`, 'success')
    } else {
      dispatch({
        type: 'UPDATE_TRIP_STAGE',
        id,
        patch: {
          shortLabel: payload.shortLabel,
          title: payload.title,
          dateLabel: payload.secondary,
          hint: payload.hint,
          plannedDay: payload.plannedDay,
          windowStart: payload.windowStart,
          windowEnd: payload.windowEnd,
        },
      })
      showToast(`Etappe „${payload.shortLabel} · ${payload.title}“ aktualisiert.`, 'success')
    }
  }

  function handleConfirmDeleteStage(stageId: string, targetStageId?: string) {
    const target = stages.find((s) => s.id === stageId)
    dispatch({ type: 'DELETE_TRIP_STAGE', id: stageId, targetStageId })
    if (effectiveStageId === stageId && targetStageId) {
      setActiveStageId(targetStageId)
    }
    showToast(
      target ? `Etappe „${target.shortLabel}“ gelöscht.` : 'Etappe gelöscht.',
      'info',
    )
  }

  function handleOpenEditStore(storeName: string) {
    const existing = findStoreByName(stores, storeName) ?? null
    setStoreModalState({
      open: true,
      store: existing,
      initialName: existing ? existing.name : storeName,
    })
  }

  function handleSaveStore(payload: StoreUpsertPayload, previousName?: string) {
    dispatch({
      type: 'UPSERT_STORE',
      store: {
        id: payload.id,
        name: payload.name,
        address: payload.address,
        estimatedDurationMin: payload.estimatedDurationMin,
        lat: payload.lat,
        lng: payload.lng,
        openingHours: payload.openingHours,
        note: payload.note,
      },
      previousName,
    })
    showToast(`Laden „${payload.name}“ gespeichert.`, 'success')
  }

  function handleDeleteStore(id: string, name?: string) {
    dispatch({ type: 'DELETE_STORE', id })
    showToast(
      name ? `Öffnungszeiten für „${name}“ entfernt.` : 'Öffnungszeiten entfernt.',
      'info',
    )
  }

  return (
    <div className="space-y-4">
      {/* Ruhige Steuerleiste: 2 Planungs-Reiter bzw. minimal im fixierten Modus */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2.5">
        {!isLocked ? (
          <div
            role="tablist"
            aria-label="Fahrplan-Ansicht wählen"
            className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={planningTab === 'ablauf'}
              data-testid="fahrplan-tab-ablauf"
              onClick={() => setPlanningTab('ablauf')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors lg:min-h-[34px] ${
                planningTab === 'ablauf'
                  ? 'bg-[var(--accent-plan)] text-white'
                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Ablauf & Etappen
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={planningTab === 'einkauf'}
              data-testid="fahrplan-tab-einkauf"
              onClick={() => setPlanningTab('einkauf')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors lg:min-h-[34px] ${
                planningTab === 'einkauf'
                  ? 'bg-[var(--accent-plan)] text-white'
                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Einkaufsliste
              <span className="tabular-nums opacity-85">({coverage.totalItems})</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            data-testid="locked-toggle-catalog-btn"
            onClick={() => setLockedShowCatalog((prev) => !prev)}
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors lg:min-h-[36px] ${
              lockedShowCatalog
                ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {lockedShowCatalog ? (
              <>
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                Zurück zum Ablauf
              </>
            ) : (
              <>
                <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                Alle Einkäufe ({coverage.boughtItems}/{coverage.totalItems})
              </>
            )}
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="open-route-map-btn"
            onClick={() => setRouteModalOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:min-h-[36px]"
          >
            <Route className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Route & Karte</span>
            <span className="sm:hidden">Route</span>
          </button>

          <button
            type="button"
            data-testid="open-timeline-btn"
            onClick={() => setTimelineOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:min-h-[36px]"
          >
            <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Öffnungszeiten
          </button>

          {!isLocked && (
            <>
              <button
                type="button"
                data-testid="manage-stores-btn"
                onClick={() => setStoreManagerOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:min-h-[36px]"
              >
                <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Läden & Zeiten</span>
                <span className="sm:hidden">Läden</span>
              </button>
              <button
                type="button"
                data-testid="manage-trip-stages-btn"
                onClick={() => setStageManagerOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] lg:min-h-[36px]"
              >
                <Settings2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Etappen
              </button>
            </>
          )}
        </div>
      </div>

      {/* Anti-Vergessen Completeness Guard (nur im Planungs-Tab Ablauf) */}
      {!isLocked && !showCatalog && coverage.totalItems > 0 && (
        <section
          data-testid="shopping-coverage-banner"
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            coverage.isFullyPlanned
              ? 'border-[var(--accent-lock)]/25 bg-[var(--accent-lock-tint)]/60 text-[var(--accent-lock)]'
              : 'border-[var(--signal-warn)]/35 bg-[var(--signal-warn-tint)]/75 text-[var(--ink-primary)]'
          }`}
        >
          {coverage.isFullyPlanned ? (
            <p className="inline-flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Alle {coverage.totalItems} Einkaufsartikel sind in Stopps eingeplant.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-2 font-semibold text-[var(--signal-warn)]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {coverage.missingCount} Artikel noch keinem Stopp zugeordnet
                    {coverage.unassignedItems.length > 0 &&
                      ` (${coverage.unassignedItems.length} ohne Etappe)`}
                  </span>
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  {coverage.unassignedItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openCatalogFiltered(UNASSIGNED_SHOPPING_STAGE)}
                      className="min-h-[32px] rounded-md border border-[var(--signal-warn)]/35 bg-white/80 px-2.5 text-xs font-semibold text-[var(--signal-warn)] hover:bg-white"
                    >
                      In Einkaufsliste zuordnen
                    </button>
                  )}
                  {coverage.unscheduledStoreGroups.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCoverageExpanded((prev) => !prev)}
                      className="min-h-[32px] rounded-md border border-[var(--signal-warn)]/35 bg-white/80 px-2.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-white"
                    >
                      {coverageExpanded
                        ? 'Ausblenden'
                        : `${coverage.unscheduledStoreGroups.length} fehlende Stopps`}
                    </button>
                  )}
                </div>
              </div>

              {coverageExpanded && coverage.unscheduledStoreGroups.length > 0 && (
                <div className="flex flex-wrap gap-1.5 border-t border-[var(--signal-warn)]/20 pt-2">
                  {coverage.unscheduledStoreGroups.map((group) => (
                    <button
                      key={`${group.stageId}-${group.store}`}
                      type="button"
                      data-testid={`plan-missing-stop-${group.stageId}-${group.store}`}
                      onClick={() => handlePlanMissingStop(group.stageId, group.store)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[var(--accent-plan)]/30 bg-white px-3 text-xs font-semibold text-[var(--accent-plan)] hover:bg-[var(--accent-plan-tint)]"
                    >
                      <Store className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      + Stopp „{group.store}“ ({group.stageLabel} · {group.items.length})
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Hauptinhalt */}
      {showCatalog ? (
        <ShoppingCatalogView
          key={catalogInitFilter.key}
          stages={stages}
          shoppingItems={plan.shoppingItems}
          planTasks={plan.planTasks}
          stores={stores}
          hideCompleted={hideCompleted}
          isLocked={isLocked}
          initialStageFilter={catalogInitFilter.stage}
          initialStoreFilter={catalogInitFilter.store}
          onToggleItem={(id) => dispatch({ type: 'TOGGLE_SHOPPING_ITEM', id })}
          onQuickAddItem={handleQuickAddShoppingItem}
          onAssignStage={(itemId, stageId) =>
            dispatch({ type: 'UPDATE_SHOPPING_ITEM', id: itemId, patch: { phase: stageId } })
          }
          onEditItem={(item) => setEditingItem(item)}
          onPlanMissingStop={handlePlanMissingStop}
          onOpenStoreStop={(storeName) => handleOpenStoreStop(storeName, effectiveStageId)}
        />
      ) : (
        <>
          {/* Desktop Kanban-Board nur im entsperrten Planungsmodus */}
          {!isLocked && (
            <div className="hidden lg:block">
              <TripBoardView
                stages={stages}
                tasks={tripTasks}
                shoppingItems={plan.shoppingItems}
                stores={stores}
                hideCompleted={hideCompleted}
                onToggleTask={(id) => dispatch({ type: 'TOGGLE_PLAN_TASK', id })}
                onOpenStop={(task) => setActiveStopTaskId(task.id)}
                onMoveTask={handleMoveTask}
                onReorderTask={(id, direction) =>
                  dispatch({ type: 'REORDER_PLAN_TASK', id, direction })
                }
                onEditTask={(task) => setTaskModalState({ open: true, mode: 'edit', task })}
                onDeleteTask={handleDeleteTask}
                onQuickAddTask={handleQuickAddTask}
                onOpenAddTask={(stageId, prefill) =>
                  setTaskModalState({
                    open: true,
                    mode: 'create',
                    task: null,
                    defaultStage: stageId,
                    defaultLinkedStore: '',
                    defaultTitle: prefill?.title,
                    defaultTimeWindow: prefill?.timeWindow,
                  })
                }
                onOpenAddStop={(stageId) =>
                  setTaskModalState({
                    open: true,
                    mode: 'create',
                    task: null,
                    defaultStage: stageId,
                    defaultLinkedStore: allKnownStores[0] ?? 'Supermarkt',
                  })
                }
                onEditStage={(stage) =>
                  setStageModalState({ open: true, mode: 'edit', entry: toStageEntry(stage) })
                }
                onDeleteStage={(stage) => setDeleteStageTarget(toStageEntry(stage))}
                onReorderStage={(id, direction) =>
                  dispatch({ type: 'REORDER_TRIP_STAGE', id, direction })
                }
                onAddStage={() => setStageModalState({ open: true, mode: 'create', entry: null })}
              />
            </div>
          )}

          {/* Fokus-/Ausführungsansicht: immer auf Mobile, immer im fixierten Modus */}
          <div className={isLocked ? 'block' : 'lg:hidden'}>
            <TripStepView
              stages={stages}
              activeStageId={effectiveStageId}
              onSelectStage={setActiveStageId}
              tasks={tripTasks}
              shoppingItems={plan.shoppingItems}
              stores={stores}
              hideCompleted={hideCompleted}
              isLocked={isLocked}
              onToggleTask={(id) => dispatch({ type: 'TOGGLE_PLAN_TASK', id })}
              onReorderTask={(id, direction) =>
                dispatch({ type: 'REORDER_PLAN_TASK', id, direction })
              }
              onOpenStop={(task) => setActiveStopTaskId(task.id)}
              onEditTask={(task) => setTaskModalState({ open: true, mode: 'edit', task })}
              onQuickAddTask={handleQuickAddTask}
              onOpenAddTask={(stageId, prefill) =>
                setTaskModalState({
                  open: true,
                  mode: 'create',
                  task: null,
                  defaultStage: stageId,
                  defaultLinkedStore: '',
                  defaultTitle: prefill?.title,
                  defaultTimeWindow: prefill?.timeWindow,
                })
              }
              onOpenAddStop={(stageId) =>
                setTaskModalState({
                  open: true,
                  mode: 'create',
                  task: null,
                  defaultStage: stageId,
                  defaultLinkedStore: allKnownStores[0] ?? 'Supermarkt',
                })
              }
            />
          </div>
        </>
      )}

      {/* Fokussiertes Laden-Sheet */}
      <StoreStopSheet
        open={activeStopTask !== null}
        task={activeStopTask}
        stage={activeStopStage}
        shoppingItems={plan.shoppingItems}
        stores={stores}
        isLocked={isLocked}
        onClose={() => setActiveStopTaskId(null)}
        onToggleItem={(id) => dispatch({ type: 'TOGGLE_SHOPPING_ITEM', id })}
        onEditItem={(item) => setEditingItem(item)}
        onQuickAddItem={(stageId, storeName, name) =>
          handleQuickAddShoppingItem(name, storeName, stageId)
        }
        onEditTask={
          !isLocked
            ? (task) => setTaskModalState({ open: true, mode: 'edit', task })
            : undefined
        }
        onToggleTaskDone={(taskId) => dispatch({ type: 'TOGGLE_PLAN_TASK', id: taskId })}
      />

      {/* Öffnungszeiten-Check (Modal mit C2-Timeline) */}
      <TripTimelineModal
        open={timelineOpen}
        stages={stages}
        activeStageId={effectiveStageId}
        onSelectStage={setActiveStageId}
        items={plan.shoppingItems}
        stores={stores}
        hideCompleted={hideCompleted}
        isLocked={isLocked}
        onClose={() => setTimelineOpen(false)}
        onSelectStoreInFocus={(storeName) => handleOpenStoreStop(storeName, effectiveStageId)}
        onEditStore={handleOpenEditStore}
        onEditStageWindow={(stage) =>
          setStageModalState({ open: true, mode: 'edit', entry: toStageEntry(stage) })
        }
        onOpenStoreManager={() => setStoreManagerOpen(true)}
      />

      {/* Lokaler Rundweg-Optimierer & optionale 2-Klick-OpenStreetMap-Karte */}
      <TripRouteModal
        open={routeModalOpen}
        stages={stages}
        activeStageId={effectiveStageId}
        onSelectStage={setActiveStageId}
        tasks={plan.planTasks}
        shoppingItems={plan.shoppingItems}
        stores={stores}
        isLocked={isLocked}
        onClose={() => setRouteModalOpen(false)}
        onOpenStop={(taskId) => setActiveStopTaskId(taskId)}
        onEditStore={handleOpenEditStore}
        onApplyOrder={(stageId, orderedTaskIds) => {
          dispatch({ type: 'REORDER_STAGE_STOPS', stageId, orderedTaskIds })
          showToast('Optimierte Stopp-Reihenfolge übernommen.', 'success')
        }}
        onUpdateStageWaypoints={(stageId, patch: { startPoint?: GeoPoint; endPoint?: GeoPoint }) => {
          dispatch({ type: 'UPDATE_TRIP_STAGE', id: stageId, patch })
        }}
      />

      {/* Modals (nur im Planungsmodus) */}
      {!isLocked && (
        <>
          <PlanTaskModal
            open={taskModalState.open}
            mode={taskModalState.mode}
            task={taskModalState.task}
            stageOptions={stageOptions}
            existingStores={allKnownStores}
            defaultStage={taskModalState.defaultStage ?? effectiveStageId}
            defaultLinkedStore={taskModalState.defaultLinkedStore}
            defaultTitle={taskModalState.defaultTitle}
            defaultTimeWindow={taskModalState.defaultTimeWindow}
            onClose={() => setTaskModalState((prev) => ({ ...prev, open: false }))}
            onSave={handleSaveTask}
            onCreate={handleCreateTask}
            onDelete={handleDeleteTask}
          />

          <ShoppingItemModal
            open={editingItem !== null}
            item={editingItem}
            stages={stages}
            existingStores={allKnownStores}
            onClose={() => setEditingItem(null)}
            onSave={handleSaveShoppingItem}
            onDelete={handleDeleteShoppingItem}
          />

          <StageManagerModal
            open={stageManagerOpen}
            title="Etappen verwalten"
            entityLabel="Etappe"
            stages={stageEntries}
            itemCounts={combinedCountsByStage}
            onClose={() => setStageManagerOpen(false)}
            onAdd={() => setStageModalState({ open: true, mode: 'create', entry: null })}
            onEdit={(entry) => setStageModalState({ open: true, mode: 'edit', entry })}
            onDelete={(entry) => setDeleteStageTarget(entry)}
            onReorder={(id, direction) =>
              dispatch({ type: 'REORDER_TRIP_STAGE', id, direction })
            }
          />

          <StageEditModal
            open={stageModalState.open}
            mode={stageModalState.mode}
            initial={stageModalState.entry}
            entityLabel="Etappe"
            shortLabelPlaceholder="z. B. Tag 3"
            titlePlaceholder="z. B. Auspacken & Nachkauf"
            secondaryLabel="Datum / Zeitraum"
            secondaryPlaceholder="z. B. Mo, 04.01."
            hintPlaceholder="Kurzer Hinweis für diese Etappe"
            enableTimeWindow
            onClose={() => setStageModalState((prev) => ({ ...prev, open: false }))}
            onSubmit={handleSubmitStageModal}
          />

          <DeleteStageModal
            open={deleteStageTarget !== null}
            stage={deleteStageTarget}
            allStages={stageEntries}
            itemCount={
              deleteStageTarget ? (combinedCountsByStage[deleteStageTarget.id] ?? 0) : 0
            }
            entityLabel="Etappe"
            itemLabelSingular="Eintrag"
            itemLabelPlural="Einträge"
            onClose={() => setDeleteStageTarget(null)}
            onConfirm={handleConfirmDeleteStage}
          />

          <StoreManagerModal
            open={storeManagerOpen}
            stores={stores}
            knownStoreNames={allKnownStores}
            itemCountsByStore={itemCountsByStore}
            onClose={() => setStoreManagerOpen(false)}
            onAddNew={() => setStoreModalState({ open: true, store: null, initialName: '' })}
            onEditStore={handleOpenEditStore}
            onDeleteStore={(id, name) => handleDeleteStore(id, name)}
          />

          <StoreEditModal
            open={storeModalState.open}
            store={storeModalState.store}
            initialName={storeModalState.initialName}
            onClose={() => setStoreModalState((prev) => ({ ...prev, open: false }))}
            onSave={handleSaveStore}
            onDelete={(id) => handleDeleteStore(id, storeModalState.store?.name)}
          />
        </>
      )}
    </div>
  )
}
