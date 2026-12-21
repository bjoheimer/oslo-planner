import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Store,
  X,
} from 'lucide-react'
import { WEEKDAY_LABELS } from '../../types.ts'
import type {
  PlanTask,
  ShoppingItem,
  StoreLocation,
  TripStage,
} from '../../types.ts'
import { evaluateStoreForDay, findStoreByName } from '../../utils/storeHours.ts'
import { getLinkedShoppingItems } from '../../utils/tripSync.ts'

interface StoreStopSheetProps {
  open: boolean
  task: PlanTask | null
  stage: TripStage | null
  shoppingItems: ShoppingItem[]
  stores: StoreLocation[]
  isLocked: boolean
  onClose: () => void
  onToggleItem: (id: string) => void
  onEditItem: (item: ShoppingItem) => void
  onQuickAddItem: (stageId: string, storeName: string, name: string) => void
  onEditTask?: (task: PlanTask) => void
  onToggleTaskDone?: (taskId: string) => void
}

function StoreStopSheetBody({
  task,
  stage,
  shoppingItems,
  stores,
  isLocked,
  onClose,
  onToggleItem,
  onEditItem,
  onQuickAddItem,
  onEditTask,
  onToggleTaskDone,
}: Omit<StoreStopSheetProps, 'open' | 'task'> & { task: PlanTask }) {
  const [quickName, setQuickName] = useState('')

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const storeName = task.linkedStore ?? ''
  const linkedItems = getLinkedShoppingItems(task, shoppingItems)
  const doneCount = linkedItems.filter((i) => i.bought).length
  const totalCount = linkedItems.length
  const percent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0
  const allBought = totalCount > 0 && doneCount === totalCount

  const storeMeta = findStoreByName(stores, storeName)
  const day = stage?.plannedDay ?? 'sa'
  const dayEval = evaluateStoreForDay(storeMeta, day)

  function handleQuickAdd(event: FormEvent) {
    event.preventDefault()
    const trimmed = quickName.trim()
    if (!trimmed || !storeName) return
    onQuickAddItem(task.stage, storeName, trimmed)
    setQuickName('')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="store-stop-sheet"
        aria-labelledby="store-stop-sheet-title"
        className="flex max-h-[92svh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="shrink-0 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/75 px-4 pt-3 pb-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="store-stop-sheet-close"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              Zurück zum Ablauf
            </button>

            <div className="flex items-center gap-1">
              {!isLocked && onEditTask && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onEditTask(task)
                  }}
                  aria-label="Stopp bearbeiten"
                  className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="store-stop-sheet-title"
                  className="inline-flex items-center gap-1.5 text-lg font-bold text-[var(--ink-primary)]"
                >
                  <Store
                    className={`h-5 w-5 shrink-0 ${
                      isLocked ? 'text-[var(--accent-lock)]' : 'text-[var(--accent-plan)]'
                    }`}
                    aria-hidden="true"
                  />
                  {storeName}
                </h2>
                {stage && (
                  <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-secondary)]">
                    {stage.shortLabel}
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums text-xs text-[var(--ink-secondary)]">
                {task.timeWindow && (
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-primary)]">
                    <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {task.timeWindow}
                  </span>
                )}
                {dayEval.status === 'closed-day' && (
                  <span className="rounded-full bg-[var(--signal-danger-tint)] px-2 py-0.5 font-semibold text-[var(--signal-danger)]">
                    {WEEKDAY_LABELS[day]} geschlossen
                  </span>
                )}
                {dayEval.range && (
                  <span>
                    Offen {WEEKDAY_LABELS[day]}: {dayEval.range.open}–{dayEval.range.close}
                  </span>
                )}
              </div>
            </div>

            <span className="shrink-0 tabular-nums text-sm font-bold text-[var(--ink-primary)]">
              {doneCount}/{totalCount}
            </span>
          </div>

          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
            <div
              className={`h-full rounded-full transition-all ${
                allBought || isLocked ? 'bg-[var(--accent-lock)]' : 'bg-[var(--accent-plan)]'
              }`}
              style={{ width: `${percent}%` }}
            />
          </div>
        </header>

        {/* Scrollbare Artikel-Liste */}
        <div className="flex-1 overflow-y-auto px-4 py-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {allBought && (
            <div
              data-testid="stop-sheet-complete-banner"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-lock)]/30 bg-[var(--accent-lock-tint)] px-3.5 py-3 text-sm text-[var(--accent-lock)]"
            >
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                Alle Artikel für {storeName} erledigt!
              </span>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-md bg-[var(--accent-lock)] px-3 text-xs font-semibold text-white hover:bg-[var(--accent-lock-hover)]"
              >
                Weiter
              </button>
            </div>
          )}

          {totalCount === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 px-4 py-8 text-center">
              <p className="text-sm font-semibold text-[var(--ink-primary)]">
                Noch keine Artikel für {storeName} in {stage?.shortLabel ?? 'dieser Etappe'}.
              </p>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                {isLocked
                  ? 'Du kannst diesen Stopp im Ablauf direkt als erledigt abhaken.'
                  : 'Ergänze unten spontan Artikel oder weise sie in der Einkaufsliste zu.'}
              </p>
              {onToggleTaskDone && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleTaskDone(task.id)
                    onClose()
                  }}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--accent-lock)] px-4 text-sm font-semibold text-white hover:bg-[var(--accent-lock-hover)]"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {task.done ? 'Als offen markieren' : 'Stopp abhaken'}
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              {linkedItems.map((item) => (
                <li
                  key={item.id}
                  data-testid={`stop-sheet-item-${item.id}`}
                  className={`flex items-stretch transition-colors ${
                    item.bought ? 'bg-[var(--bg-canvas)]/65' : 'bg-[var(--bg-surface)]'
                  }`}
                >
                  <button
                    type="button"
                    aria-pressed={item.bought}
                    onClick={() => onToggleItem(item.id)}
                    className="flex min-h-[58px] min-w-0 flex-1 items-start gap-3 px-4 py-3 text-left transition-colors active:bg-[var(--bg-subtle)]"
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                        item.bought
                          ? 'border-[var(--accent-lock)] bg-[var(--accent-lock)] text-white'
                          : 'border-[var(--ink-secondary)]/55 bg-[var(--bg-surface)]'
                      }`}
                      aria-hidden="true"
                    >
                      {item.bought && <Check className="h-4 w-4 stroke-[2.75]" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm leading-snug font-medium ${
                          item.bought
                            ? 'text-[var(--ink-secondary)] line-through'
                            : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        {item.name}
                      </span>
                      {item.note && (
                        <span className="mt-1 block text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {item.note}
                        </span>
                      )}
                    </span>
                  </button>

                  {!isLocked && (
                    <button
                      type="button"
                      data-testid={`edit-shopping-${item.id}`}
                      onClick={() => onEditItem(item)}
                      aria-label={`${item.name} bearbeiten`}
                      className="mr-2 flex h-11 w-11 shrink-0 self-center items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* Inline Quick-Add nur im Planungsmodus */}
          {!isLocked && storeName && (
            <form onSubmit={handleQuickAdd} className="mt-3 flex gap-2">
              <input
                type="text"
                data-testid="stop-sheet-quick-add-name"
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder={`Spontan für ${storeName} ergänzen…`}
                aria-label={`Neuer Artikel für ${storeName}`}
                className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
              />
              <button
                type="submit"
                data-testid="stop-sheet-quick-add-submit"
                disabled={!quickName.trim()}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-lg bg-[var(--accent-plan)] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Hinzufügen</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export function StoreStopSheet(props: StoreStopSheetProps) {
  if (!props.open || !props.task || !props.task.linkedStore) return null
  return (
    <StoreStopSheetBody
      key={`${props.task.id}-${props.task.linkedStore}`}
      task={props.task}
      stage={props.stage}
      shoppingItems={props.shoppingItems}
      stores={props.stores}
      isLocked={props.isLocked}
      onClose={props.onClose}
      onToggleItem={props.onToggleItem}
      onEditItem={props.onEditItem}
      onQuickAddItem={props.onQuickAddItem}
      onEditTask={props.onEditTask}
      onToggleTaskDone={props.onToggleTaskDone}
    />
  )
}
