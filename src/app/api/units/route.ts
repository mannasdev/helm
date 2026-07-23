import { NextResponse } from 'next/server'
import { db } from '../../../lib/server'
import { tools } from '../../../lib/chat/tools'

export async function GET() {
  return NextResponse.json(tools.getUnits(db()))
}
