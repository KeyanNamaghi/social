"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { Action, View } from "@/lib/game/types"

const KEY = "party-key"
const PIC = "party-picture"
const POLL_MS = 1000

/** Keeps a phone (or the TV, as a spectator) in step with the server. */
export function useParty(tvCode?: string | null) {
  const [snapshot, setSnapshot] = useState<{ view: View; at: number } | null>(null)
  const [lost, setLost] = useState(false)
  const key = useRef<string | null>(null)
  const version = useRef(0)
  const tag = useRef("")
  const spectator = tvCode !== undefined

  const accept = useCallback((view: View) => {
    if (view.v < version.current) return // an older reply that arrived late
    version.current = view.v
    tag.current = view.tag
    setSnapshot({ view, at: Date.now() })
  }, [])

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/state?tag=${tag.current}`, {
        headers: {
          ...(key.current && { "x-player-key": key.current }),
          ...(tvCode && { "x-party-code": tvCode }),
        },
        signal: AbortSignal.timeout(5000),
      })
      if (res.status === 200) accept(await res.json())
      setLost(!res.ok)
    } catch {
      setLost(true)
    }
  }, [accept, tvCode])

  useEffect(() => {
    if (!spectator) key.current = localStorage.getItem(KEY)
    let timer: ReturnType<typeof setTimeout>
    let stopped = false
    const loop = async () => {
      await refresh()
      if (!stopped) timer = setTimeout(loop, POLL_MS)
    }
    void loop()
    const onVisible = () => document.visibilityState === "visible" && void refresh()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [refresh, spectator])

  const act = useCallback(async (action: Action) => {
    if (!key.current) return
    if (action.type === "picture") localStorage.setItem(PIC, action.pic ?? "") // offered again next time they join
    const send = () =>
      fetch("/api/action", {
        method: "POST",
        headers: { "content-type": "application/json", "x-player-key": key.current! },
        body: JSON.stringify(action),
        signal: AbortSignal.timeout(5000),
      })
    try {
      // Actions are safe to repeat, so one retry covers a wifi blip.
      const res = await send().catch(send)
      if (res.ok) accept(await res.json())
    } catch {
      setLost(true)
    }
  }, [accept])

  const join = useCallback(async (name: string, code: string): Promise<string | null> => {
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, code, pic: localStorage.getItem(PIC) }),
      })
      const body = await res.json()
      if (body.error) return body.error
      key.current = body.key
      localStorage.setItem(KEY, body.key)
      tag.current = ""
      await refresh()
      return null
    } catch {
      return "Couldn't reach the game. Check your connection."
    }
  }, [refresh])

  return { view: snapshot?.view ?? null, at: snapshot?.at ?? 0, lost, act, join }
}
