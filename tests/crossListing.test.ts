// tests/crossListing.test.ts
import { describe, it, expect } from 'vitest'
import { twinDivergence, settingsDrift } from '../src/lib/rules/crossListing'
import { buildListingData } from './helpers/build'
const TODAY = '2026-07-22'

describe('twinDivergence', () => {
  it('flags identical listings with recommendations priced >10% apart', () => {
    const a = buildListingData({ id: 'A', recPrice: 300 })
    const b = buildListingData({ id: 'B', recPrice: 400 })
    const fs = twinDivergence([a, b], TODAY)
    expect(fs.length).toBe(1)
    expect(fs[0].evidence.twinIds).toEqual(['A', 'B'])
  })
  it('ignores different-sized listings', () => {
    const a = buildListingData({ id: 'A', recPrice: 300, bedrooms: 2 })
    const b = buildListingData({ id: 'B', recPrice: 400, bedrooms: 5 })
    expect(twinDivergence([a, b], TODAY)).toEqual([])
  })
})

describe('settingsDrift', () => {
  it('flags a min-stay far from the group norm', () => {
    const group = ['A', 'B', 'C', 'D'].map(id => buildListingData({ id, minStay: 2 }))
    const odd = buildListingData({ id: 'E', minStay: 7 })
    const fs = settingsDrift([...group, odd])
    expect(fs.length).toBe(1)
    expect(fs[0].listingId).toBe('E')
  })
})
