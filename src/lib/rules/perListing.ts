// src/lib/rules/perListing.ts
import type { ListingData, Finding } from './types'

const fwd = <T extends { stayDate: string }>(rows: T[], today: string, days: number) =>
  rows.filter(r => r.stayDate >= today).slice(0, days)

const byDate = <T extends { stayDate: string }>(rows: T[]) =>
  new Map(rows.map(r => [r.stayDate, r]))

export function recommendationGap(d: ListingData, today: string): Finding | null {
  const recs = byDate(d.recommendations)
  const days = fwd(d.calendar, today, 90).filter(c => c.isAvailable && !c.isBooked)
  const gaps = days.filter(c => {
    const r = recs.get(c.stayDate); return r && Math.abs(c.price - r.price) / r.price > 0.2
  })
  if (gaps.length < 14) return null
  const dollars = gaps.reduce((s, c) => s + Math.max(0, (recs.get(c.stayDate)!.price - c.price)), 0)
  return {
    id: `recommendation_gap:${d.listing.id}`, type: 'recommendation_gap', listingId: d.listing.id,
    summary: `Posted price diverges >20% from Wheelhouse recommendation on ${gaps.length} of the next 90 days`,
    dollarsAtStake: Math.round(dollars),
    evidence: { gapDays: gaps.length, samplePosted: gaps[0].price, sampleRec: recs.get(gaps[0].stayDate)!.price, sampleDate: gaps[0].stayDate },
  }
}

export function compOutlier(d: ListingData, today: string): Finding | null {
  const nb = byDate(d.neighborhood)
  const days = fwd(d.calendar, today, 60)
  const above = days.filter(c => { const n = nb.get(c.stayDate); return n && c.price > n.high })
  const below = days.filter(c => { const n = nb.get(c.stayDate); return n && c.price < n.low })
  const [dir, hits] = above.length >= below.length ? ['above_p75', above] as const : ['below_p25', below] as const
  if (hits.length < 14) return null
  const avgMedian = hits.reduce((s, c) => s + nb.get(c.stayDate)!.median, 0) / hits.length
  const avgPosted = hits.reduce((s, c) => s + c.price, 0) / hits.length
  return {
    id: `comp_outlier:${d.listing.id}`, type: 'comp_outlier', listingId: d.listing.id,
    summary: `Priced ${dir === 'above_p75' ? 'above the 75th' : 'below the 25th'} percentile of the neighborhood on ${hits.length} of the next 60 days`,
    dollarsAtStake: Math.round(Math.abs(avgMedian - avgPosted) * hits.length),
    evidence: { direction: dir, days: hits.length, avgPosted: Math.round(avgPosted), avgMedian: Math.round(avgMedian) },
  }
}

export function staleCustomRate(d: ListingData, today: string): Finding | null {
  const recs = byDate(d.recommendations)
  const stale = d.customRates.filter(cr => {
    if (cr.endDate < today) return false
    const r = recs.get(cr.startDate >= today ? cr.startDate : today)
    return r && Math.abs(cr.price - r.price) / r.price > 0.25
  })
  if (!stale.length) return null
  const recFor = (cr: (typeof stale)[number]) => recs.get(cr.startDate >= today ? cr.startDate : today)!
  const devFor = (cr: (typeof stale)[number]) => { const r = recFor(cr); return Math.abs(cr.price - r.price) / r.price }
  const worst = stale.reduce((a, b) => (devFor(b) > devFor(a) ? b : a))
  const rec = recFor(worst)
  return {
    id: `stale_custom_rate:${d.listing.id}`, type: 'stale_custom_rate', listingId: d.listing.id,
    summary: `Custom rate $${worst.price} (${worst.startDate}→${worst.endDate}) contradicts current recommendation $${rec.price} by >25%`,
    dollarsAtStake: Math.round(Math.abs(rec.price - worst.price) * stale.length * 3),
    evidence: { rates: stale, currentRec: rec.price },
  }
}

export function pacingGap(d: ListingData, today: string): Finding | null {
  const pp = d.kpis?.occupancy_neighborhood_pp?.['0_30']
  if (pp == null || pp > -15) return null
  const nbOcc = (d.kpis?.occupancy_neighborhood?.['0_30'] ?? 0) as number
  const diagnoses: string[] = []
  const nb = byDate(d.neighborhood)
  const days30 = fwd(d.calendar, today, 30)
  const overpriced = days30.filter(c => { const n = nb.get(c.stayDate); return n && c.price > n.high }).length / Math.max(1, days30.length)
  if (overpriced > 0.5) diagnoses.push(`overpriced_vs_comps (${Math.round(overpriced * 100)}% of next 30 days above p75)`)
  const ms = fwd(d.minStay, today, 30).map(m => m.minStay ?? 0)
  const medMs = ms.slice().sort((a, b) => a - b)[Math.floor(ms.length / 2)] ?? 0
  if (medMs >= 4) diagnoses.push(`min_stay_blocking (median min-stay ${medMs} nights)`)
  if (nbOcc < 0.10) diagnoses.push('market_soft (cluster itself under 10% booked — hold candidate)')
  if (!diagnoses.length) diagnoses.push('undiagnosed — price within band, min-stay normal; candidate for modest rate action')
  const fwdRecs = fwd(d.recommendations, today, 30)
  const avgRec = fwdRecs.reduce((s, r) => s + r.price, 0) / Math.max(1, fwdRecs.length)
  return {
    id: `pacing_gap:${d.listing.id}`, type: 'pacing_gap', listingId: d.listing.id,
    summary: `Booking pace ${Math.abs(Math.round(pp))}pp behind neighborhood cluster for the next 30 days`,
    dollarsAtStake: Math.round((nbOcc - ((d.kpis?.occupancy?.['0_30'] ?? 0) as number)) * 30 * avgRec),
    evidence: { gapPp: pp, neighborhoodOcc30: nbOcc, diagnoses },
  }
}
