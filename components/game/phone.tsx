"use client"

import { useState, type ReactNode } from "react"
import { X } from "lucide-react"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useParty } from "@/hooks/use-party"
import { MIN_PLAYERS, minPlayers, type Action, type GameKind, type GameView, type View } from "@/lib/game/types"
import { Avatar, GAMES, nameList, playerOf } from "./bits"
import { AgentsPhone } from "./phone-agents"
import { PictureScreen } from "./phone-picture"
import { DialPhone } from "./phone-dial"
import { ForeheadPhone } from "./phone-forehead"
import { ZeroPhone } from "./phone-zero"
import { ImposterPhone } from "./phone-imposter"
import { LikelyPhone } from "./phone-likely"
import { TelephonePhone } from "./phone-telephone"

export type PhoneProps<G extends GameView = GameView> = {
  view: View
  game: G
  me: string
  at: number
  act: (action: Action) => void
}

export function Phone({ needsCode, givenCode }: { needsCode: boolean; givenCode: string }) {
  const { view, at, lost, act, join } = useParty()
  // Opens by itself for anyone without a picture yet, unless they've said no.
  const [choosing, setChoosing] = useState<boolean | null>(null)
  if (!view) {
    return <Screen><p className="m-auto text-muted-foreground">{lost ? "Can't reach the game. Check your connection." : "Joining…"}</p></Screen>
  }
  if (!view.me) return <Join {...{ join, needsCode, givenCode }} />

  const { game, me } = view
  if (!game?.roster.includes(me) && (choosing ?? !playerOf(view, me).pic)) {
    return <Screen><PictureScreen view={view} act={(a) => { setChoosing(true); return act(a) }} onDone={() => setChoosing(false)} /></Screen>
  }
  return (
    <Screen playing={!!game?.roster.includes(me)}>
      {lost && <p role="status" className="rounded-lg bg-accent px-3 py-2 text-center text-sm font-medium text-accent-foreground">Connection lost. Trying again…</p>}
      <Header view={view} act={act} onPicture={() => setChoosing(true)} />
      {!game && <Lobby view={view} act={act} />}
      {game && !game.roster.includes(me) && (
        <Message title="A game is under way">You&apos;re in. You&apos;ll join when the next one starts, so watch the TV for now.</Message>
      )}
      {game && game.roster.includes(me) && (
        game.kind === "telephone" ? <TelephonePhone {...{ view, game, me, at, act }} />
        : game.kind === "likely" ? <LikelyPhone {...{ view, game, me, at, act }} />
        : game.kind === "agents" ? <AgentsPhone {...{ view, game, me, at, act }} />
        : game.kind === "zero" ? <ZeroPhone {...{ view, game, me, at, act }} />
        : game.kind === "forehead" ? <ForeheadPhone {...{ view, game, me, at, act }} />
        : game.kind === "dial" ? <DialPhone {...{ view, game, me, at, act }} />
        : <ImposterPhone {...{ view, game, me, at, act }} />
      )}
    </Screen>
  )
}

/** `playing` swaps the reindeer for a slim band, leaving more room for the game. */
function Screen({ playing = false, children }: { playing?: boolean; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div aria-hidden className="shrink-0 bg-[#0d2a1b] pt-[env(safe-area-inset-top)]">
        <div className={playing ? "band-zigzag h-6" : "band-reindeer h-19"} />
      </div>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {children}
      </main>
    </div>
  )
}

export function Message({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="arrive my-auto text-center">
      <h1 className="font-heading text-3xl font-bold text-balance">{title}</h1>
      {children && <div className="mt-3 text-lg text-pretty text-muted-foreground">{children}</div>}
    </div>
  )
}

export function BigButton({ className = "", ...props }: React.ComponentProps<typeof Button>) {
  const patch = !props.variant || props.variant === "default" || props.variant === "secondary"
  return <Button className={`h-14 w-full rounded-xl text-lg font-semibold ${patch ? "felt" : ""} ${className}`} {...props} />
}

/** Sits at the bottom of the screen, within thumb reach. */
export function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-auto flex flex-col gap-2 pt-2">{children}</div>
}

export function Confirm({ open, onOpenChange, title, body, confirm, onConfirm }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; body: string; confirm: string; onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl font-bold">{title}</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-12 text-base">Cancel</AlertDialogCancel>
          <AlertDialogAction className="h-12 text-base" onClick={() => { onOpenChange(false); onConfirm() }}>{confirm}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Shows who is holding things up, with a way past anyone who has wandered off. */
export function WaitingOn({ view, game, act }: Pick<PhoneProps, "view" | "game" | "act">) {
  const [asking, setAsking] = useState(false)
  if (!game.waiting.length) return null
  return (
    <div className="flex flex-col items-center gap-1 text-center text-muted-foreground">
      <p>Waiting for {nameList(view, game.waiting)}</p>
      <Button variant="link" className="h-11 text-base text-foreground underline" onClick={() => setAsking(true)}>Skip waiting</Button>
      <Confirm
        open={asking} onOpenChange={setAsking}
        title="Move on without them?" body={`The game will carry on without ${nameList(view, game.waiting)} for this turn.`}
        confirm="Move on" onConfirm={() => act({ type: "force", token: game.token })}
      />
    </div>
  )
}

/** A big tappable list of people, used for every vote. */
export function PlayerPicker({ view, ids, selected, onPick }: { view: View; ids: string[]; selected: string | null; onPick: (id: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {view.players.filter((p) => ids.includes(p.id)).map((p) => (
        <button
          key={p.id} type="button" aria-pressed={selected === p.id} onClick={() => onPick(p.id)}
          className="flex min-h-15 min-w-0 items-center gap-2.5 rounded-xl felt border-2 border-transparent bg-card px-3 text-left text-lg font-medium outline-none focus-visible:border-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground"
        >
          <Avatar player={p} />
          <span className="min-w-0 truncate">{p.name}{p.id === view.me && " (you)"}</span>
        </button>
      ))}
    </div>
  )
}

export function PlayAgain({ kind, act }: { kind: GameKind; act: PhoneProps["act"] }) {
  return (
    <Actions>
      <BigButton onClick={() => act({ type: "start", game: kind })}>Play again</BigButton>
      <BigButton variant="secondary" onClick={() => act({ type: "end" })}>Choose another game</BigButton>
    </Actions>
  )
}

function Header({ view, act, onPicture }: { view: View; act: PhoneProps["act"]; onPicture: () => void }) {
  const [asking, setAsking] = useState(false)
  const me = playerOf(view, view.me!)
  return (
    <header className="flex min-h-11 items-center gap-2.5">
      {view.game?.roster.includes(me.id) ? (
        <><Avatar player={me} /><span className="truncate font-medium">{me.name}</span></>
      ) : (
        <button type="button" onClick={onPicture} aria-label={`${me.name}, change your picture`}
          className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring">
          <Avatar player={me} /><span className="truncate font-medium">{me.name}</span>
          <span className="shrink-0 text-sm text-muted-foreground underline underline-offset-4">Change picture</span>
        </button>
      )}
      <Button variant="ghost" className="ml-auto h-11 px-3 text-muted-foreground" onClick={() => setAsking(true)}>
        {view.game ? <><X />End game</> : "Leave"}
      </Button>
      <Confirm
        open={asking} onOpenChange={setAsking}
        title={view.game ? "End this game for everyone?" : "Leave the party?"}
        body={view.game ? "Everyone goes back to choosing a game." : "You can join again at any time."}
        confirm={view.game ? "End game" : "Leave"}
        onConfirm={() => act({ type: view.game ? "end" : "leave" })}
      />
    </header>
  )
}

function Join({ join, needsCode, givenCode }: { join: (name: string, code: string) => Promise<string | null>; needsCode: boolean; givenCode: string }) {
  const [code, setCode] = useState(givenCode)
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <Screen>
      <form
        className="my-auto flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setError(await join(name, code))
          setBusy(false)
        }}
      >
        <h1 className="font-heading text-5xl leading-none font-bold text-balance">Who&apos;s playing?</h1>
        <label htmlFor="name" className="text-lg text-muted-foreground">Your name, as the family knows you</label>
        <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={14} autoComplete="given-name" autoCapitalize="words"
          enterKeyHint="go" aria-invalid={!!error} aria-describedby="join-error" className="h-14 rounded-xl px-4 text-xl md:text-xl" />
        {needsCode && !givenCode && (
          <>
            <label htmlFor="code" className="text-lg text-muted-foreground">Join code, shown on the TV</label>
            <Input id="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters"
              className="h-14 rounded-xl px-4 text-xl uppercase md:text-xl" />
          </>
        )}
        <p id="join-error" role="alert" className="min-h-6 text-destructive">{error}</p>
        <BigButton type="submit" disabled={busy || !name.trim() || (needsCode && !code.trim())}>Join in</BigButton>
      </form>
    </Screen>
  )
}

/** Felt patches in the jumper's three yarns, taking turns down the list. */
const PATCHES = ["bg-primary text-primary-foreground", "bg-secondary text-secondary-foreground", "bg-accent text-accent-foreground"]

function Lobby({ view, act }: { view: View; act: PhoneProps["act"] }) {
  const [removing, setRemoving] = useState<string | null>(null)
  const enough = view.players.length >= MIN_PLAYERS
  return (
    <>
      <section>
        <h1 className="font-heading text-4xl font-bold">Pick a game</h1>
        <p className="mt-1 text-muted-foreground">
          {enough ? "Once everyone's here, anyone can start." : `You need at least ${MIN_PLAYERS} people to play.`}
        </p>
      </section>
      <section className="flex flex-col gap-3">
        {(Object.keys(GAMES) as GameKind[]).map((kind, i) => (
          <button key={kind} type="button" disabled={view.players.length < minPlayers(kind)} onClick={() => act({ type: "start", game: kind })}
            className={`felt rounded-xl px-5 py-4 text-left shadow-[0_3px_0_rgb(0_0_0/0.25)] outline-none focus-visible:ring-3 focus-visible:ring-ring active:translate-y-px disabled:bg-card disabled:text-muted-foreground ${PATCHES[i % PATCHES.length]}`}>
            <span className="font-heading block text-2xl font-bold">{GAMES[kind].name}</span>
            <span className="mt-0.5 block">{GAMES[kind].blurb}</span>
          </button>
        ))}
      </section>
      <section>
        <h2 className="mb-2 font-medium">{view.players.length} {view.players.length === 1 ? "player" : "players"}</h2>
        <ul className="flex flex-col">
          {view.players.map((p) => (
            <li key={p.id} className="flex min-h-12 items-center gap-3">
              <Avatar player={p} />
              <span className="truncate text-lg">{p.name}</span>
              {!p.online && <span className="text-sm text-muted-foreground">phone asleep</span>}
              {p.id !== view.me && (
                <Button variant="ghost" className="ml-auto size-11 text-muted-foreground" aria-label={`Remove ${p.name}`} onClick={() => setRemoving(p.id)}><X /></Button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <Confirm
        open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing ? playerOf(view, removing).name : "player"}?`} body="Use this if someone has stopped playing. They can join again."
        confirm="Remove" onConfirm={() => removing && act({ type: "remove", id: removing })}
      />
    </>
  )
}
