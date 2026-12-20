import { createContext } from 'react'
import type { Dispatch } from 'react'
import type { PlanAction, PlanState, ToastAction, ToastTone } from './planReducer.ts'

export interface PlanContextValue {
  state: PlanState
  dispatch: Dispatch<PlanAction>
  hasFileSystemAccess: boolean
  openFileWithFSA: () => Promise<void>
  importFileObject: (file: File) => Promise<void>
  confirmPendingImport: () => void
  cancelPendingImport: () => void
  saveFile: (options?: { forcePicker?: boolean }) => Promise<void>
  exportJsonCopy: (options?: { preferShare?: boolean }) => Promise<void>
  reloadDefaultTemplate: () => Promise<void>
  showToast: (message: string, tone?: ToastTone, action?: ToastAction) => void
  dismissToast: () => void
}

export const PlanContext = createContext<PlanContextValue | null>(null)
