'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ShipWheel, LayoutGrid, Bot, RefreshCw, Shield, Megaphone, Eye, Send, Plus } from 'lucide-react'

export type SidebarTab = 'units' | 'agents'

type SidebarAgent = { id: string; name: string; type: string }

const AGENT_ICON: Record<string, typeof Shield> = {
  pricing: Shield,
  marketing: Megaphone,
  watcher: Eye,
  digest: Send,
}

export function Sidebar({
  tab,
  selectedAgent,
  onTabChange,
  onSelectAgent,
  onCreateAgent,
  onSynced,
}: {
  tab: SidebarTab
  selectedAgent?: string
  onTabChange: (tab: SidebarTab) => void
  onSelectAgent: (id: string) => void
  onCreateAgent: () => void
  onSynced?: () => void
}) {
  const [agents, setAgents] = useState<SidebarAgent[]>([])
  const [syncing, setSyncing] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [status, setStatus] = useState<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current)
  }, [])

  // Load the agent list; refetch when the Agents tab becomes active so newly
  // created agents show up under the nav.
  useEffect(() => {
    let cancelled = false
    fetch('/api/agents')
      .then(r => r.json())
      .then(d => { if (!cancelled) setAgents((d?.agents ?? []) as SidebarAgent[]) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [tab])

  const sync = useCallback(async () => {
    setSyncing(true)
    setElapsed(0)
    setStatus(null)
    timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000)
    try {
      const res = await fetch('/api/sync', { method: 'POST' })
      const data = await res.json().catch(() => null)
      const count = typeof data?.synced === 'number' ? data.synced : null
      setStatus(count !== null ? `Synced ${count} unit${count === 1 ? '' : 's'}` : 'Sync complete')
      onSynced?.()
    } catch {
      setStatus('Sync failed — try again')
    } finally {
      if (timerRef.current) clearInterval(timerRef.current)
      setSyncing(false)
    }
  }, [onSynced])

  const mmss = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`
  const agentsActive = tab === 'agents'

  return (
    <aside className="sidebar">
      <div className="sidebar__top">
        <div className="sidebar__brand">
          <span className="sidebar__logo" aria-hidden>
            <ShipWheel size={15} strokeWidth={2} />
          </span>
          <span className="sidebar__wordmark">Helm</span>
        </div>

        <nav className="sidebar__nav">
          <button
            type="button"
            className={`sidebar__nav-item${tab === 'units' ? ' sidebar__nav-item--active' : ''}`}
            onClick={() => onTabChange('units')}
          >
            <LayoutGrid size={16} strokeWidth={2} className="sidebar__nav-icon" />
            <span>Units</span>
          </button>

          <div className="sidebar__nav-group">
            <button
              type="button"
              className={`sidebar__nav-item${agentsActive && !selectedAgent ? ' sidebar__nav-item--active' : ''}`}
              onClick={() => onTabChange('agents')}
            >
              <Bot size={16} strokeWidth={2} className="sidebar__nav-icon" />
              <span>Agents</span>
            </button>

            {agentsActive && (
              <div className="sidebar__submenu">
                {agents.map(a => {
                  const Icon = AGENT_ICON[a.type] ?? Bot
                  return (
                    <button
                      key={a.id}
                      type="button"
                      className={`sidebar__subitem${selectedAgent === a.id ? ' sidebar__subitem--active' : ''}`}
                      onClick={() => onSelectAgent(a.id)}
                    >
                      <Icon size={15} strokeWidth={2} className="sidebar__subitem-icon" />
                      <span>{a.name}</span>
                    </button>
                  )
                })}
                <div className="sidebar__submenu-divider" />
                <button type="button" className="sidebar__subitem sidebar__subitem--create" onClick={onCreateAgent}>
                  <Plus size={14} strokeWidth={2.2} />
                  <span>Create agent</span>
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>

      <button
        type="button"
        className={`sync-card${syncing ? ' sync-card--active' : ''}`}
        onClick={sync}
        disabled={syncing}
      >
        <div className="sync-card__head">
          <span className="sync-card__label">
            <RefreshCw size={14} className={`sync-card__icon${syncing ? ' sync-card__icon--spin' : ''}`} />
            {syncing ? 'Syncing portfolio' : status ? 'Sync complete' : 'Sync portfolio'}
          </span>
          {syncing && <span className="sync-card__pct">{mmss}</span>}
        </div>
        {syncing && (
          <div className="sync-card__track" aria-hidden>
            <div className="sync-card__fill" />
          </div>
        )}
        <span className="sync-card__sub">
          {syncing ? 'Pulling units from Wheelhouse…' : status ?? 'Pull the latest from Wheelhouse'}
        </span>
      </button>
    </aside>
  )
}
