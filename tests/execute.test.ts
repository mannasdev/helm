import { describe, it, expect, vi } from 'vitest'
import { executeAction, formatAuditNote } from '../src/lib/actions/execute'
import { openDb, upsertListingBundle } from '../src/lib/db/db'
import { buildListingData } from './helpers/build'
import type { Verdict, Finding } from '../src/lib/rules/types'

const finding: Finding = { id: 'pacing_gap:L1', type: 'pacing_gap', listingId: 'L1', summary: 'behind cluster', dollarsAtStake: 4000, evidence: {} }
const verdict: Verdict = {
  findingId: finding.id, verdict: 'fight', reasoning: 'overpriced vs comps',
  proposedAction: { kind: 'custom_rate', listingId: 'L1', params: { start_date: '2026-08-01', end_date: '2026-08-15', price: 340 } },
}

function setup() {
  const db = openDb(':memory:')
  upsertListingBundle(db, buildListingData({ id: 'L1', recPrice: 350 })) // floor 80 from builder
  const client = { putCustomRate: vi.fn().mockResolvedValue({}), postNote: vi.fn().mockResolvedValue({}) }
  return { db, client }
}

describe('executeAction', () => {
  it('dry-run: composes note but calls nothing', async () => {
    const { db, client } = setup()
    const r = await executeAction(db, client as never, verdict, finding, { dryRun: true })
    expect(r.executed).toBe(false)
    expect(r.noteText).toContain('pacing_gap')
    expect(client.putCustomRate).not.toHaveBeenCalled()
  })
  it('live: applies rate and posts audit note', async () => {
    const { db, client } = setup()
    const r = await executeAction(db, client as never, verdict, finding, { dryRun: false })
    expect(r.executed).toBe(true)
    expect(client.putCustomRate).toHaveBeenCalledWith('L1', { start_date: '2026-08-01', end_date: '2026-08-15', price: 340 })
    expect(client.postNote).toHaveBeenCalled()
  })
  it('blocks a guardrail-violating rate', async () => {
    const { db, client } = setup()
    const bad: Verdict = { ...verdict, proposedAction: { ...verdict.proposedAction!, params: { ...verdict.proposedAction!.params, price: 150 } } }
    const r = await executeAction(db, client as never, bad, finding, { dryRun: false })
    expect(r.executed).toBe(false)
    expect(client.putCustomRate).not.toHaveBeenCalled()
  })
})
