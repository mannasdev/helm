import { NextResponse } from 'next/server'
import { db } from '../../../../lib/server'
import { getAgent, getOutputs } from '../../../../lib/db/db'

// Read-only complement to POST /api/agents/[id]/run: lets the Agents view load
// an agent's persisted outputs (findings/campaigns/alerts/digest) without
// re-running it, e.g. when a card is clicked after a previous run.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = db()
  const { id } = await params
  const agent = getAgent(d, id)
  if (!agent) return NextResponse.json({ error: 'no such agent' }, { status: 404 })
  const outputs = getOutputs(d, id)
  return NextResponse.json({ agent, outputs })
}
