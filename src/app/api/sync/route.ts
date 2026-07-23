import { NextResponse } from 'next/server'
import { db, wheelhouse } from '../../../lib/server'
import { syncAll } from '../../../lib/sync/sync'
import { ensureDefaultAgents } from '../../../lib/agents/registry'

export async function POST() {
  const d = db()
  const result = await syncAll(wheelhouse(), d)
  ensureDefaultAgents(d)
  return NextResponse.json(result)
}
