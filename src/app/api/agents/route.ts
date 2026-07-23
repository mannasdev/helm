import { NextResponse } from 'next/server'
import { db } from '../../../lib/server'
import { getAgents, getOutputs } from '../../../lib/db/db'

export async function GET() {
  const d = db()
  const agents = getAgents(d).map(a => ({
    ...a,
    outputsCount: getOutputs(d, a.id).length,
    lastRunAt: a.lastRunAt ?? null,
  }))
  return NextResponse.json({ agents })
}
