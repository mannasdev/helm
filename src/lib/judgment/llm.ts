// src/lib/judgment/llm.ts
import Anthropic from '@anthropic-ai/sdk'

export interface LlmClient { complete(system: string, user: string): Promise<string> }

export class AnthropicLlm implements LlmClient {
  private client = new Anthropic() // reads ANTHROPIC_API_KEY
  async complete(system: string, user: string): Promise<string> {
    const msg = await this.client.messages.create({
      model: 'claude-sonnet-5', max_tokens: 2048, system,
      thinking: { type: 'disabled' },
      messages: [{ role: 'user', content: user }],
    })
    return msg.content.filter(b => b.type === 'text').map(b => (b as { text: string }).text).join('')
  }
}

export class FakeLlm implements LlmClient {
  constructor(private canned: string) {}
  complete(): Promise<string> { return Promise.resolve(this.canned) }
}
