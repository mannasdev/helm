// tests/sync.test.ts
import { describe, it, expect, vi } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { syncAll } from '../src/lib/sync/sync'
import { openDb, getListingData } from '../src/lib/db/db'

function fakeClient() {
  return {
    getListings: vi.fn().mockResolvedValue([{ id: 'L1', title: 'T', market_id: 23, num_bedrooms: 3, num_bathrooms: 2, listing_preferences: { num_max_guests: 6, base_price_adjustment: 1 } }]),
    getRecommendations: vi.fn().mockResolvedValue({ base_price: 379, data: [{ stay_date: '2026-07-22', price: 351, attr_seasonality: 52 }] }),
    getPriceCalendar: vi.fn().mockResolvedValue([{ stay_date: '2026-07-22', price: 100, is_available: true, is_booked: false }]),
    getKpis: vi.fn().mockResolvedValue({ occupancy: { '0_30': 0 } }),
    getNeighborhoodPricing: vi.fn().mockResolvedValue([{ stay_date: '2026-07-22', median_price: 400, low_price: 300, high_price: 500, listings_count: 6 }]),
    getCustomRates: vi.fn().mockResolvedValue([]),
    getMinStayCalendar: vi.fn().mockResolvedValue([{ stay_date: '2026-07-22', min_stay: 2 }]),
    getMinMaxPrices: vi.fn().mockResolvedValue([{ stay_date: '2026-07-22', min_price: 80, max_price: 2000 }]),
  }
}

function loadFixture(name: string) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf-8'))
}

// Stub client whose methods return data shaped EXACTLY the way the real
// WheelhouseClient unwraps it (see tests/fixtures/README.md for envelopes).
function fixtureClient() {
  const listings = loadFixture('listings.json').result
  const recs = loadFixture('price_recommendations.json') // full object: {data, base_price, ...}
  const calendar = loadFixture('price_calendar.json').result
  const kpis = loadFixture('kpis.json') // flat, no envelope
  const neighborhood = loadFixture('neighborhood_pricing.json').data
  const customRates = loadFixture('custom_rates.json').result // []
  const minStay = loadFixture('min_stay_calendar.json').result // min_stay: null
  const minMax = loadFixture('min_max_prices.json').data // []

  return {
    getListings: vi.fn().mockResolvedValue(listings),
    getRecommendations: vi.fn().mockResolvedValue(recs),
    getPriceCalendar: vi.fn().mockResolvedValue(calendar),
    getKpis: vi.fn().mockResolvedValue(kpis),
    getNeighborhoodPricing: vi.fn().mockResolvedValue(neighborhood),
    getCustomRates: vi.fn().mockResolvedValue(customRates),
    getMinStayCalendar: vi.fn().mockResolvedValue(minStay),
    getMinMaxPrices: vi.fn().mockResolvedValue(minMax),
  }
}

describe('syncAll', () => {
  it('assembles and stores ListingData', async () => {
    const db = openDb(':memory:')
    const res = await syncAll(fakeClient() as never, db)
    expect(res.synced).toBe(1)
    const d = getListingData(db, 'L1')!
    expect(d.recommendations[0].attrs.attr_seasonality).toBe(52)
    expect(d.calendar[0].price).toBe(100)
  })

  it('assembles a correct bundle from real captured API fixtures', async () => {
    const db = openDb(':memory:')
    const client = fixtureClient()
    const res = await syncAll(client as never, db, { maxListings: 1 })
    expect(res.synced).toBe(1)

    const firstId = loadFixture('listings.json').result[0].id as string
    const d = getListingData(db, firstId)!

    expect(d.recommendations[0].attrs.attr_seasonality).toBe(52)
    expect(d.basePrice).toBe(379)
    expect(d.calendar[0].price).toBe(100)
    expect(d.neighborhood[0].median).toBeGreaterThan(0)
    expect(d.minStay[0].minStay).toBeNull()
    expect(d.customRates).toEqual([])
    expect(d.minMax).toEqual([])
    expect(d.kpis.occupancy_neighborhood_pp['0_30']).toBeLessThan(0)
  })

  it('tolerates a per-listing failure and still syncs the rest', async () => {
    const db = openDb(':memory:')
    const client = fakeClient()
    client.getListings.mockResolvedValue([
      { id: 'BAD', title: 'Bad', market_id: 1, num_bedrooms: 1, num_bathrooms: 1, listing_preferences: {} },
      { id: 'L1', title: 'T', market_id: 23, num_bedrooms: 3, num_bathrooms: 2, listing_preferences: { num_max_guests: 6 } },
    ])
    client.getRecommendations.mockImplementationOnce(() => Promise.reject(new Error('boom')))

    const res = await syncAll(client as never, db)

    expect(res.synced).toBe(1)
    expect(getListingData(db, 'BAD')).toBeNull()
    expect(getListingData(db, 'L1')).not.toBeNull()
  })
})
