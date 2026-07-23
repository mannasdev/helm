import { describe, it, expect } from 'vitest'
import { openDb, upsertListingBundle } from '../src/lib/db/db'
import { tools } from '../src/lib/chat/tools'
import { buildListingData } from './helpers/build'
describe('chat tools', () => {
  it('getRevenue rolls up available revenue across units', () => {
    const db = openDb(':memory:')
    upsertListingBundle(db, buildListingData({ id: 'A' }))
    upsertListingBundle(db, buildListingData({ id: 'B' }))
    const r = tools.getRevenue(db, '0_30')
    expect(r.units).toBe(2)
    expect(typeof r.revenueOnBooks).toBe('number')
  })
  it('getUnits returns compact health rows', () => {
    const db = openDb(':memory:')
    upsertListingBundle(db, buildListingData({ id: 'A' }))
    const u = tools.getUnits(db)
    expect(u[0].id).toBe('A')
    expect(u[0]).toHaveProperty('title')
  })
})
