import type { State } from "./engine"

export function shuffle<T>(items: readonly T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Draws items not yet seen tonight, starting over once they run out. */
export function drawFresh(s: State, pool: string[], n: number): string[] {
  let fresh = pool.filter((x) => !s.used.has(x))
  if (fresh.length < n) {
    pool.forEach((x) => s.used.delete(x))
    fresh = pool
  }
  const picked = shuffle(fresh).slice(0, n)
  picked.forEach((x) => s.used.add(x))
  return picked
}

/** Changes the token, so taps meant for the previous moment are ignored. */
export const moveOn = (s: State) => void s.tokenSeq++
