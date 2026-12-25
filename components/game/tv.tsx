"use client"

import { useParty } from "@/hooks/use-party"
import type { DialView, ImposterView, LikelyView, TelephoneView, View } from "@/lib/game/types"
import { Avatar, Countdown, EntryBody, GAMES, nameList, playerOf } from "./bits"
import { Dial } from "./dial"
import { ArtistTv } from "./tv-artist"
import { AgentsTv, ForeheadTv } from "./tv-teams"
import { ZeroTv } from "./tv-zero"
import { Lead, Progress, Title } from "./tv-bits"

type Props<G> = { view: View; game: G; at: number }

export function Tv({ address, code, qr, hosted }: { address: string; code: string | null; qr: string; hosted: boolean }) {
  const { view, at, lost } = useParty(code)
  const game = view?.game
  return (
    // Sized from the screen so it reads from the sofa on a laptop or a big TV.
    <main className="relative flex h-dvh flex-col overflow-hidden text-[clamp(14px,min(1.5vw,2.4vh),44px)]">
      {lost && <p role="status" className="absolute inset-x-0 top-0 bg-accent p-1 text-center text-accent-foreground">Connection lost. Trying again…</p>}
      <div className="flex min-h-0 flex-1 flex-col px-[1.6em] pt-[1.4em] pb-[0.8em]">
      {view && !game && <Welcome {...{ view, address, code, qr, hosted }} />}
      {view && game && (
        <>
          <header className="flex items-baseline justify-between text-muted-foreground">
            <span className="font-heading text-[1.4em] font-bold text-foreground">{GAMES[game.kind].name}</span>
            <span>Join at {address}{code && `, code ${code}`}</span>
          </header>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.4em] text-center">
            {(game.kind === "imposter" || (game.kind === "artist" && game.phase === "deal")) && <ImposterTv {...{ view, game, at }} />}
            {game.kind === "artist" && game.phase !== "deal" && <ArtistTv {...{ view, game }} />}
            {game.kind === "agents" && <AgentsTv {...{ view, game }} />}
            {game.kind === "zero" && <ZeroTv {...{ view, game, at }} />}
            {game.kind === "forehead" && <ForeheadTv {...{ view, game, at }} />}
            {game.kind === "likely" && <LikelyTv {...{ view, game, at }} />}
            {game.kind === "dial" && <DialTv {...{ view, game, at }} />}
            {game.kind === "telephone" && <TelephoneTv {...{ view, game, at }} />}
          </div>
        </>
      )}
      </div>
      <div aria-hidden className="band-reindeer h-[6.4em] shrink-0" />
    </main>
  )
}

function Welcome({ view, address, code, qr, hosted }: { view: View; address: string; code: string | null; qr: string; hosted: boolean }) {
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[1fr_auto] items-center gap-[4em] px-[2em]">
      <div>
        <h1 className="font-heading text-[5em] leading-[0.95] font-bold text-balance">Family games night</h1>
        <p className="mt-[1em] text-[1.4em] text-muted-foreground">
          {view.players.length < 3 ? "Scan the code with your phone camera to join." : "Everyone in? Pick a game on any phone."}
        </p>
        <ul className="mt-[1.8em] flex flex-wrap gap-x-[1.6em] gap-y-[0.8em] text-[1.5em]">
          {view.players.map((p) => (
            <li key={p.id} className="arrive flex items-center gap-[0.5em]"><Avatar player={p} className="size-[1.8em]" />{p.name}</li>
          ))}
        </ul>
      </div>
      <div className="text-center">
        <div className="felt mx-auto w-fit rounded-xl bg-white p-[0.3em] text-background">
          {/* eslint-disable-next-line @next/next/no-img-element -- an inline SVG, nothing to optimise */}
          <img src={qr} alt={`QR code for ${address}`} className="w-[20em]" />
        </div>
        <p className="mt-[0.7em] text-[1.3em] font-medium">{address}</p>
        {code && <p className="text-[1.3em]">Code <strong className="tracking-wider">{code}</strong></p>}
        {!hosted && <p className="text-muted-foreground">Use the home wifi</p>}
      </div>
    </div>
  )
}

function ImposterTv({ view, game }: Props<ImposterView>) {
  if (game.phase === "deal") return <><Title>Look at your phone</Title><Lead>{game.kind === "artist" ? "One of you doesn't know what you're drawing. Give nothing away." : "One of you is the imposter. Give nothing away."}</Lead><Progress view={view} game={game} /></>
  if (game.phase === "clues") {
    return (
      <>
        <Lead>The category is</Lead>
        <Title>{game.category}</Title>
        <Lead>Take turns to say one word about the secret. Go round twice, then vote.</Lead>
        <ol className="flex flex-wrap justify-center gap-[1em]">
          {game.roster.map((id, i) => (
            <li key={id} className="flex items-center gap-[0.5em] text-[1.4em]"><span className="font-heading font-bold text-accent">{i + 1}</span>{playerOf(view, id).name}</li>
          ))}
        </ol>
      </>
    )
  }
  if (game.phase === "vote") return <><Title>Who&apos;s the imposter?</Title><Lead>Argue it out, then vote on your phone.</Lead><Progress view={view} game={game} /></>
  const imposter = playerOf(view, game.imposterId!).name
  if (game.phase === "guess") {
    return (
      <>
        <Title>Got you, {imposter}!</Title>
        <Lead>Can they steal a point by picking the right word?</Lead>
        <ul className="grid grid-cols-3 gap-[0.8em] text-[1.5em]">{game.options!.map((w) => <li key={w} className="felt rounded-xl bg-card px-[1.2em] py-[0.6em]">{w}</li>)}</ul>
      </>
    )
  }
  const { word, votes, caught, guess } = game.result!
  return (
    <>
      <Title>{!caught ? `${imposter} fooled you all!` : guess === word ? `${imposter} stole it!` : `${imposter} got caught!`}</Title>
      <Lead>
        The word was <strong className="text-foreground">{word}</strong>.
        {caught && guess && guess !== word && ` ${imposter} guessed ${guess}.`}
        {!caught && ` ${imposter} was the imposter all along.`}
      </Lead>
      <ul className="grid grid-cols-4 gap-x-[2.4em] gap-y-[1em] text-left">
        {game.roster.map((id) => {
          const p = playerOf(view, id)
          return (
            <li key={id} className="flex items-center gap-[0.7em]">
              <Avatar player={p} className="size-[2.6em]" />
              <span>
                <span className="block text-[1.15em] font-medium">{p.name}, {p.score} {p.score === 1 ? "pt" : "pts"}</span>
                <span className="text-muted-foreground">{votes[id] ? `voted ${playerOf(view, votes[id]).name}` : "didn't vote"}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function LikelyTv({ view, game }: Props<LikelyView>) {
  if (game.phase === "vote") {
    return <><Lead>Question {game.round} of {game.total}. Who&apos;s most likely to…</Lead><Title>{game.prompt}?</Title><Progress view={view} game={game} /></>
  }
  if (game.phase === "result") {
    const top = game.tally![0]?.count ?? 0
    const winners = game.tally!.filter((t) => t.count === top).map((t) => t.id)
    return (
      <>
        <Lead>Most likely to {game.prompt}</Lead>
        <Title>{winners.length ? nameList(view, winners) : "Nobody voted"}</Title>
        <ul className="flex w-[32em] flex-col gap-[0.5em] text-left">
          {game.tally!.map((t) => (
            <li key={t.id} className="grid grid-cols-[2.2em_8em_1fr_1.5em] items-center gap-[0.7em]">
              <Avatar player={playerOf(view, t.id)} className="size-[2.2em]" />
              <span className="truncate text-[1.1em]">{playerOf(view, t.id).name}</span>
              <span className={`h-[1.3em] rounded-md ${t.count === top ? "bg-accent" : "bg-secondary"}`} style={{ width: `${(t.count / top) * 100}%` }} />
              <span className="font-heading text-[1.3em] font-bold">{t.count}</span>
            </li>
          ))}
        </ul>
      </>
    )
  }
  return (
    <>
      <h1 className="font-heading text-[3em] leading-none font-bold">The family awards</h1>
      <ul className="grid grid-cols-4 gap-x-[2em] gap-y-[1.4em] text-left">
        {game.awards!.map((a) => (
          <li key={a.id}>
            <span className="flex items-center gap-[0.5em] text-[1.2em] font-medium"><Avatar player={playerOf(view, a.id)} className="size-[2em]" />{playerOf(view, a.id).name}</span>
            <span className="mt-[0.4em] block text-pretty text-muted-foreground">
              {a.titles.length ? `Most likely to ${a.titles.slice(0, 3).join("; ")}${a.titles.length > 3 ? `; and ${a.titles.length - 3} more` : ""}` : "Suspiciously innocent"}
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

function DialTv({ view, game }: Props<DialView>) {
  const giver = playerOf(view, game.giver).name
  if (game.phase === "clue") {
    return <><Lead>Round {game.round} of {game.total}</Lead><Title>{giver} is thinking of a clue</Title><Lead>They can see a hidden spot on a scale. Everyone else has to find it.</Lead></>
  }
  if (game.phase === "slide") {
    return (
      <>
        <Lead>{giver}&apos;s clue is</Lead>
        <Title>{game.clue}</Title>
        <Dial scale={game.scale!} className="max-w-[46em] text-[1.3em]" />
        <Progress view={view} game={{ roster: game.roster.filter((id) => id !== game.giver), waiting: game.waiting }} />
      </>
    )
  }
  if (game.phase === "result") {
    // Guesses that land close together stack upwards so every face can be seen.
    const rows: number[] = []
    const pins = [...game.guesses!].sort((a, b) => a.value - b.value).map((g) => {
      let row = rows.findIndex((last) => g.value - last >= 6)
      if (row === -1) row = rows.length
      rows[row] = g.value
      return { ...g, row }
    })
    const tall = rows.length > 3 // a tall stack takes the line above the clue, and shrinks to fit
    const size = Math.min(2, (tall ? 6.6 : 4.4) / rows.length)
    return (
      <div className="flex w-full flex-col items-center gap-[0.8em]">
        {!tall && <Lead>{giver}&apos;s clue was</Lead>}
        <h1 className={`font-heading leading-none font-bold ${game.clue!.length > 24 ? "text-[2.2em]" : "text-[3em]"}`}>{game.clue}</h1>
        <Dial scale={game.scale!} target={game.target} className="max-w-[46em] text-[1.2em]">
          <div className="relative mb-[0.4em]" style={{ height: `${Math.max(1, rows.length) * size}em` }}>
            {pins.map((g) => (
              <span key={g.id} className="arrive absolute" style={{ left: `${g.value}%`, bottom: `${g.row * size}em`, width: `${size}em`, height: `${size}em`, marginLeft: `${-size / 2}em` }}>
                <Avatar player={playerOf(view, g.id)} className={`size-full ${size < 1.4 ? "border-0 text-[0.7em]" : ""}`} />
              </span>
            ))}
          </div>
        </Dial>
        <Scores view={view} game={game} />
      </div>
    )
  }
  const top = game.scores.filter((s) => s.score === game.scores[0].score).map((s) => s.id)
  return <><Lead>On the same wavelength as everyone</Lead><Title>{nameList(view, top)}</Title><Scores view={view} game={game} /></>
}

function Scores({ view, game }: { view: View; game: DialView }) {
  return (
    <ol className="grid grid-cols-4 gap-x-[2.4em] gap-y-[0.8em] text-left">
      {game.scores.map(({ id, score }) => {
        const points = id === game.giver ? game.giverPoints : game.guesses!.find((g) => g.id === id)?.points
        return (
          <li key={id} className="flex items-center gap-[0.7em]">
            <Avatar player={playerOf(view, id)} className="size-[2.4em]" />
            <span>
              <span className="block text-[1.15em] font-medium">{playerOf(view, id).name}, {score}</span>
              {game.phase === "result" && <span className="text-muted-foreground">{points === undefined ? "no guess" : `+${points}${id === game.giver ? " for the clue" : ""}`}</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

function TelephoneTv({ view, game, at }: Props<TelephoneView>) {
  if (game.phase === "play") {
    return (
      <>
        <Lead>Turn {game.step} of {game.total}</Lead>
        <Title>{game.step === 1 ? "Write something fun to draw" : game.mode === "drawing" ? "Draw what it says" : "Guess the drawing"}</Title>
        <Countdown endsAt={at + game.msLeft} className="text-[4em] leading-none" />
        <Progress view={view} game={game} />
      </>
    )
  }
  if (game.phase === "done") return <><Title>That&apos;s all of them!</Title><Lead>Play again or pick another game on your phone.</Lead></>

  const { entries, chain, chains } = game.reveal!
  const last = entries[entries.length - 1]
  return (
    <>
      <Lead>
        Story {chain} of {chains}. {playerOf(view, last.by).name} {entries.length === 1 ? "started with" : last.type === "drawing" ? "drew" : "guessed"}
      </Lead>
      <div key={game.token} className="arrive flex min-h-0 flex-1 items-center justify-center">
        <EntryBody entry={last} drawing="h-full max-h-[60vh]" text="max-w-[20ch] text-[4.2em] leading-[1.05]" />
      </div>
      <ol className="flex h-[7.5em] items-stretch justify-center gap-[0.8em]">
        {entries.slice(0, -1).map((e, i) => (
          <li key={i} className="flex w-[7.5em] items-center justify-center overflow-hidden rounded-xl bg-card">
            <EntryBody entry={e} drawing="size-full" text="line-clamp-5 p-[0.4em] text-[0.95em] leading-tight" />
          </li>
        ))}
      </ol>
    </>
  )
}
