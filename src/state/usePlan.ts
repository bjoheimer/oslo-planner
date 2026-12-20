import { useContext } from 'react'
import { PlanContext } from './planContextValue.ts'
import type { PlanContextValue } from './planContextValue.ts'

export function usePlan(): PlanContextValue {
  const ctx = useContext(PlanContext)
  if (!ctx) {
    throw new Error('usePlan() muss innerhalb eines <PlanProvider> verwendet werden.')
  }
  return ctx
}
