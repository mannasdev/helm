import type { DB } from '../db/db'
import { getAllListingData, getListingData, getRun, getMeta, getOutputs } from '../db/db'
export const tools = {
  getUnits(db: DB) {
    return getAllListingData(db).map(u => ({ id: u.listing.id, title: u.listing.title, bedrooms: u.listing.bedrooms, occ30: u.kpis?.occupancy?.['0_30'] ?? null, nbhdOccPp30: u.kpis?.occupancy_neighborhood_pp?.['0_30'] ?? null }))
  },
  getUnit(db: DB, id: string) {
    const u = getListingData(db, id); if (!u) return null
    return { id: u.listing.id, title: u.listing.title, basePrice: u.basePrice, sampleRec: u.recommendations[0]?.price ?? null, samplePosted: u.calendar[0]?.price ?? null, occ30: u.kpis?.occupancy?.['0_30'] ?? null }
  },
  getFindings(db: DB, type?: string) {
    const runId = getMeta(db, 'last_run'); if (!runId) return []
    return getRun(db, runId).findings.filter(f => !type || f.type === type).map(f => ({ type: f.type, listingId: f.listingId, summary: f.summary, dollarsAtStake: f.dollarsAtStake, verdict: f.verdict?.verdict ?? null }))
  },
  getRevenue(db: DB, window = '0_30') {
    const us = getAllListingData(db)
    const revenueOnBooks = us.reduce((s, u) => s + (Number(u.kpis?.revenue?.[window] ?? 0)), 0)
    const revenueAvailable = us.reduce((s, u) => s + (Number(u.kpis?.revenue_available?.[window] ?? 0)), 0)
    const avgOcc = us.length ? us.reduce((s, u) => s + Number(u.kpis?.occupancy?.[window] ?? 0), 0) / us.length : 0
    return { window, units: us.length, revenueOnBooks: Math.round(revenueOnBooks), revenueAvailable: Math.round(revenueAvailable), avgOccupancy: Number(avgOcc.toFixed(3)) }
  },
  getAgentOutputs(db: DB, agentId: string) { return getOutputs(db, agentId).map(o => ({ kind: o.kind, payload: o.payload })) },
}
