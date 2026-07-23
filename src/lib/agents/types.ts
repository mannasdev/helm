// src/lib/agents/types.ts
export type AgentType = 'pricing' | 'marketing' | 'watcher' | 'digest'
export interface Agent {
  id: string; name: string; type: AgentType
  config: Record<string, unknown>; cadence: 'on_demand' | 'daily'
  createdAt?: string; lastRunAt?: string | null
}
export interface AgentOutput {
  id?: number; agentId: string
  kind: 'finding' | 'campaign' | 'alert' | 'digest'
  payload: Record<string, unknown>; createdAt?: string
}
