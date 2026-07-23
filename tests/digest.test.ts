// tests/digest.test.ts
import { describe, it, expect, vi } from 'vitest'
import { postToDiscord } from '../src/lib/agents/digest'
describe('digest', () => {
  it('posts content to the webhook', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }))
    const r = await postToDiscord('https://discord.test/hook', 'hello', fetchMock)
    expect(r.ok).toBe(true)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('discord')
    expect(JSON.parse(init.body).content).toBe('hello')
  })
})
