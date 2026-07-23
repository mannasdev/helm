import { NextResponse } from 'next/server'
import { db } from '../../../../lib/server'
import { createAgentFromTemplate } from '../../../../lib/agents/registry'

export async function POST(req: Request) {
  const { template, name, config } = await req.json()
  const agent = createAgentFromTemplate(db(), { template, name, config: config ?? {} })
  return NextResponse.json({ agent })
}
