import type { NextRequest } from "next/server"
import { viewFor } from "@/lib/game/engine"
import { read } from "@/lib/game/store"
import { codeIsRight } from "@/lib/party-code"

export async function GET(request: NextRequest) {
  const key = request.headers.get("x-player-key")
  const { state, online } = await read(key)
  const known = state.players.some((p) => p.key === key)
  // A new phone only needs to know it hasn't joined. The TV needs the code to watch.
  if (!known && !codeIsRight(request.headers.get("x-party-code"))) {
    return Response.json({ v: state.v, tag: "", me: null, players: [], game: null }, { headers: { "Cache-Control": "no-store" } })
  }
  const view = viewFor(state, key, online)
  if (request.nextUrl.searchParams.get("tag") === view.tag) return new Response(null, { status: 204 })
  return Response.json(view, { headers: { "Cache-Control": "no-store" } })
}
