export type Stroke = { c: number; w: number; p: number[] } // p = flat x,y pairs on a 1000x1000 grid
export type Entry = { by: string } & ({ type: "text"; text: string } | { type: "drawing"; strokes: Stroke[] })

import type { PictureId } from "./pictures"

export type GameKind = "imposter" | "likely" | "telephone" | "dial" | "artist" | "agents" | "forehead" | "zero"

export type PlayerView = { id: string; name: string; color: number; pic: PictureId | null; online: boolean; score: number }

type Base = {
  /** Identifies this exact moment of the game, so late or double taps are ignored. */
  token: string
  roster: string[]
  /** Players we're still waiting on. */
  waiting: string[]
}

export type ImposterView = Base & {
  /** Undercover Artist is Imposter with a pen, so they share almost everything. */
  kind: "imposter" | "artist"
  phase: "deal" | "clues" | "draw" | "vote" | "guess" | "result"
  sketch: { strokes: Stroke[]; seats: string[]; drawer: string | null; lap: number; laps: number } | null
  category: string
  role: { imposter: boolean; word: string | null } | null
  myVote: string | null
  options: string[] | null
  imposterId: string | null
  result: { word: string; votes: Record<string, string>; caught: boolean; guess: string | null } | null
}

export type LikelyView = Base & {
  kind: "likely"
  phase: "vote" | "result" | "final"
  round: number
  total: number
  prompt: string
  myVote: string | null
  tally: { id: string; count: number }[] | null
  awards: { id: string; titles: string[] }[] | null
}

export type TelephoneView = Base & {
  kind: "telephone"
  phase: "play" | "reveal" | "done"
  step: number
  total: number
  mode: "text" | "drawing"
  msLeft: number
  source: Entry | null
  suggestions: string[]
  reveal: { chain: number; chains: number; entries: Entry[]; length: number } | null
}

export type Scale = { left: string; right: string }

export type DialView = Base & {
  kind: "dial"
  phase: "clue" | "slide" | "result" | "final"
  round: number
  total: number
  giver: string
  /** The scales the clue giver can choose from. Only sent to them. */
  choices: Scale[] | null
  scale: Scale | null
  clue: string | null
  /** 0 to 100. Only sent to the clue giver until the reveal. */
  target: number | null
  myGuess: number | null
  guesses: { id: string; value: number; points: number }[] | null
  giverPoints: number
  scores: { id: string; score: number }[]
}

export type Team = 0 | 1
export type Owner = Team | "neutral" | "assassin"
type TeamBase = Base & { teams: [string[], string[]]; myTeam: Team | null }

export type AgentsView = TeamBase & {
  kind: "agents"
  phase: "teams" | "clue" | "pick" | "over"
  spymaster: boolean
  /** `owner` is null unless this viewer is allowed to know. */
  words: { word: string; shown: boolean; owner: Owner | null }[]
  turn: Team
  clue: { word: string; count: number } | null
  left: number
  picks: Record<string, number>
  needed: number
  remaining: [number, number]
  winner: Team | null
  last: number | null
}

export type ForeheadView = TeamBase & {
  kind: "forehead"
  phase: "teams" | "ready" | "shout" | "recap" | "over"
  guesser: string | null
  team: Team
  turn: number
  total: number
  packs: string[]
  pack: string
  words: string[]
  marks: boolean[]
  correct: number
  msLeft: number
  roundMs: number
  scores: [number, number]
}

export type ZeroTurn = {
  team: Team
  by: string | null
  name: string | null
  value: number
  /** "none" isn't an answer, "toobig" is over 180, and "bust" goes too far past zero. */
  result: "scored" | "none" | "toobig" | "bust" | "timeout"
  left: number
}
export type ZeroView = TeamBase & {
  kind: "zero"
  phase: "teams" | "category" | "play" | "over"
  menu: { id: string; kind: "club" | "country"; label: string }[]
  title: string
  turn: Team
  scores: [number, number]
  history: ZeroTurn[]
  msLeft: number
  winner: Team | null
  missed: { name: string; value: number }[]
  credit: string
}

export type GameView = ImposterView | LikelyView | TelephoneView | DialView | AgentsView | ForeheadView | ZeroView

export type View = { v: number; tag: string; me: string | null; players: PlayerView[]; game: GameView | null }

export type Action =
  | { type: "start"; game: GameKind }
  | { type: "end" }
  | { type: "leave" }
  | { type: "picture"; pic: PictureId | null }
  | { type: "remove"; id: string }
  | { type: "ready"; token: string }
  | { type: "next"; token: string }
  | { type: "force"; token: string }
  | { type: "vote"; token: string; target: string }
  | { type: "guess"; token: string; word: string }
  | { type: "submit"; token: string; text?: string; strokes?: Stroke[]; choice?: number }
  | { type: "slide"; token: string; value: number }
  | { type: "team"; token: string; op: "switch" | "lead" | "shuffle" }
  | { type: "clue"; token: string; word: string; count: number }
  | { type: "pick"; token: string; index: number }
  | { type: "pass"; token: string }
  | { type: "category"; token: string; id: string }
  | { type: "answer"; token: string; name: string }
  | { type: "pack"; token: string; pack: string }
  | { type: "marks"; token: string; marks: boolean[]; done?: boolean }

export const MIN_PLAYERS = 3
/** Team games need two on each side. */
export const minPlayers = (kind: GameKind) => (kind === "agents" || kind === "forehead" || kind === "zero" ? 4 : MIN_PLAYERS)
