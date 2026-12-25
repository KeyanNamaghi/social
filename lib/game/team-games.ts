import { AGENT_WORDS, FOREHEAD_PACKS } from "./content"
import { drawFresh, moveOn, shuffle } from "./core"
import type { State } from "./engine"
import type { Action, AgentsView, ForeheadView, Owner, Team, ZeroView } from "./types"
import { newZero, zeroAct, zeroBegin, zeroPass, zeroView, type Zero } from "./zero"

type Teams = [string[], string[]]

export type Agents = {
  kind: "agents"
  phase: "teams" | "clue" | "pick" | "over"
  roster: string[]
  /** The first player in each team is its spymaster. */
  teams: Teams
  words: { word: string; owner: Owner; shown: boolean }[]
  turn: Team
  clue: { word: string; count: number } | null
  left: number
  picks: Map<string, number>
  winner: Team | null
  last: number | null
}

export type Forehead = {
  kind: "forehead"
  phase: "teams" | "ready" | "shout" | "recap" | "over"
  roster: string[]
  teams: Teams
  turns: { team: Team; player: string }[]
  turn: number
  pack: string
  words: string[]
  /** true for correct, false for a pass, in the order the words came up. */
  marks: boolean[]
  deadline: number
  scores: [number, number]
}
export type TeamGame = Agents | Forehead | Zero

const SHOUT_MS = 60_000
const GET_READY_MS = 5_000
const SHOUT_GRACE = 4_000
const MAX_FOREHEAD_TURNS = 8
const other = (t: Team): Team => (t === 0 ? 1 : 0)

export const isTeamGame = (g: { kind: string } | null): g is TeamGame => g?.kind === "agents" || g?.kind === "forehead" || g?.kind === "zero"

/** Keeps the last teams for a rematch, with a new person leading each. */
function makeTeams(roster: string[], previous: TeamGame | null): Teams {
  if (!previous) return [roster.filter((_, i) => i % 2 === 0), roster.filter((_, i) => i % 2 === 1)]
  const teams = previous.teams.map((t) => {
    const stayed = t.filter((id) => roster.includes(id))
    return [...stayed.slice(1), ...stayed.slice(0, 1)]
  }) as Teams
  for (const id of roster) if (!teams.flat().includes(id)) teams[teams[0].length <= teams[1].length ? 0 : 1].push(id)
  return teams
}

export function newTeamGame(kind: TeamGame["kind"], roster: string[], previous: TeamGame | null): TeamGame {
  if (kind === "zero") return newZero(roster, makeTeams(roster, previous))
  const base = { phase: "teams" as const, roster, teams: makeTeams(roster, previous) }
  return kind === "agents"
    ? { ...base, kind, words: [], turn: 0, clue: null, left: 0, picks: new Map(), winner: null, last: null }
    : { ...base, kind, turns: [], turn: 0, pack: "", words: [], marks: [], deadline: 0, scores: [0, 0] }
}

function begin(s: State, g: TeamGame) {
  if (g.teams.some((t) => t.length < 2)) return
  if (g.kind === "zero") return zeroBegin(s, g)
  if (g.kind === "agents") {
    g.turn = Math.random() < 0.5 ? 0 : 1
    const owners: Owner[] = shuffle([
      ...Array<Owner>(9).fill(g.turn), ...Array<Owner>(8).fill(other(g.turn)), ...Array<Owner>(7).fill("neutral"), "assassin",
    ])
    g.words = drawFresh(s, AGENT_WORDS, 25).map((word, i) => ({ word, owner: owners[i], shown: false }))
    g.phase = "clue"
  } else {
    const each = Math.min(MAX_FOREHEAD_TURNS / 2, Math.max(...g.teams.map((t) => t.length)))
    g.turns = Array.from({ length: each * 2 }, (_, i) => {
      const team = (i % 2) as Team
      return { team, player: g.teams[team][Math.floor(i / 2) % g.teams[team].length] }
    })
    g.phase = "ready"
  }
  moveOn(s)
}

// ---------- secret agents ----------

const guessers = (g: Agents) => g.teams[g.turn].slice(1)
const votesNeeded = (g: Agents) => Math.floor(guessers(g).length / 2) + 1

function endTurn(s: State, g: Agents) {
  g.turn = other(g.turn)
  g.clue = null
  g.picks = new Map()
  g.phase = "clue"
  moveOn(s)
}

function reveal(s: State, g: Agents, index: number) {
  const card = g.words[index]
  card.shown = true
  g.last = index
  g.picks = new Map()
  const finished = ([0, 1] as Team[]).find((t) => g.words.every((w) => w.owner !== t || w.shown))
  if (card.owner === "assassin" || finished !== undefined) {
    g.winner = card.owner === "assassin" ? other(g.turn) : finished!
    g.phase = "over"
    return moveOn(s)
  }
  g.left--
  if (card.owner !== g.turn || g.left <= 0) return endTurn(s, g)
  moveOn(s)
}

/** The word with most votes, if one is clearly ahead. */
function favourite(g: Agents): number | null {
  const counts = new Map<number, number>()
  for (const i of g.picks.values()) counts.set(i, (counts.get(i) ?? 0) + 1)
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1])
  return first && first[1] !== second?.[1] ? first[0] : null
}

/** One word, and not one that's on the board. The phone checks this too, so it can explain. */
function clueProblem(clue: string, words: { word: string; shown: boolean }[]): string | null {
  if (!clue) return "Type a clue first."
  if (/\s/.test(clue)) return "Your clue has to be a single word."
  if (words.some((w) => !w.shown && w.word.toLowerCase() === clue.toLowerCase())) return "That word is on the board."
  return null
}

// ---------- forehead words ----------

function nextForehead(s: State, g: Forehead) {
  g.marks = []
  g.words = []
  g.turn++
  g.phase = g.turn >= g.turns.length ? "over" : "ready"
  moveOn(s)
}

function toRecap(s: State, g: Forehead) {
  g.words.slice(0, g.marks.length).forEach((w) => s.used.add(`forehead:${w}`))
  g.phase = "recap"
  moveOn(s)
}

export const isShoutOver = (g: Forehead) => g.phase === "shout" && Date.now() > g.deadline + SHOUT_GRACE

// ---------- shared ----------

export function teamWaiting(g: TeamGame): string[] {
  if (g.kind === "zero") return g.phase === "play" ? g.teams[g.turn] : []
  if (g.kind === "agents") {
    if (g.phase === "clue") return g.teams[g.turn].slice(0, 1)
    if (g.phase === "pick") return guessers(g).filter((id) => !g.picks.has(id))
  } else if (g.phase === "ready" || g.phase === "shout") return [g.turns[g.turn].player]
  return []
}

export function teamNext(s: State, g: TeamGame) {
  if (g.phase === "teams") begin(s, g)
  else if (g.kind === "forehead" && g.phase === "recap") {
    g.scores[g.turns[g.turn].team] += g.marks.filter(Boolean).length
    nextForehead(s, g)
  }
}

/** "Move on without them." */
export function teamForce(s: State, g: TeamGame) {
  if (g.kind === "zero") return zeroPass(s, g)
  if (g.kind === "agents") {
    if (g.phase === "clue") endTurn(s, g)
    else if (g.phase === "pick") {
      const choice = favourite(g)
      if (choice === null) endTurn(s, g)
      else reveal(s, g, choice)
    }
  } else if (g.phase === "ready") nextForehead(s, g)
  else if (g.phase === "shout") toRecap(s, g)
}

export function teamAct(s: State, g: TeamGame, me: string, a: Action) {
  if (a.type === "team" && g.phase === "teams") {
    if (a.op === "shuffle") g.teams = makeTeams(shuffle(g.roster), null)
    else {
      const mine = g.teams.findIndex((t) => t.includes(me))
      const target = a.op === "switch" ? other(mine as Team) : mine
      g.teams = g.teams.map((t) => t.filter((id) => id !== me)) as Teams
      if (a.op === "switch") g.teams[target].push(me)
      else g.teams[target].unshift(me)
    }
    return
  }
  if (g.kind === "zero") return zeroAct(s, g, me, a)
  if (g.kind === "agents") {
    const myTeam = g.teams[g.turn]
    if (a.type === "clue" && g.phase === "clue" && myTeam[0] === me) {
      const word = String(a.word ?? "").trim().slice(0, 24)
      const count = Math.floor(Number(a.count))
      if (clueProblem(word, g.words) || !(count >= 1 && count <= 9)) return
      g.clue = { word, count }
      g.left = count + 1
      g.phase = "pick"
      return moveOn(s)
    }
    if (g.phase !== "pick" || !guessers(g).includes(me)) return
    if (a.type === "pass") return endTurn(s, g)
    if (a.type === "pick" && g.words[a.index] && !g.words[a.index].shown) {
      g.picks.set(me, a.index)
      const agree = [...g.picks.values()].filter((i) => i === a.index).length
      if (agree >= votesNeeded(g)) reveal(s, g, a.index)
    }
    return
  }
  if (g.turns[g.turn]?.player !== me) return
  if (a.type === "pack" && g.phase === "ready" && Object.hasOwn(FOREHEAD_PACKS, a.pack)) {
    const all = FOREHEAD_PACKS[a.pack]
    const seen = (w: string) => s.used.has(`forehead:${w}`)
    g.pack = a.pack
    g.words = [...shuffle(all.filter((w) => !seen(w))), ...shuffle(all.filter(seen))]
    g.marks = []
    g.deadline = Date.now() + GET_READY_MS + SHOUT_MS
    g.phase = "shout"
    return moveOn(s)
  }
  if (a.type === "marks" && Array.isArray(a.marks) && (g.phase === "shout" || g.phase === "recap")) {
    // In the recap, taps can be corrected but words can't be added.
    const limit = g.phase === "recap" ? g.marks.length : g.words.length
    const marks = a.marks.slice(0, limit).map(Boolean)
    if (g.phase === "recap" && a.marks.length !== limit) return
    // A slow tap can arrive after a later one, so never go backwards mid-round.
    if (g.phase === "recap" || marks.length >= g.marks.length) g.marks = marks
    if (g.phase === "shout" && a.done) toRecap(s, g)
  }
}

/** Returns true if the game can't carry on without them. */
export function teamRemove(s: State, g: TeamGame, id: string): boolean {
  g.teams = g.teams.map((t) => t.filter((x) => x !== id)) as Teams
  if (g.phase === "teams" || g.phase === "over") return false
  if (g.teams.some((t) => t.length < 2)) return true
  if (g.kind === "agents") g.picks.delete(id)
  else if (g.kind === "forehead") {
    const current = g.turns[g.turn].player === id && g.phase !== "recap"
    g.turns = g.turns.filter((t, i) => t.player !== id || i <= g.turn)
    if (current) nextForehead(s, g)
  }
  return false
}

export function teamView(g: TeamGame, me: string | null, base: { token: string; roster: string[]; waiting: string[] }): AgentsView | ForeheadView | ZeroView {
  const team = me === null ? -1 : g.teams.findIndex((t) => t.includes(me))
  const myTeam = team === -1 ? null : (team as Team)
  if (g.kind === "zero") return zeroView(g, { ...base, teams: g.teams, myTeam })
  if (g.kind === "agents") {
    const spymaster = myTeam !== null && g.teams[myTeam][0] === me
    return {
      ...base, kind: g.kind, phase: g.phase, teams: g.teams, myTeam, spymaster,
      words: g.words.map((w) => ({ word: w.word, shown: w.shown, owner: w.shown || g.phase === "over" || (spymaster && g.phase !== "teams") ? w.owner : null })),
      turn: g.turn, clue: g.clue, left: g.left, picks: Object.fromEntries(g.picks),
      needed: g.phase === "pick" ? votesNeeded(g) : 0,
      remaining: [0, 1].map((t) => g.words.filter((w) => w.owner === t && !w.shown).length) as [number, number],
      winner: g.winner, last: g.last,
    }
  }
  const now = g.turns[Math.min(g.turn, g.turns.length - 1)] ?? null
  const guessing = now?.player === me && me !== null
  const correct = g.phase === "shout" || g.phase === "recap" ? g.marks.filter(Boolean).length : 0
  return {
    ...base, kind: g.kind, phase: g.phase, teams: g.teams, myTeam,
    guesser: now?.player ?? null, team: now?.team ?? 0, turn: g.turn + 1, total: g.turns.length,
    packs: g.phase === "ready" && guessing ? Object.keys(FOREHEAD_PACKS) : [],
    pack: g.pack,
    // Only the phone on someone's forehead gets the words, so the guesser can't read them off the TV.
    words: g.phase === "shout" && guessing ? g.words : g.phase === "recap" ? g.words.slice(0, g.marks.length) : [],
    marks: g.phase === "recap" || guessing ? g.marks : [],
    correct, msLeft: g.phase === "shout" ? Math.max(0, g.deadline - Date.now()) : 0, roundMs: SHOUT_MS,
    scores: g.scores.map((n, t) => n + (now?.team === t ? correct : 0)) as [number, number],
  }
}
