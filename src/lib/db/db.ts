import Database from 'better-sqlite3'
import fs from 'node:fs'
import type { ListingData, Finding, Verdict } from '../rules/types'
import type { Agent, AgentOutput } from '../agents/types'

export type DB = Database.Database

export function openDb(path = 'data/horizon.db'): DB {
  if (path !== ':memory:') fs.mkdirSync('data', { recursive: true })
  const db = new Database(path)
  db.exec(`
    CREATE TABLE IF NOT EXISTS bundles (listing_id TEXT PRIMARY KEY, data TEXT NOT NULL, synced_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS findings (id TEXT, run_id TEXT, type TEXT, listing_id TEXT, summary TEXT,
      dollars REAL, evidence TEXT, created_at TEXT, PRIMARY KEY (id, run_id));
    CREATE TABLE IF NOT EXISTS verdicts (finding_id TEXT PRIMARY KEY, run_id TEXT, verdict TEXT, reasoning TEXT, proposed_action TEXT, created_at TEXT);
    CREATE TABLE IF NOT EXISTS actions_log (id INTEGER PRIMARY KEY AUTOINCREMENT, listing_id TEXT, kind TEXT,
      params TEXT, dry_run INTEGER, note_posted INTEGER, executed_at TEXT);
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
    CREATE TABLE IF NOT EXISTS agents (id TEXT PRIMARY KEY, name TEXT, type TEXT, config TEXT, cadence TEXT, created_at TEXT, last_run_at TEXT);
    CREATE TABLE IF NOT EXISTS agent_outputs (id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id TEXT, kind TEXT, payload TEXT, created_at TEXT);
  `)
  return db
}

export function upsertListingBundle(db: DB, bundle: ListingData) {
  db.prepare('INSERT INTO bundles (listing_id, data, synced_at) VALUES (?, ?, ?) ON CONFLICT(listing_id) DO UPDATE SET data=excluded.data, synced_at=excluded.synced_at')
    .run(bundle.listing.id, JSON.stringify(bundle), new Date().toISOString())
}
export function getListingData(db: DB, id: string): ListingData | null {
  const row = db.prepare('SELECT data FROM bundles WHERE listing_id = ?').get(id) as { data: string } | undefined
  return row ? JSON.parse(row.data) : null
}
export function getAllListingData(db: DB): ListingData[] {
  return (db.prepare('SELECT data FROM bundles').all() as { data: string }[]).map(r => JSON.parse(r.data))
}
export function saveFindings(db: DB, runId: string, findings: Finding[]) {
  const st = db.prepare('INSERT OR REPLACE INTO findings (id, run_id, type, listing_id, summary, dollars, evidence, created_at) VALUES (?,?,?,?,?,?,?,?)')
  for (const f of findings) st.run(f.id, runId, f.type, f.listingId, f.summary, f.dollarsAtStake, JSON.stringify(f.evidence), new Date().toISOString())
}
export function saveVerdict(db: DB, runId: string, v: Verdict) {
  db.prepare('INSERT OR REPLACE INTO verdicts (finding_id, run_id, verdict, reasoning, proposed_action, created_at) VALUES (?,?,?,?,?,?)')
    .run(v.findingId, runId, v.verdict, v.reasoning, v.proposedAction ? JSON.stringify(v.proposedAction) : null, new Date().toISOString())
}
export function getRun(db: DB, runId: string): { findings: (Finding & { verdict?: Verdict })[] } {
  const fs_ = db.prepare('SELECT * FROM findings WHERE run_id = ? ORDER BY dollars DESC').all(runId) as Record<string, unknown>[]
  const findings = fs_.map(r => {
    const v = db.prepare('SELECT * FROM verdicts WHERE finding_id = ? AND run_id = ?').get(r.id, runId) as Record<string, unknown> | undefined
    return {
      id: r.id as string, type: r.type as Finding['type'], listingId: r.listing_id as string,
      summary: r.summary as string, dollarsAtStake: r.dollars as number, evidence: JSON.parse(r.evidence as string),
      verdict: v ? { findingId: v.finding_id as string, verdict: v.verdict as Verdict['verdict'], reasoning: v.reasoning as string, proposedAction: v.proposed_action ? JSON.parse(v.proposed_action as string) : undefined } : undefined,
    }
  })
  return { findings }
}
export function logAction(db: DB, e: { listingId: string; kind: string; params: unknown; dryRun: boolean; notePosted: boolean }) {
  db.prepare('INSERT INTO actions_log (listing_id, kind, params, dry_run, note_posted, executed_at) VALUES (?,?,?,?,?,?)')
    .run(e.listingId, e.kind, JSON.stringify(e.params), e.dryRun ? 1 : 0, e.notePosted ? 1 : 0, new Date().toISOString())
}
export function setMeta(db: DB, key: string, value: string) {
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, value)
}
export function getMeta(db: DB, key: string): string | null {
  const r = db.prepare('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined
  return r?.value ?? null
}

export function upsertAgent(db: DB, a: Agent) {
  db.prepare('INSERT INTO agents (id,name,type,config,cadence,created_at,last_run_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,type=excluded.type,config=excluded.config,cadence=excluded.cadence')
    .run(a.id, a.name, a.type, JSON.stringify(a.config), a.cadence, a.createdAt ?? new Date().toISOString(), a.lastRunAt ?? null)
}
const rowToAgent = (r: Record<string, unknown>): Agent => ({ id: r.id as string, name: r.name as string, type: r.type as Agent['type'], config: JSON.parse((r.config as string) || '{}'), cadence: r.cadence as Agent['cadence'], createdAt: r.created_at as string, lastRunAt: (r.last_run_at as string) ?? null })
export function getAgents(db: DB): Agent[] { return (db.prepare('SELECT * FROM agents ORDER BY created_at').all() as Record<string, unknown>[]).map(rowToAgent) }
export function getAgent(db: DB, id: string): Agent | null { const r = db.prepare('SELECT * FROM agents WHERE id=?').get(id) as Record<string, unknown> | undefined; return r ? rowToAgent(r) : null }
export function deleteAgent(db: DB, id: string) { db.prepare('DELETE FROM agents WHERE id=?').run(id); db.prepare('DELETE FROM agent_outputs WHERE agent_id=?').run(id) }
export function setAgentLastRun(db: DB, id: string, iso: string) { db.prepare('UPDATE agents SET last_run_at=? WHERE id=?').run(iso, id) }
export function saveOutputs(db: DB, agentId: string, outputs: AgentOutput[]) {
  db.prepare('DELETE FROM agent_outputs WHERE agent_id=?').run(agentId)
  const st = db.prepare('INSERT INTO agent_outputs (agent_id,kind,payload,created_at) VALUES (?,?,?,?)')
  for (const o of outputs) st.run(agentId, o.kind, JSON.stringify(o.payload), o.createdAt ?? new Date().toISOString())
}
export function getOutputs(db: DB, agentId?: string, kind?: string): AgentOutput[] {
  let q = 'SELECT * FROM agent_outputs'; const w: string[] = []; const p: unknown[] = []
  if (agentId) { w.push('agent_id=?'); p.push(agentId) }
  if (kind) { w.push('kind=?'); p.push(kind) }
  if (w.length) q += ' WHERE ' + w.join(' AND ')
  // ASC preserves each run's own insertion order (runners insert already sorted
  // by priority — Warden's findings by dollarsAtStake desc, Beacon's campaigns by
  // softNights desc). A DESC id order would invert that: since saveOutputs
  // deletes-then-reinserts per run, "most recent" and "highest priority" always
  // coincide within a single run's batch, so ASC is what both the UI feed and
  // composeDigest's findings.slice(0, 3) need to surface the biggest items first.
  q += ' ORDER BY id ASC'
  return (db.prepare(q).all(...p) as Record<string, unknown>[]).map(r => ({ id: r.id as number, agentId: r.agent_id as string, kind: r.kind as AgentOutput['kind'], payload: JSON.parse(r.payload as string), createdAt: r.created_at as string }))
}
