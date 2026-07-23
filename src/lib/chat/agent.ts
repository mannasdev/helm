import Anthropic from '@anthropic-ai/sdk'
import type { DB } from '../db/db'
import { tools } from './tools'

const TOOL_DEFS = [
  { name: 'get_units', description: 'List all units with health metrics', input_schema: { type: 'object', properties: {} } },
  { name: 'get_unit', description: 'Details for one unit', input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
  { name: 'get_findings', description: 'Pricing findings from the last patrol; optional type filter', input_schema: { type: 'object', properties: { type: { type: 'string' } } } },
  { name: 'get_revenue', description: 'Revenue + occupancy rollup for a window like 0_30', input_schema: { type: 'object', properties: { window: { type: 'string' } } } },
  { name: 'get_bookings', description: 'Actual bookings from reservations: total, nights booked, and count per month (YYYY-MM). Use this for booking counts and bookings-per-month — the revenue rollup can read $0 when reservations carry no price.', input_schema: { type: 'object', properties: {} } },
  { name: 'get_agent_outputs', description: 'Outputs for an agent id (warden|beacon|...)', input_schema: { type: 'object', properties: { agentId: { type: 'string' } }, required: ['agentId'] } },
] as const

function runTool(db: DB, name: string, input: Record<string, unknown>): unknown {
  switch (name) {
    case 'get_units': return tools.getUnits(db)
    case 'get_unit': return tools.getUnit(db, String(input.id))
    case 'get_findings': return tools.getFindings(db, input.type ? String(input.type) : undefined)
    case 'get_revenue': return tools.getRevenue(db, input.window ? String(input.window) : '0_30')
    case 'get_bookings': return tools.getBookings(db)
    case 'get_agent_outputs': return tools.getAgentOutputs(db, String(input.agentId))
    default: return { error: 'unknown tool' }
  }
}

export async function answer(db: DB, question: string, history: { role: 'user' | 'assistant'; content: string }[] = []): Promise<{ text: string }> {
  const client = new Anthropic()
  const system = [
    'You are Helm, the AI operator of a short-term-rental portfolio. You are texting a busy manager — be brief and direct.',
    'Use the tools to read live data, then answer in 2–4 short sentences. Lead with the direct answer and the one or two numbers that matter.',
    'Do NOT write reports: no markdown headers (#), no tables, no multi-section breakdowns. At most a short 3-item list using simple "- " dashes, only if it genuinely helps.',
    'Reference a unit by its id inline when relevant. Only give a longer breakdown if the manager explicitly asks for the full list or details.',
  ].join(' ')
  const messages: Anthropic.MessageParam[] = [...history.map(h => ({ role: h.role, content: h.content })), { role: 'user', content: question }]
  for (let round = 0; round < 4; round++) {
    const msg = await client.messages.create({ model: 'claude-sonnet-5', max_tokens: 500, thinking: { type: 'disabled' }, system, tools: TOOL_DEFS as unknown as Anthropic.Tool[], messages })
    const toolUses = msg.content.filter(b => b.type === 'tool_use') as Anthropic.ToolUseBlock[]
    if (toolUses.length === 0) {
      const text = msg.content.filter(b => b.type === 'text').map(b => (b as { text: string }).text).join('')
      return { text: text || 'No answer.' }
    }
    messages.push({ role: 'assistant', content: msg.content })
    messages.push({ role: 'user', content: toolUses.map(tu => ({ type: 'tool_result' as const, tool_use_id: tu.id, content: JSON.stringify(runTool(db, tu.name, (tu.input ?? {}) as Record<string, unknown>)) })) })
  }
  return { text: 'I looked but could not compile an answer in time.' }
}
