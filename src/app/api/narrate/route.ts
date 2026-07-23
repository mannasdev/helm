import { NextResponse } from 'next/server'
import { db, llm } from '../../../lib/server'
import { getListingData } from '../../../lib/db/db'
import { narrateNight } from '../../../lib/judgment/narrate'

export async function POST(req: Request) {
  const { listingId, stayDate } = await req.json()
  const bundle = getListingData(db(), listingId)
  const rec = bundle?.recommendations.find(r => r.stayDate === stayDate)
  if (!bundle || !rec) return NextResponse.json({ error: 'not found' }, { status: 404 })
  const nb = bundle.neighborhood.find(n => n.stayDate === stayDate) ?? null
  const text = await narrateNight(
    bundle.listing.title,
    rec,
    nb && { median: nb.median, low: nb.low, high: nb.high },
    llm(),
  )
  return NextResponse.json({ text })
}
