"use client"

import { useEffect, useRef, useState } from "react"
import { Dices } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { Stroke, TelephoneView } from "@/lib/game/types"
import { Countdown, Drawing, EntryBody, playerOf } from "./bits"
import { Actions, BigButton, Message, PlayAgain, WaitingOn, type PhoneProps } from "./phone"
import { Sketchpad } from "./sketchpad"

export function TelephonePhone(props: PhoneProps<TelephoneView>) {
  const { view, game, me, at, act } = props

  if (game.phase === "play") {
    if (!game.waiting.includes(me)) {
      return (
        <>
          <Message title="Passed on!">Turn {game.step} of {game.total}. No peeking at anyone else&apos;s screen.</Message>
          <Actions><WaitingOn {...{ view, game, act }} /></Actions>
        </>
      )
    }
    return <Turn key={game.token} {...props} endsAt={at + game.msLeft} />
  }

  if (game.phase === "reveal") {
    const { entries, chain, chains, length } = game.reveal!
    const last = entries[entries.length - 1]
    const verb = entries.length === 1 ? "started with" : last.type === "drawing" ? "drew" : "guessed"
    return (
      <>
        <div key={game.token} className="arrive flex flex-col items-center gap-4 text-center">
          <p className="text-muted-foreground">Story {chain} of {chains}</p>
          <p className="text-xl">{playerOf(view, last.by).name} {verb}</p>
          <EntryBody entry={last} drawing="w-full max-w-72" text="text-3xl" />
        </div>
        <Actions>
          <BigButton onClick={() => act({ type: "next", token: game.token })}>
            {entries.length < length ? "What happened next?" : chain < chains ? "Next story" : "Finish"}
          </BigButton>
        </Actions>
      </>
    )
  }

  return (
    <>
      <Message title="That's all of them!">Give a round of applause to the worst artist.</Message>
      <PlayAgain kind="telephone" act={act} />
    </>
  )
}

function Turn({ game, act, endsAt }: PhoneProps<TelephoneView> & { endsAt: number }) {
  const { token, mode, source, suggestions } = game
  const [text, setText] = useState("")
  const [strokes, setStrokes] = useState<Stroke[]>([])
  const [idea, setIdea] = useState(-1)
  const first = game.step === 1

  // When time runs out, send whatever is on the screen.
  const draft = useRef({ text, strokes })
  useEffect(() => { draft.current = { text, strokes } }, [text, strokes])
  useEffect(() => {
    const timer = setTimeout(() => {
      const d = draft.current
      if (mode === "drawing" ? d.strokes.length : d.text.trim()) act({ type: "submit", token, ...d })
    }, Math.max(0, endsAt - Date.now()))
    return () => clearTimeout(timer)
  }, [act, endsAt, mode, token])

  const heading = first ? "Write something fun to draw" : mode === "drawing" ? "Draw this" : "What is this?"
  return (
    <form className="flex flex-1 flex-col gap-3" onSubmit={(e) => { e.preventDefault(); act({ type: "submit", token, text, strokes }) }}>
      <div className="flex items-baseline justify-between gap-3">
        <h1 className={mode === "drawing" ? "text-muted-foreground" : "font-heading text-2xl font-bold"}>{heading}</h1>
        <Countdown endsAt={endsAt} className="text-2xl" />
      </div>
      {mode === "drawing" ? (
        <>
          {source?.type === "text" && <p className="font-heading text-2xl leading-tight font-bold text-balance break-words">{source.text}</p>}
          <Sketchpad strokes={strokes} onChange={setStrokes} />
        </>
      ) : (
        <>
          {source?.type === "drawing" && <Drawing strokes={source.strokes} className="mx-auto w-full max-w-[min(100%,45dvh)]" />}
          <Input aria-label={heading} value={text} onChange={(e) => setText(e.target.value)} maxLength={80} autoComplete="off" enterKeyHint="done"
            placeholder={first ? "A penguin on a bouncy castle" : "Your best guess"} className="h-14 rounded-xl px-4 text-lg md:text-lg" />
          {first && (
            <Button type="button" variant="ghost" className="h-11 self-start px-3 text-base"
              onClick={() => { const n = (idea + 1) % suggestions.length; setIdea(n); setText(suggestions[n]) }}>
              <Dices />Give me an idea
            </Button>
          )}
        </>
      )}
      <Actions><BigButton type="submit" disabled={mode === "drawing" ? !strokes.length : !text.trim()}>Pass it on</BigButton></Actions>
    </form>
  )
}
