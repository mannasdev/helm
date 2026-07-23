import { NextResponse } from 'next/server'
import { db, wheelhouse } from '../../../lib/server'
import { getRun, getMeta } from '../../../lib/db/db'
import { executeAction } from '../../../lib/actions/execute'

export async function POST(req: Request) {
  const { findingId } = await req.json()
  const d = db()
  const runId = getMeta(d, 'last_run')!
  const f = getRun(d, runId).findings.find(x => x.id === findingId)
  if (!f?.verdict?.proposedAction) return NextResponse.json({ error: 'no executable action' }, { status: 400 })
  // Approving is an explicit, per-action human authorization — it always applies for
  // real (guarded by a UI confirmation), independent of the DRY-RUN/LIVE pill, which
  // governs only Warden's autonomous patrol actions. Guardrails still apply here.
  const r = await executeAction(d, wheelhouse(), f.verdict, f, { dryRun: false })
  return NextResponse.json(r)
}
