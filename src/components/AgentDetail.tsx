'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { VerdictBadge, type VerdictKind } from './VerdictBadge'
import { AuditNote } from './AuditNote'
import { CampaignCard, type Campaign } from './CampaignCard'

type AgentType = 'pricing' | 'marketing' | 'watcher' | 'digest'

type AgentInfo = {
  id: string
  name: string
  type: AgentType
  config: Record<string, unknown>
  cadence: string
  lastRunAt?: string | null
}

type FindingRow = {
  id: string
  listingId: string
  type: string
  summary: string
  dollarsAtStake: number
  verdict?: { verdict: VerdictKind; reasoning: string; proposedAction?: unknown }
  executed?: boolean
  reason?: string
  noteText?: string
}

type AlertRow = { listingId: string; title: string; metric: string; window: string; value: number; threshold: number }
type DigestPayload = { content: string; webhookConfigured: boolean; posted: boolean; status: number }
type RawOutput = { kind: string; payload: Record<string, unknown> }

function typeLabel(type: string): string {
  return type.replace(/_/g, ' ').toUpperCase()
}

function pct(v: number): string {
  return Number.isFinite(v) ? `${Math.round(Math.abs(v) <= 1 ? v * 100 : v)}%` : '—'
}

/**
 * Renders an agent's outputs by type. Loads via GET /api/agents/:id (agent +
 * persisted outputs) so a card click shows the last run without re-running
 * it; the Run button in the header re-runs (POST /api/patrol for pricing,
 * POST /api/agents/:id/run for everything else) and reloads.
 *
 * `onNavigate` drives the Warden↔Beacon relay: a hold finding says "→ handed
 * to Beacon"; Beacon's header says "Sourced from Warden's N soft-demand
 * units" — both are clickable deep-links via the same selectAgent callback
 * the card grid uses.
 */
export function AgentDetail({ agentId, onBack, onNavigate }: { agentId: string; onBack: () => void; onNavigate: (id: string) => void }) {
  const [agent, setAgent] = useState<AgentInfo | null>(null)
  const [findings, setFindings] = useState<FindingRow[]>([])
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [alerts, setAlerts] = useState<AlertRow[]>([])
  const [digest, setDigest] = useState<DigestPayload | null>(null)
  const [unitTitles, setUnitTitles] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [running, setRunning] = useState(false)

  const load = useCallback(() => {
    fetch(`/api/agents/${agentId}`)
      .then(r => r.json())
      .then(d => {
        if (!d?.agent) {
          setNotFound(true)
          return
        }
        setAgent(d.agent)
        const outputs: RawOutput[] = Array.isArray(d.outputs) ? d.outputs : []
        setFindings(outputs.filter(o => o.kind === 'finding').map(o => o.payload as unknown as FindingRow))
        setCampaigns(outputs.filter(o => o.kind === 'campaign').map(o => o.payload as unknown as Campaign))
        setAlerts(outputs.filter(o => o.kind === 'alert').map(o => o.payload as unknown as AlertRow))
        const d0 = outputs.find(o => o.kind === 'digest')
        setDigest(d0 ? (d0.payload as unknown as DigestPayload) : null)
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoaded(true))
  }, [agentId])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    fetch('/api/units')
      .then(r => r.json())
      .then((units: { id: string; title: string }[]) => {
        if (!Array.isArray(units)) return
        setUnitTitles(Object.fromEntries(units.map(u => [u.id, u.title])))
      })
      .catch(() => {})
  }, [])

  const run = useCallback(async () => {
    if (!agent) return
    setRunning(true)
    try {
      const url = agent.type === 'pricing' ? '/api/patrol' : `/api/agents/${agent.id}/run`
      await fetch(url, { method: 'POST' })
      load()
    } finally {
      setRunning(false)
    }
  }, [agent, load])

  const [pendingFinding, setPendingFinding] = useState<FindingRow | null>(null)
  const [applying, setApplying] = useState(false)

  const approve = useCallback(
    (findingId: string) => {
      setPendingFinding(findings.find(f => f.id === findingId) ?? null)
    },
    [findings],
  )

  const confirmApply = useCallback(async () => {
    if (!pendingFinding) return
    const id = pendingFinding.id
    setApplying(true)
    try {
      const res = await fetch('/api/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ findingId: id }),
      })
      const r = await res.json()
      setFindings(prev =>
        prev.map(f => (f.id === id ? { ...f, executed: r.executed, reason: r.reason, noteText: r.noteText } : f)),
      )
    } finally {
      setApplying(false)
      setPendingFinding(null)
    }
  }, [pendingFinding])

  const dollarsTotal = useMemo(() => findings.reduce((s, f) => s + f.dollarsAtStake, 0), [findings])

  if (!loaded) {
    return (
      <div className="state-panel">
        <div className="state-panel__spinner" aria-hidden />
        <p className="state-panel__body">Loading agent…</p>
      </div>
    )
  }

  if (notFound || !agent) {
    return (
      <div className="state-panel">
        <h2 className="state-panel__title">Agent not found</h2>
        <p className="state-panel__body">This agent may have been removed.</p>
        <div className="state-panel__actions">
          <button type="button" className="btn btn--secondary" onClick={onBack}>
            Back to agents
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="agent-detail">
      {pendingFinding && (
        <div className="modal-overlay" onClick={() => !applying && setPendingFinding(null)}>
          <div className="modal confirm-modal" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <div className="confirm-modal__body">
              <h2 className="confirm-modal__title">Apply this fix live?</h2>
              <p className="confirm-modal__text">
                Warden will set a custom rate on <strong>{pendingFinding.listingId}</strong> and write an audit note to
                your real Wheelhouse listing. This is a live change — guardrails still apply.
              </p>
              <p className="confirm-modal__detail">{pendingFinding.summary}</p>
            </div>
            <div className="confirm-modal__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => setPendingFinding(null)}
                disabled={applying}
              >
                Cancel
              </button>
              <button type="button" className="btn btn--primary" onClick={confirmApply} disabled={applying}>
                {applying ? 'Applying…' : 'Apply live'}
              </button>
            </div>
          </div>
        </div>
      )}

      <button type="button" className="back-link" onClick={onBack}>
        &larr; Agents
      </button>

      <div className="agent-detail__header">
        <div className="agent-detail__title-group">
          <span className="agent-detail__name">{agent.name}</span>
          <span className="agent-detail__meta">
            {agent.lastRunAt ? `Last run ${new Date(agent.lastRunAt).toLocaleString()}` : 'Never run'}
          </span>
        </div>
        <div className="agent-detail__actions">
          <button type="button" className="btn btn--primary" onClick={run} disabled={running}>
            {running ? 'Running…' : 'Run'}
          </button>
        </div>
      </div>

      {agent.type === 'pricing' && (
        <>
          {findings.length === 0 && (
            <div className="state-panel">
              <h2 className="state-panel__title">No patrol yet</h2>
              <p className="state-panel__body">Run Warden's patrol to see today's pricing findings.</p>
            </div>
          )}
          {findings.length > 0 && (
            <>
              <p className="workspace__sub">
                {findings.length} finding{findings.length === 1 ? '' : 's'} &middot; ${dollarsTotal.toLocaleString()} at
                stake
              </p>
              <div className="finding-feed">
                {findings.map(f => {
                  const v = f.verdict
                  const canApprove = v?.verdict === 'escalate' && v.proposedAction != null
                  return (
                    <article key={f.id} className="finding-row">
                      {v?.verdict ? (
                        <VerdictBadge verdict={v.verdict} variant="kicker" detail={typeLabel(f.type)} />
                      ) : (
                        <span className="verdict-kicker verdict-kicker--neutral">
                          <span className="verdict-kicker__dot verdict-kicker__dot--neutral" />
                          {typeLabel(f.type)} &middot; NOT YET JUDGED
                        </span>
                      )}
                      <h3 className="finding-row__headline">{f.summary}</h3>
                      {v && <p className="finding-row__reasoning">{v.reasoning}</p>}
                      <div className="finding-row__footer">
                        <div className="finding-row__stake">
                          <span className="finding-row__stake-amount">${f.dollarsAtStake.toLocaleString()}</span>
                          <span className="finding-row__stake-label">at stake</span>
                        </div>
                        {v?.verdict === 'hold' && (
                          <button type="button" className="finding-row__relay" onClick={() => onNavigate('beacon')}>
                            &rarr; handed to Beacon
                          </button>
                        )}
                        {f.executed && <span className="finding-row__outcome">✓ Applied — audit note written</span>}
                        {!f.executed && f.reason === 'dry-run mode' && (
                          <span className="finding-row__outcome" style={{ color: 'var(--ink-3)' }}>
                            Proposed — dry-run, no changes made
                          </span>
                        )}
                      </div>
                      {canApprove && (
                        <div className="finding-row__decision">
                          <button type="button" className="btn btn--primary" onClick={() => approve(f.id)}>
                            Approve &amp; apply
                          </button>
                        </div>
                      )}
                      {f.noteText ? <AuditNote noteText={f.noteText} /> : null}
                    </article>
                  )
                })}
              </div>
            </>
          )}
        </>
      )}

      {agent.type === 'marketing' && (
        <>
          <div className="relay-banner">
            Sourced from Warden&rsquo;s <strong>{campaigns.length}</strong> soft-demand units — price is right, demand
            is soft.{' '}
            <button type="button" className="relay-banner__link" onClick={() => onNavigate('warden')}>
              See Warden&rsquo;s findings →
            </button>
          </div>
          {campaigns.length === 0 && (
            <div className="state-panel">
              <h2 className="state-panel__title">No campaigns drafted yet</h2>
              <p className="state-panel__body">
                Run Beacon after Warden has patrolled — it drafts campaigns for units where the price is right but
                demand is soft.
              </p>
            </div>
          )}
          {campaigns.length > 0 && (
            <div className="campaign-list">
              {campaigns.map((c, i) => (
                <CampaignCard key={`${c.listingId}-${i}`} c={c} unitTitle={unitTitles[c.listingId]} />
              ))}
            </div>
          )}
        </>
      )}

      {agent.type === 'watcher' && (
        <>
          {alerts.length === 0 && (
            <div className="state-panel">
              <h2 className="state-panel__title">No alerts</h2>
              <p className="state-panel__body">Run this watcher to check units against its threshold.</p>
            </div>
          )}
          {alerts.length > 0 && (
            <div className="alert-list">
              {alerts.map((a, i) => (
                <div key={`${a.listingId}-${i}`} className="alert-row">
                  <div>
                    <div className="alert-row__title">{a.title}</div>
                    <div className="alert-row__detail">
                      {a.metric} &middot; {a.window} window &middot; below {pct(a.threshold)} threshold
                    </div>
                  </div>
                  <span className="alert-row__value">{pct(a.value)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {agent.type === 'digest' && (
        <>
          {!digest && (
            <div className="state-panel">
              <h2 className="state-panel__title">No brief composed yet</h2>
              <p className="state-panel__body">Run this digest to compose today's brief and post it to Discord.</p>
            </div>
          )}
          {digest && (
            <>
              <span className={`digest-status${digest.posted ? ' digest-status--posted' : ' digest-status--pending'}`}>
                {digest.posted ? 'Posted to Discord ✓' : digest.webhookConfigured ? `Discord post failed (status ${digest.status})` : 'Add a webhook to post'}
              </span>
              <pre className="digest-block">{digest.content}</pre>
            </>
          )}
        </>
      )}
    </div>
  )
}
