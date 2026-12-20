import type { AppPhase, PortablePlanFile } from '../types.ts'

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
    case 'einkaufen': {
      const done = plan.shoppingItems.filter((item) => item.bought).length
      return toProgress(done, plan.shoppingItems.length)
    }
    case 'ankunft': {
      const tasks = plan.planTasks.filter((t) => t.stage !== 'vorab')
      return toProgress(tasks.filter((t) => t.done).length, tasks.length)
    }
  }
}

export function getAllPhaseProgress(plan: PortablePlanFile): Record<AppPhase, PhaseProgress> {
  return {
    vorab: getPhaseProgress(plan, 'vorab'),
    packen: getPhaseProgress(plan, 'packen'),
    einkaufen: getPhaseProgress(plan, 'einkaufen'),
    ankunft: getPhaseProgress(plan, 'ankunft'),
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
