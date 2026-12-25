import football from "./football.json"
import { moveOn } from "./core"
import type { State } from "./engine"
import type { Action, Team, ZeroTurn, ZeroView } from "./types"

type Category = { id: string; kind: "club" | "country"; label: string; title: string; answers: Record<string, number> }
const CATEGORIES = football.categories as unknown as Category[]
const MENU = CATEGORIES.map(({ id, kind, label }) => ({ id, kind, label }))

export type Zero = {
  kind: "zero"
  phase: "teams" | "category" | "play" | "over"
  roster: string[]
  teams: [string[], string[]]
  category: string
  turn: Team
  scores: [number, number]
  history: ZeroTurn[]
  deadline: number
  winner: Team | null
}

const START = 501
const MAX_TURN = 180
/** Landing on exactly zero is very hard, so a little past it still wins. */
const OVERSHOOT = 10
const TURN_MS = 75_000
const GRACE = 3_000
/** This many missed turns in a row means everyone has wandered off. */
const GIVE_UP = 6

export const newZero = (roster: string[], teams: Zero["teams"]): Zero => ({
  kind: "zero", phase: "teams", roster, teams, category: "", turn: 0, scores: [START, START], history: [], deadline: 0, winner: null,
})

const categoryOf = (g: Zero) => CATEGORIES.find((c) => c.id === g.category)
export const isZeroDue = (g: Zero) => g.phase === "play" && Date.now() > g.deadline + GRACE

function nextTurn(s: State, g: Zero) {
  g.turn = g.turn === 0 ? 1 : 0
  g.deadline = Date.now() + TURN_MS
  moveOn(s)
}

export function zeroBegin(s: State, g: Zero) {
  g.turn = Math.random() < 0.5 ? 0 : 1
  g.phase = "category"
  moveOn(s)
}

/** Out of time, or skipped: no score, and play passes over. */
export function zeroPass(s: State, g: Zero) {
  if (g.phase !== "play") return
  g.history.push({ team: g.turn, by: null, name: null, value: 0, result: "timeout", left: g.scores[g.turn] })
  nextTurn(s, g)
  if (g.history.length >= GIVE_UP && g.history.slice(-GIVE_UP).every((h) => h.result === "timeout")) s.game = null
}

export function zeroAct(s: State, g: Zero, me: string, a: Action) {
  if (a.type === "category" && g.phase === "category") {
    if (a.id !== "random" && !CATEGORIES.some((c) => c.id === a.id)) return
    g.category = a.id === "random" ? CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)].id : a.id
    g.phase = "play"
    g.deadline = Date.now() + TURN_MS
    return moveOn(s)
  }
  if (a.type !== "answer" || g.phase !== "play" || !g.teams[g.turn].includes(me)) return
  const name = String(a.name ?? "").slice(0, 80)
  if (!name || g.history.some((h) => h.name === name)) return
  const { answers } = categoryOf(g)!
  const value = Object.hasOwn(answers, name) ? answers[name] : 0
  const left = g.scores[g.turn] - value
  const result = value === 0 ? "none" : value > MAX_TURN ? "toobig" : left < -OVERSHOOT ? "bust" : "scored"
  if (result === "scored") g.scores[g.turn] = left
  g.history.push({ team: g.turn, by: me, name, value, result, left: g.scores[g.turn] })
  if (g.scores[g.turn] <= 0) {
    g.winner = g.turn
    g.phase = "over"
    return moveOn(s)
  }
  nextTurn(s, g)
}

type Shared = Pick<ZeroView, "token" | "roster" | "waiting" | "teams" | "myTeam">
export function zeroView(g: Zero, base: Shared): ZeroView {
  const c = categoryOf(g)
  const used = new Set(g.history.map((h) => h.name))
  return {
    ...base, kind: "zero", phase: g.phase, turn: g.turn, scores: g.scores, history: g.history, winner: g.winner,
    menu: g.phase === "category" ? MENU : [],
    title: c?.title ?? "",
    msLeft: g.phase === "play" ? Math.max(0, g.deadline - Date.now()) : 0,
    // Only once it's over, so nobody can read the answers off their phone.
    missed: g.phase === "over" && c
      ? Object.entries(c.answers).filter(([name, n]) => n <= MAX_TURN && !used.has(name)).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([name, value]) => ({ name, value }))
      : [],
    credit: `Wikipedia, ${new Date(football.collected).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}`,
  }
}
