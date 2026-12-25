import { networkInterfaces } from "node:os"
import { headers } from "next/headers"
import QRCode from "qrcode"
import { Tv } from "@/components/game/tv"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { codeIsRight, partyCode } from "@/lib/party-code"

/** The laptop opens this as localhost, which phones can't reach, so find its wifi address. */
function wifiAddress() {
  const nets = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((n) => n.family === "IPv4" && !n.internal).map((n) => ({ name, address: n.address })),
  )
  const home = nets.filter((n) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(n.address))
  return (home.find((n) => n.name.startsWith("en")) ?? home[0] ?? nets[0])?.address
}

export default async function Page({ searchParams }: PageProps<"/tv">) {
  const [head, { code: given }] = await Promise.all([headers(), searchParams])
  if (!codeIsRight(given)) return <AskForCode wrong={given !== undefined} />
  const code = partyCode()
  const host = head.get("host") ?? "localhost:3000"
  const protocol = head.get("x-forwarded-proto")?.split(",")[0] ?? "http"
  const [name, port] = host.split(":")
  const reachable = ["localhost", "127.0.0.1"].includes(name) ? (wifiAddress() ?? name) : name
  const address = port ? `${reachable}:${port}` : reachable
  const qr = await QRCode.toString(`${protocol}://${address}${code ? `/?code=${encodeURIComponent(code)}` : ""}`, { type: "svg", margin: 2 })
  return <Tv address={address} code={code} hosted={protocol === "https"} qr={`data:image/svg+xml;utf8,${encodeURIComponent(qr)}`} />
}

function AskForCode({ wrong }: { wrong: boolean }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <form className="flex w-full max-w-sm flex-col gap-4">
        <h1 className="font-heading text-4xl font-bold">Set up the TV</h1>
        <label htmlFor="code" className="text-lg text-muted-foreground">Join code</label>
        <Input id="code" name="code" autoComplete="off" autoCapitalize="characters" required className="h-14 rounded-xl px-4 text-xl uppercase md:text-xl" />
        {wrong && <p role="alert" className="text-destructive">That code isn&apos;t right.</p>}
        <Button type="submit" className="h-14 rounded-xl text-lg font-semibold">Show the game</Button>
      </form>
    </main>
  )
}
