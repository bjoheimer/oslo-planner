import { useEffect } from 'react'
import { X } from 'lucide-react'
import type { ShoppingItem, StoreLocation, TripStage } from '../../types.ts'
import { ShoppingTimelineView } from '../shopping/ShoppingTimelineView.tsx'

interface TripTimelineModalProps {
  open: boolean
  stages: TripStage[]
  activeStageId: string
  onSelectStage: (stageId: string) => void
  items: ShoppingItem[]
  stores: StoreLocation[]
  hideCompleted: boolean
  isLocked: boolean
  onClose: () => void
  onSelectStoreInFocus: (storeName: string) => void
  onEditStore: (storeName: string) => void
  onEditStageWindow: (stage: TripStage) => void
  onOpenStoreManager: () => void
}

export function TripTimelineModal({
  open,
  stages,
  activeStageId,
  onSelectStage,
  items,
  stores,
  hideCompleted,
  isLocked,
  onClose,
  onSelectStoreInFocus,
  onEditStore,
  onEditStageWindow,
  onOpenStoreManager,
}: TripTimelineModalProps) {
  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="trip-timeline-modal"
        aria-labelledby="trip-timeline-modal-title"
        className="flex max-h-[92svh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-5 py-3.5">
          <div>
            <h2
              id="trip-timeline-modal-title"
              className="text-base font-bold text-[var(--ink-primary)]"
            >
              Öffnungszeiten-Check
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Vergleiche Ladenzeiten mit dem Zeitfenster deiner Etappe.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <ShoppingTimelineView
            stages={stages}
            activePhaseId={activeStageId}
            onSelectPhase={onSelectStage}
            items={items}
            stores={stores}
            hideCompleted={hideCompleted}
            isLocked={isLocked}
            onSelectStoreInFocus={(storeName) => {
              onSelectStoreInFocus(storeName)
              onClose()
            }}
            onEditStore={onEditStore}
            onEditPhaseWindow={onEditStageWindow}
            onOpenStoreManager={onOpenStoreManager}
          />
        </div>
      </div>
    </div>
  )
}
