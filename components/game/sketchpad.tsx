"use client"

import { memo, useRef, useState, type PointerEvent } from "react"
import { Trash2, Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Stroke } from "@/lib/game/types"
import { INKS, StrokePath } from "./bits"

const INK_NAMES = ["Black", "Red", "Orange", "Yellow", "Green", "Blue", "Purple", "Brown"]
const WIDTHS = [{ w: 8, name: "Thin" }, { w: 20, name: "Medium" }, { w: 50, name: "Thick" }]

const Finished = memo(function Finished({ strokes }: { strokes: Stroke[] }) {
  return strokes.map((s, i) => <StrokePath key={i} stroke={s} />)
})

/** Drops points that sit on a nearly straight line between their neighbours, so drawings send quickly. */
function simplify(p: number[], tolerance = 2): number[] {
  const last = p.length / 2 - 1
  if (last < 2) return p
  const keep = new Set([0, last])
  const spans = [[0, last]]
  while (spans.length) {
    const [a, b] = spans.pop()!
    const [ax, ay, dx, dy] = [p[a * 2], p[a * 2 + 1], p[b * 2] - p[a * 2], p[b * 2 + 1] - p[a * 2 + 1]]
    const length = dx * dx + dy * dy
    let far = 0
    let index = -1
    for (let i = a + 1; i < b; i++) {
      const [x, y] = [p[i * 2] - ax, p[i * 2 + 1] - ay]
      const t = length ? Math.max(0, Math.min(1, (x * dx + y * dy) / length)) : 0
      const distance = Math.hypot(x - t * dx, y - t * dy)
      if (distance > far) [far, index] = [distance, i]
    }
    if (far > tolerance) {
      keep.add(index)
      spans.push([a, index], [index, b])
    }
  }
  return p.filter((_, i) => keep.has(i >> 1))
}

/** The paper itself. Follows one finger at a time and reports each finished line. */
export function DrawArea({ strokes, ink, width, onLine, disabled, className }: {
  strokes: Stroke[]; ink: number; width: number; onLine: (line: Stroke) => void; disabled?: boolean; className?: string
}) {
  const [live, setLive] = useState<Stroke | null>(null)
  const current = useRef<{ id: number; stroke: Stroke } | null>(null)

  const add = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const p = current.current!.stroke.p
    const native = e.nativeEvent
    const coalesced = native.getCoalescedEvents?.() ?? []
    for (const point of coalesced.length ? coalesced : [native]) {
      const x = Math.max(0, Math.min(1000, Math.round(((point.clientX - box.left) / box.width) * 1000)))
      const y = Math.max(0, Math.min(1000, Math.round(((point.clientY - box.top) / box.height) * 1000)))
      if (p.length && Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) < 4) continue
      p.push(x, y)
    }
    setLive({ ...current.current!.stroke, p: [...p] })
  }
  const finish = (e: PointerEvent) => {
    if (current.current?.id !== e.pointerId) return
    const { stroke } = current.current
    onLine({ ...stroke, p: simplify(stroke.p) })
    current.current = null
    setLive(null)
  }

  return (
    <svg
      viewBox="0 0 1000 1000"
      role="img"
      aria-label="Drawing area"
      className={cn("aspect-square w-full min-w-48 touch-none rounded-xl bg-[#fffdf6] select-none", !disabled && "cursor-crosshair", className)}
      onPointerDown={(e) => {
        if (disabled || current.current) return // ignore a second finger or resting palm
        e.currentTarget.setPointerCapture(e.pointerId)
        current.current = { id: e.pointerId, stroke: { c: ink, w: width, p: [] } }
        add(e)
      }}
      onPointerMove={(e) => current.current?.id === e.pointerId && add(e)}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      <Finished strokes={strokes} />
      {live && <StrokePath stroke={live} />}
    </svg>
  )
}

export function Sketchpad({ strokes, onChange }: { strokes: Stroke[]; onChange: (strokes: Stroke[]) => void }) {
  const [ink, setInk] = useState(0)
  const [width, setWidth] = useState(WIDTHS[0].w)
  return (
    <div className="flex flex-col items-center gap-3">
      <DrawArea strokes={strokes} ink={ink} width={width} onLine={(line) => onChange([...strokes, line])} className="max-w-[min(100%,calc(100dvh-26.5rem))]" />
      <div className="flex w-full max-w-sm justify-between" role="group" aria-label="Colour">
        {INKS.map((color, i) => (
          <button
            key={color}
            type="button"
            aria-label={INK_NAMES[i]}
            aria-pressed={ink === i}
            onClick={() => setInk(i)}
            className="grid size-10 place-items-center rounded-full"
          >
            <span className={cn("size-8 rounded-full border-2 border-foreground/40", ink === i && "ring-3 ring-accent ring-offset-2 ring-offset-background")} style={{ background: color }} />
          </button>
        ))}
      </div>
      <div className="flex w-full max-w-sm items-center justify-between">
        <div className="flex gap-1" role="group" aria-label="Pen size">
          {WIDTHS.map((o) => (
            <button key={o.w} type="button" aria-label={o.name} aria-pressed={width === o.w} onClick={() => setWidth(o.w)}
              className={cn("grid size-11 place-items-center rounded-lg", width === o.w && "bg-secondary")}>
              <span className="rounded-full bg-foreground" style={{ width: 4 + o.w * 0.4, height: 4 + o.w * 0.4 }} />
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <Button variant="ghost" className="h-11 px-3" disabled={!strokes.length} onClick={() => onChange(strokes.slice(0, -1))}><Undo2 />Undo</Button>
          <Button variant="ghost" className="h-11 px-3" disabled={!strokes.length} onClick={() => onChange([])}><Trash2 />Clear</Button>
        </div>
      </div>
    </div>
  )
}
