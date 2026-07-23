import { NextResponse } from 'next/server'
import { db, wheelhouse, llm, today } from '../../../lib/server'
import { runPatrol } from '../../../lib/rules/run'
import { issueVerdict } from '../../../lib/judgment/verdict'
import { executeAction } from '../../../lib/actions/execute'
import { synthesizeFix } from '../../../lib/actions/synthesize'
import { getMeta, setMeta, saveVerdict, getAllListingData, getListingData, saveOutputs, setAgentLastRun } from '../../../lib/db/db'
import type { Finding, Verdict } from '../../../lib/rules/types'

export async function POST() {
  const d = db()
  const { runId, findings } = runPatrol(d, today())
  const dryRun = getMeta(d, 'dry_run') !== 'false' // default true
  const enriched: (Finding & { verdict?: Verdict; executed: boolean; reason: string; noteText: string })[] = []
  for (const f of findings.slice(0, 12)) {
    const v = await issueVerdict(f, llm())
    // The LLM omits a proposedAction when it escalates ("the fix exceeds my ±10%
    // autonomous cap"). Attach the concrete one-click fix — a custom rate aligned
    // to Wheelhouse's own recommendation — so the human can approve it. The price
    // equals the recommendation, so it still passes the guardrails on approval.
    if (!v.proposedAction && (v.verdict === 'fight' || v.verdict === 'escalate')) {
      const ld = getListingData(d, f.listingId)
      const fix = ld ? synthesizeFix(f, ld, today()) : null
      if (fix) v.proposedAction = fix
    }
    saveVerdict(d, runId, v)
    // Only `fight` verdicts auto-apply during patrol; escalations wait for a human
    // to approve their attached fix.
    const r = v.verdict === 'fight'
      ? await executeAction(d, wheelhouse(), v, f, { dryRun })
      : { executed: false, reason: v.verdict, noteText: '' }
    enriched.push({ ...f, verdict: v, ...r })
  }
  for (const f of findings.slice(12)) enriched.push({ ...f, verdict: undefined, executed: false, reason: 'unranked', noteText: '' })
  setMeta(d, 'last_run', runId)
  // Mirror the enriched findings into agent_outputs under 'warden' so the Agents
  // view and chat tools can read the latest patrol without re-hitting /api/patrol.
  saveOutputs(d, 'warden', enriched.map(f => ({ agentId: 'warden', kind: 'finding' as const, payload: f as unknown as Record<string, unknown> })))
  setAgentLastRun(d, 'warden', new Date().toISOString())
  const listings = getAllListingData(d).length
  const report = {
    patrolled: listings,
    actions: enriched.filter(e => e.executed).length,
    escalations: enriched.filter(e => e.verdict?.verdict === 'escalate').length,
    healthy: listings - new Set(enriched.map(e => e.listingId)).size,
  }
  return NextResponse.json({ runId, report, findings: enriched })
}
