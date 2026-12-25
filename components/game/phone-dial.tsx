"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import type { DialView } from "@/lib/game/types"
import { playerOf } from "./bits"
import { Dial } from "./dial"
import { Actions, BigButton, Message, PlayAgain, WaitingOn, type PhoneProps } from "./phone"

export function DialPhone(props: PhoneProps<DialView>) {
  const { view, game, me, act } = props
  const giver = playerOf(view, game.giver).name
  const giving = game.giver === me

  if (game.phase === "clue") {
    if (giving) return <GiveClue key={game.token} {...props} />
    return (
      <>
        <Message title={`${giver} is thinking of a clue`}>Round {game.round} of {game.total}. They can see a hidden spot on a scale. You&apos;ll have to find it.</Message>
        <Actions><WaitingOn {...{ view, game, act }} /></Actions>
      </>
    )
  }

  if (game.phase === "slide") {
    if (!giving) return <Guess key={game.token} {...props} />
    return (
      <>
        <div className="my-auto flex flex-col gap-6">
          <Message title="Keep a straight face">Your clue is &ldquo;{game.clue}&rdquo;. Don&apos;t give anything else away.</Message>
          <Dial scale={game.scale!} target={game.target} />
        </div>
        <Actions><WaitingOn {...{ view, game, act }} /></Actions>
      </>
    )
  }

  if (game.phase === "result") {
    const mine = giving ? game.giverPoints : (game.guesses!.find((g) => g.id === me)?.points ?? 0)
    const praise = giving
      ? ["Nobody was on your wavelength", "They were a bit lost", "Not bad", "Great clue", "Perfect clue"][mine]
      : ["Way off!", "In the area", "Close", "So close", "Spot on!"][mine]
    return (
      <>
        <div className="my-auto flex flex-col gap-6">
          <div className="text-center">
            <h1 className="font-heading text-4xl font-bold text-balance">{praise}</h1>
            <p className="mt-2 text-lg text-muted-foreground">{mine} {mine === 1 ? "point" : "points"} for &ldquo;{game.clue}&rdquo;</p>
          </div>
          <Dial scale={game.scale!} target={game.target} value={game.myGuess ?? undefined} />
        </div>
        <Actions><BigButton onClick={() => act({ type: "next", token: game.token })}>{game.round === game.total ? "See the winner" : "Next round"}</BigButton></Actions>
      </>
    )
  }

  const score = game.scores.find((s) => s.id === me)?.score ?? 0
  const place = game.scores.filter((s) => s.score > score).length
  return (
    <>
      <Message title={place === 0 ? "You won!" : `You came ${["", "second", "third"][place] ?? `${place + 1}th`}`}>{score} {score === 1 ? "point" : "points"}</Message>
      <PlayAgain kind="dial" act={act} />
    </>
  )
}

function GiveClue({ game, act }: PhoneProps<DialView>) {
  const [choice, setChoice] = useState(0)
  const [clue, setClue] = useState("")
  const choices = game.choices!
  return (
    <form className="flex flex-1 flex-col gap-5" onSubmit={(e) => { e.preventDefault(); act({ type: "submit", token: game.token, text: clue, choice }) }}>
      <div>
        <h1 className="font-heading text-3xl font-bold text-balance">Your turn to give a clue</h1>
        <p className="mt-1 text-pretty text-muted-foreground">Name something that sits right in the red. No numbers, and don&apos;t repeat the words on the scale.</p>
      </div>
      <Dial scale={choices[choice]} target={game.target} />
      <button type="button" className="min-h-11 self-center px-3 font-medium underline underline-offset-4" onClick={() => setChoice((choice + 1) % choices.length)}>
        Try a different scale
      </button>
      <div className="flex flex-col gap-2">
        <label htmlFor="clue" className="text-muted-foreground">Your clue</label>
        <Input id="clue" value={clue} onChange={(e) => setClue(e.target.value)} maxLength={40} autoComplete="off" enterKeyHint="done"
          className="h-14 rounded-xl px-4 text-lg md:text-lg" />
      </div>
      <Actions><BigButton type="submit" disabled={!clue.trim()}>Give this clue</BigButton></Actions>
    </form>
  )
}

function Guess({ view, game, me, act }: PhoneProps<DialView>) {
  const [value, setValue] = useState(game.myGuess ?? 50)
  const sent = !game.waiting.includes(me)
  const changed = value !== game.myGuess
  return (
    <>
      <div className="my-auto flex flex-col gap-8">
        <div className="text-center">
          <p className="text-muted-foreground">{playerOf(view, game.giver).name}&apos;s clue</p>
          <h1 className="font-heading mt-1 text-4xl font-bold text-balance break-words">{game.clue}</h1>
        </div>
        <Dial scale={game.scale!} value={value} onChange={setValue} />
        <p className="text-center text-muted-foreground">Slide to where you think it sits</p>
      </div>
      <Actions>
        {sent && !changed ? <WaitingOn {...{ view, game, act }} /> : (
          <BigButton onClick={() => act({ type: "slide", token: game.token, value })}>{sent ? "Change my guess" : "Lock it in"}</BigButton>
        )}
      </Actions>
    </>
  )
}
