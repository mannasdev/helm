'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { VerdictBadge, type VerdictKind } from './VerdictBadge'
import { AuditNote } from './AuditNote'
import { CompBands, type CompBandRow } from './CompBands'
import { Waterfall } from './Waterfall'
import type { ListingData, Finding } from '../lib/rules/types'

// GET /api/unit/:id returns findings via getRun(), which attaches an
// optional `verdict`. `noteText` isn't part of that contract today (it's
// only produced once a guarded action executes) — kept optional here so
// the AuditNote footer renders the moment the API does carry it, without
// fabricating one when it doesn't.
type GlassBoxFinding = Finding & {
  verdict?: { verdict: VerdictKind; reasoning: string }
  noteText?: string
}

function localDate(stayDate: string): Date {
  const [y, m, d] = stayDate.split('-').map(Number)
  return new Date(y, m - 1, d)
}
function chipDateLabel(stayDate: string): string {
  return localDate(stayDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
function whyDateLabel(stayDate: string): string {
  return localDate(stayDate)
    .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    .toUpperCase()
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="finding-strip__icon" aria-hidden>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 13c0 5-3.5 7.5-7.35 8.95a1 1 0 0 1-.6-.01C8.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.79 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  )
}

function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="back-link__icon" aria-hidden>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  )
}

/**
 * The Glass Box: a single unit's transparent pricing detail — comp bands,
 * a night picker driving an attribution waterfall + Claude narration, and
 * any open finding. Ported from Warden's /listing/[id] page into a
 * self-contained component the cockpit's center pane can mount by unit id.
 *
 * Note: this component has no internal "unit changed" reset — the parent
 * should mount it with `key={unitId}` so switching units remounts it with
 * fresh state, rather than resetting state inside an effect.
 */
export function GlassBox({ unitId, onBack }: { unitId: string; onBack?: () => void }) {
  const [bundle, setBundle] = useState<ListingData | null>(null)
  const [findings, setFindings] = useState<GlassBoxFinding[]>([])
  const [loaded, setLoaded] = useState(false)
  const [night, setNight] = useState<string | null>(null)
  const [narration, setNarration] = useState('')
  const [narrating, setNarrating] = useState(false)
  // Tracks the most recently selected night so out-of-order narrate responses
  // (a fast date switch that resolves after a later one) can be discarded.
  const latestPickRef = useRef<string | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch(`/api/unit/${unitId}`)
      .then(r => r.json())
      .then(d => {
        if (cancelled) return
        setBundle(d?.bundle ?? null)
        setFindings(d?.findings ?? [])
      })
      .catch(() => {
        if (!cancelled) {
          setBundle(null)
          setFindings([])
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [unitId])

  const pick = useCallback(
    async (stayDate: string) => {
      latestPickRef.current = stayDate
      setNight(stayDate)
      setNarrating(true)
      setNarration('')
      try {
        const res = await fetch('/api/narrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ listingId: unitId, stayDate }),
        })
        const r = await res.json()
        // Discard if a newer night was picked while this request was in flight.
        if (latestPickRef.current !== stayDate) return
        setNarration(r.text ?? r.error ?? 'Unable to narrate this night.')
      } catch {
        if (latestPickRef.current !== stayDate) return
        setNarration('Unable to reach the narration service.')
      } finally {
        if (latestPickRef.current === stayDate) setNarrating(false)
      }
    },
    [unitId],
  )

  const topFinding = useMemo(() => {
    if (!findings.length) return null
    return findings.reduce((a, b) => (b.dollarsAtStake > a.dollarsAtStake ? b : a))
  }, [findings])

  const bandRows: CompBandRow[] = useMemo(() => {
    if (!bundle) return []
    const todayStr = new Date().toISOString().slice(0, 10)
    const nbByDate = new Map(bundle.neighborhood.map(n => [n.stayDate, n]))
    return bundle.calendar
      .filter(c => c.stayDate >= todayStr)
      .slice(0, 90)
      .flatMap(c => {
        const n = nbByDate.get(c.stayDate)
        return n ? [{ stayDate: c.stayDate, posted: c.price, low: n.low, median: n.median, high: n.high }] : []
      })
  }, [bundle])

  const nightChips = useMemo(() => {
    if (!bundle) return []
    const todayStr = new Date().toISOString().slice(0, 10)
    return bundle.recommendations.filter(r => r.stayDate >= todayStr).slice(0, 60)
  }, [bundle])

  const rec = useMemo(() => {
    if (!bundle || !night) return null
    return bundle.recommendations.find(r => r.stayDate === night) ?? null
  }, [bundle, night])

  return (
    <div className="glass-box">
      {onBack && (
        <button type="button" className="back-link" onClick={onBack}>
          <BackIcon />
          Units
        </button>
      )}

      {!loaded && (
        <div className="state-panel">
          <div className="state-panel__spinner" aria-hidden />
          <p className="state-panel__body">Loading the Glass Box…</p>
        </div>
      )}

      {loaded && !bundle && (
        <div className="state-panel">
          <h2 className="state-panel__title">Not synced yet</h2>
          <p className="state-panel__body">
            Helm hasn&rsquo;t synced this unit. Sync your portfolio from the sidebar, then try again.
          </p>
        </div>
      )}

      {loaded && bundle && (
        <>
          <div className="title-block">
            <div className="listing-row">
              <h1 className="listing-title">{bundle.listing.title}</h1>
              {topFinding?.verdict && <VerdictBadge verdict={topFinding.verdict.verdict} />}
              <span className="listing-meta">
                Wheelhouse-managed &middot; {bundle.listing.bedrooms}bd/{bundle.listing.bathrooms}ba &middot; Sleeps{' '}
                {bundle.listing.maxGuests}
              </span>
            </div>
          </div>

          {topFinding && (
            <div className="finding-strip">
              <AlertIcon />
              <div className="finding-strip__copy">
                <span className="finding-strip__title">Open finding — {topFinding.summary}</span>
                <span className="finding-strip__sub">
                  Flagged by the last patrol &middot; any autonomous correction stays inside your guardrails
                </span>
              </div>
              <div className="finding-strip__stake">
                <span className="finding-strip__stake-value">${topFinding.dollarsAtStake.toLocaleString()}</span>
                <span className="finding-strip__stake-label">at stake</span>
              </div>
            </div>
          )}

          <section className="chart-card">
            <div className="chart-card__header">
              <span className="chart-title">YOU vs THE NEIGHBORHOOD (NEXT 90 DAYS)</span>
              <div className="chart-legend">
                <span className="legend-item">
                  <span className="legend-swatch legend-swatch--band" /> Neighborhood p25–p75
                </span>
                <span className="legend-item">
                  <span className="legend-swatch legend-swatch--median" /> Neighborhood median
                </span>
                <span className="legend-item legend-item--you">
                  <span className="legend-swatch legend-swatch--you" /> Your posted price
                </span>
              </div>
            </div>
            {bandRows.length > 0 ? (
              <CompBands rows={bandRows} />
            ) : (
              <p className="chart-hint">No overlapping neighborhood data for the next 90 days yet.</p>
            )}
          </section>

          <section className="pick-night">
            <div className="pick-night__header">
              <span className="chart-title">PICK A NIGHT</span>
              <span className="chart-hint">Select a night to see how its price is built below</span>
            </div>
            {nightChips.length > 0 ? (
              <div className="chip-row">
                {nightChips.map(r => (
                  <button
                    key={r.stayDate}
                    type="button"
                    className={`chip${night === r.stayDate ? ' chip--selected' : ''}`}
                    onClick={() => pick(r.stayDate)}
                  >
                    <span className="chip__date">{chipDateLabel(r.stayDate)}</span>
                    <span className="chip__price">${r.price}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="chart-hint">No upcoming recommendations yet.</p>
            )}
          </section>

          {rec && (
            <section className="chart-card">
              <div className="chart-card__header">
                <span className="chart-title">
                  WHY ${rec.price} ON {whyDateLabel(rec.stayDate)}?
                </span>
                <span className="chart-hint">Base rate → adjustments → final posted price</span>
              </div>
              <Waterfall basePrice={bundle.basePrice} attrs={rec.attrs} finalPrice={rec.price} />
              <div className="narration">
                <p className="narration__text">{narrating ? 'Helm is thinking…' : narration || '—'}</p>
                <div className="narration__attribution">
                  <ShieldIcon />
                  <span>Generated by Warden &middot; from this recommendation&rsquo;s factor breakdown</span>
                </div>
              </div>
            </section>
          )}

          {topFinding?.noteText && <AuditNote noteText={topFinding.noteText} />}
        </>
      )}
    </div>
  )
}
