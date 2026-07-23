// tests/db.test.ts
import { describe, it, expect } from 'vitest'
import { openDb, upsertListingBundle, getListingData, saveFindings, getRun, setMeta, getMeta } from '../src/lib/db/db'
import { buildListingData } from './helpers/build'

describe('db', () => {
  it('round-trips a listing bundle', () => {
    const db = openDb(':memory:')
    const bundle = buildListingData({ id: 'L1' })
    upsertListingBundle(db, bundle)
    const back = getListingData(db, 'L1')
    expect(back?.listing.id).toBe('L1')
    expect(back?.recommendations.length).toBe(bundle.recommendations.length)
  })
  it('stores findings under a run and meta flags', () => {
    const db = openDb(':memory:')
    saveFindings(db, 'run1', [{ id: 'recommendation_gap:L1', type: 'recommendation_gap', listingId: 'L1', summary: 's', dollarsAtStake: 100, evidence: {} }])
    expect(getRun(db, 'run1').findings.length).toBe(1)
    setMeta(db, 'dry_run', 'true')
    expect(getMeta(db, 'dry_run')).toBe('true')
  })
  it('returns findings sorted by dollars descending regardless of insertion order', () => {
    const db = openDb(':memory:')
    saveFindings(db, 'run2', [
      { id: 'recommendation_gap:L1', type: 'recommendation_gap', listingId: 'L1', summary: 'low', dollarsAtStake: 100, evidence: {} },
      { id: 'comp_outlier:L2', type: 'comp_outlier', listingId: 'L2', summary: 'high', dollarsAtStake: 9000, evidence: {} },
      { id: 'pacing_gap:L3', type: 'pacing_gap', listingId: 'L3', summary: 'mid', dollarsAtStake: 500, evidence: {} },
    ])
    const { findings } = getRun(db, 'run2')
    expect(findings.map(f => f.dollarsAtStake)).toEqual([9000, 500, 100])
    expect(findings[0].listingId).toBe('L2')
  })
})
