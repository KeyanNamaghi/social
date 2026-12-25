import { join } from "@/lib/game/engine"
import { update } from "@/lib/game/store"
import { codeIsRight } from "@/lib/party-code"

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  if (!codeIsRight(body?.code)) {
    return Response.json({ error: "That join code isn't right. It's on the TV." }, { status: 403 })
  }
  const { result } = await update(null, (s, online) => join(s, body?.name, online, body?.pic), (r) => ("key" in r ? r.key : null))
  return Response.json(result, { status: "error" in result ? 409 : 200 })
}
