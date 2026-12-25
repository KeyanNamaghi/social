"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { Picture } from "./pictures"
import type { Entry, GameKind, PlayerView, Stroke, View } from "@/lib/game/types"

export const GAMES: Record<GameKind, { name: string; blurb: string }> = {
  imposter: { name: "Imposter", blurb: "Everyone knows the word except one of you. Find the faker." },
  artist: { name: "Undercover Artist", blurb: "Draw together, one line each. One of you has no idea what it is." },
  agents: { name: "Secret Agents", blurb: "Two teams, one-word clues, and an assassin to avoid. Needs 4 or more." },
  forehead: { name: "Forehead Words", blurb: "Phone on your forehead, team shouting clues. Needs 4 or more." },
  zero: { name: "Down to Zero", blurb: "Name footballers to get from 501 to zero. Two teams, needs 4 or more." },
  likely: { name: "Most Likely To", blurb: "Ten questions, secret votes, no mercy." },
  dial: { name: "On the Dial", blurb: "One clue, one hidden spot on the scale. How close can you get?" },
  telephone: { name: "Drawing Telephone", blurb: "Write it, draw it, guess it, and watch it all go wrong." },
}

const COLORS = ["#f2b94b", "#ef8a80", "#8fd3f0", "#c3a6f2", "#a5dc86", "#f5a462", "#f3a9cf", "#7fdcc4", "#e3d5b0", "#9fb4f5", "#d9e067", "#e59be8", "#c9c9c9", "#ffcf9e", "#8ed1a5", "#bfe3ff"]

const NOBODY: PlayerView = { id: "", name: "Someone", color: 12, pic: null, online: false, score: 0 }
export const playerOf = (view: View, id: string) => view.players.find((p) => p.id === id) ?? NOBODY

export function Avatar({ player, className }: { player: PlayerView; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("font-heading inline-grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#f6efdc] text-[1em] leading-none font-bold text-[#0c2b20]", className)}
      style={{ background: COLORS[player.color % COLORS.length] }}
    >
      {player.pic ? <Picture id={player.pic} /> : player.name.slice(0, 1).toUpperCase()}
    </span>
  )
}

/** "Mum, Dad and Alex" */
export function nameList(view: View, ids: string[]) {
  return new Intl.ListFormat("en-GB").format(ids.map((id) => playerOf(view, id).name))
}

export function Countdown({ endsAt, className }: { endsAt: number; className?: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])
  const left = Math.max(0, Math.ceil((endsAt - now) / 1000))
  return (
    <span role="timer" className={cn("font-heading font-bold tabular-nums", left <= 10 && "text-accent", className)}>
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
    </span>
  )
}

export const INKS = ["#1d1d1b", "#d63230", "#f08c1a", "#f2c81e", "#2f9e4f", "#2374c6", "#8347ad", "#8a5a3b"]

export function StrokePath({ stroke }: { stroke: Stroke }) {
  const { p } = stroke
  // A tap is a single point; repeating it gives the round line cap something to draw.
  const points = p.length === 2 ? [...p, p[0], p[1]] : p
  return (
    <polyline points={points.join(" ")} fill="none" stroke={INKS[stroke.c]} strokeWidth={stroke.w} strokeLinecap="round" strokeLinejoin="round" />
  )
}

export function Drawing({ strokes, className, empty = "Nothing was drawn!" }: { strokes: Stroke[]; className?: string; empty?: string }) {
  return (
    <svg viewBox="0 0 1000 1000" role="img" aria-label="Drawing" className={cn("aspect-square rounded-xl bg-[#fffdf6]", className)}>
      {strokes.map((s, i) => <StrokePath key={i} stroke={s} />)}
      {strokes.length === 0 && (
        <text x="500" y="515" textAnchor="middle" fontSize="54" fill="#77776f">{empty}</text>
      )}
    </svg>
  )
}

export function EntryBody({ entry, drawing, text }: { entry: Entry; drawing?: string; text?: string }) {
  return entry.type === "drawing"
    ? <Drawing strokes={entry.strokes} className={drawing} />
    : <p className={cn("font-heading font-bold text-balance break-words", text)}>{entry.text}</p>
}
