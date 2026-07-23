export type VerdictKind = 'fight' | 'hold' | 'escalate'

const VERDICT_META: Record<VerdictKind, { color: string; label: string }> = {
  fight: { color: 'var(--fight)', label: 'FIGHT' },
  hold: { color: 'var(--hold)', label: 'HOLD' },
  escalate: { color: 'var(--escalate)', label: 'ESCALATE' },
}

export function verdictLabel(v: VerdictKind): string {
  return VERDICT_META[v].label
}

/**
 * Fixed verdict colors — fight = red, hold = green, escalate = amber.
 * Never recolor: these map 1:1 to the design tokens in globals.css
 * (--fight/--hold/--escalate) and must stay consistent everywhere they render.
 *
 * variant="pill"   — solid filled badge, e.g. next to a listing title (Glass Box header).
 * variant="kicker" — dot + colored small-caps text inline, used in the finding feed
 *                    (e.g. "FIGHT · RECOMMENDATION GAP").
 */
export function VerdictBadge({
  verdict,
  variant = 'pill',
  detail,
}: {
  verdict: VerdictKind
  variant?: 'pill' | 'kicker'
  /** extra context appended after the verdict word in kicker mode, e.g. "RECOMMENDATION GAP" */
  detail?: string
}) {
  const meta = VERDICT_META[verdict]

  if (variant === 'kicker') {
    return (
      <span className="verdict-kicker" style={{ color: meta.color }}>
        <span className="verdict-kicker__dot" style={{ backgroundColor: meta.color }} />
        {meta.label}
        {detail ? ` · ${detail.toUpperCase()}` : ''}
      </span>
    )
  }

  return (
    <span className="verdict-pill" style={{ backgroundColor: meta.color }}>
      <span className="verdict-pill__dot" />
      {meta.label}
    </span>
  )
}
