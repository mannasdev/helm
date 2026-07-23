// tests/guardrails.test.ts
import { describe, it, expect } from 'vitest'
import { checkGuardrails } from '../src/lib/actions/guardrails'
import type { ProposedAction } from '../src/lib/rules/types'

const rateAction = (price: number): ProposedAction =>
  ({ kind: 'custom_rate', listingId: 'L1', params: { start_date: '2026-08-01', end_date: '2026-08-15', price } })
const ctx = { recPriceForDates: 400, floorPrice: 100, lastAutonomousChangeAt: null }

describe('guardrails', () => {
  it('accepts a rate within ±10% of rec', () => expect(checkGuardrails(rateAction(380), ctx).ok).toBe(true))
  it('rejects a rate >10% below rec', () => expect(checkGuardrails(rateAction(300), ctx).ok).toBe(false))
  it('rejects below floor even within 10%', () =>
    expect(checkGuardrails(rateAction(380), { ...ctx, floorPrice: 390 }).ok).toBe(false))
  it('rejects if a change ran in the last 7 days', () =>
    expect(checkGuardrails(rateAction(380), { ...ctx, lastAutonomousChangeAt: '2026-07-20T00:00:00Z' }).ok).toBe(false))
  it('allows min-stay decrease of exactly 1', () =>
    expect(checkGuardrails({ kind: 'preference_setting', listingId: 'L1', params: { key: 'base_min_night_stay', value: 2 } }, { ...ctx, currentMinStay: 3 }).ok).toBe(true))
  it('rejects min-stay decrease of 2', () =>
    expect(checkGuardrails({ kind: 'preference_setting', listingId: 'L1', params: { key: 'base_min_night_stay', value: 1 } }, { ...ctx, currentMinStay: 3 }).ok).toBe(false))
  it('rejects custom_rate with NaN price', () =>
    expect(checkGuardrails(rateAction(NaN), ctx).ok).toBe(false))
  it('rejects custom_rate with price field omitted', () =>
    expect(checkGuardrails({ kind: 'custom_rate', listingId: 'L1', params: { start_date: '2026-08-01', end_date: '2026-08-15' } }, ctx).ok).toBe(false))
  it('allows delete_custom_rate even with a recent autonomous change', () =>
    expect(checkGuardrails({ kind: 'delete_custom_rate', listingId: 'L1', params: {} }, { ...ctx, lastAutonomousChangeAt: '2026-07-20T00:00:00Z' }).ok).toBe(true))
  it('rejects an unknown action kind', () =>
    expect(checkGuardrails({ kind: 'garbage_kind' as unknown as ProposedAction['kind'], listingId: 'L1', params: {} }, ctx).ok).toBe(false))
})
