// src/lib/actions/execute.ts
import type { DB } from '../db/db'
import { getListingData, logAction } from '../db/db'
import type { WheelhouseClient } from '../wheelhouse/client'
import type { Verdict, Finding } from '../rules/types'
import { checkGuardrails } from './guardrails'

export function formatAuditNote(finding: Finding, verdict: Verdict, executed: boolean): string {
  const today = new Date().toISOString().slice(0, 10)
  const reassess = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)
  const act = verdict.proposedAction
  return [
    `[warden] ${today} · ${finding.type}`,
    `Diagnosis: ${finding.summary}`,
    `Verdict: ${verdict.verdict} — ${verdict.reasoning}`,
    act ? `Action${executed ? '' : ' (proposed, not executed)'}: ${act.kind} ${JSON.stringify(act.params)}` : 'Action: none (hold)',
    `Guardrails: checked · Reassess: ${reassess}`,
  ].join('\n')
}

export async function executeAction(
  db: DB, client: WheelhouseClient, verdict: Verdict, finding: Finding, opts: { dryRun: boolean },
): Promise<{ executed: boolean; reason: string; noteText: string }> {
  const act = verdict.proposedAction
  if (!act) return { executed: false, reason: 'no action (hold)', noteText: formatAuditNote(finding, verdict, false) }

  // Authoritative listing id comes from the deterministic finding, never from the
  // LLM-supplied proposedAction — otherwise a hijacked/mistaken action could redirect
  // a write to a different listing than the one that was actually diagnosed.
  const listingId = finding.listingId
  const d = getListingData(db, listingId)
  if (!d) return { executed: false, reason: 'listing not in cache', noteText: '' }

  const dates = (act.params.start_date as string) ?? d.recommendations[0]?.stayDate
  const recForDates = d.recommendations.find(r => r.stayDate === dates)?.price ?? d.recommendations[0]?.price ?? 0
  // minMax is empty in the sandbox — fall back to 0 rather than treating a missing
  // per-date entry as "no floor" (which would silently disable the floor guardrail).
  const floor = d.minMax.find(m => m.stayDate === dates)?.minPrice ?? 0
  const lastRow = db.prepare("SELECT executed_at FROM actions_log WHERE listing_id = ? AND dry_run = 0 ORDER BY id DESC LIMIT 1")
    .get(listingId) as { executed_at: string } | undefined
  const check = checkGuardrails(act, {
    recPriceForDates: recForDates, floorPrice: floor,
    lastAutonomousChangeAt: lastRow?.executed_at ?? null,
    currentMinStay: d.minStay.find(m => m.stayDate === dates)?.minStay ?? undefined,
  })
  const noteText = formatAuditNote(finding, verdict, check.ok && !opts.dryRun)
  if (!check.ok) return { executed: false, reason: `guardrail: ${check.reason}`, noteText }
  if (opts.dryRun) return { executed: false, reason: 'dry-run mode', noteText }

  if (act.kind === 'custom_rate') await client.putCustomRate(listingId, act.params as { start_date: string; end_date: string; price: number })
  else if (act.kind === 'delete_custom_rate') await client.deleteCustomRate(listingId, act.params as { start_date: string; end_date: string })
  else if (act.kind === 'preference_setting') await client.putPreferenceSetting(listingId, act.params.key as string, act.params.value)

  let notePosted = true
  try { await client.postNote(listingId, noteText) } catch { notePosted = false }
  logAction(db, { listingId, kind: act.kind, params: act.params, dryRun: false, notePosted })
  return { executed: true, reason: 'applied', noteText }
}
