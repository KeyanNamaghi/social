"use client"

import { useEffect, useRef, useState } from "react"
import { Check, X } from "lucide-react"
import type { ForeheadView } from "@/lib/game/types"
import { Countdown, playerOf } from "./bits"
import { Actions, BigButton, Message, PlayAgain, WaitingOn, type PhoneProps } from "./phone"
import { TeamPicker, TEAMS } from "./teams"

export function ForeheadPhone(props: PhoneProps<ForeheadView>) {
  const { view, game, me, at, act } = props
  if (game.phase === "teams") return <TeamPicker {...props} />

  const guesser = playerOf(view, game.guesser!).name
  const guessing = game.guesser === me
  const myTeam = game.team === game.myTeam

  if (game.phase === "ready") {
    if (guessing) {
      return (
        <>
          <div>
            <h1 className="font-heading text-3xl font-bold text-balance">You&apos;re guessing. Pick a pack</h1>
            <p className="mt-1 text-pretty text-muted-foreground">
              Then hold your phone to your forehead, screen facing your team. Tap the top half when you get one right, or the bottom half to pass.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {game.packs.map((pack) => (
              <BigButton key={pack} variant="secondary" className="text-base" onClick={() => act({ type: "pack", token: game.token, pack })}>{pack}</BigButton>
            ))}
          </div>
        </>
      )
    }
    return (
      <>
        <Message title={myTeam ? `${guesser} is guessing for your team` : `${TEAMS[game.team].name}'s turn`}>
          {myTeam ? "Get where you can see their phone, and get ready to shout clues." : "Sit back and enjoy the chaos."}
        </Message>
        <Actions><WaitingOn {...{ view, game, act }} /></Actions>
      </>
    )
  }

  if (game.phase === "shout") {
    if (guessing) return <OnForehead key={game.token} {...props} endsAt={at + game.msLeft} />
    return (
      <>
        <Message title={myTeam ? "Shout clues!" : "Watch them struggle"}>
          <Countdown endsAt={at + game.msLeft} className="block text-7xl text-foreground" />
          <p className="mt-4">{game.correct} correct so far{myTeam && ". Don't say any part of the word"}</p>
        </Message>
        <Actions><WaitingOn {...{ view, game, act }} /></Actions>
      </>
    )
  }

  if (game.phase === "recap") {
    return (
      <>
        <div>
          <h1 className="font-heading text-3xl font-bold">{guessing ? "You" : guesser} got {game.correct}</h1>
          {guessing && game.words.length > 0 && <p className="mt-1 text-muted-foreground">Tap a word if it was marked wrong.</p>}
        </div>
        <ul className="flex flex-col gap-1.5">
          {game.words.map((word, i) => {
            const ok = game.marks[i]
            const row = <>{ok ? <Check className="size-5 text-accent" aria-label="Correct" /> : <X className="size-5" aria-label="Passed" />}{word}</>
            const look = `flex min-h-12 w-full items-center gap-3 rounded-lg bg-card px-4 text-left text-lg ${ok ? "font-medium" : "text-muted-foreground"}`
            return (
              <li key={word}>
                {guessing
                  ? <button type="button" className={look} onClick={() => act({ type: "marks", token: game.token, marks: game.marks.map((m, j) => (j === i ? !m : m)) })}>{row}</button>
                  : <span className={look}>{row}</span>}
              </li>
            )
          })}
        </ul>
        <Actions><BigButton onClick={() => act({ type: "next", token: game.token })}>{game.turn === game.total ? "See who won" : "Next turn"}</BigButton></Actions>
      </>
    )
  }

  const [red, blue] = game.scores
  return (
    <>
      <Message title={red === blue ? "It's a draw!" : (red > blue ? 0 : 1) === game.myTeam ? "Your team won!" : "Your team lost"}>Red {red}, Blue {blue}</Message>
      <PlayAgain kind="forehead" act={act} />
    </>
  )
}

/** Fills the whole screen, because it's being read from across the room. Taps count here first, then get sent. */
function OnForehead({ game, act, endsAt }: PhoneProps<ForeheadView> & { endsAt: number }) {
  const [marks, setMarks] = useState(game.marks)
  const [now, setNow] = useState(() => Date.now())
  const lastTap = useRef(0)
  const latest = useRef(marks)
  const { token, words, roundMs } = game

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    const timer = setTimeout(() => act({ type: "marks", token, marks: latest.current, done: true }), Math.max(0, endsAt - Date.now()))
    return () => clearTimeout(timer)
  }, [act, endsAt, token])

  // Some phones lock after 30 seconds without a tap. Where this isn't supported, nothing happens.
  useEffect(() => {
    let left = false
    let lock: WakeLockSentinel | undefined
    navigator.wakeLock?.request("screen").then((l) => { if (left) void l.release(); else lock = l }).catch(() => {})
    return () => { left = true; void lock?.release() }
  }, [])

  const mark = (ok: boolean) => {
    if (Date.now() - lastTap.current < 500 || latest.current.length >= words.length) return // one tap, one word
    lastTap.current = Date.now()
    latest.current = [...latest.current, ok]
    setMarks(latest.current)
    navigator.vibrate?.(ok ? 80 : [40, 60, 40])
    act({ type: "marks", token, marks: latest.current, done: latest.current.length >= words.length })
  }

  const startsIn = Math.ceil((endsAt - roundMs - now) / 1000)
  if (startsIn > 0) {
    return (
      <div className="fixed inset-0 z-40 grid place-items-center bg-accent p-6 text-center text-accent-foreground">
        <p className="font-heading text-5xl font-bold text-balance">Phone to your forehead<span className="mt-4 block text-9xl">{startsIn}</span></p>
      </div>
    )
  }
  const word = words[marks.length]
  // Long words shrink to fit; short ones fill the screen.
  const longest = Math.max(4, ...(word ?? "").split(" ").map((w) => w.length))
  return (
    <div className="fixed inset-0 z-40 touch-none bg-background select-none">
      <button type="button" aria-label="Correct" onClick={() => mark(true)} className="absolute inset-x-0 top-0 h-1/2 bg-[#1f6b3f] active:bg-[#2c8d55]">
        <span className="absolute inset-x-0 top-[max(1.5rem,env(safe-area-inset-top))] text-xl font-medium">Correct</span>
      </button>
      <button type="button" aria-label="Pass" onClick={() => mark(false)} className="absolute inset-x-0 bottom-0 h-1/2 bg-[#8a4a1c] active:bg-[#b06226]">
        <span className="absolute inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] text-xl font-medium">Pass</span>
      </button>
      <div className="pointer-events-none absolute inset-x-3 top-1/2 flex -translate-y-1/2 flex-col items-center gap-3 rounded-3xl bg-[#fffdf6] px-3 py-6 text-center text-[#0c2b20]">
        <p key={marks.length} className="arrive font-heading leading-none font-bold text-balance" style={{ fontSize: `min(${Math.min(24, 130 / longest)}vw, 30vh)` }}>{word}</p>
        <p className="font-heading text-3xl font-bold tabular-nums">{Math.max(0, Math.ceil((endsAt - now) / 1000))}</p>
      </div>
    </div>
  )
}
