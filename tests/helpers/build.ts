// tests/helpers/build.ts
import type { ListingData } from '../../src/lib/rules/types'

export function days(n: number, from = '2026-07-22'): string[] {
  const out: string[] = []; const d = new Date(from + 'T00:00:00Z')
  for (let i = 0; i < n; i++) { out.push(d.toISOString().slice(0, 10)); d.setUTCDate(d.getUTCDate() + 1) }
  return out
}

export function buildListingData(over: Partial<{ id: string; postedPrice: number; recPrice: number; median: number; low: number; high: number; bedrooms: number; occ30: number; nbhdOcc30: number; minStay: number }> = {}): ListingData {
  const id = over.id ?? 'L1'
  const dd = days(90)
  return {
    listing: { id, title: `SAMPLE ${id}`, marketId: 23, bedrooms: over.bedrooms ?? 3, bathrooms: 2, maxGuests: 6 },
    recommendations: dd.map(stayDate => ({ stayDate, price: over.recPrice ?? 350, attrs: { attr_seasonality: 52, attr_local_demand: -23, attr_time: -57 } })),
    basePrice: 379,
    calendar: dd.map(stayDate => ({ stayDate, price: over.postedPrice ?? 100, isAvailable: true, isBooked: false })),
    kpis: {
      occupancy: { '0_30': over.occ30 ?? 0 },
      occupancy_neighborhood: { '0_30': over.nbhdOcc30 ?? 0.42 },
      occupancy_neighborhood_pp: { '0_30': ((over.occ30 ?? 0) - (over.nbhdOcc30 ?? 0.42)) * 100 },
    },
    neighborhood: dd.map(stayDate => ({ stayDate, median: over.median ?? 400, low: over.low ?? 300, high: over.high ?? 500, clusterSize: 6 })),
    customRates: [],
    minStay: dd.map(stayDate => ({ stayDate, minStay: over.minStay ?? 2 })),
    minMax: dd.map(stayDate => ({ stayDate, minPrice: 80, maxPrice: 2000 })),
    preferences: { base_price_adjustment: 1 },
  }
}
