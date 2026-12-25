import { Check, Skull, X } from "lucide-react"
import type { AgentsView, ForeheadView, View, ZeroView } from "@/lib/game/types"
import { Avatar, Countdown, playerOf } from "./bits"
import { TeamLists, TEAMS } from "./teams"
import { Lead, Title } from "./tv-bits"

export function PickTeams({ view, game }: { view: View; game: AgentsView | ForeheadView | ZeroView }) {
  return (
    <>
      <Title>Pick your teams</Title>
      <Lead>{game.kind === "agents" ? "Swap sides or become spymaster on your phone, then press Start." : "Swap sides on your phone, then press Start."}</Lead>
      <div className="w-[36em] text-[1.2em]"><TeamLists view={view} game={game} /></div>
    </>
  )
}

const CARD = {
  0: TEAMS[0].bg,
  1: TEAMS[1].bg,
  neutral: "bg-[#8f8a78] text-[#12261d]",
  assassin: "bg-black text-white",
} as const

export function AgentsTv({ view, game }: { view: View; game: AgentsView }) {
  if (game.phase === "teams") return <PickTeams view={view} game={game} />
  const over = game.phase === "over"
  const hitAssassin = over && game.last !== null && game.words[game.last].owner === "assassin"
  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-[1em] pt-[0.8em]">
      <div className="grid grid-cols-[8em_1fr_8em] items-center gap-[1em]">
        {[0, 1].map((t) => (
          <p key={t} className={`felt rounded-xl py-[0.5em] leading-tight ${TEAMS[t].bg} ${t === 1 ? "order-3" : ""} ${!over && game.turn !== t ? "opacity-50" : ""}`}>
            <span className="font-heading block text-[2.4em] leading-none font-bold">{game.remaining[t]}</span>{TEAMS[t].name} to find
          </p>
        ))}
        <div className="order-2">
          <h1 className="font-heading text-[2.8em] leading-none font-bold">
            {over ? `${TEAMS[game.winner!].name} win!` : game.clue ? `${game.clue.word}, ${game.clue.count}` : `${playerOf(view, game.teams[game.turn][0]).name} is thinking of a clue`}
          </h1>
          <p className="mt-[0.4em] text-[1.2em] text-muted-foreground">
            {over ? (hitAssassin ? `${TEAMS[game.winner === 0 ? 1 : 0].name} found the assassin.` : "They found all their words.")
              : game.clue ? `${TEAMS[game.turn].name} are guessing, ${game.left} left` : `${TEAMS[game.turn].name}'s turn`}
          </p>
        </div>
      </div>
      <ul className="grid min-h-0 flex-1 grid-cols-5 grid-rows-5 gap-[0.6em]">
        {game.words.map((w, i) => {
          const backers = Object.entries(game.picks).filter(([, pick]) => pick === i).map(([id]) => id)
          const look = w.shown ? CARD[w.owner!] : over ? `${CARD[w.owner!]} opacity-45` : "bg-[#fffdf6] text-[#0c2b20]"
          return (
            <li key={w.word} className={`relative flex items-center justify-center gap-[0.4em] rounded-xl ${look} ${game.last === i ? "ring-[0.25em] ring-accent" : ""}`}>
              {w.owner === "assassin" && <Skull className="size-[1.6em]" aria-label="Assassin" />}
              <span className="font-heading text-[1.8em] font-bold">{w.word}</span>
              {backers.length > 0 && (
                <span className="absolute right-[0.4em] bottom-[0.3em] flex gap-[0.2em]">{backers.map((id) => <Avatar key={id} player={playerOf(view, id)} className="size-[1.7em] text-[0.9em]" />)}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

export function ForeheadTv({ view, game, at }: { view: View; game: ForeheadView; at: number }) {
  if (game.phase === "teams") return <PickTeams view={view} game={game} />
  const guesser = game.guesser ? playerOf(view, game.guesser).name : ""
  const [red, blue] = game.scores
  const scores = (
    <div className="flex gap-[1em]">
      {TEAMS.map((t, i) => (
        <p key={t.name} className={`felt w-[8em] rounded-xl py-[0.5em] ${t.bg}`}><span className="font-heading block text-[2.6em] leading-none font-bold">{game.scores[i]}</span>{t.name}</p>
      ))}
    </div>
  )
  if (game.phase === "ready") return <><Lead>Turn {game.turn} of {game.total}. {TEAMS[game.team].name}&apos;s turn</Lead><Title>{guesser} is guessing</Title><Lead>Pick a pack, then put the phone to your forehead.</Lead>{scores}</>
  if (game.phase === "shout") {
    return (
      <>
        <Lead>{TEAMS[game.team].name}, shout clues at {guesser}. {game.pack}</Lead>
        <Countdown endsAt={at + game.msLeft} className="text-[9em] leading-none" />
        <Title>{game.correct} correct</Title>
        {scores}
      </>
    )
  }
  if (game.phase === "recap") {
    return (
      <>
        <Title>{guesser} got {game.correct}</Title>
        <ul className="flex max-w-[56em] flex-wrap justify-center gap-[0.6em] text-[1.3em]">
          {game.words.map((w, i) => (
            <li key={w} className={`flex items-center gap-[0.4em] rounded-lg bg-card px-[0.8em] py-[0.35em] ${game.marks[i] ? "" : "text-muted-foreground"}`}>
              {game.marks[i] ? <Check className="size-[1.1em] text-accent" aria-label="Correct" /> : <X className="size-[1.1em]" aria-label="Passed" />}{w}
            </li>
          ))}
        </ul>
        {scores}
      </>
    )
  }
  return <><Title>{red === blue ? "It's a draw!" : `${TEAMS[red > blue ? 0 : 1].name} win!`}</Title>{scores}</>
}
