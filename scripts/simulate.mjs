// Plays every game end to end with 8 pretend phones against a running server.
// Usage: PARTY_CODE=... node scripts/simulate.mjs http://localhost:3100[,http://localhost:3101] [timer]
// Give several addresses to check that copies of the app sharing one database stay in step.
import assert from "node:assert/strict"

const bases = (process.argv[2] ?? "http://localhost:3100").split(",")
let turn = 0
const where = () => bases[turn++ % bases.length]
const code = process.env.PARTY_CODE ?? ""
const ROUNDS = Number(process.env.ROUNDS ?? 30)
const names = ["Mum", "Dad", "Alex", "Sam", "Priya", "Grandma", "Tom", "Zoe"]

const get = async (key, v) => {
  const r = await fetch(`${where()}/api/state${v ? `?tag=${v}` : ""}`, { headers: { "x-party-code": code, ...(key && { "x-player-key": key }) } })
  return r.status === 204 ? null : r.json()
}
const act = async (key, action) => (await fetch(`${where()}/api/action`, {
  method: "POST", headers: { "x-player-key": key, "content-type": "application/json" }, body: JSON.stringify(action),
})).json()
const join = async (name) => (await fetch(`${where()}/api/join`, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, code }),
})).json()

assert.equal((await get()).players.length, 0, "People are already playing on this server, so not running")
assert.ok((await join("   ")).error, "blank names are refused")

const phones = []
for (const name of names) phones.push({ name, key: (await join(name)).key })
assert.ok((await join("mum")).error, "a name in use is refused")
for (const p of phones) p.id = (await get(p.key)).me
const [host] = phones
const all = (fn) => Promise.all(phones.map(fn))
const tv = () => get(null)
const byId = (id) => phones.find((p) => p.id === id)
const scribble = [{ c: 1, w: 8, p: [100, 100, 500, 900, 900, 100] }]

if (process.argv[3] === "timer") {
  await act(host.key, { type: "start", game: "telephone" })
  let { game } = await tv()
  await act(host.key, { type: "submit", token: game.token, text: "Only I bothered" })
  const start = Date.now()
  while ((await tv()).game.step === 1) {
    assert.ok(Date.now() - start < 75_000, "timer never fired")
    await new Promise((r) => setTimeout(r, 1000))
  }
  await all(async (p) => assert.ok((await get(p.key)).game.source.text.length > 0, "everyone has something to draw"))
  console.log(`timer: moved on by itself after ${Math.round((Date.now() - start) / 1000)}s`)
  process.exit(0)
}

const outcomes = {}
for (let round = 0; round < ROUNDS; round++) {
  // Two people tap start at once: only one game should begin.
  if (round === 0) await Promise.all([act(phones[1].key, { type: "start", game: "imposter" }), act(host.key, { type: "start", game: "imposter" })])
  let shared = await tv()
  assert.equal(shared.game.phase, "deal")
  assert.equal(shared.game.role, null, "TV never sees a role")
  assert.equal(shared.game.imposterId, null, "TV doesn't leak the imposter")
  const views = await all((p) => get(p.key))
  const imposters = views.filter((v) => v.game.role.imposter)
  assert.equal(imposters.length, 1)
  assert.equal(imposters[0].game.role.word, null, "the imposter isn't sent the word")
  assert.equal(new Set(views.filter((v) => !v.game.role.imposter).map((v) => v.game.role.word)).size, 1)
  const word = views.find((v) => v.game.role.word).game.role.word
  assert.ok(!JSON.stringify(imposters[0]).includes(`"${word}"`), "the word isn't anywhere in the imposter's data")
  const imposter = byId(imposters[0].me)

  await all((p) => act(p.key, { type: "ready", token: shared.game.token }))
  shared = await tv()
  assert.equal(shared.game.phase, "clues")
  await all((p) => act(p.key, { type: "next", token: shared.game.token })) // everyone taps at once
  shared = await tv()
  assert.equal(shared.game.phase, "vote")
  const caught = round % 3 !== 0
  const scapegoat = phones.find((p) => p !== imposter)
  await all((p) => {
    let target = caught ? imposter.id : scapegoat.id
    if (target === p.id) target = phones.find((q) => q !== p && q !== imposter).id
    return act(p.key, { type: "vote", token: shared.game.token, target })
  })
  shared = await tv()
  if (caught) {
    assert.equal(shared.game.phase, "guess")
    assert.equal(shared.game.options.length, 6)
    assert.ok(shared.game.options.includes(word))
    await act(scapegoat.key, { type: "guess", token: shared.game.token, word })
    assert.equal((await tv()).game.phase, "guess", "only the imposter may guess")
    const right = round % 3 === 1
    await act(imposter.key, { type: "guess", token: shared.game.token, word: right ? word : shared.game.options.find((w) => w !== word) })
    shared = await tv()
  }
  assert.equal(shared.game.phase, "result")
  assert.equal(shared.game.result.caught, caught)
  const kind = !caught ? "escaped" : shared.game.result.guess === word ? "stole" : "caught"
  outcomes[kind] = (outcomes[kind] ?? 0) + 1
  await act(host.key, { type: "next", token: shared.game.token })
}
const scoreSum = (await tv()).players.reduce((n, p) => n + p.score, 0)
assert.equal(scoreSum, outcomes.escaped * 2 + outcomes.stole + outcomes.caught * 7, "scores add up")
await act(host.key, { type: "end" })
assert.equal((await tv()).game, null)
console.log(`imposter: ${ROUNDS} rounds`, outcomes)

await act(host.key, { type: "start", game: "likely" })
const prompts = new Set()
for (let q = 1; q <= 10; q++) {
  let s = await tv()
  assert.equal(s.game.round, q)
  prompts.add(s.game.prompt)
  if (q === 4) { // someone's asleep: skip them
    await act(host.key, { type: "vote", token: s.game.token, target: phones[2].id })
    await act(host.key, { type: "force", token: s.game.token })
  } else await all((p, i) => act(p.key, { type: "vote", token: s.game.token, target: phones[(i * q) % 8].id }))
  s = await tv()
  assert.equal(s.game.phase, "result")
  assert.equal(s.game.tally.reduce((n, t) => n + t.count, 0), q === 4 ? 1 : 8)
  await all((p) => act(p.key, { type: "next", token: s.game.token }))
}
assert.equal(prompts.size, 10, "no repeated questions")
assert.equal((await tv()).game.phase, "final")
console.log("likely: 10 questions and awards")

await act(host.key, { type: "start", game: "telephone" })
for (let step = 1; step <= 7; step++) {
  const s = await tv()
  assert.equal(s.game.step, step)
  assert.equal(s.game.mode, step % 2 ? "text" : "drawing")
  await all(async (p) => {
    const v = await get(p.key)
    if (step > 1) {
      assert.notEqual(v.game.source.by, p.id, "you never get your own work")
      assert.equal(v.game.source.type, step % 2 ? "drawing" : "text")
    }
    await act(p.key, { type: "submit", token: s.game.token, text: `${p.name} ${step}`, strokes: scribble })
  })
}
let s = await tv()
let taps = 0
const stories = {}
while (s.game.phase === "reveal") {
  stories[s.game.reveal.chain] = s.game.reveal.entries
  await Promise.all([host, phones[3]].map((p) => act(p.key, { type: "next", token: s.game.token }))) // double tap
  s = await tv()
  taps++
}
assert.equal(taps, 56, "every entry is shown, and double taps don't skip any")
for (const e of Object.values(stories)) assert.equal(new Set(e.map((x) => x.by)).size, 7, "seven different people per story")
console.log("telephone: 8 stories of 7, all revealed")

// On the Dial
await act(host.key, { type: "end" })
await act(host.key, { type: "start", game: "dial" })
const givers = new Set()
const totals = {}
const worth = (off) => (off <= 4 ? 4 : off <= 10 ? 3 : off <= 17 ? 2 : off <= 25 ? 1 : 0)
for (let round = 1; round <= 8; round++) {
  s = await tv()
  assert.equal(s.game.phase, "clue")
  assert.equal(s.game.round, round)
  const giver = byId(s.game.giver)
  givers.add(giver.id)
  assert.equal(s.game.target, null, "the TV isn't sent the target")
  assert.equal(s.game.choices, null, "the TV isn't sent the scales")
  const guessers = phones.filter((p) => p !== giver)
  const secret = (await get(giver.key)).game
  assert.equal(secret.choices.length, 3)
  await act(guessers[0].key, { type: "submit", token: s.game.token, text: "cheeky", choice: 0 })
  assert.equal((await tv()).game.phase, "clue", "only the clue giver can give a clue")
  if (round === 3) { // they've wandered off
    await act(host.key, { type: "force", token: s.game.token })
    continue
  }
  await act(giver.key, { type: "submit", token: s.game.token, text: `Clue ${round}`, choice: 1 })
  s = await tv()
  assert.equal(s.game.phase, "slide")
  assert.deepEqual(s.game.scale, secret.choices[1])
  for (const v of await Promise.all(guessers.map((p) => get(p.key)))) assert.equal(v.game.target, null, "guessers aren't sent the target")
  await act(giver.key, { type: "slide", token: s.game.token, value: secret.target })
  assert.ok(!(await get(giver.key)).game.waiting.includes(giver.id) && (await tv()).game.waiting.length === 7, "the clue giver can't guess")
  const values = guessers.map((_, i) => Math.max(0, Math.min(100, secret.target + (i - 3) * 6)))
  await Promise.all(guessers.map((p, i) => act(p.key, { type: "slide", token: s.game.token, value: values[i] })))
  s = await tv()
  assert.equal(s.game.phase, "result")
  assert.equal(s.game.target, secret.target)
  const points = values.map((v) => worth(Math.abs(v - secret.target)))
  guessers.forEach((p, i) => (totals[p.id] = (totals[p.id] ?? 0) + points[i]))
  totals[giver.id] = (totals[giver.id] ?? 0) + Math.round(points.reduce((a, b) => a + b, 0) / 7)
  for (const { id, score } of s.game.scores) assert.equal(score, totals[id] ?? 0, "scores add up")
  await all((p) => act(p.key, { type: "next", token: s.game.token }))
}
assert.equal(givers.size, 8, "everyone gives one clue")
assert.equal((await tv()).game.phase, "final")
await act(host.key, { type: "start", game: "dial" })
s = await tv()
if (s.game.giver !== host.id) { // the clue giver leaves the party for good
  const gone = byId(s.game.giver)
  await act(gone.key, { type: "leave" })
  s = await tv()
  assert.notEqual(s.game.giver, gone.id, "the turn passes on if the clue giver leaves")
  assert.equal(s.game.total, 8)
  await act(host.key, { type: "end" })
  gone.key = (await join(gone.name)).key
  gone.id = (await get(gone.key)).me
}
console.log("dial: 8 rounds, secrets kept, scores right")

// Late joiner, someone leaving, junk input and reconnecting
await act(host.key, { type: "end" })
await act(host.key, { type: "start", game: "likely" })
const late = await join("Uncle Bob")
let v = await get(late.key)
assert.ok(!v.game.roster.includes(v.me), "late joiners sit out until the next game")
await act(host.key, { type: "remove", id: phones[7].id })
v = await tv()
assert.ok(!v.game.waiting.includes(phones[7].id), "nobody waits for someone who was removed")
assert.equal((await get(phones[7].key)).me, null)
assert.equal((await fetch(`${where()}/api/action`, { method: "POST", headers: { "x-player-key": host.key }, body: "nope" })).status, 400)
await act(host.key, { type: "submit", token: v.game.token, strokes: "junk" })
await act(host.key, { type: "end" })
v = await tv()
assert.equal(await get(null, v.tag), null, "unchanged state is a cheap 204")
console.log("late join, leaving, junk input: fine")
console.log("Waiting 9s to check a sleeping phone can rejoin by name...")
await new Promise((r) => setTimeout(r, 9000))
assert.equal((await join("GRANDMA")).key, phones[5].key, "same person picks up where they left off")
console.log("all good")
