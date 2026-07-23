'use client'
import { useState } from 'react'

/**
 * Monospace audit-note block. `noteText` is expected to always start with
 * `[warden] <date>` — that contract is enforced server-side by
 * formatAuditNote() in src/lib/actions/execute.ts. This component just
 * renders whatever it's given; it does not fabricate or reformat note text.
 */
export function AuditNote({ noteText, className }: { noteText: string; className?: string }) {
  const [copied, setCopied] = useState(false)
  const [firstLine, ...rest] = noteText.split('\n')
  const body = rest.join('\n')

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(noteText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard API unavailable (e.g. insecure context) — fail silently
    }
  }

  return (
    <div className={`audit-note${className ? ` ${className}` : ''}`}>
      <div className="audit-note__header">
        <span className="audit-note__id">{firstLine}</span>
        <button type="button" className="audit-note__copy" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      {body && <pre className="audit-note__body">{body}</pre>}
    </div>
  )
}
