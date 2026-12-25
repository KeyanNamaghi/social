import type { ImposterView, View } from "@/lib/game/types"
import { Drawing, INKS, playerOf } from "./bits"

/** The shared picture on one side, what's happening on the other. */
export function ArtistTv({ view, game }: { view: View; game: ImposterView }) {
  const { strokes, seats, drawer, lap, laps } = game.sketch!
  const fake = game.imposterId ? playerOf(view, game.imposterId).name : ""
  const { word, votes, caught, guess } = game.result ?? {}
  const [title, lead] =
    game.phase === "draw" ? [`${playerOf(view, drawer!).name}'s turn`, `Add one line. Round ${lap} of ${laps}. The category is ${game.category}.`]
    : game.phase === "vote" ? ["Who's faking it?", "Talk it over, then vote on your phone."]
    : game.phase === "guess" ? [`Got you, ${fake}!`, `Can they steal a point by working out what it is? The category is ${game.category}.`]
    : [
        !caught ? `${fake} fooled you all!` : guess === word ? `${fake} stole it!` : `${fake} got caught!`,
        `It was meant to be: ${word}.${caught && guess && guess !== word ? ` ${fake} guessed ${guess}.` : ""}`,
      ]
  return (
    <div className="grid min-h-0 w-full flex-1 grid-cols-[auto_1fr] items-center gap-[3em] px-[1em] text-left">
      <Drawing strokes={strokes} empty="" className="h-[min(64vh,46vw)]" />
      <div>
        <h1 className="font-heading text-[3.4em] leading-[1.02] font-bold text-balance">{title}</h1>
        <p className="mt-[0.6em] text-[1.4em] text-pretty text-muted-foreground">{lead}</p>
        <ul className="mt-[1.6em] grid grid-cols-2 gap-x-[1.6em] gap-y-[0.7em]">
          {seats.filter((id) => game.roster.includes(id)).map((id) => {
            const p = playerOf(view, id)
            return (
              <li key={id} className={`flex items-center gap-[0.7em] rounded-lg px-[0.6em] py-[0.35em] ${id === drawer ? "bg-secondary" : ""}`}>
                <span className="size-[1.5em] shrink-0 rounded-full border-2 border-foreground/50" style={{ background: INKS[seats.indexOf(id) % INKS.length] }} />
                <span className="min-w-0">
                  <span className="block truncate text-[1.2em] font-medium">{p.name}{votes && `, ${p.score} ${p.score === 1 ? "pt" : "pts"}`}</span>
                  {votes && <span className="text-muted-foreground">{votes[id] ? `voted ${playerOf(view, votes[id]).name}` : "didn't vote"}</span>}
                  {game.phase === "vote" && <span className="text-muted-foreground">{game.waiting.includes(id) ? "Deciding" : "Voted"}</span>}
                </span>
              </li>
            )
          })}
        </ul>
        {game.phase === "guess" && (
          <ul className="mt-[1.4em] grid grid-cols-2 gap-[0.6em] text-[1.2em]">{game.options!.map((w) => <li key={w} className="felt rounded-xl bg-card px-[1em] py-[0.55em]">{w}</li>)}</ul>
        )}
      </div>
    </div>
  )
}
