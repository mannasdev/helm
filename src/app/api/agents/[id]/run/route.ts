import { NextResponse } from 'next/server'
import { db, llm, today } from '../../../../../lib/server'
import { getAgent, getAllListingData, getRun, getMeta, saveOutputs, setAgentLastRun } from '../../../../../lib/db/db'
import { runBeacon } from '../../../../../lib/agents/beacon'
import { runWatcher } from '../../../../../lib/agents/watcher'
import { runDigest } from '../../../../../lib/agents/digest'

export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = db()
  const { id } = await params
  const agent = getAgent(d, id)
  if (!agent) return NextResponse.json({ error: 'no such agent' }, { status: 404 })
  const units = getAllListingData(d)

  if (agent.type === 'marketing') {
    const runId = getMeta(d, 'last_run')
    const findings = runId ? getRun(d, runId).findings : []
    const outputs = await runBeacon(d, llm(), today(), units, findings)
    return NextResponse.json({ outputs })
  }

  if (agent.type === 'watcher') {
    const outputs = runWatcher(agent, units, today())
    saveOutputs(d, agent.id, outputs)
    setAgentLastRun(d, agent.id, new Date().toISOString())
    return NextResponse.json({ outputs })
  }

  if (agent.type === 'digest') {
    const outputs = await runDigest(d, agent)
    return NextResponse.json({ outputs })
  }

  // Pricing (Warden) is the heavy patrol path — it does verdicts + synthesized
  // fixes + live-apply for the top 12 findings, so it stays its own dedicated
  // route rather than being duplicated here.
  return NextResponse.json({ error: 'run the pricing agent via POST /api/patrol' }, { status: 400 })
}
