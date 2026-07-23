# Helm

**The AI operator at the helm of your short-term-rental portfolio — powered by Wheelhouse.**

Helm is the control room a property manager opens to let a team of AI agents run day-to-day revenue management. You set the guardrails; the agents patrol pricing, chase soft demand, watch for trouble, and brief you every morning — every decision grounded in Wheelhouse's real market data, and every fix applied *back* to Wheelhouse on your approval.

It's the web counterpart to **Horizon** (the owner-relationship mobile app): Horizon wins and keeps the owners, Helm runs their units.

---

## The agents

| Agent | Role |
|-------|------|
| **Warden** — pricing audit | Patrols every unit, finds where the price is off versus the neighborhood, explains *why*, and (on your approval) sets a custom rate + writes an audit note to your real Wheelhouse listing. |
| **Beacon** — demand | Picks up the units Warden flags as *"price is right, demand is soft"* and drafts marketing campaigns to fill the soft nights. |
| **Watchers** | Threshold alerts on any metric (occupancy, pace) over a chosen window. |
| **Digest** | Composes a morning brief of the portfolio and posts it (Discord webhook). |
| **Chat COO** | Ask your portfolio anything in plain English — grounded in your synced data, narrated by Claude. |

Warden → Beacon is a relay: a "hold" finding (right price, soft demand) is handed to Beacon; Beacon shows which of Warden's units it's sourcing from. Nothing goes live silently — findings run in **dry-run** by default and only touch Wheelhouse when you flip to live and approve.

---

## Where + how it uses Wheelhouse

Wheelhouse is the **data spine** — every number and every decision traces back to it.

1. **Sync** (`/api/sync`) pulls your **listings, KPIs, price recommendations (with attribution), and neighborhood pricing/occupancy** from the Wheelhouse RM API into a local SQLite cache, so the cockpit is fast and every agent reads the same real data.
2. **Warden's patrol** (`/api/patrol`) reads the recommendations + neighborhood comp bands to find mispriced units, scores the dollars at stake, and has Claude judge each finding (escalate / hold / no-change).
3. **Approve & apply** (`/api/approve`) writes back to Wheelhouse — a **real, guarded live change**: a custom rate on the listing plus an audit note. Guardrails still apply.
4. **Chat, digest, and narration** turn the synced Wheelhouse data into plain-English answers and briefs via Claude.

| Wheelhouse data | Powers |
|-----------------|--------|
| Listings + KPIs | the unit list, occupancy/ADR, the portfolio pulse |
| Price recommendations (`attribution=true`) | Warden's findings and the "why" behind each price |
| Neighborhood pricing / occupancy | the comp bands and vs-market comparison |
| Custom rates + notes (write) | Approve & apply — the fix that lands on your real listing |

---

## Tech

- **Next.js 16** (App Router, server routes)
- **SQLite** (`better-sqlite3`) — local portfolio cache
- **Anthropic Claude** — agent judgement, chat, narration
- **Wheelhouse RM API** — the market-data + write spine

## Run it

```bash
# .env.local
#   WHEELHOUSE_API_KEY=...
#   ANTHROPIC_API_KEY=...

npm install
npm run dev          # http://localhost:3000
```

Then: **Sync** your portfolio from the sidebar → run **Warden's** patrol → approve a fix (or stay in dry-run) → **Ask Helm** anything about your units.

```bash
npm run build        # production build
npx vitest run       # the agent/pricing logic tests
```
