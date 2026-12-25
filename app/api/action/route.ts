import { act, viewFor } from "@/lib/game/engine"
import { update } from "@/lib/game/store"
import type { Action } from "@/lib/game/types"

export async function POST(request: Request) {
  const key = request.headers.get("x-player-key")
  if (!key) return new Response(null, { status: 401 })
  const action = (await request.json().catch(() => null)) as Action | null
  if (!action || typeof action !== "object") return new Response(null, { status: 400 })
  const { state, online } = await update(key, (s) => act(s, key, action))
  if (!state.players.some((p) => p.key === key) && action.type !== "leave") return new Response(null, { status: 401 })
  return Response.json(viewFor(state, key, online))
}
