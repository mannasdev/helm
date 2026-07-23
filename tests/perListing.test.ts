// tests/perListing.test.ts
import { describe, it, expect } from 'vitest'
import { recommendationGap, compOutlier, staleCustomRate, pacingGap } from '../src/lib/rules/perListing'
import { buildListingData } from './helpers/build'
const TODAY = '2026-07-22'

describe('recommendationGap', () => {
  it('fires when posted diverges >20% from rec for ≥14 days', () => {
    const f = recommendationGap(buildListingData({ postedPrice: 100, recPrice: 350 }), TODAY)!
    expect(f.type).toBe('recommendation_gap')
    expect(f.dollarsAtStake).toBeGreaterThan(0)
    expect(f.evidence.gapDays).toBeGreaterThanOrEqual(14)
  })
  it('silent when posted tracks rec', () => {
    expect(recommendationGap(buildListingData({ postedPrice: 350, recPrice: 350 }), TODAY)).toBeNull()
  })
})

describe('compOutlier', () => {
  it('fires when posted below p25 for ≥14 of 60 days', () => {
    const f = compOutlier(buildListingData({ postedPrice: 100, low: 300, high: 500 }), TODAY)!
    expect(f.evidence.direction).toBe('below_p25')
  })
  it('silent inside the band', () => {
    expect(compOutlier(buildListingData({ postedPrice: 400, low: 300, high: 500 }), TODAY)).toBeNull()
  })
})

describe('staleCustomRate', () => {
  it('fires when an override contradicts rec by >25%', () => {
    const d = buildListingData({ recPrice: 400 })
    d.customRates = [{ startDate: '2026-08-01', endDate: '2026-08-10', price: 180 }]
    const f = staleCustomRate(d, TODAY)!
    expect(f.type).toBe('stale_custom_rate')
  })
  it('silent with no custom rates', () => {
    expect(staleCustomRate(buildListingData(), TODAY)).toBeNull()
  })
  it('reports the most severe stale rate, not the first in array order', () => {
    const d = buildListingData({ recPrice: 400 })
    // mild: |290-400|/400 = 27.5% (stale, but not the worst)
    // severe: |100-400|/400 = 75% (stale, and the worst) — listed second
    d.customRates = [
      { startDate: '2026-08-01', endDate: '2026-08-05', price: 290 },
      { startDate: '2026-08-10', endDate: '2026-08-15', price: 100 },
    ]
    const f = staleCustomRate(d, TODAY)!
    expect(f.summary).toContain('$100')
    expect(f.summary).not.toContain('$290')
    expect(f.evidence.currentRec).toBe(400)
  })
})

describe('pacingGap', () => {
  it('fires when listing trails cluster by ≥15pp', () => {
    const f = pacingGap(buildListingData({ occ30: 0, nbhdOcc30: 0.42 }), TODAY)!
    expect(f.type).toBe('pacing_gap')
    expect((f.evidence.diagnoses as string[]).length).toBeGreaterThan(0)
  })
  it('silent when close to cluster', () => {
    expect(pacingGap(buildListingData({ occ30: 0.4, nbhdOcc30: 0.42 }), TODAY)).toBeNull()
  })
  it('computes dollarsAtStake from the true average of forward recs, not a hardcoded /30', () => {
    const d = buildListingData({ occ30: 0, nbhdOcc30: 0.42 })
    // Only 10 forward recommendation rows exist (not the full 30), all priced at 500.
    d.recommendations = d.recommendations.slice(0, 10).map(r => ({ ...r, price: 500 }))
    const f = pacingGap(d, TODAY)!
    expect(f.type).toBe('pacing_gap')
    // Correct: (0.42 - 0) * 30 * 500 = 6300. A hardcoded /30 divisor would deflate
    // avgRec to 500*10/30 = 166.67, giving 2100 instead.
    expect(f.dollarsAtStake).toBe(6300)
  })
})
