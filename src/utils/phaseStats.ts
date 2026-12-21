import type { AppPhase, PortablePlanFile } from '../types.ts'
import { getLinkedShoppingItems } from './tripSync.ts'

export interface PhaseProgress {
  done: number
  total: number
  percent: number
}

function toProgress(done: number, total: number): PhaseProgress {
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  return { done, total, percent }
}

export function getPhaseProgress(plan: PortablePlanFile, phase: AppPhase): PhaseProgress {
  switch (phase) {
    case 'vorab': {
      const tasks = plan.planTasks.filter((t) => t.stage === 'vorab')
      return toProgress(tasks.filter((t) => t.done).length, tasks.length)
    }
    case 'packen': {
      const isReturn = plan.packingMode === 'return'
      const done = plan.packingItems.filter((item) =>
        isReturn ? item.packedReturn : item.packedOutbound,
      ).length
      return toProgress(done, plan.packingItems.length)
    }
    case 'fahrplan': {
      // Nicht-verknüpfte Aufgaben + leere Stopps zählen als 1 Einheit;
      // verknüpfte Artikel zählen einzeln (kein Doppelzählen).
      const standaloneTasks = plan.planTasks.filter(
        (t) =>
          t.stage !== 'vorab' && getLinkedShoppingItems(t, plan.shoppingItems).length === 0,
      )
      const total = standaloneTasks.length + plan.shoppingItems.length
      const done =
        standaloneTasks.filter((t) => t.done).length +
        plan.shoppingItems.filter((i) => i.bought).length
      return toProgress(done, total)
    }
  }
}

export function getAllPhaseProgress(plan: PortablePlanFile): Record<AppPhase, PhaseProgress> {
  return {
    vorab: getPhaseProgress(plan, 'vorab'),
    packen: getPhaseProgress(plan, 'packen'),
    fahrplan: getPhaseProgress(plan, 'fahrplan'),
  }
}

export function formatTimestampDe(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
