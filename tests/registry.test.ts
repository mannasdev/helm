// tests/registry.test.ts
import { describe, it, expect } from 'vitest'
import { openDb } from '../src/lib/db/db'
import { ensureDefaultAgents, createAgentFromTemplate } from '../src/lib/agents/registry'
import { getAgents } from '../src/lib/db/db'

describe('registry', () => {
  it('creates the two default agents idempotently', () => {
    const db = openDb(':memory:')
    ensureDefaultAgents(db)
    ensureDefaultAgents(db)
    const a = getAgents(db)
    expect(a.map(x => x.id).sort()).toEqual(['beacon', 'warden'])
    expect(a.find(x => x.id === 'warden')!.type).toBe('pricing')
    expect(a.find(x => x.id === 'beacon')!.type).toBe('marketing')
  })
  it('creates a watcher from a template', () => {
    const db = openDb(':memory:')
    const w = createAgentFromTemplate(db, { template: 'watcher', name: 'Occupancy Hermes', config: { metric: 'occupancy', window: '0_30', below: 0.4 } })
    expect(w.type).toBe('watcher')
    expect(getAgents(db).some(x => x.id === w.id)).toBe(true)
  })
})
