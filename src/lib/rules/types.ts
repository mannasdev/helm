// src/lib/rules/types.ts
export interface ListingData {
  listing: { id: string; title: string; marketId: number; bedrooms: number; bathrooms: number; maxGuests: number }
  recommendations: { stayDate: string; price: number; attrs: Record<string, number> }[]
  basePrice: number
  calendar: { stayDate: string; price: number; isAvailable: boolean; isBooked: boolean }[]
  kpis: Record<string, Record<string, number | null>>
  neighborhood: { stayDate: string; median: number; low: number; high: number; clusterSize: number }[]
  customRates: { startDate: string; endDate: string; price: number }[]
  minStay: { stayDate: string; minStay: number | null }[]
  minMax: { stayDate: string; minPrice: number; maxPrice: number }[]
  reservations?: { startDate: string; endDate: string; status: string; totalPrice: number }[]
  preferences: Record<string, unknown>
}

export type FindingType = 'recommendation_gap' | 'comp_outlier' | 'stale_custom_rate' | 'twin_divergence' | 'settings_drift' | 'pacing_gap'

export interface Finding {
  id: string // `${type}:${listingId}` deterministic
  type: FindingType
  listingId: string
  summary: string
  dollarsAtStake: number
  evidence: Record<string, unknown>
}

export interface ProposedAction {
  kind: 'custom_rate' | 'delete_custom_rate' | 'preference_setting'
  listingId: string
  params: Record<string, unknown> // custom_rate: {start_date,end_date,price}; preference_setting: {key,value}
}

export interface Verdict {
  findingId: string
  verdict: 'fight' | 'hold' | 'escalate'
  reasoning: string
  proposedAction?: ProposedAction
}
