import type { ZeroTurn } from "@/lib/game/types"
import { TEAMS } from "./teams"

/** One line on how a turn went, for the phone and the TV. */
export function outcome(t: ZeroTurn): string {
  switch (t.result) {
    case "scored": return t.left <= 0 ? `${t.value}, and that wins it!` : `${t.value} off. ${t.left} to go.`
    case "none": return "Not an answer. No score."
    case "toobig": return `${t.value} is over 180. No score.`
    case "bust": return `${t.value} goes too far past zero. Still on ${t.left}.`
    case "timeout": return "No answer in time."
  }
}
export const turnName = (t: ZeroTurn) => t.name ?? `${TEAMS[t.team].name} ran out of time`
