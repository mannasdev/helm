import { NextResponse } from 'next/server'
import { db } from '../../../../lib/server'
import { getListingData, getRun, getMeta } from '../../../../lib/db/db'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = db()
  const { id } = await params
  const bundle = getListingData(d, id)
  if (!bundle) return NextResponse.json({ error: 'not synced' }, { status: 404 })
  const runId = getMeta(d, 'last_run')
  const findings = runId ? getRun(d, runId).findings.filter(f => f.listingId === id) : []
  return NextResponse.json({ bundle, findings })
}
