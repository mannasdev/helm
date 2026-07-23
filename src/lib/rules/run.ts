// src/lib/rules/run.ts
import type { DB } from '../db/db'
import { getAllListingData, saveFindings } from '../db/db'
import type { Finding } from './types'
import { recommendationGap, compOutlier, staleCustomRate, pacingGap } from './perListing'
import { twinDivergence, settingsDrift } from './crossListing'

export function runPatrol(db: DB, today: string): { runId: string; findings: Finding[] } {
  const all = getAllListingData(db)
  const findings: Finding[] = []
  for (const d of all) {
    for (const rule of [recommendationGap, compOutlier, staleCustomRate, pacingGap]) {
      const f = rule(d, today); if (f) findings.push(f)
    }
  }
  findings.push(...twinDivergence(all, today), ...settingsDrift(all))
  findings.sort((a, b) => b.dollarsAtStake - a.dollarsAtStake)
  const runId = `patrol-${today}-${Date.now()}`
  saveFindings(db, runId, findings)
  return { runId, findings }
}
