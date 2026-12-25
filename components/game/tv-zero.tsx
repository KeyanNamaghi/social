import type { Team, View, ZeroView } from "@/lib/game/types"
import { Countdown, playerOf } from "./bits"
import { TEAMS } from "./teams"
import { Lead, Title } from "./tv-bits"
import { PickTeams } from "./tv-teams"
import { outcome, turnName } from "./zero-bits"

export function ZeroTv({ view, game, at }: { view: View; game: ZeroView; at: number }) {
  if (game.phase === "teams") return <PickTeams view={view} game={game} />
  if (game.phase === "category") {
    return <><Title>Pick a category</Title><Lead>Choose a club or a country on any phone. Each player you name takes their number off your 501.</Lead></>
  }
  const over = game.phase === "over"
  const last = game.history[game.history.length - 1]
  const column = (team: Team) => {
    const turns = game.history.filter((h) => h.team === team).slice(-7).reverse()
    const active = !over && game.turn === team
    return (
      <section className={`flex min-h-0 flex-col overflow-hidden rounded-2xl bg-card transition-opacity ${over ? (game.winner === team ? "" : "opacity-60") : active ? "" : "opacity-70"}`}>
        <h2 className={`px-[1em] py-[0.5em] ${TEAMS[team].bg}`}>
          <span className="text-[1.2em]">{TEAMS[team].name}{active && ", your turn"}</span>
          <span key={game.scores[team]} className="arrive font-heading block text-[5em] leading-[0.95] font-bold tabular-nums">{game.scores[team]}</span>
        </h2>
        <ul className="flex flex-col gap-[0.35em] p-[0.9em] text-left text-[1.15em]">
          {turns.map((t, i) => (
            <li key={turns.length - i} className={`flex justify-between gap-[0.6em] ${t.result === "scored" ? "" : "text-muted-foreground"}`}>
              <span className={`truncate ${t.result === "scored" ? "" : "line-through"}`}>{t.name ?? "Out of time"}</span>
              <span className="font-medium tabular-nums">{t.result === "scored" ? t.value : t.value > 0 ? `${t.value}, bust` : "0"}</span>
            </li>
          ))}
        </ul>
      </section>
    )
  }
  return (
    <div className="grid min-h-0 w-full flex-1 grid-cols-[18em_1fr_18em] gap-[1.6em] pt-[0.8em]">
      {column(0)}
      <div className="flex min-w-0 flex-col items-center justify-between gap-[0.8em]">
        <div>
          <p className="text-[1.2em] text-muted-foreground">Name a Premier League player</p>
          <h1 className="font-heading text-[2.5em] leading-[1.05] font-bold text-balance">{game.title}</h1>
        </div>
        {over ? (
          <div className="arrive">
            <p className="font-heading text-[4em] leading-none font-bold">{TEAMS[game.winner!].name} win!</p>
            <p className="mt-[0.6em] text-[1.4em]">{turnName(last)}, {outcome(last)}</p>
            <p className="mt-[1.6em] text-[1.2em] text-muted-foreground">The biggest ones you missed</p>
            <ul className="mt-[0.4em] text-[1.2em]">{game.missed.map((m) => <li key={m.name}>{m.name}, {m.value}</li>)}</ul>
          </div>
        ) : (
          <>
            {last ? (
              <div key={game.history.length} className="arrive">
                <p className="text-[1.1em] text-muted-foreground">{last.by ? `${playerOf(view, last.by).name} said` : ""}</p>
                <p className="font-heading text-[3.2em] leading-[1.05] font-bold text-balance">{turnName(last)}</p>
                <p className={`mt-[0.4em] text-[1.6em] ${last.result === "scored" ? "text-accent" : "text-muted-foreground"}`}>{outcome(last)}</p>
              </div>
            ) : <p className="max-w-[22em] text-[1.5em] text-pretty text-muted-foreground">Up to 180 counts. Land between 0 and -10 to win.</p>}
            <Countdown endsAt={at + game.msLeft} className="text-[4em] leading-none" />
          </>
        )}
        <p className="text-[0.85em] text-muted-foreground">Stats: {game.credit}, CC BY-SA 4.0</p>
      </div>
      {column(1)}
    </div>
  )
}
