// src/lib/wheelhouse/client.ts
import type {
  WhListing,
  WhRecsResponse,
  WhCalDay,
  WhNbhdDay,
  WhCustomRate,
  WhMinMaxDay,
  WhMinStayDay,
  WhNotification,
} from './types'

const BASE = 'https://api.usewheelhouse.com/ss_api/v1'
const CHANNEL = 'hypothetical'

// The RM API is inconsistent about response envelopes (and the MCP normalizes them
// differently than raw HTTP): some list endpoints return a bare JSON array, others
// wrap the array in `{ data: [...] }` or `{ result: [...] }`. Tolerate all three so a
// single client works regardless of which shape a given endpoint/deployment returns.
function toArray<T>(r: unknown): T[] {
  if (Array.isArray(r)) return r as T[]
  if (r && typeof r === 'object') {
    const o = r as Record<string, unknown>
    if (Array.isArray(o.data)) return o.data as T[]
    if (Array.isArray(o.result)) return o.result as T[]
  }
  return []
}

export class WheelhouseClient {
  private stamps: number[] = []
  constructor(
    private apiKey: string,
    private fetchImpl: typeof fetch = fetch,
    private opts: { backoffMs?: number; maxPerMin?: number } = {},
  ) {}

  private async throttle() {
    const cap = this.opts.maxPerMin ?? 50
    const now = Date.now()
    this.stamps = this.stamps.filter((t) => now - t < 60_000)
    if (this.stamps.length >= cap) {
      await new Promise((r) => setTimeout(r, 60_000 - (now - this.stamps[0]) + 50))
    }
    this.stamps.push(Date.now())
  }

  private async req<T>(
    method: string,
    path: string,
    body?: unknown,
    opts: { attempt?: number; tolerate404?: boolean } = {},
  ): Promise<T> {
    const attempt = opts.attempt ?? 0
    await this.throttle()
    const res = await this.fetchImpl(`${BASE}${path}`, {
      method,
      headers: { 'X-Integration-Api-Key': this.apiKey, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (res.status === 429 && attempt < 2) {
      await new Promise((r) => setTimeout(r, (this.opts.backoffMs ?? 2000) * (attempt + 1)))
      return this.req(method, path, body, { ...opts, attempt: attempt + 1 })
    }
    // Market/comp endpoints can 404 for keys/listings without market-data access —
    // treat that as "no data" rather than aborting the whole sync.
    if (res.status === 404 && opts.tolerate404) return null as T
    if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${await res.text()}`)
    // Some endpoints (e.g. an empty calendar) return an empty body; treat as null.
    const text = await res.text()
    return (text ? JSON.parse(text) : null) as T
  }

  private lp(id: string, tail: string, extra = '') {
    return `/listings/${id}/${tail}?channel=${CHANNEL}${extra}`
  }

  // today .. +18 months, so date-ranged calendars return their full horizon rather
  // than just today (the RM API returns a single day when no range is supplied).
  private range() {
    const start = new Date()
    const end = new Date()
    end.setDate(end.getDate() + 540)
    return `&start_date=${start.toISOString().slice(0, 10)}&end_date=${end.toISOString().slice(0, 10)}`
  }

  getListings() {
    return this.req<unknown>('GET', '/listings?per_page=100').then((r) => toArray<WhListing>(r))
  }
  getRecommendations(id: string) {
    return this.req<WhRecsResponse>('GET', this.lp(id, 'price_recommendations', '&attribution=true'))
  }
  getPriceCalendar(id: string) {
    return this.req<unknown>('GET', this.lp(id, 'price_calendar', this.range())).then((r) => toArray<WhCalDay>(r))
  }
  getKpis(id: string) {
    return this.req<Record<string, unknown>>('GET', this.lp(id, 'kpis'))
  }
  // Actual bookings. The KPI rollup can read $0 revenue / 0% occupancy when reservations
  // carry no price (sandbox), so this is the authoritative source for booking COUNTS.
  getReservations(id: string) {
    return this.req<unknown>('GET', this.lp(id, 'reservations')).then((r) =>
      toArray<{ start_date: string; end_date: string; status: string; total_price: number }>(r),
    )
  }
  getNeighborhoodPricing(id: string) {
    return this.req<unknown>('GET', this.lp(id, 'neighborhood_pricing', this.range()), undefined, {
      tolerate404: true,
    }).then((r) => toArray<WhNbhdDay>(r))
  }
  getPreferencesBatch() {
    return this.req<Record<string, unknown>>('GET', '/preferences')
  }
  getCustomRates(id: string) {
    return this.req<unknown>('GET', this.lp(id, 'custom_rates')).then((r) => toArray<WhCustomRate>(r))
  }
  getMinStayCalendar(id: string) {
    return this.req<unknown>('GET', this.lp(id, 'minimum_stay_calendar', this.range()), undefined, {
      tolerate404: true,
    }).then((r) => toArray<WhMinStayDay>(r))
  }
  getMinMaxPrices(id: string) {
    return this.req<unknown>('GET', this.lp(id, 'min_max_prices', this.range()), undefined, {
      tolerate404: true,
    }).then((r) => toArray<WhMinMaxDay>(r))
  }
  getNotifications() {
    return this.req<unknown>('GET', '/notifications').then((r) => toArray<WhNotification>(r))
  }
  // Callers pass a single flat nightly price; the RM API's custom_rates PUT actually
  // wants rate_type + currency + per-weekday values. Expand a flat price into a
  // `fixed` rate across every day of the week.
  putCustomRate(id: string, rate: { start_date: string; end_date: string; price: number; currency?: string }) {
    const p = Math.max(1, Math.round(rate.price))
    const body = {
      start_date: rate.start_date,
      end_date: rate.end_date,
      rate_type: 'fixed',
      currency: rate.currency ?? 'USD',
      monday: p, tuesday: p, wednesday: p, thursday: p, friday: p, saturday: p, sunday: p,
    }
    return this.req('PUT', this.lp(id, 'custom_rates'), body)
  }
  deleteCustomRate(id: string, range: { start_date: string; end_date: string }) {
    return this.req('DELETE', this.lp(id, 'custom_rates', `&start_date=${range.start_date}&end_date=${range.end_date}`))
  }
  putPreferenceSetting(id: string, key: string, value: unknown) {
    return this.req('PUT', `/preferences/${id}/setting?channel=${CHANNEL}`, { key, value })
  }
  postNote(id: string, description: string) {
    return this.req('POST', this.lp(id, 'notes'), { description })
  }
}
