import type { DB } from '../db/db'
import { getOutputs, saveOutputs, setAgentLastRun } from '../db/db'
import type { Agent, AgentOutput } from './types'

export async function postToDiscord(webhookUrl: string, content: string, fetchImpl: typeof fetch = fetch): Promise<{ ok: boolean; status: number }> {
  const res = await fetchImpl(webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content }) })
  return { ok: res.ok, status: res.status }
}

export function composeDigest(db: DB): string {
  const findings = getOutputs(db, 'warden', 'finding')
  const campaigns = getOutputs(db, 'beacon', 'campaign')
  const alerts = getOutputs(db).filter(o => o.kind === 'alert')
  const lines = ['**Helm — Morning Brief**', '']
  lines.push(`🛡️ Warden: ${findings.length} pricing findings.`)
  findings.slice(0, 3).forEach(f => lines.push(`  • ${f.payload.summary} ($${(f.payload.dollarsAtStake as number)?.toLocaleString?.() ?? f.payload.dollarsAtStake} at stake)`))
  lines.push(`📣 Beacon: ${campaigns.length} campaigns drafted for soft-demand units.`)
  lines.push(`🔔 Watchers: ${alerts.length} alerts.`)
  return lines.join('\n')
}

export async function runDigest(db: DB, agent: Agent, fetchImpl: typeof fetch = fetch): Promise<AgentOutput[]> {
  const content = composeDigest(db)
  const webhookUrl = String(agent.config.webhookUrl ?? '')
  let status = 0, posted = false
  if (webhookUrl) { const r = await postToDiscord(webhookUrl, content, fetchImpl).catch(() => ({ ok: false, status: 0 })); status = r.status; posted = r.ok }
  const out: AgentOutput = { agentId: agent.id, kind: 'digest', payload: { content, webhookConfigured: Boolean(webhookUrl), posted, status } }
  saveOutputs(db, agent.id, [out]); setAgentLastRun(db, agent.id, new Date().toISOString())
  return [out]
}
