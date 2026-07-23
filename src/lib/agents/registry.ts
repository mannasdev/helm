// src/lib/agents/registry.ts
import type { DB } from '../db/db'
import { upsertAgent, getAgents } from '../db/db'
import type { Agent } from './types'

export function ensureDefaultAgents(db: DB) {
  const have = new Set(getAgents(db).map(a => a.id))
  if (!have.has('warden')) upsertAgent(db, { id: 'warden', name: 'Warden', type: 'pricing', config: {}, cadence: 'daily' })
  if (!have.has('beacon')) upsertAgent(db, { id: 'beacon', name: 'Beacon', type: 'marketing', config: {}, cadence: 'daily' })
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

export function createAgentFromTemplate(
  db: DB, input: { template: 'watcher' | 'digest'; name: string; config: Record<string, unknown> },
): Agent {
  const n = getAgents(db).length
  const a: Agent = { id: `${input.template}-${slug(input.name) || 'agent'}-${n}`, name: input.name, type: input.template, config: input.config, cadence: 'daily' }
  upsertAgent(db, a)
  return a
}
