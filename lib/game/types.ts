export type Stroke = { c: number; w: number; p: number[] } // p = flat x,y pairs on a 1000x1000 grid
export type Entry = { by: string } & ({ type: "text"; text: string } | { type: "drawing"; strokes: Stroke[] })

export type GameKind = "imposter" | "likely" | "telephone"

export type PlayerView = { id: string; name: string; color: number; online: boolean; score: number }

type Base = {
  /** Identifies this exact moment of the game, so late or double taps are ignored. */
  token: string
  roster: string[]
  /** Players we're still waiting on. */
  waiting: string[]
}

export type ImposterView = Base & {
  kind: "imposter"
  phase: "deal" | "clues" | "vote" | "guess" | "result"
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

export type GameView = ImposterView | LikelyView | TelephoneView

export type View = { v: number; tag: string; me: string | null; players: PlayerView[]; game: GameView | null }

export type Action =
  | { type: "start"; game: GameKind }
  | { type: "end" }
  | { type: "leave" }
  | { type: "remove"; id: string }
  | { type: "ready"; token: string }
  | { type: "next"; token: string }
  | { type: "force"; token: string }
  | { type: "vote"; token: string; target: string }
  | { type: "guess"; token: string; word: string }
  | { type: "submit"; token: string; text?: string; strokes?: Stroke[] }

export const MIN_PLAYERS = 3
