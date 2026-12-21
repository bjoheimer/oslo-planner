import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Clock, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react'
import { WEEKDAYS, WEEKDAY_LABELS, WEEKDAY_LONG_LABELS } from '../../types.ts'
import type { StoreLocation, TimeRange, Weekday } from '../../types.ts'
import {
  findStoreByName,
  formatDuration,
  parseTimeToMinutes,
  summarizeOpeningHours,
} from '../../utils/storeHours.ts'

type DayDraft = {
  open: boolean
  from: string
  to: string
}

type OpeningDraft = Record<Weekday, DayDraft>

const PRESETS: { id: string; label: string; build: () => OpeningDraft }[] = [
  {
    id: 'mo-sa-09-20',
    label: 'Mo–Sa 09:00–20:00 (So zu)',
    build: () => buildPreset('09:00', '20:00', false),
  },
  {
    id: 'mo-sa-10-20',
    label: 'Mo–Sa 10:00–20:00 (So zu)',
    build: () => buildPreset('10:00', '20:00', false),
  },
  {
    id: 'mo-sa-08-22',
    label: 'Mo–Sa 08:00–22:00 (So zu)',
    build: () => buildPreset('08:00', '22:00', false),
  },
  {
    id: 'online-24-7',
    label: 'Online / 24/7',
    build: () => buildPreset('00:00', '23:59', true),
  },
]

function buildPreset(from: string, to: string, includeSunday: boolean): OpeningDraft {
  return {
    mo: { open: true, from, to },
    tu: { open: true, from, to },
    we: { open: true, from, to },
    th: { open: true, from, to },
    fr: { open: true, from, to },
    sa: { open: true, from, to },
    su: { open: includeSunday, from, to },
  }
}

function createInitialDraft(store?: StoreLocation | null): OpeningDraft {
  const result = {} as OpeningDraft
  for (const day of WEEKDAYS) {
    const existing = store?.openingHours?.[day]
    if (existing) {
      result[day] = { open: true, from: existing.open, to: existing.close }
    } else if (store?.openingHours && day in store.openingHours) {
      result[day] = { open: false, from: '09:00', to: '20:00' }
    } else {
      result[day] = { open: day !== 'su', from: '09:00', to: '20:00' }
    }
  }
  return result
}

export interface StoreUpsertPayload {
  id?: string
  name: string
  address?: string
  estimatedDurationMin?: number
  lat?: number
  lng?: number
  openingHours?: Partial<Record<Weekday, TimeRange | null>>
  note?: string
}

interface StoreEditModalProps {
  open: boolean
  store?: StoreLocation | null
  initialName?: string
  onClose: () => void
  onSave: (payload: StoreUpsertPayload, previousName?: string) => void
  onDelete?: (id: string) => void
}

function StoreEditModalForm({
  store,
  initialName,
  onClose,
  onSave,
  onDelete,
}: Omit<StoreEditModalProps, 'open'>) {
  const [name, setName] = useState(store?.name ?? initialName ?? '')
  const [address, setAddress] = useState(store?.address ?? '')
  const [latStr, setLatStr] = useState(store?.lat !== undefined ? String(store.lat) : '')
  const [lngStr, setLngStr] = useState(store?.lng !== undefined ? String(store.lng) : '')
  const [durationStr, setDurationStr] = useState(
    store?.estimatedDurationMin !== undefined ? String(store.estimatedDurationMin) : '',
  )
  const [note, setNote] = useState(store?.note ?? '')
  const [hoursEnabled, setHoursEnabled] = useState(
    store ? Boolean(store.openingHours && Object.keys(store.openingHours).length > 0) : true,
  )
  const [draft, setDraft] = useState<OpeningDraft>(() => createInitialDraft(store))

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const trimmedName = name.trim()

  const invalidDay = hoursEnabled
    ? WEEKDAYS.find((day) => {
        const entry = draft[day]
        if (!entry.open) return false
        const from = parseTimeToMinutes(entry.from)
        const to = parseTimeToMinutes(entry.to)
        return from === null || to === null || to <= from
      })
    : undefined

  const parsedDuration =
    durationStr.trim() === '' ? undefined : Number(durationStr.replace(',', '.'))
  const durationInvalid =
    parsedDuration !== undefined && (!Number.isFinite(parsedDuration) || parsedDuration <= 0)

  const hasLat = latStr.trim() !== ''
  const hasLng = lngStr.trim() !== ''
  const parsedLat = hasLat ? Number(latStr.trim().replace(',', '.')) : undefined
  const parsedLng = hasLng ? Number(lngStr.trim().replace(',', '.')) : undefined
  const coordsInvalid =
    hasLat !== hasLng ||
    (hasLat && (!Number.isFinite(parsedLat!) || parsedLat! < -90 || parsedLat! > 90)) ||
    (hasLng && (!Number.isFinite(parsedLng!) || parsedLng! < -180 || parsedLng! > 180))

  const canSubmit = trimmedName.length > 0 && !invalidDay && !durationInvalid && !coordsInvalid

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!canSubmit) return

    const payload: StoreUpsertPayload = {
      id: store?.id,
      name: trimmedName,
      address: address.trim(),
      note: note.trim(),
      estimatedDurationMin: parsedDuration !== undefined ? Math.round(parsedDuration) : undefined,
      lat: parsedLat,
      lng: parsedLng,
    }

    if (hoursEnabled) {
      const openingHours: Partial<Record<Weekday, TimeRange | null>> = {}
      for (const day of WEEKDAYS) {
        const entry = draft[day]
        openingHours[day] = entry.open ? { open: entry.from, close: entry.to } : null
      }
      payload.openingHours = openingHours
    }

    onSave(payload, store?.name ?? initialName)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="store-edit-modal"
        aria-labelledby="store-edit-modal-title"
        className="w-full max-h-[92svh] max-w-xl overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="store-edit-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            {store ? 'Laden & Öffnungszeiten bearbeiten' : 'Laden & Öffnungszeiten anlegen'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_140px]">
            <div>
              <label
                htmlFor="store-name-input"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Ladenname *
              </label>
              <input
                id="store-name-input"
                data-testid="store-modal-name"
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="z. B. IKEA Furuset"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="store-duration-input"
                className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
              >
                Dauer (Min.)
              </label>
              <input
                id="store-duration-input"
                data-testid="store-modal-duration"
                type="number"
                min={1}
                step={1}
                value={durationStr}
                onChange={(e) => setDurationStr(e.target.value)}
                placeholder="z. B. 45"
                className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm tabular-nums text-[var(--ink-primary)]"
              />
            </div>
          </div>

          {durationInvalid && (
            <p role="alert" className="text-xs font-medium text-[var(--signal-danger)]">
              Die geschätzte Einkaufsdauer muss größer als 0 sein.
            </p>
          )}

          <div>
            <label
              htmlFor="store-address-input"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Adresse / Ort (optional)
            </label>
            <input
              id="store-address-input"
              data-testid="store-modal-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="z. B. Strømsveien 303, 1081 Oslo"
              className="min-h-[44px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <details
            className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 px-3 py-2"
            open={coordsInvalid}
          >
            <summary className="cursor-pointer text-xs font-semibold text-[var(--ink-secondary)]">
              Standort-Koordinaten (optional für Karte & Route)
            </summary>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5 pb-1">
              <div>
                <label
                  htmlFor="store-lat-input"
                  className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]"
                >
                  Breitengrad (lat)
                </label>
                <input
                  id="store-lat-input"
                  data-testid="store-modal-lat"
                  type="text"
                  inputMode="decimal"
                  value={latStr}
                  onChange={(e) => setLatStr(e.target.value)}
                  placeholder="z. B. 59.9369"
                  className="min-h-[40px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs tabular-nums text-[var(--ink-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="store-lng-input"
                  className="mb-1 block text-[11px] font-medium text-[var(--ink-secondary)]"
                >
                  Längengrad (lng)
                </label>
                <input
                  id="store-lng-input"
                  data-testid="store-modal-lng"
                  type="text"
                  inputMode="decimal"
                  value={lngStr}
                  onChange={(e) => setLngStr(e.target.value)}
                  placeholder="z. B. 10.8962"
                  className="min-h-[40px] w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-xs tabular-nums text-[var(--ink-primary)]"
                />
              </div>
            </div>
            {coordsInvalid && (
              <p role="alert" className="pb-1 text-xs font-medium text-[var(--signal-danger)]">
                Bitte beide Koordinaten gültig angeben (lat -90..90, lng -180..180) oder beide leer
                lassen.
              </p>
            )}
          </details>

          {/* Öffnungszeiten */}
          <fieldset className="space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="px-1 text-xs font-semibold text-[var(--ink-primary)]">
                Öffnungszeiten
              </legend>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--ink-secondary)]">
                <input
                  type="checkbox"
                  checked={hoursEnabled}
                  onChange={(e) => setHoursEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent-plan)]"
                />
                Zeiten pflegen
              </label>
            </div>

            {hoursEnabled && (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`store-preset-${preset.id}`}
                      onClick={() => setDraft(preset.build())}
                      className="min-h-[34px] rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-plan)] hover:bg-[var(--accent-plan-tint)] hover:text-[var(--accent-plan)]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="divide-y divide-[var(--border-hairline)]/70 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                  {WEEKDAYS.map((day) => {
                    const entry = draft[day]
                    const isInvalid = invalidDay === day
                    return (
                      <div
                        key={day}
                        className="flex flex-wrap items-center gap-2 px-3 py-2 sm:flex-nowrap"
                      >
                        <label className="flex min-h-[36px] min-w-[116px] cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--ink-primary)]">
                          <input
                            type="checkbox"
                            data-testid={`store-day-${day}-toggle`}
                            checked={entry.open}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                [day]: { ...prev[day], open: e.target.checked },
                              }))
                            }
                            className="h-4 w-4 accent-[var(--accent-plan)]"
                          />
                          <span className="sm:hidden">{WEEKDAY_LABELS[day]}</span>
                          <span className="hidden sm:inline">{WEEKDAY_LONG_LABELS[day]}</span>
                        </label>

                        {entry.open ? (
                          <div className="flex flex-1 items-center gap-1.5">
                            <input
                              type="time"
                              data-testid={`store-day-${day}-open`}
                              aria-label={`${WEEKDAY_LONG_LABELS[day]} Öffnung`}
                              value={entry.from}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [day]: { ...prev[day], from: e.target.value },
                                }))
                              }
                              className={`min-h-[38px] w-full rounded border bg-[var(--bg-surface)] px-2 text-xs tabular-nums text-[var(--ink-primary)] ${
                                isInvalid
                                  ? 'border-[var(--signal-danger)]'
                                  : 'border-[var(--border-hairline)]'
                              }`}
                            />
                            <span className="text-xs text-[var(--ink-secondary)]">–</span>
                            <input
                              type="time"
                              data-testid={`store-day-${day}-close`}
                              aria-label={`${WEEKDAY_LONG_LABELS[day]} Schließung`}
                              value={entry.to}
                              onChange={(e) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  [day]: { ...prev[day], to: e.target.value },
                                }))
                              }
                              className={`min-h-[38px] w-full rounded border bg-[var(--bg-surface)] px-2 text-xs tabular-nums text-[var(--ink-primary)] ${
                                isInvalid
                                  ? 'border-[var(--signal-danger)]'
                                  : 'border-[var(--border-hairline)]'
                              }`}
                            />
                          </div>
                        ) : (
                          <span className="flex-1 text-xs font-medium text-[var(--ink-secondary)]">
                            Geschlossen
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>

                {invalidDay && (
                  <p role="alert" className="text-xs font-medium text-[var(--signal-danger)]">
                    Bitte für {WEEKDAY_LONG_LABELS[invalidDay]} eine gültige Schließzeit nach der
                    Öffnungszeit wählen.
                  </p>
                )}
              </>
            )}
          </fieldset>

          <div>
            <label
              htmlFor="store-note-input"
              className="mb-1 block text-xs font-medium text-[var(--ink-secondary)]"
            >
              Notiz (optional)
            </label>
            <textarea
              id="store-note-input"
              data-testid="store-modal-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Parkplatz-Hinweis oder Click & Collect"
              className="w-full rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {store && onDelete ? (
              <button
                type="button"
                data-testid="store-modal-delete"
                onClick={() => {
                  onDelete(store.id)
                  onClose()
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[var(--signal-danger)]/35 px-3 text-sm font-medium text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)]"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Zeiten entfernen
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                data-testid="store-modal-submit"
                disabled={!canSubmit}
                className="min-h-[44px] rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)] disabled:opacity-50"
              >
                Speichern
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

export function StoreEditModal(props: StoreEditModalProps) {
  if (!props.open) return null
  const formKey = props.store?.id ?? `new-${props.initialName ?? ''}`
  return (
    <StoreEditModalForm
      key={formKey}
      store={props.store}
      initialName={props.initialName}
      onClose={props.onClose}
      onSave={props.onSave}
      onDelete={props.onDelete}
    />
  )
}

interface StoreManagerModalProps {
  open: boolean
  stores: StoreLocation[]
  knownStoreNames: string[]
  itemCountsByStore: Record<string, number>
  onClose: () => void
  onAddNew: () => void
  onEditStore: (storeName: string) => void
  onDeleteStore: (id: string, name: string) => void
}

export function StoreManagerModal({
  open,
  stores,
  knownStoreNames,
  itemCountsByStore,
  onClose,
  onAddNew,
  onEditStore,
  onDeleteStore,
}: StoreManagerModalProps) {
  useEffect(() => {
    if (!open) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  const mergedNames: string[] = []
  for (const s of stores) {
    if (!mergedNames.some((n) => n.toLocaleLowerCase('de') === s.name.toLocaleLowerCase('de'))) {
      mergedNames.push(s.name)
    }
  }
  for (const name of knownStoreNames) {
    if (!mergedNames.some((n) => n.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'))) {
      mergedNames.push(name)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#14212b]/45 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        data-testid="store-manager-modal"
        aria-labelledby="store-manager-modal-title"
        className="w-full max-h-[90svh] max-w-2xl overflow-y-auto rounded-t-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-xl sm:pb-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2
            id="store-manager-modal-title"
            className="text-base font-semibold text-[var(--ink-primary)]"
          >
            Läden & Öffnungszeiten verwalten
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {mergedNames.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--border-hairline)] p-6 text-center text-sm text-[var(--ink-secondary)]">
            Noch keine Läden vorhanden.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-hairline)] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50">
            {mergedNames.map((name) => {
              const store = findStoreByName(stores, name)
              const count = itemCountsByStore[name] ?? 0
              const summary = summarizeOpeningHours(store)
              return (
                <li
                  key={name}
                  className="flex items-start justify-between gap-3 px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">{name}</p>
                      <span className="tabular-nums text-xs text-[var(--ink-secondary)]">
                        {count} {count === 1 ? 'Artikel' : 'Artikel'}
                      </span>
                    </div>
                    <p className="mt-1 inline-flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[var(--ink-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {summary}
                      </span>
                      {store?.estimatedDurationMin !== undefined && (
                        <span className="tabular-nums">
                          ~{formatDuration(store.estimatedDurationMin)}
                        </span>
                      )}
                      {store?.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {store.address}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      data-testid={`manage-edit-store-${name}`}
                      onClick={() => onEditStore(name)}
                      aria-label={`${name} bearbeiten`}
                      className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {store && (
                      <button
                        type="button"
                        data-testid={`manage-delete-store-${store.id}`}
                        onClick={() => onDeleteStore(store.id, store.name)}
                        aria-label={`Zeiten für ${store.name} entfernen`}
                        className="flex h-10 w-10 items-center justify-center rounded-md text-[var(--signal-danger)] transition-colors hover:bg-[var(--signal-danger-tint)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            data-testid="add-store-btn"
            onClick={onAddNew}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-[var(--accent-plan)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-plan-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Neuen Laden anlegen
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 text-sm font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            Fertig
          </button>
        </div>
      </div>
    </div>
  )
}
