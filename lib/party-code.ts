import "server-only"

/** Set PARTY_CODE when the game is on the internet, so having the address isn't enough to get in. */
export const partyCode = () => process.env.PARTY_CODE?.trim().toUpperCase() || null

export function codeIsRight(given: unknown) {
  const code = partyCode()
  // Never run wide open on Vercel just because the setting was forgotten.
  if (!code) return !process.env.VERCEL
  return String(given ?? "").trim().toUpperCase() === code
}
