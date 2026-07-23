'use client'

export type Campaign = {
  listingId: string
  objective: string
  channel: string
  suggestedBudget: number
  audience: string
  creative: string
  projectedBookings: number
}

/**
 * One Beacon campaign draft. Recommend-and-draft only — Launch is always
 * disabled (Helm never spends real ad money), per the design spec's
 * "what's real vs. shown" fence.
 */
export function CampaignCard({ c, unitTitle }: { c: Campaign; unitTitle?: string }) {
  return (
    <article className="campaign-card">
      <div className="campaign-card__header">
        <span className="campaign-card__channel">{c.channel}</span>
        <span className="campaign-card__unit">{unitTitle ?? c.listingId}</span>
      </div>

      <h3 className="campaign-card__objective">{c.objective}</h3>
      <p className="campaign-card__creative">{c.creative}</p>

      <div className="campaign-card__stats">
        <div className="campaign-card__stat">
          <span className="campaign-card__stat-value">${c.suggestedBudget.toLocaleString()}</span>
          <span className="campaign-card__stat-label">Suggested budget</span>
        </div>
        <div className="campaign-card__stat">
          <span className="campaign-card__stat-value">{c.projectedBookings}</span>
          <span className="campaign-card__stat-label">Projected bookings</span>
        </div>
      </div>

      <p className="campaign-card__audience">
        <span className="campaign-card__audience-label">Audience</span> {c.audience}
      </p>

      <button
        type="button"
        className="btn btn--secondary campaign-card__launch"
        disabled
        title="Connect an ad account to launch"
      >
        Launch
      </button>
    </article>
  )
}
