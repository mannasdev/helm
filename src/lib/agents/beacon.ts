import type { DB } from '../db/db'
import { saveOutputs, setAgentLastRun } from '../db/db'
import type { ListingData, Finding } from '../rules/types'
import type { AgentOutput } from './types'
import type { LlmClient } from '../judgment/llm'

export interface Campaign {
  listingId: string; objective: string; channel: string
  suggestedBudget: number; audience: string; creative: string; projectedBookings: number
}

export function selectSoftDemandUnits(units: ListingData[], findings: Finding[], today: string) {
  const byId = new Map(units.map(u => [u.listing.id, u]))
  const out: { listingId: string; pacingGapPp: number; avgRec: number; softNights: number }[] = []
  for (const f of findings) {
    if (f.type !== 'pacing_gap') continue
    const diagnoses = (f.evidence.diagnoses as string[]) ?? []
    if (diagnoses.some(x => x.startsWith('overpriced_vs_comps'))) continue // that's a pricing problem, Warden's job
    const u = byId.get(f.listingId); if (!u) continue
    const fwd = u.recommendations.filter(r => r.stayDate >= today).slice(0, 30)
    const avgRec = fwd.reduce((s, r) => s + r.price, 0) / Math.max(1, fwd.length)
    const gapPp = Math.abs((f.evidence.gapPp as number) ?? 0)
    const softNights = Math.round((gapPp / 100) * 30)
    out.push({ listingId: f.listingId, pacingGapPp: gapPp, avgRec, softNights })
  }
  return out.sort((a, b) => b.softNights - a.softNights)
}

export async function draftCampaign(
  cand: { listingId: string; softNights: number; avgRec: number; pacingGapPp: number },
  listingTitle: string, llm: LlmClient,
): Promise<Campaign> {
  const projectedBookings = Math.max(1, Math.round(cand.softNights * 0.3))
  const suggestedBudget = Math.max(50, projectedBookings * 25)
  const raw = await llm.complete(
    'You are Beacon, a short-term-rental marketing strategist. Given a unit that is priced correctly but under-booked, draft a demand campaign. Respond with STRICT JSON only: {"objective":"...","channel":"Meta retargeting|Google Vacation Rentals|Email to past guests","audience":"...","creative":"one or two sentences"}. No preamble.',
    JSON.stringify({ listingTitle, softNights: cand.softNights, avgRecPrice: Math.round(cand.avgRec), pacingGapPp: cand.pacingGapPp }),
  )
  let parsed: Partial<Campaign> = {}
  try { parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)) } catch { /* fall through to defaults */ }
  return {
    listingId: cand.listingId,
    objective: parsed.objective || `Fill ${cand.softNights} soft nights`,
    channel: parsed.channel || 'Meta retargeting',
    audience: parsed.audience || 'Past guests and lookalike audiences',
    creative: parsed.creative || `${listingTitle}: book your stay now.`,
    suggestedBudget, projectedBookings,
  }
}

export async function runBeacon(db: DB, llm: LlmClient, today: string, units: ListingData[], findings: Finding[]): Promise<AgentOutput[]> {
  const picked = selectSoftDemandUnits(units, findings, today).slice(0, 6)
  const titles = new Map(units.map(u => [u.listing.id, u.listing.title]))
  const outputs: AgentOutput[] = []
  for (const c of picked) {
    const campaign = await draftCampaign(c, titles.get(c.listingId) ?? c.listingId, llm)
    outputs.push({ agentId: 'beacon', kind: 'campaign', payload: campaign as unknown as Record<string, unknown> })
  }
  saveOutputs(db, 'beacon', outputs)
  setAgentLastRun(db, 'beacon', new Date().toISOString())
  return outputs
}
