"use client"

import { PICTURE_SETS, type PictureId } from "@/lib/game/pictures"
import type { View } from "@/lib/game/types"
import { Avatar, playerOf } from "./bits"
import { BigButton, type PhoneProps } from "./phone"

export function PictureScreen({ view, act, onDone }: { view: View; act: PhoneProps["act"]; onDone: () => void }) {
  const me = playerOf(view, view.me!)
  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar player={me} className="size-20 text-4xl" />
        <div className="min-w-0">
          <h1 className="font-heading text-3xl leading-tight font-bold">Pick your picture</h1>
          <p className="truncate text-muted-foreground">This is you on the TV, {me.name}</p>
        </div>
      </div>
      {Object.entries(PICTURE_SETS).map(([title, set]) => (
        <section key={title}>
          <h2 className="mb-2 text-muted-foreground">{title}</h2>
          <div className="grid grid-cols-4 gap-x-2 gap-y-3">
            {(Object.entries(set) as [PictureId, string][]).map(([pic, name]) => {
              const owner = view.players.find((p) => p.pic === pic && p.id !== me.id)
              return (
                <button key={pic} type="button" disabled={!!owner} aria-pressed={me.pic === pic} aria-label={owner ? `${name}, taken by ${owner.name}` : name}
                  onClick={() => act({ type: "picture", pic: me.pic === pic ? null : pic })}
                  className="group flex min-w-0 flex-col items-center gap-1 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring">
                  <Avatar player={{ ...(owner ?? me), pic }} className="size-16 ring-accent ring-offset-3 ring-offset-background group-aria-pressed:ring-3 group-disabled:opacity-35" />
                  {owner && <span className="max-w-full truncate text-xs text-muted-foreground">{owner.name}</span>}
                </button>
              )
            })}
          </div>
        </section>
      ))}
      <div className="sticky bottom-0 -mx-4 mt-auto bg-background px-4 pt-3 pb-2">
        <BigButton onClick={onDone}>{me.pic ? "That's me" : "Just use my initial"}</BigButton>
      </div>
    </>
  )
}
