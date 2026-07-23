// src/lib/judgment/narrate.ts
import type { LlmClient } from './llm'

export function narrateNight(
  listingTitle: string,
  rec: { stayDate: string; price: number; attrs: Record<string, number> },
  nbhd: { median: number; low: number; high: number } | null,
  llm: LlmClient,
): Promise<string> {
  return llm.complete(
    'You explain one night\'s price recommendation to a rental host in exactly 2 plain-English sentences. Name the biggest positive and negative factors with their dollar amounts, and position vs the neighborhood if provided. No preamble.',
    JSON.stringify({ listingTitle, rec, neighborhood: nbhd }),
  )
}

export function generateOwnerLetter(
  input: { listingTitle: string; period: string; avgPosted: number; avgMedian: number; occPp: number | null; actions: { executed_at: string; kind: string; params: unknown }[] },
  llm: LlmClient,
): Promise<string> {
  return llm.complete(
    `You write a monthly letter from a property manager to the homeowner about their rental. Warm, factual, confident. Structure: greeting, pricing summary vs neighborhood (use the numbers), every action taken with its reason, closing on what we're watching next. Output clean HTML fragments (<h2>, <p>, <ul>) only — no <html>/<head>/<body>.`,
    JSON.stringify(input),
  )
}
