"use client"

import type { LikelyView } from "@/lib/game/types"
import { nameList } from "./bits"
import { Actions, BigButton, Message, PlayAgain, PlayerPicker, WaitingOn, type PhoneProps } from "./phone"

export function LikelyPhone({ view, game, me, act }: PhoneProps<LikelyView>) {
  const { token } = game

  if (game.phase === "vote") {
    return (
      <>
        <div>
          <p className="text-muted-foreground">Question {game.round} of {game.total}. Who&apos;s most likely to…</p>
          <h1 className="font-heading mt-1 text-3xl font-bold text-balance">{game.prompt}?</h1>
        </div>
        <PlayerPicker view={view} ids={game.roster} selected={game.myVote} onPick={(target) => act({ type: "vote", token, target })} />
        {game.myVote && <Actions><WaitingOn {...{ view, game, act }} /></Actions>}
      </>
    )
  }

  if (game.phase === "result") {
    const top = game.tally![0]?.count ?? 0
    const winners = game.tally!.filter((t) => t.count === top).map((t) => t.id)
    const mine = game.tally!.find((t) => t.id === me)?.count ?? 0
    return (
      <>
        <Message title={winners.length ? nameList(view, winners) : "Nobody voted"}>
          <p>most likely to {game.prompt}</p>
          <p className="mt-4">{mine ? `You got ${mine} ${mine === 1 ? "vote" : "votes"}.` : "You got no votes."}</p>
        </Message>
        <Actions><BigButton onClick={() => act({ type: "next", token })}>{game.round === game.total ? "See the awards" : "Next question"}</BigButton></Actions>
      </>
    )
  }

  const titles = game.awards!.find((a) => a.id === me)?.titles ?? []
  return (
    <>
      <div className="my-auto">
        <h1 className="font-heading text-3xl font-bold text-balance">{titles.length ? "The family has decided you'd…" : "You got away with it. No awards!"}</h1>
        <ul className="mt-4 flex flex-col gap-2 text-lg">{titles.map((t) => <li key={t} className="felt rounded-xl bg-card px-5 py-3.5">{t}</li>)}</ul>
      </div>
      <PlayAgain kind="likely" act={act} />
    </>
  )
}
