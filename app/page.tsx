import { connection } from "next/server"
import { Phone } from "@/components/game/phone"
import { partyCode } from "@/lib/party-code"

export default async function Page({ searchParams }: PageProps<"/">) {
  await connection()
  const { code } = await searchParams
  return <Phone needsCode={partyCode() !== null} givenCode={typeof code === "string" ? code : ""} />
}
