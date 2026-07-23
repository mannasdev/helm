// src/lib/judgment/verdict.ts
import type { Finding, Verdict } from '../rules/types'
import type { LlmClient } from './llm'

const SYSTEM = `You are Warden, a revenue-management supervisor for short-term rentals.
Given a deterministic finding with evidence, decide ONE of:
- "fight": demand is being lost to competitors and a bounded action helps now. Propose the action.
- "hold": acting would donate margin (e.g. the whole cluster is slow / market books late). Explain why doing nothing is right.
- "escalate": the correct fix exceeds guardrails (rate change >10%, base price change, structural setting). Describe what the human should decide.
Guardrails you may propose within: custom_rate price within ±10% of the current recommendation and above the floor; min-stay decrease of exactly 1 night.
If evidence includes a "market_soft" diagnosis, lean hold.
Respond with STRICT JSON only: {"verdict":"fight|hold|escalate","reasoning":"2-3 sentences citing the evidence numbers","proposedAction":{ "kind":"custom_rate|delete_custom_rate|preference_setting","listingId":"...","params":{...}}} — omit proposedAction for hold.`

export async function issueVerdict(finding: Finding, llm: LlmClient): Promise<Verdict> {
  const raw = await llm.complete(SYSTEM, JSON.stringify(finding))
  try {
    const jsonStr = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)
    const parsed = JSON.parse(jsonStr)
    if (!['fight', 'hold', 'escalate'].includes(parsed.verdict) || typeof parsed.reasoning !== 'string' || !parsed.reasoning)
      throw new Error('bad shape')
    return { findingId: finding.id, verdict: parsed.verdict, reasoning: parsed.reasoning, proposedAction: parsed.proposedAction }
  } catch {
    return { findingId: finding.id, verdict: 'escalate', reasoning: `LLM output unparseable; defaulting to human review: ${raw.slice(0, 200)}` }
  }
}
