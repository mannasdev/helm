'use client'
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { TooltipContentProps } from 'recharts'

// Fixed chart colors — mirror the design tokens in globals.css exactly
// (base=slate, positive=--hold green, negative=--fight red, final=--accent rose).
// Hardcoded rather than `var(--x)` so the SVG fill/stroke never depends on
// custom-property resolution inside chart internals.
const COLOR = { base: '#64748B', positive: '#2C7A4B', negative: '#C0392B', final: '#D6336C' } as const

type Kind = 'base' | 'positive' | 'negative' | 'final'

type Step = {
  key: string
  label: string
  /** invisible stacked spacer beneath the visible delta bar */
  spacer: number
  /** visible bar height */
  delta: number
  /** signed dollar amount this step represents, for the tooltip + label */
  amount: number
  deltaLabel: string
  color: string
  kind: Kind
}

/** `attr_local_demand` -> "local demand" */
function factorLabel(key: string): string {
  return key.replace(/^attr_/, '').replace(/_/g, ' ')
}

function fmtDelta(amount: number, kind: Kind): string {
  if (kind === 'positive') return `+$${amount}`
  if (kind === 'negative') return `−$${Math.abs(amount)}`
  return `$${amount}`
}

/** Multi-word factor names ("local demand") wrap onto a second line instead of
 * overlapping the neighboring tick on narrow viewports. */
function AxisTick({ x, y, payload }: { x?: number; y?: number; payload?: { value?: string } }) {
  const words = String(payload?.value ?? '').split(' ')
  return (
    <g transform={`translate(${x ?? 0},${y ?? 0})`}>
      <text textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--ink-2)">
        {words.map((w, i) => (
          <tspan key={i} x={0} dy={i === 0 ? 14 : 13}>
            {w}
          </tspan>
        ))}
      </text>
    </g>
  )
}

function WaterfallTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null
  const step = payload[0]?.payload as Step | undefined
  if (!step) return null
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__row chart-tooltip__row--strong">
        <span>{step.label}</span>
        <strong style={{ color: step.color }}>{step.deltaLabel}</strong>
      </div>
    </div>
  )
}

export function Waterfall({
  basePrice,
  attrs,
  finalPrice,
}: {
  basePrice: number
  attrs: Record<string, number>
  finalPrice: number
}) {
  const steps: Step[] = []
  let running = basePrice

  steps.push({
    key: 'base', label: 'Base rate', spacer: 0, delta: basePrice, amount: basePrice,
    deltaLabel: fmtDelta(basePrice, 'base'), color: COLOR.base, kind: 'base',
  })

  for (const [key, value] of Object.entries(attrs)) {
    if (!value) continue
    const kind: Kind = value >= 0 ? 'positive' : 'negative'
    const spacer = value >= 0 ? running : running + value
    steps.push({
      key, label: factorLabel(key), spacer, delta: Math.abs(value), amount: value,
      deltaLabel: fmtDelta(value, kind), color: kind === 'positive' ? COLOR.positive : COLOR.negative, kind,
    })
    running += value
  }

  steps.push({
    key: 'final', label: 'Final price', spacer: 0, delta: finalPrice, amount: finalPrice,
    deltaLabel: fmtDelta(finalPrice, 'final'), color: COLOR.final, kind: 'final',
  })

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={steps} margin={{ top: 28, right: 12, left: 0, bottom: 4 }}>
        <XAxis
          dataKey="label"
          stroke="var(--ink-2)"
          tickLine={false}
          axisLine={{ stroke: 'var(--border)' }}
          interval={0}
          tick={<AxisTick />}
        />
        <YAxis
          fontSize={11}
          stroke="var(--ink-3)"
          tickLine={false}
          axisLine={false}
          tickFormatter={(v: number) => `$${v}`}
          width={48}
        />
        <Tooltip content={WaterfallTooltip} cursor={{ fill: 'var(--bg)' }} />
        <Bar dataKey="spacer" stackId="waterfall" fill="transparent" isAnimationActive={false} />
        <Bar dataKey="delta" stackId="waterfall" radius={[3, 3, 0, 0]} isAnimationActive={false}>
          {steps.map(s => (
            <Cell key={s.key} fill={s.color} />
          ))}
          <LabelList dataKey="deltaLabel" position="top" fill="var(--ink)" fontSize={13} fontWeight={700} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
