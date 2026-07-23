import { describe, it, expect } from 'vitest'
import { synthesizeFix } from '../src/lib/actions/synthesize'
import { buildListingData } from './helpers/build'
import type { Finding } from '../src/lib/rules/types'
const TODAY = '2026-07-22'

const finding = (type: Finding['type']): Finding => ({
  id: `${type}:L1`, type, listingId: 'L1', summary: 's', dollarsAtStake: 1000, evidence: {},
})

describe('synthesizeFix', () => {
  it('builds a custom_rate at the recommended price for a rate-fixable finding', () => {
    const d = buildListingData({ id: 'L1', recPrice: 378 })
    const a = synthesizeFix(finding('recommendation_gap'), d, TODAY)!
    expect(a.kind).toBe('custom_rate')
    expect(a.listingId).toBe('L1')
    expect(a.params.price).toBe(378) // equals the recommendation → passes the ±10% guardrail
    expect(a.params.start_date).toBe(TODAY)
    expect(typeof a.params.end_date).toBe('string')
  })

  it('returns null for structural findings with no single-rate fix', () => {
    const d = buildListingData({ id: 'L1' })
    expect(synthesizeFix(finding('twin_divergence'), d, TODAY)).toBeNull()
    expect(synthesizeFix(finding('settings_drift'), d, TODAY)).toBeNull()
  })

  it('returns null when there is no forward recommendation data', () => {
    const d = buildListingData({ id: 'L1' })
    d.recommendations = []
    expect(synthesizeFix(finding('recommendation_gap'), d, TODAY)).toBeNull()
  })
})
