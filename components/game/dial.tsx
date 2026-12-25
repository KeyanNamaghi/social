"use client"

import type { KeyboardEvent, PointerEvent, ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { Scale } from "@/lib/game/types"

/** Matches the scoring in the engine: how far from the target still earns points. */
const BANDS = [
  { reach: 25, className: "bg-[#4d8a63]" },
  { reach: 17, className: "bg-[#a08a34]" },
  { reach: 10, className: "bg-[#e0a83a]" },
  { reach: 4, className: "bg-primary" },
]

/** The scale itself. Pass `onChange` to make it draggable, `target` to show the scoring zone. */
export function Dial({ scale, target, value, onChange, className, children }: {
  scale: Scale; target?: number | null; value?: number; onChange?: (value: number) => void; className?: string; children?: ReactNode
}) {
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    onChange?.(Math.max(0, Math.min(100, Math.round(((e.clientX - box.left) / box.width) * 100))))
  }
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key]
    if (!step || value === undefined) return
    e.preventDefault()
    onChange?.(Math.max(0, Math.min(100, value + step)))
  }
  return (
    <div className={cn("w-full", className)}>
      {children}
      <div
        className={cn("relative h-[4.5em] rounded-xl bg-secondary outline-none focus-visible:ring-3 focus-visible:ring-ring", onChange && "cursor-ew-resize touch-none select-none")}
        {...(onChange && {
          role: "slider", tabIndex: 0, "aria-label": `Between ${scale.left} and ${scale.right}`,
          "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": value, onKeyDown: keys,
          onPointerDown: (e: PointerEvent<HTMLDivElement>) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e) },
          onPointerMove: (e: PointerEvent<HTMLDivElement>) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e) },
        })}
      >
        <div className="absolute inset-0 overflow-hidden rounded-xl">
          {typeof target === "number" && BANDS.map((b) => (
            <div key={b.reach} className={cn("absolute inset-y-0", b.className)} style={{ left: `${target - b.reach}%`, width: `${b.reach * 2}%` }} />
          ))}
        </div>
        {value !== undefined && (
          <div className="pointer-events-none absolute -inset-y-2 w-2 -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_3px_var(--background)]" style={{ left: `${value}%` }} />
        )}
      </div>
      <div className="mt-[0.7em] flex justify-between gap-[1.5em] font-medium">
        <span className="max-w-[45%] text-left text-balance">{scale.left}</span>
        <span className="max-w-[45%] text-right text-balance">{scale.right}</span>
      </div>
    </div>
  )
}
