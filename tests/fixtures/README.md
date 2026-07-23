# Real API fixtures (captured 2026-07-22 via authenticated Wheelhouse MCP)

These are **real** responses from the Wheelhouse RM API sandbox (listing `64420339`,
channel `hypothetical`, 37 SAMPLE listings). Use them as test fixtures and as the
source of truth for response envelopes. **They correct several assumptions in the plan.**

## Response envelopes (authoritative — client.ts must match these exactly)

| Endpoint | Method result | Envelope | Notes |
|---|---|---|---|
| `/listings` | `listings.json` | `{ result: [...] }` | 37 items; each has `id`, `market_id`, `num_bedrooms`, `num_bathrooms`, `listing_preferences.num_max_guests`, `title` |
| `/price_recommendations?attribution=true` | `price_recommendations.json` | `{ data: [...], base_price, base_price_recommended, ... }` | 545 days; each day has `stay_date`, `price`, `attr_*` factors |
| `/price_calendar` | `price_calendar.json` | `{ result: [...] }` | flat `price: 100` everywhere; `is_available`, `is_booked` |
| `/kpis` | `kpis.json` | flat object (no envelope) | `occupancy['0_30']=0`, `occupancy_neighborhood['0_30']≈0.25`, `occupancy_neighborhood_pp['0_30']≈-25` |
| `/neighborhood_pricing` | `neighborhood_pricing.json` | `{ data: [...], currency }` | 636 days; `median_price`, `low_price`, `high_price`, `listings_count` |
| `/preferences/{id}` | `preferences.json` | flat object (no envelope) | `base_price: null`, `min_min_price: 0`, `base_price_adjustment: 1` |
| `/min_max_prices` | `min_max_prices.json` | **`{ data: [] }` — EMPTY** | ⚠️ NOT `{result}`. Sandbox has no min/max calendar. |
| `/minimum_stay_calendar` | `min_stay_calendar.json` | `{ result: [...] }` | ⚠️ every `min_stay` is `null` in the sandbox |
| `/custom_rates` | `custom_rates.json` | `{ result: [] }` | empty in sandbox |
| `/notifications` | `notifications.json` | `{ result: [...] }` | Wheelhouse's own alerts; `title`, `body_text`, `review_url` |
| `/flags` | `flags.json` | `{ result: [] }` | empty in sandbox |
| `POST/GET/DELETE /notes` | `notes.json` | `{ result: [...] }` | ⚠️ POST body field is **`description`**, NOT `content`. Returns integer `id`. DELETE needs `note_id`. |

## Write access: CONFIRMED read-WRITE (2026-07-22)
Verified end-to-end against the real API: POST note → GET (present) → DELETE (gone). Note id 393501.
The action layer can write live. The app still defaults to dry-run; LIVE is an explicit toggle.

## Corrections to the implementation plan (apply these)

1. **`getMinMaxPrices` envelope is `data`, not `result`, and it is empty.** The guardrail
   floor price must therefore fall back to `preferences.min_min_price` (which is `0` here),
   not `min_max_prices`. With floor `0`, the "never below floor" guardrail never blocks in
   the sandbox — that is correct and safe.
2. **`min_stay` is all `null`.** `settings_drift` (min-stay based) and the `min_stay_blocking`
   pacing diagnosis will not fire in the sandbox. Rules must treat `null` as "no rule" and not crash.
3. **Twin divergence: compare average forward RECOMMENDATION price, not posted price.**
   All listings post flat `$100`, so posted-price twins never diverge. The engine's
   *recommendation* divergence for identical units is the real signal — and it directly
   matches the Capterra complaint "identical units priced differently." Use `recommendations`.
4. **`postNote` sends `{ description }`, not `{ content }`.** The client method and the
   action executor's audit-note write must use `description`. Notes list is `{ result: [...] }`;
   note `id` is an integer; delete requires `note_id`.
5. **Strong signals that WILL fire on all 37 listings:** `recommendation_gap` (posted $100 vs
   rec $351–$523) and `comp_outlier` (posted $100 far below neighborhood p25 $300–$1000+) and
   `pacing_gap` (own occupancy 0 vs neighborhood ~25–42%). The demo rests on these three.
