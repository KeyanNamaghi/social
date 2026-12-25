"use client"

import { useState } from "react"
import { Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { AgentsView, Owner } from "@/lib/game/types"
import { playerOf } from "./bits"
import { Actions, BigButton, Message, PlayAgain, WaitingOn, type PhoneProps } from "./phone"
import { TeamPicker, TEAMS } from "./teams"

export function AgentsPhone(props: PhoneProps<AgentsView>) {
  const { view, game, me, act } = props
  if (game.phase === "teams") return <TeamPicker {...props} />
  if (game.phase === "over") {
    const won = game.winner === game.myTeam
    return (
      <>
        <Message title={won ? "Your team won!" : "Your team lost"}>
          {game.last !== null && game.words[game.last].owner === "assassin" ? `${TEAMS[game.winner === 0 ? 1 : 0].name} found the assassin.` : `${TEAMS[game.winner!].name} found all their words first.`}
        </Message>
        <PlayAgain kind="agents" act={act} />
      </>
    )
  }

  const myTurn = game.turn === game.myTeam
  const spymaster = playerOf(view, game.teams[game.turn][0]).name
  return (
    <>
      <div className={`felt rounded-xl px-4 py-3 ${TEAMS[game.turn].bg}`}>
        <p>{myTurn ? "Your team's turn" : `${TEAMS[game.turn].name}'s turn`}</p>
        <p className="font-heading text-2xl font-bold break-words">
          {game.clue ? `${game.clue.word}, ${game.clue.count}` : myTurn && game.spymaster ? "Give your clue" : `${spymaster} is thinking`}
        </p>
      </div>
      {game.spymaster ? <SpymasterView key={game.phase === "clue" ? game.token : "watch"} {...props} />
        : game.phase === "pick" && myTurn ? <Guess key={game.token} {...props} />
        : (
          <>
            <p className="my-auto text-center text-lg text-pretty text-muted-foreground">
              {myTurn ? "Keep an eye on the TV and wait for your clue." : "Watch the TV, and try not to help them."}
            </p>
            <Actions>{game.waiting[0] !== me && <WaitingOn {...{ view, game, act }} />}</Actions>
          </>
        )}
    </>
  )
}

function SpymasterView({ view, game, me, act }: PhoneProps<AgentsView>) {
  const [clue, setClue] = useState("")
  const [count, setCount] = useState(1)
  const [problem, setProblem] = useState<string | null>(null)
  const mine = game.myTeam!
  const giving = game.phase === "clue" && game.turn === mine
  const groups: { owner: Owner; title: string; className: string }[] = [
    { owner: mine, title: "Your words", className: TEAMS[mine].bg },
    { owner: "assassin", title: "The assassin: avoid at all costs", className: "bg-black text-white" },
    { owner: mine === 0 ? 1 : 0, title: "Their words", className: TEAMS[mine === 0 ? 1 : 0].bg },
    { owner: "neutral", title: "Nobody's words", className: "bg-[#d8cfb4] text-[#0c2b20]" },
  ]
  const submit = () => {
    const word = clue.trim()
    const issue = !word ? "Type a clue first." : /\s/.test(word) ? "Your clue has to be a single word."
      : game.words.some((w) => !w.shown && w.word.toLowerCase() === word.toLowerCase()) ? "That word is on the board." : null
    setProblem(issue)
    if (!issue) act({ type: "clue", token: game.token, word, count })
  }
  return (
    <>
      {giving && (
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
          <Input aria-label="One-word clue" placeholder="One-word clue" value={clue} onChange={(e) => setClue(e.target.value)} maxLength={24} autoComplete="off" enterKeyHint="done"
            aria-invalid={!!problem} className="h-14 rounded-xl px-4 text-lg md:text-lg" />
          {problem && <p role="alert" className="text-destructive">{problem}</p>}
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">How many words is it for?</span>
            <span className="flex items-center gap-1">
              <Button type="button" variant="secondary" className="size-11" aria-label="Fewer" disabled={count <= 1} onClick={() => setCount(count - 1)}><Minus /></Button>
              <output className="font-heading w-9 text-center text-2xl font-bold">{count}</output>
              <Button type="button" variant="secondary" className="size-11" aria-label="More" disabled={count >= 9} onClick={() => setCount(count + 1)}><Plus /></Button>
            </span>
          </div>
          <BigButton type="submit">Give this clue</BigButton>
        </form>
      )}
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="mb-1.5 text-sm text-muted-foreground">{g.title}</h2>
          <ul className="flex flex-wrap gap-1.5">
            {game.words.filter((w) => w.owner === g.owner).map((w) => (
              <li key={w.word} className={`rounded-lg px-2.5 py-1.5 font-medium ${g.className} ${w.shown ? "line-through opacity-35" : ""}`}>{w.word}</li>
            ))}
          </ul>
        </section>
      ))}
      {!giving && game.waiting[0] !== me && <Actions><WaitingOn {...{ view, game, act }} /></Actions>}
    </>
  )
}

function Guess({ view, game, me, act }: PhoneProps<AgentsView>) {
  const [selected, setSelected] = useState<number | null>(game.picks[me] ?? null)
  const voted = game.picks[me]
  const { token } = game
  return (
    <>
      <p className="text-muted-foreground">
        {game.needed > 1 ? `Talk it over. A word is revealed once ${game.needed} of you choose it.` : "Choose carefully. Your word is revealed straight away."}{" "}
        {game.left} {game.left === 1 ? "guess" : "guesses"} left.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {game.words.map((w, i) => {
          if (w.shown) return null
          const backers = Object.entries(game.picks).filter(([, pick]) => pick === i).map(([id]) => playerOf(view, id).name)
          return (
            <button key={w.word} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}
              className="flex min-h-13 min-w-0 flex-col items-center justify-center rounded-lg border-2 border-transparent bg-card px-1 text-[0.95rem] font-medium outline-none focus-visible:border-ring aria-pressed:bg-accent aria-pressed:text-accent-foreground">
              {w.word}
              {backers.length > 0 && <span className="max-w-full truncate text-xs font-semibold">{backers.join(", ")}</span>}
            </button>
          )
        })}
      </div>
      <div className="sticky bottom-0 -mx-4 mt-auto flex knit flex-col gap-2 px-4 pt-3 pb-2">
        <BigButton disabled={selected === null || selected === voted} onClick={() => selected !== null && act({ type: "pick", token, index: selected })}>
          {selected === null ? "Choose a word" : selected === voted ? "Waiting for your team" : `Choose ${game.words[selected].word}`}
        </BigButton>
        <BigButton variant="secondary" onClick={() => act({ type: "pass", token })}>End our turn</BigButton>
      </div>
    </>
  )
}
