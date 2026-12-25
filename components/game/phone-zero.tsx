"use client"

import { useEffect, useMemo, useState } from "react"
import { Shuffle } from "lucide-react"
import { Input } from "@/components/ui/input"
import type { ZeroView } from "@/lib/game/types"
import { Countdown } from "./bits"
import { Actions, BigButton, Message, PlayAgain, WaitingOn, type PhoneProps } from "./phone"
import { TeamPicker, TEAMS } from "./teams"
import { outcome, turnName } from "./zero-bits"

export function ZeroPhone(props: PhoneProps<ZeroView>) {
  const { view, game, at, act } = props
  if (game.phase === "teams") return <TeamPicker {...props} />
  if (game.phase === "category") return <PickCategory {...props} />
  if (game.phase === "over") {
    return (
      <>
        <Message title={game.winner === game.myTeam ? "Your team won!" : "Your team lost"}>
          <p>{turnName(game.history[game.history.length - 1])} finished it. Red {game.scores[0]}, Blue {game.scores[1]}.</p>
        </Message>
        <PlayAgain kind="zero" act={act} />
      </>
    )
  }
  const mine = game.turn === game.myTeam
  const last = game.history[game.history.length - 1]
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        {TEAMS.map((t, i) => (
          <p key={t.name} className={`felt rounded-xl px-4 py-2.5 ${t.bg} ${game.turn === i ? "" : "opacity-50"}`}>
            {t.name}{game.myTeam === i && " (you)"}<span className="font-heading block text-3xl leading-tight font-bold tabular-nums">{game.scores[i]}</span>
          </p>
        ))}
      </div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-muted-foreground">{mine ? "Your team's turn" : `${TEAMS[game.turn].name}'s turn`}</p>
          <h1 className="font-heading text-2xl leading-tight font-bold text-balance">{game.title}</h1>
        </div>
        <Countdown endsAt={at + game.msLeft} className="text-2xl" />
      </div>
      {last && (
        <p className="felt rounded-xl bg-card px-4 py-3" role="status"><span className="font-medium">{turnName(last)}</span><span className="block text-muted-foreground">{outcome(last)}</span></p>
      )}
      {mine ? <Answer key={game.token} {...props} /> : (
        <>
          <p className="my-auto text-center text-lg text-pretty text-muted-foreground">Plan your next answer. No helping them, and no looking things up.</p>
          <Actions><WaitingOn {...{ view, game, act }} /></Actions>
        </>
      )}
    </>
  )
}

function PickCategory({ game, act }: PhoneProps<ZeroView>) {
  const pick = (id: string) => act({ type: "category", token: game.token, id })
  return (
    <>
      <div>
        <h1 className="font-heading text-3xl font-bold">Pick a category</h1>
        <p className="mt-1 text-pretty text-muted-foreground">Agree on one together. Anyone can tap it, and it lasts the whole game.</p>
      </div>
      <BigButton onClick={() => pick("random")}><Shuffle />Surprise us</BigButton>
      {([["country", "International caps"], ["club", "League appearances for a club"]] as const).map(([kind, title]) => (
        <section key={kind}>
          <h2 className="mb-2 text-muted-foreground">{title}</h2>
          <div className="grid grid-cols-2 gap-2">
            {game.menu.filter((c) => c.kind === kind).map((c) => (
              <button key={c.id} type="button" onClick={() => pick(c.id)}
                className="felt min-h-13 rounded-xl bg-card px-4 py-2 text-left leading-tight font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring active:bg-secondary">{c.label}</button>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}

const LETTERS: Record<string, string> = { ø: "o", ł: "l", đ: "d", ð: "d", ß: "ss", æ: "ae", œ: "oe", ı: "i", þ: "th" }
/** So "odegaard", "Ødegaard" and "O'Shea" or "oshea" all match. */
const fold = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'’.]/g, "").replace(/[øłđðßæœıþ]/g, (c) => LETTERS[c]).replace(/[^a-z0-9]+/g, " ").trim()

type Entry = { name: string; words: string[] }
let loading: Promise<Entry[]> | null = null
/** Fetched once per phone. It has every player, so it gives no hint about who's a good answer. */
function loadNames() {
  loading ??= fetch("/football-names.json")
    .then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<string[]> })
    .then((names) => names.map((name) => ({ name, words: fold(name).split(" ") })))
    .catch((e) => { loading = null; throw e })
  return loading
}

function search(entries: Entry[], text: string) {
  const typed = fold(text).split(" ").filter(Boolean)
  if (typed.join("").length < 3) return []
  // Whole words first, so "Son" finds Son Heung-min before every Sonny.
  const score = (e: Entry) => typed.filter((t) => e.words.includes(t)).length
  return entries.filter((e) => typed.every((t) => e.words.some((w) => w.startsWith(t)))).sort((a, b) => score(b) - score(a)).map((e) => e.name)
}

function Answer({ game, act }: PhoneProps<ZeroView>) {
  const [entries, setEntries] = useState<Entry[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [text, setText] = useState("")
  const [chosen, setChosen] = useState<string | null>(null)
  useEffect(() => {
    let gone = false
    loadNames().then((n) => { if (!gone) setEntries(n) }, () => { if (!gone) setFailed(true) })
    return () => { gone = true }
  }, [])
  const found = useMemo(() => (entries ? search(entries, text) : []), [entries, text])
  const used = new Set(game.history.map((h) => h.name))
  const enough = fold(text).replace(/ /g, "").length >= 3

  if (chosen) {
    return (
      <>
        <Message title={chosen}>Is that your team&apos;s answer?</Message>
        <Actions>
          <BigButton onClick={() => act({ type: "answer", token: game.token, name: chosen })}>Lock it in</BigButton>
          <BigButton variant="secondary" onClick={() => setChosen(null)}>Pick someone else</BigButton>
        </Actions>
      </>
    )
  }
  return (
    <>
      <div className="flex flex-col gap-2">
        <Input aria-label="Player's name" placeholder="Type a player's name" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" autoCorrect="off" spellCheck={false}
          className="h-14 rounded-xl px-4 text-lg md:text-lg" />
        {failed ? <p role="alert" className="text-destructive">Couldn&apos;t load the player list. Refresh the page to try again.</p>
          : !enough ? <p className="text-pretty text-muted-foreground">Talk it over, then one of you answers. They must have played in the Premier League. Up to 180 counts, and landing between 0 and -10 wins.</p>
          : entries && found.length === 0 && <p className="text-pretty text-muted-foreground">Nobody by that name. Try just their surname.</p>}
        <ul className="flex flex-col gap-1.5">
          {found.slice(0, 8).map((name) => (
            <li key={name}>
              <button type="button" disabled={used.has(name)} onClick={() => setChosen(name)}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg bg-card px-4 text-left text-lg outline-none focus-visible:ring-3 focus-visible:ring-ring active:bg-secondary disabled:text-muted-foreground">
                <span className="min-w-0 truncate">{name}</span>{used.has(name) && <span className="shrink-0 text-sm">already used</span>}
              </button>
            </li>
          ))}
        </ul>
        {found.length > 8 && <p className="text-sm text-muted-foreground">Keep typing to see fewer names.</p>}
      </div>
    </>
  )
}
