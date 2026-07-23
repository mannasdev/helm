import { NextResponse } from 'next/server'
import { db } from '../../../lib/server'
import { getMeta, setMeta } from '../../../lib/db/db'
export async function GET() { return NextResponse.json({ dryRun: getMeta(db(), 'dry_run') !== 'false' }) }
export async function POST(req: Request) {
  const { dryRun } = await req.json()
  setMeta(db(), 'dry_run', String(Boolean(dryRun)))
  return NextResponse.json({ dryRun: Boolean(dryRun) })
}
