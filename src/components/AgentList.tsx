'use client'
import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import { CreateAgentModal } from './CreateAgentModal'

export type AgentRow = {
  id: string
  name: string
  type: 'pricing' | 'marketing' | 'watcher' | 'digest'
  config: Record<string, unknown>
  cadence: string
  createdAt?: string
  lastRunAt?: string | null
  outputsCount: number
}

const TYPE_LABEL: Record<AgentRow['type'], string> = {
  pricing: 'Pricing',
  marketing: 'Marketing',
  watcher: 'Watcher',
  digest: 'Digest',
}

function lastRunLabel(iso?: string | null): string {
  if (!iso) return 'Never run'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Never run'
  return `Last run ${d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
}

/**
 * GET /api/agents (wrapped in {agents}). Warden's Run button hits
 * POST /api/patrol — that's the heavy verdict+guarded-fix path and stays its
 * own route rather than /api/agents/[id]/run (which 400s for pricing agents).
 * Everything else runs via /api/agents/[id]/run.
 */
export function AgentList({ onSelect, openCreateSignal }: { onSelect: (id: string) => void; openCreateSignal?: number }) {
  const [agents, setAgents] = useState<AgentRow[] | null>(null)
  const [runningId, setRunningId] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  // The sidebar's "+ Create agent" bumps this signal to open the modal here.
  useEffect(() => {
    if (openCreateSignal) setShowCreate(true)
  }, [openCreateSignal])

  const load = useCallback(() => {
    fetch('/api/agents')
      .then(r => r.json())
      .then(d => setAgents(Array.isArray(d?.agents) ? d.agents : []))
      .catch(() => setAgents([]))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const run = useCallback(
    async (agent: AgentRow, e: MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation()
      setRunningId(agent.id)
      try {
        const url = agent.type === 'pricing' ? '/api/patrol' : `/api/agents/${agent.id}/run`
        await fetch(url, { method: 'POST' })
        load()
      } catch {
        // best-effort — the card just won't reflect a fresh run
      } finally {
        setRunningId(null)
      }
    },
    [load],
  )

  if (agents === null) {
    return (
      <div className="state-panel">
        <div className="state-panel__spinner" aria-hidden />
        <p className="state-panel__body">Loading your workforce…</p>
      </div>
    )
  }

  return (
    <div className="agent-list">
      <div className="agent-list__toolbar">
        <button type="button" className="btn btn--primary" onClick={() => setShowCreate(true)}>
          + Create agent
        </button>
      </div>

      {agents.length === 0 && (
        <div className="state-panel">
          <h2 className="state-panel__title">No agents hired yet</h2>
          <p className="state-panel__body">
            Sync your portfolio from the sidebar to hire Warden and Beacon, then create a Watcher or Digest agent.
          </p>
        </div>
      )}

      {agents.length > 0 && (
        <div className="agent-list__grid">
          {agents.map(a => (
            <div
              key={a.id}
              className="agent-card"
              role="button"
              tabIndex={0}
              onClick={() => onSelect(a.id)}
              onKeyDown={e => {
                if (e.key === 'Enter') onSelect(a.id)
              }}
            >
              <div className="agent-card__main">
                <span className={`agent-card__type agent-card__type--${a.type}`}>{TYPE_LABEL[a.type]}</span>
                <span className="agent-card__name">{a.name}</span>
                <span className="agent-card__meta">
                  {lastRunLabel(a.lastRunAt)} &middot; {a.outputsCount} output{a.outputsCount === 1 ? '' : 's'}
                </span>
              </div>
              <button
                type="button"
                className="btn btn--secondary agent-card__run"
                onClick={e => run(a, e)}
                disabled={runningId === a.id}
              >
                {runningId === a.id ? 'Running…' : 'Run'}
              </button>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateAgentModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            load()
          }}
        />
      )}
    </div>
  )
}
