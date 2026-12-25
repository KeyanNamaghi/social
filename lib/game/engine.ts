import { ARTIST_WORDS, DIAL_SCALES, IMPOSTER_WORDS, LIKELY_PROMPTS, TELEPHONE_STARTERS } from "./content"
import { drawFresh, moveOn, shuffle } from "./core"
import { isZeroDue } from "./zero"
import { isPicture, type PictureId } from "./pictures"
import {
  isShoutOver, isTeamGame, newTeamGame, teamAct, teamForce, teamNext, teamRemove, teamView, teamWaiting, type TeamGame,
} from "./team-games"
import {
  MIN_PLAYERS,
  minPlayers,
  type Action,
  type Entry,
  type GameKind,
  type GameView,
  type Scale,
  type Stroke,
  type View,
} from "./types"

type Player = { id: string; key: string; name: string; color: number; pic?: PictureId | null; score: number }

type Imposter = {
  kind: "imposter" | "artist"
  phase: "deal" | "clues" | "draw" | "vote" | "guess" | "result"
  roster: string[]
  category: string
  word: string
  imposterId: string
  options: string[]
  ready: Set<string>
  votes: Map<string, string>
  caught: boolean
  guess: string | null
  /** Undercover Artist only: who draws when, and the shared picture so far. */
  sketch: { seats: string[]; turns: string[]; turn: number; strokes: Stroke[] } | null
}
type Likely = {
  kind: "likely"
  phase: "vote" | "result" | "final"
  roster: string[]
  prompts: string[]
  round: number
  votes: Map<string, string>
  winners: { title: string; ids: string[] }[]
}
type Telephone = {
  kind: "telephone"
  phase: "play" | "reveal" | "done"
  roster: string[]
  total: number
  step: number
  deadline: number
  chains: Entry[][]
  submitted: Map<string, Entry>
  suggestions: Map<string, string[]>
  chain: number
  shown: number
}
type Dial = {
  kind: "dial"
  phase: "clue" | "slide" | "result" | "final"
  roster: string[]
  /** Who gives the clue in each round. */
  givers: string[]
  round: number
  choices: string[]
  scale: string
  clue: string
  target: number
  guesses: Map<string, number>
  scores: Map<string, number>
}
type Game = Imposter | Likely | Telephone | Dial | TeamGame

export type State = {
  v: number
  tokenSeq: number
  players: Player[]
  game: Game | null
  used: Set<string>
}

const LIKELY_ROUNDS = 10
const MAX_TELEPHONE_STEPS = 7
const SUBMIT_GRACE = 4_000
const MAX_DIAL_ROUNDS = 8
const DRAWING_LAPS = 2
const INK_COUNT = 8
export const NAME_MAX = 14
export const TEXT_MAX = 80
export const CLUE_MAX = 40

export function createState(): State {
  // Starting from the clock means phones notice if the server was restarted.
  return { v: Date.now(), tokenSeq: 0, players: [], game: null, used: new Set() }
}

// ---------- helpers ----------

const token = (s: State) => String(s.tokenSeq)

/** Imposter and Undercover Artist: one person is faking it. */
const isHiddenRole = (g: Game): g is Imposter => g.kind === "imposter" || g.kind === "artist"

function waitingOn(s: State): string[] {
  const g = s.game
  if (!g) return []
  const present = g.roster.filter((id) => s.players.some((p) => p.id === id))
  if (isTeamGame(g)) return teamWaiting(g)
  if (isHiddenRole(g)) {
    if (g.phase === "deal") return present.filter((id) => !g.ready.has(id))
    if (g.phase === "draw") return [g.sketch!.turns[g.sketch!.turn]]
    if (g.phase === "vote") return present.filter((id) => !g.votes.has(id))
    if (g.phase === "guess") return [g.imposterId]
  }
  if (g.kind === "likely" && g.phase === "vote") return present.filter((id) => !g.votes.has(id))
  if (g.kind === "dial") {
    const giver = g.givers[g.round]
    if (g.phase === "clue") return present.filter((id) => id === giver)
    if (g.phase === "slide") return present.filter((id) => id !== giver && !g.guesses.has(id))
  }
  if (g.kind === "telephone" && g.phase === "play") return present.filter((id) => !g.submitted.has(id))
  return []
}

function countVotes(votes: Map<string, string>) {
  const counts = new Map<string, number>()
  for (const target of votes.values()) counts.set(target, (counts.get(target) ?? 0) + 1)
  return counts
}

function leaders(votes: Map<string, string>): string[] {
  const counts = countVotes(votes)
  const top = Math.max(0, ...counts.values())
  return top === 0 ? [] : [...counts].filter(([, n]) => n === top).map(([id]) => id)
}

// ---------- starting games ----------

function startGame(s: State, kind: GameKind) {
  const roster = shuffle(s.players.map((p) => p.id))
  if (roster.length < minPlayers(kind)) return
  if (kind === "agents" || kind === "forehead" || kind === "zero") s.game = newTeamGame(kind, roster, s.game && isTeamGame(s.game) ? s.game : null)
  else if (kind === "imposter" || kind === "artist") {
    const lists = kind === "artist" ? ARTIST_WORDS : IMPOSTER_WORDS
    const [word] = drawFresh(s, Object.values(lists).flat(), 1)
    const [category, words] = Object.entries(lists).find(([, list]) => list.includes(word))!
    s.game = {
      kind, phase: "deal", roster, category, word,
      imposterId: roster[Math.floor(Math.random() * roster.length)],
      options: shuffle([word, ...shuffle(words.filter((w) => w !== word)).slice(0, 5)]),
      ready: new Set(), votes: new Map(), caught: false, guess: null,
      sketch: kind === "artist"
        ? { seats: roster, turns: Array.from({ length: DRAWING_LAPS }, () => roster).flat(), turn: 0, strokes: [] }
        : null,
    }
  } else if (kind === "likely") {
    s.game = {
      kind, phase: "vote", roster, round: 0,
      prompts: drawFresh(s, LIKELY_PROMPTS, LIKELY_ROUNDS),
      votes: new Map(), winners: [],
    }
  } else if (kind === "dial") {
    s.game = {
      kind, phase: "clue", roster, givers: shuffle(roster).slice(0, MAX_DIAL_ROUNDS), round: 0,
      choices: [], scale: "", clue: "", target: 0, guesses: new Map(), scores: new Map(),
    }
    dealDial(s, s.game)
  } else {
    // An odd number of steps means every chain ends on a written guess.
    const longest = Math.min(roster.length, MAX_TELEPHONE_STEPS)
    const starters = shuffle(TELEPHONE_STARTERS)
    s.game = {
      kind, phase: "play", roster,
      total: longest % 2 ? longest : longest - 1,
      step: 0, deadline: 0,
      chains: roster.map(() => []),
      submitted: new Map(),
      suggestions: new Map(roster.map((id, i) => [id, [0, 1, 2].map((k) => starters[(i * 3 + k) % starters.length])])),
      chain: 0, shown: 1,
    }
    setDeadline(s.game)
  }
  moveOn(s)
}

// ---------- dial ----------

function dealDial(s: State, g: Dial) {
  g.phase = "clue"
  g.choices = drawFresh(s, DIAL_SCALES, 3)
  g.target = 3 + Math.floor(Math.random() * 95)
  g.scale = g.clue = ""
  g.guesses = new Map()
}

function nextDial(s: State, g: Dial) {
  if (g.round + 1 >= g.givers.length) g.phase = "final"
  else {
    g.round++
    dealDial(s, g)
  }
  moveOn(s)
}

export function dialPoints(target: number, guess: number) {
  const off = Math.abs(target - guess)
  return off <= 4 ? 4 : off <= 10 ? 3 : off <= 17 ? 2 : off <= 25 ? 1 : 0
}

/** The clue giver earns the group's average, so a clue only one person gets isn't enough. */
function giverPoints(g: Dial) {
  const points = [...g.guesses.values()].map((v) => dialPoints(g.target, v))
  return points.length ? Math.round(points.reduce<number>((a, b) => a + b, 0) / points.length) : 0
}

const toScale = (text: string): Scale => {
  const [left, right] = text.split("|")
  return { left, right }
}

// ---------- telephone ----------

const modeOf = (step: number) => (step % 2 ? "drawing" : "text") as "drawing" | "text"

function setDeadline(g: Telephone) {
  const seconds = g.step === 0 ? 60 : modeOf(g.step) === "drawing" ? 90 : 60
  g.deadline = Date.now() + seconds * 1000
}

/** Which chain a player is holding at the current step: everyone passes to the next seat. */
function chainFor(g: Telephone, playerId: string) {
  const n = g.roster.length
  return (g.roster.indexOf(playerId) - g.step + n * n) % n
}

function advanceTelephone(s: State, g: Telephone) {
  for (const id of g.roster) {
    const blank: Entry = modeOf(g.step) === "drawing"
      ? { by: id, type: "drawing", strokes: [] }
      : { by: id, type: "text", text: g.step === 0 ? g.suggestions.get(id)![0] : "No idea!" }
    g.chains[chainFor(g, id)].push(g.submitted.get(id) ?? blank)
  }
  g.submitted = new Map()
  g.step++
  if (g.step >= g.total) g.phase = "reveal"
  else setDeadline(g)
  moveOn(s)
}

function cleanStrokes(input: unknown): Stroke[] {
  if (!Array.isArray(input)) return []
  let budget = 6_000 // keeps a whole game small enough to save in one go
  const out: Stroke[] = []
  for (const raw of input.slice(0, 1500)) {
    if (!raw || !Array.isArray(raw.p)) continue
    const p = (raw.p as unknown[]).slice(0, budget).map((n) => Math.max(0, Math.min(1000, Math.round(Number(n) || 0))))
    if (p.length % 2) p.pop()
    if (p.length < 2) continue
    budget -= p.length
    out.push({ c: Math.max(0, Math.min(7, Number(raw.c) | 0)), w: Math.max(2, Math.min(80, Number(raw.w) || 10)), p })
  }
  return out
}

// ---------- moving games on ----------

/** Resolves the current phase with whatever has been submitted so far. */
function resolvePhase(s: State) {
  const g = s.game
  if (!g) return
  if (isTeamGame(g)) return teamForce(s, g)
  if (isHiddenRole(g)) {
    if (g.phase === "deal") g.phase = g.sketch ? "draw" : "clues"
    else if (g.phase === "draw") {
      if (++g.sketch!.turn >= g.sketch!.turns.length) g.phase = "vote"
    }
    else if (g.phase === "vote") {
      const top = leaders(g.votes)
      g.caught = top.length === 1 && top[0] === g.imposterId
      g.phase = g.caught ? "guess" : "result"
      if (!g.caught) award(s, [g.imposterId], 2)
    } else if (g.phase === "guess") {
      g.phase = "result"
      if (g.guess === g.word) award(s, [g.imposterId], 1)
      else award(s, g.roster.filter((id) => id !== g.imposterId), 1)
    } else return
    moveOn(s)
  } else if (g.kind === "likely" && g.phase === "vote") {
    g.winners.push({ title: g.prompts[g.round], ids: leaders(g.votes) })
    g.phase = "result"
    moveOn(s)
  } else if (g.kind === "telephone" && g.phase === "play") {
    advanceTelephone(s, g)
  } else if (g.kind === "dial" && g.phase === "clue") {
    nextDial(s, g) // the clue giver has wandered off, so skip their turn
  } else if (g.kind === "dial" && g.phase === "slide") {
    const add = (id: string, points: number) => g.scores.set(id, (g.scores.get(id) ?? 0) + points)
    for (const [id, value] of g.guesses) add(id, dialPoints(g.target, value))
    add(g.givers[g.round], giverPoints(g))
    g.phase = "result"
    moveOn(s)
  }
}

function award(s: State, ids: string[], points: number) {
  for (const p of s.players) if (ids.includes(p.id)) p.score += points
}

function next(s: State) {
  const g = s.game
  if (!g) return
  if (isTeamGame(g)) return teamNext(s, g)
  if (isHiddenRole(g)) {
    if (g.phase === "clues") {
      g.phase = "vote"
      moveOn(s)
    } else if (g.phase === "result") startGame(s, g.kind)
  } else if (g.kind === "likely" && g.phase === "result") {
    if (g.round + 1 >= g.prompts.length) g.phase = "final"
    else {
      g.round++
      g.votes = new Map()
      g.phase = "vote"
    }
    moveOn(s)
  } else if (g.kind === "telephone" && g.phase === "reveal") {
    if (g.shown < g.chains[g.chain].length) g.shown++
    else if (g.chain + 1 < g.chains.length) {
      g.chain++
      g.shown = 1
    } else g.phase = "done"
    moveOn(s)
  } else if (g.kind === "dial" && g.phase === "result") {
    nextDial(s, g)
  }
}

function isFinished(g: Game | null) {
  return !g || (g.phase === "result" && isHiddenRole(g)) || g.phase === "final" || g.phase === "done" || g.phase === "over"
}

function removePlayer(s: State, id: string) {
  s.players = s.players.filter((p) => p.id !== id)
  const g = s.game
  if (!g) return
  if (g.kind !== "telephone") {
    g.roster = g.roster.filter((x) => x !== id)
    // A vote for someone who has gone doesn't count, so those voters choose again.
    if (g.phase === "vote") {
      g.votes.delete(id)
      for (const [voter, target] of g.votes) if (target === id) g.votes.delete(voter)
    }
  }
  if (g.kind === "dial") {
    g.guesses.delete(id)
    const wasGiving = g.phase === "clue" && g.givers[g.round] === id
    g.givers = g.givers.filter((x, i) => x !== id || i <= g.round)
    if (wasGiving) nextDial(s, g)
  }
  if (g.kind === "artist" && g.phase === "draw" && g.imposterId !== id) {
    const k = g.sketch!
    const wasDrawing = k.turns[k.turn] === id
    k.turns = k.turns.filter((x, i) => x !== id || i <= k.turn)
    if (wasDrawing) resolvePhase(s)
  }
  const teamsBroken = isTeamGame(g) && teamRemove(s, g, id)
  if (teamsBroken || s.players.length < MIN_PLAYERS || (isHiddenRole(g) && g.phase !== "result" && g.imposterId === id)) {
    s.game = null
    moveOn(s)
  }
}

// ---------- public API ----------

/** Has the drawing timer run out? */
export function isDue(s: State) {
  const g = s.game
  if (g?.kind === "forehead") return isShoutOver(g)
  if (g?.kind === "zero") return isZeroDue(g)
  return g?.kind === "telephone" && g.phase === "play" && Date.now() > g.deadline + SUBMIT_GRACE
}

export function tick(s: State) {
  if (isDue(s)) {
    resolvePhase(s)
    s.v++
  }
}

/** Everyone's picture is different, because the TV often shows it without a name. */
const isFree = (s: State, pic: PictureId, id?: string) => !s.players.some((p) => p.pic === pic && p.id !== id)

export function join(s: State, rawName: unknown, online: Set<string>, pic?: unknown): { key: string } | { error: string } {
  const name = String(rawName ?? "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX)
  if (!name) return { error: "Enter your name to join." }
  const existing = s.players.find((p) => p.name.toLowerCase() === name.toLowerCase())
  if (existing) {
    // Same person coming back from another browser, unless that name is in use right now.
    if (online.has(existing.key)) return { error: `${existing.name} is already playing. Try another name.` }
    s.v++
    return { key: existing.key }
  }
  if (s.players.length >= 16) return { error: "The game is full." }
  const taken = s.players.map((p) => p.color)
  const color = Array.from({ length: 16 }, (_, i) => i).find((i) => !taken.includes(i)) ?? 0
  const player: Player = {
    id: crypto.randomUUID().slice(0, 8), key: crypto.randomUUID(),
    name, color, score: 0, pic: isPicture(pic) && isFree(s, pic) ? pic : null,
  }
  s.players.push(player)
  s.v++
  return { key: player.key }
}

export function act(s: State, key: string, a: Action) {
  const me = s.players.find((p) => p.key === key)
  if (!me) return
  s.v++
  if (a.type === "start") {
    if (isFinished(s.game) && ["imposter", "likely", "telephone", "dial", "artist", "agents", "forehead", "zero"].includes(a.game)) startGame(s, a.game)
    return
  }
  if (a.type === "picture") {
    if (a.pic === null || (isPicture(a.pic) && isFree(s, a.pic, me.id))) me.pic = a.pic
    return
  }
  if (a.type === "end") {
    s.game = null
    return moveOn(s)
  }
  if (a.type === "leave" || a.type === "remove") {
    removePlayer(s, a.type === "leave" ? me.id : a.id)
  } else {
    const g = s.game
    if (!g || a.token !== token(s)) return
    if (a.type === "next") return next(s)
    if (a.type === "force") return resolvePhase(s)
    if (!g.roster.includes(me.id)) return
    if (isTeamGame(g)) return teamAct(s, g, me.id, a)
    if (a.type === "submit" && g.kind === "artist" && g.phase === "draw" && g.sketch!.turns[g.sketch!.turn] === me.id) {
      const [line] = cleanStrokes(a.strokes)
      if (!line) return
      g.sketch!.strokes.push({ ...line, w: 12, c: g.sketch!.seats.indexOf(me.id) % INK_COUNT })
      return resolvePhase(s)
    }
    if (a.type === "ready" && isHiddenRole(g) && g.phase === "deal") g.ready.add(me.id)
    if (a.type === "vote" && (isHiddenRole(g) || g.kind === "likely") && g.phase === "vote" && g.roster.includes(a.target)) {
      if (isHiddenRole(g) && a.target === me.id) return
      g.votes.set(me.id, a.target)
    }
    if (a.type === "guess" && isHiddenRole(g) && g.phase === "guess" && me.id === g.imposterId && g.options.includes(a.word)) {
      g.guess = a.word
      return resolvePhase(s)
    }
    if (a.type === "submit" && g.kind === "dial" && g.phase === "clue" && me.id === g.givers[g.round]) {
      const clue = String(a.text ?? "").trim().slice(0, CLUE_MAX)
      const scale = g.choices[Number(a.choice)]
      if (!clue || !scale) return
      g.choices.forEach((c) => c !== scale && s.used.delete(c)) // the others can come up again
      g.clue = clue
      g.scale = scale
      g.phase = "slide"
      return moveOn(s)
    }
    if (a.type === "slide" && g.kind === "dial" && g.phase === "slide" && me.id !== g.givers[g.round] && Number.isFinite(a.value)) {
      g.guesses.set(me.id, Math.max(0, Math.min(100, Math.round(a.value))))
    }
    if (a.type === "submit" && g.kind === "telephone" && g.phase === "play") {
      if (modeOf(g.step) === "drawing") g.submitted.set(me.id, { by: me.id, type: "drawing", strokes: cleanStrokes(a.strokes) })
      else {
        const text = String(a.text ?? "").trim().slice(0, TEXT_MAX)
        if (text) g.submitted.set(me.id, { by: me.id, type: "text", text })
      }
    }
  }
  // Everyone's in? Move on automatically.
  const g = s.game
  const collecting = g && (g.phase === "deal" || g.phase === "vote" || g.phase === "play" || g.phase === "slide")
  if (collecting && waitingOn(s).length === 0) resolvePhase(s)
}

/** What one phone (or the TV, when key is null) is allowed to see. */
export function viewFor(s: State, key: string | null, online: Set<string>): View {
  const me = s.players.find((p) => p.key === key)?.id ?? null
  return {
    v: s.v,
    // Changes whenever this view would, including when someone's phone goes to sleep.
    tag: [s.v, me ?? "", ...s.players.map((p) => (online.has(p.key) ? 1 : 0))].join("."),
    me,
    players: s.players.map(({ id, key: k, name, color, pic, score }) => ({ id, name, color, pic: pic ?? null, score, online: online.has(k) })),
    game: s.game ? gameView(s, s.game, me) : null,
  }
}

function gameView(s: State, g: Game, me: string | null): GameView {
  const base = { token: token(s), roster: g.roster, waiting: waitingOn(s) }
  const playing = me !== null && g.roster.includes(me)
  if (isTeamGame(g)) return teamView(g, me, base)
  if (isHiddenRole(g)) {
    const unmasked = g.phase === "guess" || g.phase === "result"
    const imposter = me === g.imposterId
    return {
      ...base, kind: g.kind, phase: g.phase, category: g.category,
      sketch: g.sketch
        ? {
            strokes: g.sketch.strokes, seats: g.sketch.seats, laps: DRAWING_LAPS,
            drawer: g.phase === "draw" ? g.sketch.turns[g.sketch.turn] : null,
            lap: Math.min(DRAWING_LAPS, Math.floor((g.sketch.turn / g.sketch.turns.length) * DRAWING_LAPS) + 1),
          }
        : null,
      role: playing ? { imposter, word: imposter ? null : g.word } : null,
      myVote: (me && g.votes.get(me)) ?? null,
      options: g.phase === "guess" ? g.options : null,
      imposterId: unmasked ? g.imposterId : null,
      result: g.phase === "result"
        ? { word: g.word, votes: Object.fromEntries(g.votes), caught: g.caught, guess: g.guess }
        : null,
    }
  }
  if (g.kind === "likely") {
    return {
      ...base, kind: g.kind, phase: g.phase,
      round: g.round + 1, total: g.prompts.length, prompt: g.prompts[g.round],
      myVote: (me && g.votes.get(me)) ?? null,
      tally: g.phase === "result"
        ? [...countVotes(g.votes)].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count)
        : null,
      awards: g.phase === "final"
        ? g.roster
            .map((id) => ({ id, titles: g.winners.filter((w) => w.ids.includes(id)).map((w) => w.title) }))
            .sort((a, b) => b.titles.length - a.titles.length)
        : null,
    }
  }
  if (g.kind === "dial") {
    const giver = g.givers[g.round]
    const revealed = g.phase === "result" || g.phase === "final"
    return {
      ...base, kind: g.kind, phase: g.phase, round: g.round + 1, total: g.givers.length, giver,
      choices: g.phase === "clue" && me === giver ? g.choices.map(toScale) : null,
      scale: g.scale ? toScale(g.scale) : null,
      clue: g.clue || null,
      target: revealed || me === giver ? g.target : null,
      myGuess: me ? (g.guesses.get(me) ?? null) : null,
      guesses: revealed ? [...g.guesses].map(([id, value]) => ({ id, value, points: dialPoints(g.target, value) })) : null,
      giverPoints: revealed ? giverPoints(g) : 0,
      scores: g.roster.map((id) => ({ id, score: g.scores.get(id) ?? 0 })).sort((a, b) => b.score - a.score),
    }
  }
  const holding = playing && g.phase === "play" ? g.chains[chainFor(g, me)] : null
  return {
    ...base, kind: g.kind, phase: g.phase,
    step: g.step + 1, total: g.total, mode: modeOf(g.step),
    msLeft: Math.max(0, g.deadline - Date.now()),
    source: holding?.at(-1) ?? null,
    suggestions: (g.step === 0 && me && g.suggestions.get(me)) || [],
    reveal: g.phase === "reveal"
      ? { chain: g.chain + 1, chains: g.chains.length, entries: g.chains[g.chain].slice(0, g.shown), length: g.chains[g.chain].length }
      : null,
  }
}
