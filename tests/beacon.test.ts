// tests/beacon.test.ts
import { describe, it, expect } from 'vitest'
import { selectSoftDemandUnits, draftCampaign } from '../src/lib/agents/beacon'
import { FakeLlm } from '../src/lib/judgment/llm'
import type { Finding } from '../src/lib/rules/types'
import { buildListingData } from './helpers/build'
const TODAY = '2026-07-22'

const pacing = (id: string, diagnoses: string[]): Finding => ({
  id: `pacing_gap:${id}`, type: 'pacing_gap', listingId: id, summary: 's', dollarsAtStake: 3000,
  evidence: { gapPp: -26, neighborhoodOcc30: 0.42, diagnoses },
})

describe('beacon', () => {
  it('selects units that are empty but NOT overpriced', () => {
    const units = [buildListingData({ id: 'A' }), buildListingData({ id: 'B' })]
    const findings = [pacing('A', ['undiagnosed — candidate for modest rate action']), pacing('B', ['overpriced_vs_comps (60% above p75)'])]
    const picked = selectSoftDemandUnits(units, findings, TODAY)
    expect(picked.map(p => p.listingId)).toEqual(['A'])
  })
  it('drafts a campaign with deterministic budget/projection and LLM copy', async () => {
    const units = [buildListingData({ id: 'A' })]
    const [cand] = selectSoftDemandUnits(units, [pacing('A', ['undiagnosed'])], TODAY)
    const llm = new FakeLlm(JSON.stringify({ objective: 'Fill August', channel: 'Meta retargeting', audience: 'Past guests + lookalikes', creative: 'Late-summer Denver escape.' }))
    const c = await draftCampaign({ ...cand }, 'SAMPLE A', llm)
    expect(c.channel).toBe('Meta retargeting')
    expect(c.projectedBookings).toBeGreaterThan(0)
    expect(c.suggestedBudget).toBeGreaterThanOrEqual(50)
  })
})
