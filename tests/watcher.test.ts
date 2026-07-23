// tests/watcher.test.ts
import { describe, it, expect } from 'vitest'
import { runWatcher } from '../src/lib/agents/watcher'
import { buildListingData } from './helpers/build'
import type { Agent } from '../src/lib/agents/types'
const agent: Agent = { id: 'w1', name: 'Occ Hermes', type: 'watcher', config: { metric: 'occupancy', window: '0_30', below: 0.4 }, cadence: 'daily' }
describe('watcher', () => {
  it('alerts on units below the threshold', () => {
    const units = [buildListingData({ id: 'A', occ30: 0.1 }), buildListingData({ id: 'B', occ30: 0.9 })]
    const outs = runWatcher(agent, units, '2026-07-22')
    expect(outs.map(o => o.payload.listingId)).toEqual(['A'])
    expect(outs[0].kind).toBe('alert')
  })
})
