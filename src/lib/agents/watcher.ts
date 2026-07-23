import type { ListingData } from '../rules/types'
import type { Agent, AgentOutput } from './types'
export function runWatcher(agent: Agent, units: ListingData[], _today: string): AgentOutput[] {
  const metric = String(agent.config.metric ?? 'occupancy')
  const window = String(agent.config.window ?? '0_30')
  const below = Number(agent.config.below ?? 0.4)
  const outs: AgentOutput[] = []
  for (const u of units) {
    const v = (u.kpis?.[metric]?.[window]) as number | null | undefined
    if (typeof v === 'number' && v < below) {
      outs.push({ agentId: agent.id, kind: 'alert', payload: { listingId: u.listing.id, title: u.listing.title, metric, window, value: v, threshold: below } })
    }
  }
  return outs
}
