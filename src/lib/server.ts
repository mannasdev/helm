import { WheelhouseClient } from './wheelhouse/client'
import { openDb, type DB } from './db/db'
import { AnthropicLlm } from './judgment/llm'

let _db: DB | null = null
export const db = () => (_db ??= openDb())
export const wheelhouse = () => new WheelhouseClient(process.env.WHEELHOUSE_API_KEY!)
export const llm = () => new AnthropicLlm()
export const today = () => new Date().toISOString().slice(0, 10)
