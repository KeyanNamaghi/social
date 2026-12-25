import "server-only"
import { createState, isDue, tick, type State } from "./engine"

/**
 * Where the one shared game lives.
 *
 * On a laptop it's kept in memory. On Vercel, several copies of the app run at once, so it goes in
 * Redis (Upstash). Every save checks nobody else saved first, and replays the change if they did.
 */
type Seen = Record<string, number> // player key -> when their phone last checked in
type Peek = { rev: string; seen: Seen }
type Saved = { rev: string; state: unknown }
type Backend = {
  /** Cheap check made by every poll: has anything changed, and who is around? */
  peek(key: string | null): Promise<Peek>
  load(): Promise<string | null>
  save(expected: string, next: string, data: string, joined: string | null): Promise<boolean>
}

const KEEP_SECONDS = 60 * 60 * 24
const ONLINE_MS = 8_000

function memoryBackend(): Backend {
  let rev = ""
  let data: string | null = null
  const seen: Seen = {}
  return {
    async peek(key) {
      if (key && key in seen) seen[key] = Date.now()
      return { rev, seen: { ...seen } }
    },
    async load() {
      return data
    },
    async save(expected, next, value, joined) {
      if (rev !== expected) return false
      rev = next
      data = value
      if (joined) seen[joined] = Date.now()
      return true
    },
  }
}

const PEEK = `
if ARGV[1] ~= '' and redis.call('HEXISTS', KEYS[2], ARGV[1]) == 1 then redis.call('HSET', KEYS[2], ARGV[1], ARGV[2]) end
return { redis.call('GET', KEYS[1]) or '', redis.call('HGETALL', KEYS[2]) }`

const SAVE = `
if (redis.call('GET', KEYS[1]) or '') ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ${KEEP_SECONDS})
redis.call('SET', KEYS[3], ARGV[3], 'EX', ${KEEP_SECONDS})
if ARGV[4] ~= '' then redis.call('HSET', KEYS[2], ARGV[4], ARGV[5]) end
redis.call('EXPIRE', KEYS[2], ${KEEP_SECONDS})
return 1`

function redisBackend(url: string, token: string): Backend {
  const KEYS = ["party:rev", "party:seen", "party:data"]
  const run = async (...command: (string | number)[]) => {
    const res = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      body: JSON.stringify(command),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    })
    const body = await res.json()
    if (!res.ok || body.error) throw new Error(`Redis: ${body.error ?? res.status}`)
    return body.result
  }
  return {
    async peek(key) {
      const [rev, flat] = (await run("EVAL", PEEK, 3, ...KEYS, key ?? "", Date.now())) as [string, string[]]
      const seen: Seen = {}
      for (let i = 0; i < flat.length; i += 2) seen[flat[i]] = Number(flat[i + 1])
      return { rev: String(rev), seen }
    },
    load: () => run("GET", KEYS[2]) as Promise<string | null>,
    async save(expected, next, data, joined) {
      return (await run("EVAL", SAVE, 3, ...KEYS, expected, next, data, joined ?? "", Date.now())) === 1
    },
  }
}

function chooseBackend(): Backend {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
  if (url && token) return redisBackend(url, token)
  if (process.env.VERCEL) throw new Error("No Redis database is connected to this Vercel project")
  return memoryBackend()
}

// globalThis keeps these alive across route bundles and dev reloads.
const holder = globalThis as unknown as { party?: { backend: Backend; cached: { rev: string; json: string } | null } }
const party = () => (holder.party ??= { backend: chooseBackend(), cached: null })

// The engine uses Maps and Sets, which JSON can't hold by itself.
const pack = (_: string, value: unknown) =>
  value instanceof Map ? { $map: [...value] } : value instanceof Set ? { $set: [...value] } : value
const unpack = (_: string, value: unknown) => {
  if (value && typeof value === "object") {
    if ("$map" in value) return new Map(value.$map as [unknown, unknown][])
    if ("$set" in value) return new Set(value.$set as unknown[])
  }
  return value
}

/** Loads the game, skipping the download when this copy of the app already has the latest. */
async function load(rev: string): Promise<{ rev: string; state: State }> {
  const p = party()
  if (rev === "") return { rev, state: createState() }
  if (p.cached?.rev !== rev) {
    const json = await p.backend.load()
    if (!json) return { rev, state: createState() }
    // Someone may have saved since we peeked, so trust the revision stored with the data.
    p.cached = { rev: (JSON.parse(json) as Saved).rev, json }
  }
  const saved = JSON.parse(p.cached.json, unpack) as Saved
  return { rev: saved.rev, state: saved.state as State }
}

const onlineKeys = (seen: Seen) => new Set(Object.keys(seen).filter((k) => Date.now() - seen[k] < ONLINE_MS))

/** Applies a change to the game. `change` can run more than once if other people save at the same moment. */
export async function update<T>(
  key: string | null,
  change: (state: State, online: Set<string>) => T,
  joinedKey: (result: T) => string | null = () => null,
) {
  const { backend } = party()
  for (let attempt = 0; attempt < 30; attempt++) {
    const { rev: latest, seen } = await backend.peek(key)
    const { rev, state } = await load(latest)
    const before = state.v
    const online = onlineKeys(seen)
    tick(state)
    const result = change(state, online)
    if (state.v === before) return { state, online, result }
    const next = crypto.randomUUID()
    const json = JSON.stringify({ rev: next, state }, pack)
    const joined = joinedKey(result)
    if (await backend.save(rev, next, json, joined)) {
      party().cached = { rev: next, json }
      if (joined) online.add(joined)
      return { state, online, result }
    }
    await new Promise((r) => setTimeout(r, Math.random() * Math.min(200, 15 * (attempt + 1))))
  }
  throw new Error("The game was too busy to save that")
}

export async function read(key: string | null) {
  const { rev, seen } = await party().backend.peek(key)
  const { state } = await load(rev)
  if (isDue(state)) return update(key, () => null)
  return { state, online: onlineKeys(seen) }
}
