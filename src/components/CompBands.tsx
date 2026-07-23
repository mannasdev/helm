'use client'
import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TooltipContentProps } from 'recharts'

export type CompBandRow = { stayDate: string; posted: number; low: number; median: number; high: number }

function localDate(stayDate: string): Date {
  const [y, m, d] = stayDate.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function fmtDate(stayDate: string): string {
  return localDate(stayDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function CompTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload as CompBandRow | undefined
  if (!row) return null
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__date">{fmtDate(row.stayDate)}</div>
      <div className="chart-tooltip__row">
        <span><span className="chart-tooltip__swatch" style={{ background: '#E39AB6' }} />Top of band (p75)</span>
        <strong>${row.high}</strong>
      </div>
      <div className="chart-tooltip__row">
        <span><span className="chart-tooltip__swatch" style={{ background: '#D6336C' }} />Neighborhood median</span>
        <strong>${row.median}</strong>
      </div>
      <div className="chart-tooltip__row">
        <span><span className="chart-tooltip__swatch" style={{ background: '#E39AB6' }} />Bottom of band (p25)</span>
        <strong>${row.low}</strong>
      </div>
      <div className="chart-tooltip__row chart-tooltip__row--you">
        <span><span className="chart-tooltip__swatch" style={{ background: '#C0392B' }} />Your posted price</span>
        <strong>${row.posted}</strong>
      </div>
    </div>
  )
}

/**
 * Shaded p25-p75 neighborhood band (built as two stacked, invisible-base +
 * visible-height Areas, same floating-bar trick as Waterfall — more reliable
 * across recharts versions than passing a [low, high] tuple as a dataKey),
 * a firm blue median line, and the host's actual posted price in --fight red,
 * drawn thicker so it reads as the protagonist of the chart.
 */
export function CompBands({ rows }: { rows: CompBandRow[] }) {
  const data = rows.map(r => ({ ...r, bandHeight: Math.max(0, r.high - r.low) }))

  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
        <XAxis
          dataKey="stayDate"
          tickFormatter={fmtDate}
          fontSize={11}
          stroke="var(--ink-3)"
          tickLine={false}
          axisLine={{ stroke: 'var(--border)' }}
          minTickGap={48}
        />
        <YAxis
          fontSize={11}
          stroke="var(--ink-3)"
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: number) => `$${v}`}
          width={48}
        />
        <Tooltip content={CompTooltip} />
        <Area dataKey="low" stackId="band" stroke="none" fill="transparent" isAnimationActive={false} />
        <Area
          dataKey="bandHeight"
          stackId="band"
          stroke="none"
          fill="#D6336C"
          fillOpacity={0.11}
          isAnimationActive={false}
          name="Neighborhood p25–p75"
        />
        <Line dataKey="median" stroke="#D6336C" strokeWidth={2} dot={false} isAnimationActive={false} name="Neighborhood median" />
        <Line dataKey="posted" stroke="#C0392B" strokeWidth={3.5} dot={false} isAnimationActive={false} name="Your posted price" />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
