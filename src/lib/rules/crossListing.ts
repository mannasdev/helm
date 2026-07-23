// src/lib/rules/crossListing.ts
import type { ListingData, Finding } from './types'

const groupKey = (d: ListingData) =>
  `${d.listing.marketId}:${d.listing.bedrooms}:${d.listing.bathrooms}:${d.listing.maxGuests}`

// Avg forward RECOMMENDATION price (not posted price) — in the real portfolio every
// listing posts a flat $100, so posted-price twins never diverge. The pricing engine's
// recommendation divergence for near-identical units is the real signal, and it matches
// the documented complaint "identical units priced differently."
const avgFwdRecPrice = (d: ListingData, today: string) => {
  const days = d.recommendations.filter(r => r.stayDate >= today).slice(0, 60)
  return days.reduce((s, r) => s + r.price, 0) / Math.max(1, days.length)
}

export function twinDivergence(all: ListingData[], today: string): Finding[] {
  const groups = new Map<string, ListingData[]>()
  for (const d of all) {
    const k = groupKey(d)
    groups.set(k, [...(groups.get(k) ?? []), d])
  }
  const out: Finding[] = []
  for (const [, twins] of groups) {
    if (twins.length < 2) continue
    const priced = twins.map(t => ({ t, avg: avgFwdRecPrice(t, today) })).sort((a, b) => a.avg - b.avg)
    const lo = priced[0], hi = priced[priced.length - 1]
    if (lo.avg <= 0 || (hi.avg - lo.avg) / lo.avg <= 0.10) continue
    const cause = lo.t.basePrice !== hi.t.basePrice ? `base_price differs (${lo.t.basePrice} vs ${hi.t.basePrice})`
      : JSON.stringify(lo.t.preferences) !== JSON.stringify(hi.t.preferences) ? 'preferences differ'
      : lo.t.customRates.length !== hi.t.customRates.length ? 'custom rates differ' : 'cause unclear — inspect manually'
    out.push({
      id: `twin_divergence:${lo.t.listing.id}`, type: 'twin_divergence', listingId: lo.t.listing.id,
      summary: `${twins.length} near-identical listings priced ${Math.round(((hi.avg - lo.avg) / lo.avg) * 100)}% apart (${lo.t.listing.title} vs ${hi.t.listing.title})`,
      dollarsAtStake: Math.round((hi.avg - lo.avg) * 60),
      evidence: { twinIds: priced.map(p => p.t.listing.id), avgPrices: priced.map(p => Math.round(p.avg)), cause },
    })
  }
  return out
}

export function settingsDrift(all: ListingData[]): Finding[] {
  const out: Finding[] = []
  const groups = new Map<string, ListingData[]>()
  for (const d of all) {
    const k = `${d.listing.marketId}:${d.listing.bedrooms}`
    groups.set(k, [...(groups.get(k) ?? []), d])
  }
  for (const [, members] of groups) {
    if (members.length < 4) continue
    const msOf = (d: ListingData) => {
      const vals = d.minStay.map(m => m.minStay ?? 0)
      return vals.sort((a, b) => a - b)[Math.floor(vals.length / 2)] ?? 0
    }
    const meds = members.map(msOf)
    const mean = meds.reduce((s, v) => s + v, 0) / meds.length
    const sd = Math.sqrt(meds.reduce((s, v) => s + (v - mean) ** 2, 0) / meds.length) || 1
    members.forEach((d, i) => {
      if (Math.abs(meds[i] - mean) >= 2 * sd && Math.abs(meds[i] - mean) >= 2) {
        out.push({
          id: `settings_drift:${d.listing.id}`, type: 'settings_drift', listingId: d.listing.id,
          summary: `Min-stay ${meds[i]} nights vs. group norm ~${mean.toFixed(1)} for comparable listings`,
          dollarsAtStake: 0,
          evidence: { minStay: meds[i], groupMean: mean, groupSize: members.length },
        })
      }
    })
  }
  return out
}
