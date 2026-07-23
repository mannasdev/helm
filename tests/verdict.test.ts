// tests/verdict.test.ts
import { describe, it, expect } from 'vitest'
import { issueVerdict } from '../src/lib/judgment/verdict'
import { FakeLlm } from '../src/lib/judgment/llm'
import { buildListingData } from './helpers/build'
import { pacingGap } from '../src/lib/rules/perListing'

const finding = pacingGap(buildListingData({ occ30: 0, nbhdOcc30: 0.42 }), '2026-07-22')!

describe('issueVerdict', () => {
  it('parses a valid fight verdict with action', async () => {
    const llm = new FakeLlm(JSON.stringify({
      verdict: 'fight', reasoning: 'Overpriced vs comps while cluster fills.',
      proposedAction: { kind: 'custom_rate', listingId: 'L1', params: { start_date: '2026-08-01', end_date: '2026-08-15', price: 380 } },
    }))
    const v = await issueVerdict(finding, llm)
    expect(v.verdict).toBe('fight')
    expect(v.proposedAction?.kind).toBe('custom_rate')
  })
  it('falls back to escalate on garbage output', async () => {
    const v = await issueVerdict(finding, new FakeLlm('I think you should probably lower prices maybe'))
    expect(v.verdict).toBe('escalate')
    expect(v.reasoning).toContain('unparseable')
  })
  it('parses a valid hold verdict with no proposed action', async () => {
    const llm = new FakeLlm(JSON.stringify({
      verdict: 'hold', reasoning: 'The whole cluster is booking slowly; acting now would donate margin.',
    }))
    const v = await issueVerdict(finding, llm)
    expect(v.verdict).toBe('hold')
    expect(v.proposedAction).toBeUndefined()
  })
})
