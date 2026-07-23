'use client'
import { useState, type FormEvent } from 'react'

type Template = 'watcher' | 'digest'

/**
 * Template picker for the two create-agent templates: Watcher (a metric
 * threshold that emits alerts) and Digest (a Discord webhook that posts a
 * composed morning brief). POSTs to /api/agents/create, then lets the
 * caller refresh the agent list.
 */
export function CreateAgentModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [template, setTemplate] = useState<Template>('watcher')
  const [name, setName] = useState('')
  const [metric, setMetric] = useState('occupancy')
  const [win, setWin] = useState('0_30')
  const [below, setBelow] = useState('0.4')
  const [webhookUrl, setWebhookUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const defaultName = template === 'watcher' ? 'Watcher' : 'Digest'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    const config = template === 'watcher'
      ? { metric: metric.trim() || 'occupancy', window: win.trim() || '0_30', below: Number(below) || 0.4 }
      : { webhookUrl: webhookUrl.trim() }
    try {
      const res = await fetch('/api/agents/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template, name: name.trim() || defaultName, config }),
      })
      if (!res.ok) throw new Error('create failed')
      onCreated()
    } catch {
      setError('Could not create the agent — try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal__header">
          <h2 className="modal__title">Create agent</h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        <form className="modal__form" onSubmit={submit}>
          <div className="modal__template-picker">
            <button
              type="button"
              className={`modal__template${template === 'watcher' ? ' modal__template--active' : ''}`}
              onClick={() => setTemplate('watcher')}
            >
              Watcher
            </button>
            <button
              type="button"
              className={`modal__template${template === 'digest' ? ' modal__template--active' : ''}`}
              onClick={() => setTemplate('digest')}
            >
              Digest
            </button>
          </div>

          <label className="modal__field">
            <span className="modal__label">Name</span>
            <input className="modal__input" value={name} onChange={e => setName(e.target.value)} placeholder={defaultName} />
          </label>

          {template === 'watcher' && (
            <>
              <label className="modal__field">
                <span className="modal__label">Metric</span>
                <input className="modal__input" value={metric} onChange={e => setMetric(e.target.value)} placeholder="occupancy" />
              </label>
              <label className="modal__field">
                <span className="modal__label">Window</span>
                <input className="modal__input" value={win} onChange={e => setWin(e.target.value)} placeholder="0_30" />
              </label>
              <label className="modal__field">
                <span className="modal__label">Below</span>
                <input
                  className="modal__input"
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  value={below}
                  onChange={e => setBelow(e.target.value)}
                  placeholder="0.4"
                />
              </label>
            </>
          )}

          {template === 'digest' && (
            <label className="modal__field">
              <span className="modal__label">Discord webhook URL</span>
              <input
                className="modal__input"
                value={webhookUrl}
                onChange={e => setWebhookUrl(e.target.value)}
                placeholder="https://discord.com/api/webhooks/…"
              />
            </label>
          )}

          {error && <p className="modal__error">{error}</p>}

          <div className="modal__actions">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? 'Creating…' : 'Create agent'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
