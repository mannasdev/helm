// tests/run.test.ts
import { describe, it, expect } from 'vitest'
import { runPatrol } from '../src/lib/rules/run'
import { openDb, upsertListingBundle, getRun } from '../src/lib/db/db'
import { buildListingData } from './helpers/build'

describe('runPatrol', () => {
  it('produces sorted persisted findings across all rules', () => {
    const db = openDb(':memory:')
    upsertListingBundle(db, buildListingData({ id: 'A', postedPrice: 100, recPrice: 400 })) // rec gap + comp outlier + pacing
    upsertListingBundle(db, buildListingData({ id: 'B', postedPrice: 380, recPrice: 400, occ30: 0.4 })) // healthy-ish
    const { runId, findings } = runPatrol(db, '2026-07-22')
    expect(findings.length).toBeGreaterThan(0)
    const dollars = findings.map(f => f.dollarsAtStake)
    expect([...dollars].sort((a, b) => b - a)).toEqual(dollars)
    expect(getRun(db, runId).findings.length).toBe(findings.length)
  })
})
