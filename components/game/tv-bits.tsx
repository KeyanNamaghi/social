import type { ReactNode } from "react"
import type { View } from "@/lib/game/types"
import { Avatar, playerOf } from "./bits"

export const Title = ({ children }: { children: ReactNode }) => (
  <h1 className="font-heading max-w-[18ch] text-[4.2em] leading-[1.02] font-bold text-balance">{children}</h1>
)
export const Lead = ({ children }: { children: ReactNode }) => <p className="text-[1.6em] text-balance text-muted-foreground">{children}</p>

/** Everyone in the round, dimmed until they've done their bit. */
export function Progress({ view, game }: { view: View; game: { roster: string[]; waiting: string[] } }) {
  return (
    <ul className="flex flex-wrap justify-center gap-[1.2em]">
      {game.roster.map((id) => {
        const p = playerOf(view, id)
        const done = !game.waiting.includes(id)
        return (
          <li key={id} className={`flex flex-col items-center gap-[0.3em] transition-opacity ${done ? "" : "opacity-45"}`}>
            <Avatar player={p} className="size-[3em]" />
            <span>{p.name}</span>
            <span className="text-[0.85em] text-muted-foreground">{done ? "Ready" : "Waiting"}</span>
          </li>
        )
      })}
    </ul>
  )
}
