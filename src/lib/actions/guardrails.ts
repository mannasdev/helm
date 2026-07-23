// src/lib/actions/guardrails.ts
import type { ProposedAction } from '../rules/types'

export interface GuardrailContext {
  recPriceForDates: number
  floorPrice: number
  lastAutonomousChangeAt: string | null
  currentMinStay?: number
}

const WEEK_MS = 7 * 24 * 3600 * 1000

export function checkGuardrails(action: ProposedAction, ctx: GuardrailContext): { ok: boolean; reason: string } {
  // delete_custom_rate is always allowed per the safety contract — must short-circuit
  // before the frequency check, which otherwise applies to custom_rate / preference_setting.
  if (action.kind === 'delete_custom_rate') return { ok: true, reason: 'stale-rate cleanup is always safe' }

  if (ctx.lastAutonomousChangeAt && Date.now() - Date.parse(ctx.lastAutonomousChangeAt) < WEEK_MS)
    return { ok: false, reason: 'frequency cap: one autonomous change per listing per 7 days' }

  if (action.kind === 'custom_rate') {
    const price = action.params.price
    if (typeof price !== 'number' || !Number.isFinite(price))
      return { ok: false, reason: 'custom_rate price must be a finite number' }
    if (Math.abs(price - ctx.recPriceForDates) / ctx.recPriceForDates > 0.10)
      return { ok: false, reason: `rate delta exceeds ±10% of recommendation ($${ctx.recPriceForDates})` }
    if (price < ctx.floorPrice)
      return { ok: false, reason: `rate $${price} below listing floor $${ctx.floorPrice}` }
    return { ok: true, reason: 'within rate guardrails' }
  }
  if (action.kind === 'preference_setting') {
    if (action.params.key !== 'base_min_night_stay')
      return { ok: false, reason: 'only min-stay preference changes are autonomous — escalate the rest' }
    const target = action.params.value as number
    if (ctx.currentMinStay === undefined || ctx.currentMinStay - target !== 1)
      return { ok: false, reason: 'min-stay may only decrease by exactly 1 night' }
    return { ok: true, reason: 'min-stay relaxation within guardrails' }
  }
  return { ok: false, reason: `unknown action kind` }
}
