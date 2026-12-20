import { useCallback, useEffect, useReducer, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  checkImportConflict,
  loadCachedFileHandle,
  loadDefaultPlan,
  loadWorkingCache,
  openPlanWithFSA as openWithFSA,
  parsePlanFromFile,
  saveCachedFileHandle,
  savePlanFile,
  saveWorkingCache,
  supportsFileSystemAccess,
} from '../utils/fileStorage.ts'
import type { FileSystemFileHandleLike, PortablePlanFile } from '../types.ts'
import { PlanContext } from './planContextValue.ts'
import type { PlanContextValue } from './planContextValue.ts'
import { initialPlanState, planReducer } from './planReducer.ts'
import type { ToastAction, ToastTone } from './planReducer.ts'

export function PlanProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(planReducer, initialPlanState)
  const toastIdRef = useRef(0)
  const stateRef = useRef(state)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  const hasFileSystemAccess = supportsFileSystemAccess()

  const showToast = useCallback(
    (message: string, tone: ToastTone = 'info', action?: ToastAction) => {
      toastIdRef.current += 1
      const id = toastIdRef.current
      dispatch({ type: 'SET_TOAST', toast: { id, message, tone, action } })
    },
    [],
  )

  const dismissToast = useCallback(() => {
    dispatch({ type: 'CLEAR_TOAST' })
  }, [])

  // Toast automatisch ausblenden
  useEffect(() => {
    if (!state.toast) return
    const currentId = state.toast.id
    const timer = window.setTimeout(() => {
      dispatch({ type: 'CLEAR_TOAST', id: currentId })
    }, state.toast.tone === 'error' || state.toast.action ? 6000 : 3500)
    return () => window.clearTimeout(timer)
  }, [state.toast])

  // Initialisierung aus Working-Cache oder default-plan.json
  useEffect(() => {
    let active = true

    async function bootstrap() {
      try {
        const [cached, cachedHandle] = await Promise.all([
          loadWorkingCache(),
          loadCachedFileHandle(),
        ])
        if (!active) return
        if (cached) {
          dispatch({
            type: 'INIT_SUCCESS',
            plan: cached.plan,
            fileName: cached.fileName,
            fileHandle: cached.fileName !== null ? cachedHandle : null,
            isDirty: cached.isDirty,
            lastSavedAt: cached.lastSavedAt,
          })
          return
        }

        const defaultPlan = await loadDefaultPlan()
        if (!active) return
        dispatch({
          type: 'INIT_SUCCESS',
          plan: defaultPlan,
          fileName: null,
          isDirty: false,
          lastSavedAt: null,
        })
      } catch (error) {
        if (!active) return
        dispatch({
          type: 'INIT_ERROR',
          message:
            error instanceof Error
              ? error.message
              : 'Plan konnte nicht geladen werden.',
        })
      }
    }

    void bootstrap()
    return () => {
      active = false
    }
  }, [])

  // Automatische Synchronisation in den lokalen Offline-Working-Cache
  useEffect(() => {
    if (state.status !== 'ready' || !state.plan) return
    void saveWorkingCache({
      plan: state.plan,
      fileName: state.fileName,
      isDirty: state.isDirty,
      lastSavedAt: state.lastSavedAt,
      cachedAt: new Date().toISOString(),
    })
  }, [state.status, state.plan, state.fileName, state.isDirty, state.lastSavedAt])

  // Persistiert FileSystemFileHandle in IndexedDB (Desktop Chromium)
  useEffect(() => {
    if (state.status !== 'ready') return
    void saveCachedFileHandle(state.fileHandle)
  }, [state.status, state.fileHandle])

  const applyImportedPlan = useCallback(
    (
      incomingPlan: PortablePlanFile,
      incomingFileName: string,
      incomingHandle: FileSystemFileHandleLike | null,
    ) => {
      const current = stateRef.current
      if (current.plan) {
        const reason = checkImportConflict(
          { plan: current.plan, isDirty: current.isDirty },
          incomingPlan,
        )
        if (reason) {
          dispatch({
            type: 'SET_PENDING_CONFLICT',
            conflict: {
              reason,
              localUpdatedAt: current.plan.updatedAt,
              incomingUpdatedAt: incomingPlan.updatedAt,
              incomingFileName,
              incomingPlan,
              incomingHandle,
            },
          })
          return
        }
      }

      dispatch({
        type: 'LOAD_PLAN',
        plan: incomingPlan,
        fileName: incomingFileName,
        fileHandle: incomingHandle,
        isDirty: false,
        lastSavedAt: incomingPlan.updatedAt,
      })
      showToast(`"${incomingFileName}" geladen.`, 'success')
    },
    [showToast],
  )

  const openFileWithFSA = useCallback(async () => {
    const result = await openWithFSA()
    if (result.status === 'cancelled') return
    if (result.status === 'error') {
      showToast(result.errors[0] ?? 'Datei konnte nicht geöffnet werden.', 'error')
      return
    }
    applyImportedPlan(result.plan, result.fileName, result.handle)
  }, [applyImportedPlan, showToast])

  const importFileObject = useCallback(
    async (file: File) => {
      const result = await parsePlanFromFile(file)
      if (result.status !== 'ok') {
        if (result.status === 'error') {
          showToast(result.errors[0] ?? 'Ungültige JSON-Datei.', 'error')
        }
        return
      }
      applyImportedPlan(result.plan, result.fileName, null)
    },
    [applyImportedPlan, showToast],
  )

  const confirmPendingImport = useCallback(() => {
    const conflict = stateRef.current.pendingConflict
    if (!conflict) return
    dispatch({
      type: 'LOAD_PLAN',
      plan: conflict.incomingPlan,
      fileName: conflict.incomingFileName,
      fileHandle: conflict.incomingHandle,
      isDirty: false,
      lastSavedAt: conflict.incomingPlan.updatedAt,
    })
    showToast(`"${conflict.incomingFileName}" übernommen.`, 'success')
  }, [showToast])

  const cancelPendingImport = useCallback(() => {
    dispatch({ type: 'CLEAR_PENDING_CONFLICT' })
  }, [])

  const saveFile = useCallback(
    async (options: { forcePicker?: boolean } = {}) => {
      const current = stateRef.current
      if (!current.plan) return
      const result = await savePlanFile(current.plan, {
        fileHandle: current.fileHandle,
        fileName: current.fileName,
        forcePicker: options.forcePicker,
        preferShare: !hasFileSystemAccess,
      })
      if (result.status === 'cancelled') return
      if (result.status === 'error') {
        showToast(result.message, 'error')
        return
      }
      dispatch({
        type: 'MARK_SAVED',
        plan: result.plan,
        fileName: result.fileName,
        fileHandle: result.handle,
        savedAt: result.savedAt,
      })
      showToast(
        result.method === 'fsa'
          ? `In "${result.fileName}" gespeichert.`
          : `"${result.fileName}" heruntergeladen.`,
        'success',
      )
    },
    [hasFileSystemAccess, showToast],
  )

  const exportJsonCopy = useCallback(
    async (options: { preferShare?: boolean } = {}) => {
      const current = stateRef.current
      if (!current.plan) return
      const result = await savePlanFile(current.plan, {
        fileHandle: null,
        fileName: current.fileName,
        forceDownload: !options.preferShare,
        preferShare: options.preferShare ?? false,
      })
      if (result.status === 'cancelled') return
      if (result.status === 'error') {
        showToast(result.message, 'error')
        return
      }
      dispatch({
        type: 'MARK_SAVED',
        plan: result.plan,
        fileName: result.fileName,
        fileHandle: current.fileHandle,
        savedAt: result.savedAt,
      })
      showToast(
        result.method === 'share'
          ? `"${result.fileName}" geteilt.`
          : `"${result.fileName}" exportiert.`,
        'success',
      )
    },
    [showToast],
  )

  const reloadDefaultTemplate = useCallback(async () => {
    try {
      const defaultPlan = await loadDefaultPlan()
      dispatch({
        type: 'LOAD_PLAN',
        plan: defaultPlan,
        fileName: null,
        fileHandle: null,
        isDirty: false,
        lastSavedAt: null,
      })
      showToast('Standardvorlage neu geladen.', 'success')
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Vorlage konnte nicht geladen werden.',
        'error',
      )
    }
  }, [showToast])

  // Globaler Cmd/Ctrl + S Shortcut zum Speichern
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (stateRef.current.status === 'ready' && stateRef.current.plan) {
          void saveFile()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [saveFile])

  const value: PlanContextValue = {
    state,
    dispatch,
    hasFileSystemAccess,
    openFileWithFSA,
    importFileObject,
    confirmPendingImport,
    cancelPendingImport,
    saveFile,
    exportJsonCopy,
    reloadDefaultTemplate,
    showToast,
    dismissToast,
  }

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>
}
