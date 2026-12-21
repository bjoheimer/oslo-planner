import { useMemo, useState } from 'react'
import { LockOpen, PlaneLanding, PlaneTakeoff } from 'lucide-react'
import { usePlan } from '../../state/usePlan.ts'
import type { Container, PackingItem, PackingMode } from '../../types.ts'
import { ContainerManagerModal } from './ContainerManagerModal.tsx'
import { ContainerModal } from './ContainerModal.tsx'
import type { ContainerPayload } from './ContainerModal.tsx'
import { DeleteContainerModal } from './DeleteContainerModal.tsx'
import { PackingBoardView } from './PackingBoardView.tsx'
import { PackingChecklistView } from './PackingChecklistView.tsx'
import { PackingFilterBar } from './PackingFilterBar.tsx'
import {
  countActiveFilters,
  DEFAULT_PACKING_FILTERS,
  filterPackingItems,
  sortPackingItems,
} from './packingFilters.ts'
import type { PackingFilters, PackingSortBy } from './packingFilters.ts'
import { PackingItemModal } from './PackingItemModal.tsx'
import type { PackingItemPayload } from './PackingItemModal.tsx'

interface PackingViewProps {
  hideCompleted: boolean
  onRequestUnlock: () => void
}

export function PackingView({ hideCompleted, onRequestUnlock }: PackingViewProps) {
  const { state, dispatch, showToast } = usePlan()
  const plan = state.plan!

  const [filters, setFilters] = useState<PackingFilters>(DEFAULT_PACKING_FILTERS)
  const [sortBy, setSortBy] = useState<PackingSortBy>('manual')
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board')

  // CRUD Modal-State (nur genutzt wenn !isLocked)
  const [itemModalOpen, setItemModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<PackingItem | null>(null)
  const [defaultContainerId, setDefaultContainerId] = useState<string>('')

  const [containerManagerOpen, setContainerManagerOpen] = useState(false)
  const [containerModalOpen, setContainerModalOpen] = useState(false)
  const [editingContainer, setEditingContainer] = useState<Container | null>(null)
  const [deletingContainer, setDeletingContainer] = useState<Container | null>(null)

  const isLocked = plan.isPackingLocked
  const sortedContainers = useMemo(
    () => plan.containers.slice().sort((a, b) => a.order - b.order),
    [plan.containers],
  )

  // Falls der aktuell gefilterte Koffer gelöscht wurde, auf 'all' zurückfallen
  const effectiveFilters: PackingFilters = useMemo(() => {
    const validContainer =
      filters.containerId === 'all' || sortedContainers.some((c) => c.id === filters.containerId)
    return validContainer ? filters : { ...filters, containerId: 'all' }
  }, [filters, sortedContainers])

  const visibleContainers = useMemo(
    () =>
      effectiveFilters.containerId === 'all'
        ? sortedContainers
        : sortedContainers.filter((c) => c.id === effectiveFilters.containerId),
    [sortedContainers, effectiveFilters.containerId],
  )

  const filteredItems = useMemo(
    () =>
      filterPackingItems(
        plan.packingItems,
        sortedContainers,
        effectiveFilters,
        plan.packingMode,
        hideCompleted,
      ),
    [plan.packingItems, sortedContainers, effectiveFilters, plan.packingMode, hideCompleted],
  )

  const sortedFilteredItems = useMemo(
    () => sortPackingItems(filteredItems, sortBy, plan.packingMode),
    [filteredItems, sortBy, plan.packingMode],
  )

  const itemCountByContainer = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const c of sortedContainers) counts[c.id] = 0
    for (const item of plan.packingItems) {
      counts[item.containerId] = (counts[item.containerId] ?? 0) + 1
    }
    return counts
  }, [sortedContainers, plan.packingItems])

  const outboundDone = useMemo(
    () => plan.packingItems.filter((item) => item.packedOutbound).length,
    [plan.packingItems],
  )
  const returnDone = useMemo(
    () => plan.packingItems.filter((item) => item.packedReturn).length,
    [plan.packingItems],
  )

  const hasActiveFilter = countActiveFilters(effectiveFilters) > 0 || hideCompleted

  function handleResetFilters() {
    setFilters(DEFAULT_PACKING_FILTERS)
  }

  function handleToggleItem(id: string) {
    dispatch({ type: 'TOGGLE_PACKING_ITEM', id })
  }

  function handleMoveItem(itemId: string, targetContainerId: string, targetItemId?: string) {
    const item = plan.packingItems.find((i) => i.id === itemId)
    const target = sortedContainers.find((c) => c.id === targetContainerId)
    if (!item || !target) return
    if (item.containerId === targetContainerId) {
      if (targetItemId && targetItemId !== itemId) {
        dispatch({ type: 'MOVE_PACKING_ITEM', id: itemId, targetContainerId, targetItemId })
      }
      return
    }
    dispatch({ type: 'MOVE_PACKING_ITEM', id: itemId, targetContainerId, targetItemId })
    showToast(`„${item.name}“ nach „${target.name}“ verschoben.`, 'info')
  }

  function handleReorderItem(id: string, direction: 'up' | 'down') {
    dispatch({ type: 'REORDER_PACKING_ITEM', id, direction })
  }

  function handleApplySortOrder() {
    if (sortBy === 'manual') return
    const orderedIds: string[] = []
    const included = new Set<string>()
    for (const container of sortedContainers) {
      const group = sortPackingItems(
        plan.packingItems.filter((item) => item.containerId === container.id),
        sortBy,
        plan.packingMode,
      )
      for (const item of group) {
        orderedIds.push(item.id)
        included.add(item.id)
      }
    }
    for (const item of plan.packingItems) {
      if (!included.has(item.id)) orderedIds.push(item.id)
    }
    dispatch({ type: 'APPLY_PACKING_SORT', orderedIds })
    setSortBy('manual')
    showToast('Sortierung als feste Reihenfolge übernommen.', 'success')
  }

  function handleOpenAddItem(containerId?: string) {
    const fallback =
      containerId ??
      (effectiveFilters.containerId !== 'all'
        ? effectiveFilters.containerId
        : (sortedContainers[0]?.id ?? ''))
    setEditingItem(null)
    setDefaultContainerId(fallback)
    setItemModalOpen(true)
  }

  function handleOpenEditItem(item: PackingItem) {
    setEditingItem(item)
    setDefaultContainerId(item.containerId)
    setItemModalOpen(true)
  }

  function handleSaveItem(payload: PackingItemPayload, existingId: string | null) {
    if (existingId) {
      dispatch({ type: 'UPDATE_PACKING_ITEM', id: existingId, patch: payload })
      showToast(`„${payload.name}“ aktualisiert.`, 'success')
    } else {
      dispatch({ type: 'ADD_PACKING_ITEM', item: payload })
      showToast(`„${payload.name}“ hinzugefügt.`, 'success')
    }
  }

  function handleDeleteItem(id: string) {
    const index = plan.packingItems.findIndex((i) => i.id === id)
    if (index === -1) return
    const item = plan.packingItems[index]
    dispatch({ type: 'DELETE_PACKING_ITEM', id })
    showToast(`„${item.name}“ gelöscht.`, 'info', {
      label: 'Rückgängig',
      onAction: () => dispatch({ type: 'RESTORE_PACKING_ITEM', item, index }),
    })
  }

  function handleOpenAddContainer() {
    setEditingContainer(null)
    setContainerModalOpen(true)
  }

  function handleOpenEditContainer(container: Container) {
    setEditingContainer(container)
    setContainerModalOpen(true)
  }

  function handleSaveContainer(payload: ContainerPayload, existingId: string | null) {
    if (existingId) {
      dispatch({ type: 'UPDATE_CONTAINER', id: existingId, patch: payload })
      showToast(`Koffer „${payload.name}“ aktualisiert.`, 'success')
    } else {
      dispatch({ type: 'ADD_CONTAINER', container: payload })
      showToast(`Koffer „${payload.name}“ angelegt.`, 'success')
    }
  }

  function handleReorderContainer(id: string, direction: 'up' | 'down') {
    dispatch({ type: 'REORDER_CONTAINER', id, direction })
  }

  function handleConfirmDeleteContainer(targetContainerId?: string) {
    if (!deletingContainer) return
    const name = deletingContainer.name
    const count = itemCountByContainer[deletingContainer.id] ?? 0
    dispatch({
      type: 'DELETE_CONTAINER',
      id: deletingContainer.id,
      targetContainerId,
    })
    if (effectiveFilters.containerId === deletingContainer.id) {
      setFilters((prev) => ({ ...prev, containerId: 'all' }))
    }
    setDeletingContainer(null)
    showToast(
      count > 0
        ? `„${name}“ gelöscht und ${count} Artikel verschoben.`
        : `„${name}“ gelöscht.`,
      'info',
    )
  }

  function handleSetPackingMode(mode: PackingMode) {
    dispatch({ type: 'SET_PACKING_MODE', mode })
  }

  const otherContainersForDelete = deletingContainer
    ? sortedContainers.filter((c) => c.id !== deletingContainer.id)
    : []

  return (
    <div className="space-y-4">
      {/* Fixiert-Steuerleiste mit Hin-/Rückreise-Umschalter */}
      {isLocked && (
        <section
          aria-label="Reiserichtung im fixierten Modus"
          className="flex flex-col gap-2.5 rounded-xl border border-[var(--accent-lock)]/30 bg-[var(--accent-lock-tint)] p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div
            role="group"
            aria-label="Hin- oder Rückreise wählen"
            className="grid grid-cols-2 gap-1.5 rounded-lg bg-[var(--bg-surface)]/80 p-1 sm:inline-flex"
          >
            <button
              type="button"
              data-testid="packing-mode-outbound"
              aria-pressed={plan.packingMode === 'outbound'}
              onClick={() => handleSetPackingMode('outbound')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors ${
                plan.packingMode === 'outbound'
                  ? 'bg-[var(--accent-lock)] text-white'
                  : 'text-[var(--accent-lock)] hover:bg-[var(--accent-lock-tint)]'
              }`}
            >
              <PlaneTakeoff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Hinreise (Jan)</span>
              <span className="tabular-nums text-xs opacity-85">
                {outboundDone}/{plan.packingItems.length}
              </span>
            </button>

            <button
              type="button"
              data-testid="packing-mode-return"
              aria-pressed={plan.packingMode === 'return'}
              onClick={() => handleSetPackingMode('return')}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors ${
                plan.packingMode === 'return'
                  ? 'bg-[var(--accent-lock)] text-white'
                  : 'text-[var(--accent-lock)] hover:bg-[var(--accent-lock-tint)]'
              }`}
            >
              <PlaneLanding className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Rückreise (Jul)</span>
              <span className="tabular-nums text-xs opacity-85">
                {returnDone}/{plan.packingItems.length}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={onRequestUnlock}
            className="hidden min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-md border border-[var(--accent-lock)]/35 bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--accent-lock)] transition-colors hover:bg-white lg:inline-flex"
          >
            <LockOpen className="h-3.5 w-3.5" aria-hidden="true" />
            Entsperren
          </button>
        </section>
      )}

      {/* Multi-Filter-Leiste & Koffer-Chips */}
      <PackingFilterBar
        containers={sortedContainers}
        packingItems={plan.packingItems}
        packingMode={plan.packingMode}
        filters={effectiveFilters}
        onChange={setFilters}
        onReset={handleResetFilters}
        sortBy={sortBy}
        onSortChange={setSortBy}
        onApplySortOrder={!isLocked ? handleApplySortOrder : undefined}
        matchedCount={sortedFilteredItems.length}
        totalCount={plan.packingItems.length}
        isLocked={isLocked}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onAddItem={() => handleOpenAddItem()}
        onOpenContainerManager={() => setContainerManagerOpen(true)}
      />

      {/* Desktop-Ansicht (≥ 1024px) */}
      <div className="hidden lg:block">
        {!isLocked && viewMode === 'board' ? (
          <PackingBoardView
            containers={sortedContainers}
            visibleContainers={visibleContainers}
            allItems={plan.packingItems}
            filteredItems={sortedFilteredItems}
            packingMode={plan.packingMode}
            hasActiveFilter={hasActiveFilter}
            onToggleItem={handleToggleItem}
            onMoveItem={handleMoveItem}
            onReorderItem={handleReorderItem}
            canManualReorder={sortBy === 'manual'}
            onEditItem={handleOpenEditItem}
            onDeleteItem={handleDeleteItem}
            onAddItemToContainer={(cId) => handleOpenAddItem(cId)}
            onEditContainer={handleOpenEditContainer}
            onDeleteContainer={(c) => setDeletingContainer(c)}
            onReorderContainer={handleReorderContainer}
          />
        ) : (
          <PackingChecklistView
            containers={sortedContainers}
            visibleContainers={visibleContainers}
            allItems={plan.packingItems}
            filteredItems={sortedFilteredItems}
            packingMode={plan.packingMode}
            isLocked={isLocked}
            hasActiveFilter={hasActiveFilter}
            onResetFilters={handleResetFilters}
            onToggleItem={handleToggleItem}
            onMoveItem={handleMoveItem}
            onReorderItem={handleReorderItem}
            canManualReorder={sortBy === 'manual'}
            onEditItem={handleOpenEditItem}
            onDeleteItem={handleDeleteItem}
            showDesktopInlineActions={!isLocked}
          />
        )}
      </div>

      {/* Mobile-Ansicht (< 1024px): Immer Fokus-Checkliste */}
      <div className="lg:hidden">
        <PackingChecklistView
          containers={sortedContainers}
          visibleContainers={visibleContainers}
          allItems={plan.packingItems}
          filteredItems={sortedFilteredItems}
          packingMode={plan.packingMode}
          isLocked={isLocked}
          hasActiveFilter={hasActiveFilter}
          onResetFilters={handleResetFilters}
          onToggleItem={handleToggleItem}
          onReorderItem={!isLocked ? handleReorderItem : undefined}
          canManualReorder={!isLocked && sortBy === 'manual'}
          onEditItem={!isLocked ? handleOpenEditItem : undefined}
        />
      </div>

      {/* CRUD-Modals (strikt deaktiviert im fixierten Zustand) */}
      {!isLocked && (
        <>
          <PackingItemModal
            open={itemModalOpen}
            item={editingItem}
            defaultContainerId={defaultContainerId}
            containers={sortedContainers}
            onClose={() => setItemModalOpen(false)}
            onSave={handleSaveItem}
            onDelete={handleDeleteItem}
          />

          <ContainerManagerModal
            open={containerManagerOpen}
            containers={sortedContainers}
            itemCountByContainer={itemCountByContainer}
            onClose={() => setContainerManagerOpen(false)}
            onAddContainer={handleOpenAddContainer}
            onEditContainer={handleOpenEditContainer}
            onDeleteContainer={(c) => setDeletingContainer(c)}
            onReorderContainer={handleReorderContainer}
          />

          <ContainerModal
            open={containerModalOpen}
            container={editingContainer}
            onClose={() => setContainerModalOpen(false)}
            onSave={handleSaveContainer}
          />

          <DeleteContainerModal
            container={deletingContainer}
            itemCount={deletingContainer ? (itemCountByContainer[deletingContainer.id] ?? 0) : 0}
            otherContainers={otherContainersForDelete}
            onCancel={() => setDeletingContainer(null)}
            onConfirm={handleConfirmDeleteContainer}
          />
        </>
      )}
    </div>
  )
}
