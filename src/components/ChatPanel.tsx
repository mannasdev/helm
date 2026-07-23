'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

type ChatRole = 'user' | 'assistant'
type ChatMessage = { role: ChatRole; content: string }

// Lightweight renderer: strip stray markdown headers/table pipes the model may
// still emit, and render **bold** as real bold. Line breaks are preserved via
// the bubble's white-space: pre-wrap. No markdown library needed.
function renderContent(text: string): ReactNode {
  const cleaned = text
    .replace(/^#{1,6}\s*/gm, '') // drop header hashes
    .replace(/^\s*\|.*\|\s*$/gm, '') // drop markdown table rows (won't fit a narrow panel)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return cleaned.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**')
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : <span key={i}>{part}</span>,
  )
}

const SUGGESTED_QUESTIONS = [
  'What should I focus on this week?',
  'How many bookings in July?',
  'Which units are underpriced?',
]

export function ChatPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [thinking, setThinking] = useState(false)
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages, thinking])

  const ask = useCallback(
    async (question: string) => {
      if (!question || thinking) return
      const history = messages
      setMessages(m => [...m, { role: 'user', content: question }])
      setInput('')
      setThinking(true)
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question, history }),
        })
        const data = await res.json()
        setMessages(m => [...m, { role: 'assistant', content: data?.text ?? 'No answer.' }])
      } catch {
        setMessages(m => [...m, { role: 'assistant', content: 'Could not reach the portfolio right now.' }])
      } finally {
        setThinking(false)
      }
    },
    [messages, thinking],
  )

  const send = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      const question = input.trim()
      if (!question) return
      ask(question)
    },
    [ask, input],
  )

  return (
    <aside className="chat-panel">
      <div className="chat-panel__header">
        <span className="chat-panel__title">
          <span className="chat-panel__spark" aria-hidden>✦</span> Ask Helm
        </span>
        <span className="chat-panel__sub">Grounded in your live portfolio</span>
      </div>
      <div className="chat-panel__messages" ref={listRef}>
        {messages.length === 0 && (
          <div className="chat-panel__suggested">
            <span className="chat-panel__suggested-cap">SUGGESTED</span>
            {SUGGESTED_QUESTIONS.map(q => (
              <button key={q} type="button" className="suggested-chip" onClick={() => ask(q)} disabled={thinking}>
                <span className="suggested-chip__icon" aria-hidden>&#8627;</span>
                {q}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-message chat-message--${m.role}`}>
            <div className="chat-message__bubble" style={{ whiteSpace: 'pre-wrap' }}>{renderContent(m.content)}</div>
          </div>
        ))}
        {thinking && (
          <div className="chat-panel__thinking">
            <span className="chat-panel__thinking-spinner" aria-hidden />
            Helm is thinking…
          </div>
        )}
      </div>
      <form className="chat-panel__form" onSubmit={send}>
        <textarea
          className="chat-panel__input"
          rows={1}
          placeholder="Ask about your portfolio…"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send(e)
            }
          }}
        />
        <button type="submit" className="btn btn--primary chat-panel__send" disabled={thinking || !input.trim()}>
          &uarr;
        </button>
      </form>
    </aside>
  )
}
