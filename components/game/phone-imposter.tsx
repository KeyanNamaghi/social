"use client"

import { useState } from "react"
import { Eye, EyeOff } from "lucide-react"
import type { ImposterView, Stroke } from "@/lib/game/types"
import { Drawing, INKS, nameList, playerOf } from "./bits"
import { DrawArea } from "./sketchpad"
import { Actions, BigButton, Message, PlayerPicker, WaitingOn, type PhoneProps } from "./phone"

export function ImposterPhone({ view, game, me, act }: PhoneProps<ImposterView>) {
  const { token } = game
  const role = game.role!
  const faker = game.kind === "artist" ? "undercover artist" : "imposter"

  if (game.phase === "deal") {
    const ready = !game.waiting.includes(me)
    return (
      <>
        <SecretCard key="deal" game={game} />
        <Actions>
          {ready ? <WaitingOn {...{ view, game, act }} /> : <BigButton onClick={() => act({ type: "ready", token })}>I&apos;ve seen it</BigButton>}
        </Actions>
      </>
    )
  }

  if (game.phase === "draw") return <DrawTurn {...{ view, game, me, act }} key={game.token} />

  if (game.phase === "clues") {
    const place = game.roster.indexOf(me) + 1
    return (
      <>
        <SecretCard key="clues" game={game} />
        <div className="text-center">
          <p className="font-heading text-2xl font-bold">You&apos;re number {place} to speak</p>
          <p className="mt-2 text-pretty text-muted-foreground">
            Say one word that hints at the secret. Go round twice: {nameList(view, [game.roster[0]])} starts.
          </p>
        </div>
        <Actions><BigButton onClick={() => act({ type: "next", token })}>Everyone&apos;s spoken, vote now</BigButton></Actions>
      </>
    )
  }

  if (game.phase === "vote") {
    return (
      <>
        <h1 className="font-heading text-3xl font-bold">Who&apos;s the {faker}?</h1>
        {game.sketch && <Drawing strokes={game.sketch.strokes} className="mx-auto w-full max-w-60" />}
        <PlayerPicker view={view} ids={game.roster.filter((id) => id !== me)} selected={game.myVote} onPick={(target) => act({ type: "vote", token, target })} />
        {game.myVote && <Actions><WaitingOn {...{ view, game, act }} /></Actions>}
      </>
    )
  }

  if (game.phase === "guess") {
    if (!role.imposter) {
      return (
        <>
          <Message title={`Got you, ${playerOf(view, game.imposterId!).name}!`}>They have one chance to steal a point by guessing the word.</Message>
          <Actions><WaitingOn {...{ view, game, act }} /></Actions>
        </>
      )
    }
    return (
      <>
        <div>
          <h1 className="font-heading text-3xl font-bold">You&apos;ve been caught!</h1>
          <p className="mt-2 text-lg text-muted-foreground">Guess the word to steal a point.</p>
        </div>
        <div className="flex flex-col gap-2">
          {game.options!.map((word) => <BigButton key={word} variant="secondary" onClick={() => act({ type: "guess", token, word })}>{word}</BigButton>)}
        </div>
      </>
    )
  }

  const { word, caught, guess } = game.result!
  const name = role.imposter ? "You" : playerOf(view, game.imposterId!).name
  return (
    <>
      <Message title={!caught ? `${name} got away with it!` : guess === word ? `${name} guessed it!` : `${name} got caught!`}>
        <p>{role.imposter ? "You were" : `${name} was`} the {faker}. The word was <strong className="text-foreground">{word}</strong>.</p>
        <p className="mt-4">You have <strong className="text-foreground">{playerOf(view, me).score}</strong> {playerOf(view, me).score === 1 ? "point" : "points"}.</p>
      </Message>
      <Actions>
        <BigButton onClick={() => act({ type: "next", token })}>Next round</BigButton>
        <BigButton variant="secondary" onClick={() => act({ type: "end" })}>Choose another game</BigButton>
      </Actions>
    </>
  )
}

/** Your line on the shared picture, or a view of it while you wait. */
function DrawTurn({ view, game, me, act }: Omit<PhoneProps<ImposterView>, "at">) {
  const { strokes, seats, drawer, lap, laps } = game.sketch!
  const [line, setLine] = useState<Stroke | null>(null)
  const mine = drawer === me
  const ink = seats.indexOf(me) % INKS.length
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-heading text-2xl font-bold">{mine ? "Your turn: one line" : `${playerOf(view, drawer!).name} is drawing`}</h1>
        <span className="shrink-0 text-muted-foreground">Round {lap} of {laps}</span>
      </div>
      <DrawArea strokes={line ? [...strokes, line] : strokes} ink={ink} width={12} disabled={!mine || !!line} onLine={setLine} className="mx-auto max-w-[min(100%,calc(100dvh-22rem))]" />
      <Peek game={game} />
      <Actions>
        {!mine ? <WaitingOn {...{ view, game, act }} /> : (
          <div className="grid grid-cols-2 gap-2">
            <BigButton variant="secondary" disabled={!line} onClick={() => setLine(null)}>Try again</BigButton>
            <BigButton disabled={!line} onClick={() => act({ type: "submit", token: game.token, strokes: [line!] })}>Add my line</BigButton>
          </div>
        )}
      </Actions>
    </>
  )
}

function Peek({ game }: { game: ImposterView }) {
  const [open, setOpen] = useState(false)
  const role = game.role!
  return (
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex min-h-14 w-full items-center justify-center gap-2.5 felt rounded-xl bg-card px-4 text-lg font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring">
      {open ? <><EyeOff className="size-5" />{role.imposter ? `You're undercover. Category: ${game.category}` : role.word}</> : <><Eye className="size-5 text-accent" />Remind me of my secret</>}
    </button>
  )
}

function SecretCard({ game }: { game: ImposterView }) {
  const [open, setOpen] = useState(false)
  const role = game.role!
  return (
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className="flex min-h-64 w-full flex-col items-center justify-center gap-3 felt rounded-2xl bg-card p-6 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring">
      {open ? (
        <>
          <span className="text-muted-foreground">{game.category}</span>
          <span className="font-heading text-4xl font-bold text-balance">{role.imposter ? (game.kind === "artist" ? "You're undercover" : "You're the imposter") : role.word}</span>
          <span className="text-pretty text-muted-foreground">{role.imposter ? "Bluff. Everyone else knows the word." : game.kind === "artist" ? "Draw hints, not the whole thing. Someone here doesn't know this." : "Someone here doesn't know this."}</span>
          <span className="mt-2 flex items-center gap-2 text-sm"><EyeOff className="size-4" />Tap to hide</span>
        </>
      ) : (
        <>
          <Eye className="size-9 text-accent" />
          <span className="font-heading text-2xl font-bold">Tap to see your secret</span>
          <span className="text-muted-foreground">Keep your screen to yourself</span>
        </>
      )}
    </button>
  )
}
