"use client"

import { Crown, Shuffle } from "lucide-react"
import type { AgentsView, ForeheadView, View, ZeroView } from "@/lib/game/types"
import { Avatar, playerOf } from "./bits"
import { Actions, BigButton, type PhoneProps } from "./phone"

export const TEAMS = [
  { name: "Red", bg: "bg-[#c23b38] text-white", bar: "bg-[#c23b38]" },
  { name: "Blue", bg: "bg-[#2c68ac] text-white", bar: "bg-[#2c68ac]" },
] as const

/** Both line-ups, side by side. The spymaster gets a crown. */
export function TeamLists({ view, game }: { view: View; game: AgentsView | ForeheadView | ZeroView }) {
  return (
    <div className="grid w-full grid-cols-2 gap-[0.8em] text-left">
      {TEAMS.map((team, t) => (
        <section key={team.name} className="overflow-hidden rounded-xl bg-card">
          <h2 className={`font-heading px-[0.8em] py-[0.4em] text-[1.2em] font-bold ${team.bg}`}>{team.name}</h2>
          <ul className="flex flex-col gap-[0.5em] p-[0.8em]">
            {game.teams[t].map((id, i) => (
              <li key={id} className="flex min-w-0 items-center gap-[0.5em]">
                <Avatar player={playerOf(view, id)} className="size-[1.9em]" />
                <span className="truncate">{playerOf(view, id).name}</span>
                {game.kind === "agents" && i === 0 && <Crown className="ml-auto size-[1.2em] shrink-0 text-accent" aria-label="Spymaster" />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

export function TeamPicker({ view, game, act }: PhoneProps<AgentsView | ForeheadView | ZeroView>) {
  const { token, teams, myTeam } = game
  const leading = myTeam !== null && teams[myTeam][0] === view.me
  const ready = teams.every((t) => t.length >= 2)
  return (
    <>
      <div>
        <h1 className="font-heading text-3xl font-bold">Pick your teams</h1>
        {game.kind === "agents" && <p className="mt-1 text-pretty text-muted-foreground">The spymaster, with the crown, gives the clues. Everyone else guesses.</p>}
      </div>
      <TeamLists view={view} game={game} />
      <div className="flex flex-col gap-2">
        <BigButton variant="secondary" onClick={() => act({ type: "team", token, op: "switch" })}>Switch me to {TEAMS[myTeam === 0 ? 1 : 0].name}</BigButton>
        {game.kind === "agents" && !leading && <BigButton variant="secondary" onClick={() => act({ type: "team", token, op: "lead" })}><Crown />Make me spymaster</BigButton>}
        <BigButton variant="ghost" onClick={() => act({ type: "team", token, op: "shuffle" })}><Shuffle />Shuffle everyone</BigButton>
      </div>
      <Actions>
        {!ready && <p className="text-center text-muted-foreground">Each team needs at least two people.</p>}
        <BigButton disabled={!ready} onClick={() => act({ type: "next", token })}>Start</BigButton>
      </Actions>
    </>
  )
}
