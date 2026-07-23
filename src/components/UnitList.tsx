'use client'
import { useEffect, useState } from 'react'

export type UnitRow = {
  id: string
  title: string
  bedrooms: number
  occ30: number | null
  nbhdOccPp30: number | null
}

/** occ30 is a 0-1 fraction from Wheelhouse's KPI rollup. */
function occPct(v: number | null): string {
  if (v === null || Number.isNaN(v)) return '—'
  return `${Math.round(v * 100)}%`
}

/** nbhdOccPp30 (`occupancy_neighborhood_pp`) is already a percentage-point
 * GAP — (host occupancy − neighborhood occupancy) × 100 — not a fraction to
 * re-scale. Negative means the unit is trailing the neighborhood. */
function gapLabel(v: number | null): string {
  if (v === null || Number.isNaN(v)) return 'no neighborhood data'
  const rounded = Math.round(v * 10) / 10
  return `${rounded > 0 ? '+' : ''}${rounded} pts vs nbhd`
}

/** A unit "needs attention" when it's trailing the neighborhood's occupancy
 * by more than 10 points, or has no occupancy data synced yet. */
function needsAttention(u: UnitRow): boolean {
  if (u.occ30 === null) return true
  if (u.nbhdOccPp30 === null) return false
  return u.nbhdOccPp30 < -10
}

/**
 * Note: this component has no internal "refresh" trigger — after a sync, the
 * parent should remount it with a changed `key` (e.g. a bumped counter) to
 * force a clean refetch, rather than resetting state inside an effect.
 */
export function UnitList({ onSelect }: { onSelect: (id: string) => void }) {
  const [units, setUnits] = useState<UnitRow[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch('/api/units')
      .then(r => r.json())
      .then((d: UnitRow[]) => {
        if (!cancelled) setUnits(Array.isArray(d) ? d : [])
      })
      .catch(() => {
        if (!cancelled) {
          setUnits([])
          setError(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (units === null) {
    return (
      <div className="state-panel">
        <div className="state-panel__spinner" aria-hidden />
        <p className="state-panel__body">Loading your portfolio…</p>
      </div>
    )
  }

  if (units.length === 0) {
    return (
      <div className="state-panel">
        <h2 className="state-panel__title">Sync your portfolio</h2>
        <p className="state-panel__body">
          {error
            ? 'Helm could not reach the portfolio spine. Try syncing again.'
            : 'No units yet — hit Sync in the sidebar to pull your Wheelhouse portfolio in.'}
        </p>
      </div>
    )
  }

  return (
    <div className="unit-list">
      {units.map(u => {
        const attention = needsAttention(u)
        return (
          <button key={u.id} type="button" className="unit-row" onClick={() => onSelect(u.id)}>
            <span className={`health-chip ${attention ? 'health-chip--attention' : 'health-chip--ok'}`}>
              <span className="health-chip__dot" />
              {attention ? 'Needs attention' : 'Healthy'}
            </span>
            <span className="unit-row__main">
              <span className="unit-row__title">{u.title}</span>
              <span className="unit-row__meta">{u.bedrooms} bd</span>
            </span>
            <span className="unit-row__occ">
              <span className="unit-row__occ-value">{occPct(u.occ30)} occ</span>
              <span className="unit-row__occ-label">{gapLabel(u.nbhdOccPp30)} &middot; 30d</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
