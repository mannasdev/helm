// src/lib/wheelhouse/types.ts
export interface WhListing {
  id: string; channel: string; title: string; market_id: number
  num_bedrooms: number; num_bathrooms: number
  listing_preferences: Record<string, unknown> & { num_max_guests?: number }
}
export interface WhRec { stay_date: string; price: number; [attr: `attr_${string}`]: number }
export interface WhRecsResponse { data: WhRec[]; base_price: number; base_price_recommended: number }
export interface WhCalDay { stay_date: string; price: number; is_available: boolean; is_booked: boolean }
export interface WhNbhdDay { stay_date: string; median_price: number; low_price: number; high_price: number; listings_count: number }
export interface WhCustomRate { start_date: string; end_date: string; price: number }
export interface WhMinMaxDay { stay_date: string; min_price: number; max_price: number }
export interface WhMinStayDay { stay_date: string; min_stay: number | null }
export interface WhNotification {
  id: number; title: string; body_text: string; category: string | null
  reference_type: string; reference_id: number; expires_at: string; created_at: string
  review_url: string
}
