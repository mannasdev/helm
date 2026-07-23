// tests/client.test.ts
import { describe, it, expect, vi } from 'vitest'
import { WheelhouseClient } from '../src/lib/wheelhouse/client'

const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

describe('WheelhouseClient', () => {
  it('sends auth header and channel param', async () => {
    const fetchMock = vi.fn().mockImplementation(() => ok({ result: [] }))
    const c = new WheelhouseClient('KEY', fetchMock)
    await c.getCustomRates('64420339')
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/listings/64420339/custom_rates?channel=hypothetical')
    expect(init.headers['X-Integration-Api-Key']).toBe('KEY')
  })
  it('retries once on 429', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('{}', { status: 429 }))
      .mockImplementation(() => ok({ result: [] }))
    const c = new WheelhouseClient('KEY', fetchMock, { backoffMs: 1 })
    await c.getListings()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
  it('parses getMinMaxPrices from the data envelope', async () => {
    const fetchMock = vi.fn().mockImplementation(() => ok({ data: [] }))
    const c = new WheelhouseClient('KEY', fetchMock)
    const result = await c.getMinMaxPrices('64420339')
    expect(result).toEqual([])
    const [url] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/listings/64420339/min_max_prices?channel=hypothetical')
  })
})
