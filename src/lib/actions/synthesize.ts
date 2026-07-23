// src/lib/actions/synthesize.ts
import type { Finding, ProposedAction, ListingData } from '../rules/types'

// Finding types whose fix is "align the posted price to Wheelhouse's own
// recommendation." Twin-divergence / settings-drift are structural and have no
// single-rate fix, so they stay escalate-without-action (human decides).
const RATE_FIXABLE = new Set(['recommendation_gap', 'comp_outlier', 'pacing_gap'])

/**
 * Build a concrete, one-click fix for a finding: a custom rate set to Wheelhouse's
 * recommended price for the start date, applied over the next 30 days. The price
 * equals the recommendation, so it passes the ±10% autonomous guardrail cleanly —
 * this is the interim fix a human can approve to close the gap immediately, while
 * the audit note flags that a base-price review is the permanent fix.
 *
 * Returns null when the finding isn't rate-fixable or the listing has no forward
 * recommendation data.
 */
export function synthesizeFix(finding: Finding, d: ListingData, today: string): ProposedAction | null {
  if (!RATE_FIXABLE.has(finding.type)) return null
  const fwd = d.recommendations.filter(r => r.stayDate >= today).slice(0, 30)
  if (fwd.length === 0) return null
  const start = fwd[0]
  const end = fwd[fwd.length - 1]
  const price = Math.round(start.price)
  if (!(price > 0)) return null
  return {
    kind: 'custom_rate',
    listingId: finding.listingId,
    params: { start_date: start.stayDate, end_date: end.stayDate, price },
  }
}
