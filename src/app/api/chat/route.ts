import { NextResponse } from 'next/server'
import { db } from '../../../lib/server'
import { answer } from '../../../lib/chat/agent'

export async function POST(req: Request) {
  const { question, history } = await req.json()
  const result = await answer(db(), question, history ?? [])
  return NextResponse.json(result)
}
