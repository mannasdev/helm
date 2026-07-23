// src/lib/sync/sync.ts
import type { WheelhouseClient } from '../wheelhouse/client'
import type { DB } from '../db/db'
import { upsertListingBundle } from '../db/db'
import type { ListingData } from '../rules/types'

export async function syncAll(client: WheelhouseClient, db: DB, opts: { maxListings?: number } = {}) {
  const listings = (await client.getListings()).slice(0, opts.maxListings)
  let synced = 0
  for (const l of listings) {
    try {
      const [recs, cal, kpis, nbhd, rates, minStay, minMax, reservations] = await Promise.all([
        client.getRecommendations(l.id), client.getPriceCalendar(l.id), client.getKpis(l.id),
        client.getNeighborhoodPricing(l.id), client.getCustomRates(l.id),
        client.getMinStayCalendar(l.id), client.getMinMaxPrices(l.id), client.getReservations(l.id),
      ])
      const bundle: ListingData = {
        listing: {
          id: l.id, title: l.title, marketId: l.market_id,
          bedrooms: l.num_bedrooms, bathrooms: l.num_bathrooms,
          maxGuests: (l.listing_preferences?.num_max_guests as number) ?? 0,
        },
        recommendations: recs.data.map(r => ({
          stayDate: r.stay_date, price: r.price,
          attrs: Object.fromEntries(Object.entries(r).filter(([k]) => k.startsWith('attr_'))) as Record<string, number>,
        })),
        basePrice: recs.base_price,
        calendar: cal.map(c => ({ stayDate: c.stay_date, price: c.price, isAvailable: c.is_available, isBooked: c.is_booked })),
        kpis: kpis as ListingData['kpis'],
        neighborhood: nbhd.map(n => ({ stayDate: n.stay_date, median: n.median_price, low: n.low_price, high: n.high_price, clusterSize: n.listings_count })),
        customRates: rates.map(r => ({ startDate: r.start_date, endDate: r.end_date, price: r.price })),
        minStay: minStay.map(m => ({ stayDate: m.stay_date, minStay: m.min_stay })),
        minMax: minMax.map(m => ({ stayDate: m.stay_date, minPrice: m.min_price, maxPrice: m.max_price })),
        reservations: reservations.map(r => ({ startDate: r.start_date, endDate: r.end_date, status: r.status, totalPrice: Number(r.total_price ?? 0) })),
        preferences: l.listing_preferences ?? {},
      }
      upsertListingBundle(db, bundle)
      synced++
    } catch (err) {
      console.error(`sync failed for ${l.id}:`, err)
    }
  }
  return { synced }
}
