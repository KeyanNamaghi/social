// Plays every game end to end with 8 pretend phones against a running server.
// Usage: PARTY_CODE=... node scripts/simulate.mjs http://localhost:3100[,http://localhost:3101] [timer|teams|shout-timer|zero|zero-timer]
// With no mode it plays the original four games; "teams" plays Undercover Artist, Secret Agents and Forehead Words, and "zero" plays Down to Zero.
// Give several addresses to check that copies of the app sharing one database stay in step.
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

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
// Two people want the same picture: only one gets it.
await Promise.all(phones.slice(0, 2).map((p) => act(p.key, { type: "picture", pic: "santa" })))
await act(phones[2].key, { type: "picture", pic: "constructor" })
await act(phones[3].key, { type: "picture", pic: "robin" })
await act(phones[3].key, { type: "picture", pic: "moon" })
await act(phones[4].key, { type: "picture", pic: "robin" })
const pics = (await tv()).players.map((p) => p.pic)
assert.equal(pics.filter((p) => p === "santa").length, 1, "nobody shares a picture")
assert.deepEqual(pics.slice(2), [null, "moon", "robin", null, null, null], "only real pictures, and changing frees the old one")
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const start = async (game) => { await act(host.key, { type: "start", game }); return (await tv()).game }
const end = () => act(host.key, { type: "end" })

if (process.argv[3] === "shout-timer") {
  let g = await start("forehead")
  await act(host.key, { type: "next", token: g.token })
  g = (await tv()).game
  const guesser = byId(g.guesser)
  await act(guesser.key, { type: "pack", token: g.token, pack: "Films" })
  g = (await tv()).game
  await act(guesser.key, { type: "marks", token: g.token, marks: [true, false] })
  const began = Date.now()
  while ((await tv()).game.phase === "shout") {
    assert.ok(Date.now() - began < 80_000, "the round never ended")
    await sleep(1000)
  }
  assert.equal((await tv()).game.correct, 1, "taps survive the guesser's phone dying")
  console.log(`shout-timer: ended by itself after ${Math.round((Date.now() - began) / 1000)}s`)
  process.exit(0)
}

if (process.argv[3] === "teams") {
  // ---- Undercover Artist
  for (let round = 0; round < 6; round++) {
    let g = await start("artist")
    if (round) { await end(); g = await start("artist") }
    assert.equal(g.phase, "deal")
    assert.equal(g.role, null)
    assert.equal(g.imposterId, null)
    const views = await all((p) => get(p.key))
    const [fakeView, ...others] = views.filter((v) => v.game.role.imposter)
    assert.equal(others.length, 0, "one undercover artist")
    const { word } = views.find((v) => v.game.role.word).game.role
    assert.ok(!JSON.stringify(fakeView).includes(`"${word}"`), "the undercover artist isn't sent the word")
    const fake = byId(fakeView.me)
    await all((p) => act(p.key, { type: "ready", token: g.token }))
    const drew = {}
    for (let turn = 0; turn < 16; turn++) {
      g = (await tv()).game
      assert.equal(g.phase, "draw")
      assert.equal(g.sketch.strokes.length, turn)
      assert.equal(g.sketch.lap, turn < 8 ? 1 : 2)
      const drawer = byId(g.sketch.drawer)
      drew[drawer.id] = (drew[drawer.id] ?? 0) + 1
      const line = { type: "submit", token: g.token, strokes: [...scribble, ...scribble] }
      await act(phones.find((p) => p !== drawer).key, line)
      assert.equal((await tv()).game.sketch.strokes.length, turn, "nobody draws out of turn")
      await Promise.all([act(drawer.key, line), act(drawer.key, line)]) // double tap
      assert.equal((await tv()).game.sketch.strokes.length, turn + 1, "one line per turn")
    }
    assert.ok(Object.values(drew).every((n) => n === 2) && Object.keys(drew).length === 8, "two lines each")
    g = (await tv()).game
    assert.equal(g.phase, "vote")
    const scapegoat = phones.find((p) => p !== fake)
    const caught = round % 2 === 0
    await all((p) => {
      let target = caught ? fake.id : scapegoat.id
      if (target === p.id) target = phones.find((q) => q !== p && q !== fake).id
      return act(p.key, { type: "vote", token: g.token, target })
    })
    g = (await tv()).game
    if (caught) {
      assert.equal(g.phase, "guess")
      await act(fake.key, { type: "guess", token: g.token, word })
      g = (await tv()).game
    }
    assert.equal(g.phase, "result")
    assert.equal(g.result.caught, caught)
    assert.equal(g.result.word, word)
    if (round === 0) { // straight into another round
      await act(host.key, { type: "next", token: g.token })
      g = (await tv()).game
      assert.equal(g.kind, "artist")
      assert.equal(g.phase, "deal")
    }
    await end()
  }
  // Someone leaves on their turn
  let g = await start("artist")
  await all((p) => act(p.key, { type: "ready", token: g.token }))
  const fakeId = (await all((p) => get(p.key))).find((v) => v.game.role.imposter).me
  g = (await tv()).game
  while (g.sketch.drawer === fakeId || g.sketch.drawer === host.id) {
    await act(byId(g.sketch.drawer).key, { type: "submit", token: g.token, strokes: scribble })
    g = (await tv()).game
  }
  const quitter = byId(g.sketch.drawer)
  await act(quitter.key, { type: "leave" })
  g = (await tv()).game
  assert.equal(g.phase, "draw")
  assert.notEqual(g.sketch.drawer, quitter.id, "the pen passes on")
  for (let i = 0; g.phase === "draw"; i++) {
    assert.ok(i < 16)
    assert.notEqual(g.sketch.drawer, quitter.id)
    if (i === 2) await act(host.key, { type: "force", token: g.token })
    else await act(byId(g.sketch.drawer).key, { type: "submit", token: g.token, strokes: scribble })
    g = (await tv()).game
  }
  assert.equal(g.phase, "vote")
  await end()
  quitter.key = (await join(quitter.name)).key
  quitter.id = (await get(quitter.key)).me
  console.log("artist: 6 rounds, one line per turn, leaving handled")

  // ---- Secret Agents
  const endings = {}
  for (let n = 0; n < 6; n++) {
    g = await start("agents")
    assert.equal(g.phase, "teams")
    assert.deepEqual(g.teams.map((t) => t.length), [4, 4])
    if (n === 0) {
      const mover = byId(g.teams[0][1])
      await act(mover.key, { type: "team", token: g.token, op: "switch" })
      await act(mover.key, { type: "team", token: g.token, op: "lead" })
      g = (await tv()).game
      assert.equal(g.teams[1][0], mover.id)
      assert.deepEqual(g.teams.map((t) => t.length), [3, 5])
      await act(host.key, { type: "team", token: g.token, op: "shuffle" })
      g = (await tv()).game
      assert.deepEqual(g.teams.map((t) => t.length), [4, 4])
    }
    await all((p) => act(p.key, { type: "next", token: g.token }))
    g = (await tv()).game
    assert.equal(g.words.length, 25)
    assert.ok(g.words.every((w) => w.owner === null), "the TV isn't sent the key")
    assert.equal(g.remaining[g.turn], 9)
    const key = (await get(byId(g.teams[0][0]).key)).game.words
    assert.deepEqual((await get(byId(g.teams[1][0]).key)).game.words, key, "both spymasters see the same key")
    assert.ok((await get(byId(g.teams[0][1]).key)).game.words.every((w) => w.owner === null), "guessers aren't sent the key")
    const count = (o) => key.filter((w) => w.owner === o).length
    assert.deepEqual([count(0) + count(1), count("neutral"), count("assassin")], [17, 7, 1])
    const find = (o) => g.words.findIndex((w, i) => !w.shown && key[i].owner === o)
    const plan = ["win", "assassin", "win", "assassin", "win", "win"][n]
    for (let guard = 0; g.phase !== "over"; guard++) {
      assert.ok(guard < 60, "game never ended")
      const team = g.turn
      const [boss, ...rest] = g.teams[team].map(byId)
      const give = (word, c, who = boss) => act(who.key, { type: "clue", token: g.token, word, count: c })
      for (const [w, c, who] of [["two words", 1], [g.words[find(team)].word, 1], ["Fine", 0], ["Fine", 1, rest[0]]]) await give(w, c, who)
      assert.equal((await tv()).game.phase, "clue", "bad clues are refused")
      await give("Zebra", 2)
      g = (await tv()).game
      assert.equal(g.phase, "pick")
      assert.equal(g.left, 3)
      const pick = async (index) => {
        await act(boss.key, { type: "pick", token: g.token, index })
        await act(g.teams[team === 0 ? 1 : 0].map(byId)[1].key, { type: "pick", token: g.token, index })
        assert.equal(Object.keys((await tv()).game.picks).length, 0, "only guessers on this team can pick")
        await act(rest[0].key, { type: "pick", token: g.token, index })
        assert.ok(!(await tv()).game.words[index].shown, "one vote of three isn't enough")
        await Promise.all([1, 2].map((i) => act(rest[i].key, { type: "pick", token: g.token, index }))) // both at once
        const next = (await tv()).game
        assert.ok(next.words[index].shown)
        assert.equal(next.words.filter((w) => w.shown).length, g.words.filter((w) => w.shown).length + 1, "one word per vote")
        g = next
      }
      if (plan === "assassin" && guard === 2) {
        await pick(find("assassin"))
        assert.equal(g.phase, "over")
        assert.equal(g.winner, team === 0 ? 1 : 0, "the assassin loses it for you")
        break
      }
      await pick(find(team))
      if (g.phase === "over") { assert.equal(g.winner, team); break }
      assert.equal(g.turn, team, "a right answer keeps your turn")
      if (guard % 3 === 0) await act(rest[0].key, { type: "pass", token: g.token })
      else if (guard % 3 === 1 && find("neutral") >= 0) await pick(find("neutral"))
      else await act(host.key, { type: "force", token: g.token })
      g = (await tv()).game
      assert.equal(g.phase, "clue")
      assert.equal(g.turn, team === 0 ? 1 : 0, "the turn passes over")
    }
    endings[plan] = (endings[plan] ?? 0) + 1
    assert.ok((await tv()).game.words.every((w) => w.owner !== null), "the key is shown at the end")
  }
  // Not enough left on a team
  g = await start("agents")
  await act(host.key, { type: "next", token: g.token })
  const thin = g.teams.find((t) => !t.includes(host.id)).map(byId)
  for (const p of thin.slice(0, 2)) await act(p.key, { type: "leave" })
  assert.ok((await tv()).game, "two is still a team")
  await act(thin[2].key, { type: "leave" })
  assert.equal((await tv()).game, null, "one isn't")
  for (const p of thin.slice(0, 3)) { p.key = (await join(p.name)).key; p.id = (await get(p.key)).me }
  console.log("agents: 6 games, key kept secret", endings)

  // ---- Forehead Words
  g = await start("forehead")
  await act(host.key, { type: "next", token: g.token })
  const expected = [0, 0]
  const guessed = new Set()
  const seen = new Set()
  for (let turn = 1; turn <= 8; turn++) {
    g = (await tv()).game
    assert.equal(g.phase, "ready")
    assert.equal(g.turn, turn)
    const p = byId(g.guesser)
    const watcher = phones.find((q) => q !== p)
    guessed.add(p.id)
    if (turn === 5) { await act(host.key, { type: "force", token: g.token }); continue }
    await act(watcher.key, { type: "pack", token: g.token, pack: "Animals" })
    await act(p.key, { type: "pack", token: g.token, pack: "constructor" })
    assert.equal((await tv()).game.phase, "ready", "only the guesser picks, and only real packs")
    await act(p.key, { type: "pack", token: g.token, pack: "Animals" })
    g = (await tv()).game
    assert.equal(g.phase, "shout")
    assert.equal(g.words.length, 0, "the TV isn't sent the words")
    assert.equal((await get(watcher.key)).game.words.length, 0)
    const { words } = (await get(p.key)).game
    assert.equal(words.length, 30)
    if (turn <= 4) for (const w of words.slice(0, 3)) { assert.ok(!seen.has(w), "no repeats until the pack runs out"); seen.add(w) }
    await act(p.key, { type: "marks", token: g.token, marks: [true, false] })
    await act(p.key, { type: "marks", token: g.token, marks: [true] }) // arrives late
    assert.equal((await tv()).game.correct, 1)
    await act(p.key, { type: "marks", token: g.token, marks: [true, false, true], done: true })
    g = (await tv()).game
    assert.equal(g.phase, "recap")
    assert.deepEqual(g.words, words.slice(0, 3))
    await act(p.key, { type: "marks", token: g.token, marks: [true, true, true, true] })
    await act(watcher.key, { type: "marks", token: g.token, marks: [false, false, false] })
    assert.equal((await tv()).game.correct, 2, "no adding words afterwards, and only the guesser can correct")
    await act(p.key, { type: "marks", token: g.token, marks: [true, true, true] })
    expected[g.team] += 3
    assert.deepEqual((await tv()).game.scores, expected)
    await all((q) => act(q.key, { type: "next", token: g.token }))
  }
  g = (await tv()).game
  assert.equal(g.phase, "over")
  assert.deepEqual(g.scores, expected)
  assert.equal(guessed.size, 8, "everyone guesses once")
  await act(host.key, { type: "start", game: "forehead" })
  assert.equal((await tv()).game.phase, "teams", "a rematch starts with the teams")
  await end()

  // Three people can't play team games
  for (const p of phones.slice(3)) await act(p.key, { type: "leave" })
  assert.equal(await start("agents"), null)
  assert.equal((await start("artist")).kind, "artist")
  console.log("forehead: 8 turns, words kept off the TV, scores right")
  console.log("all good")
  process.exit(0)
}

if (process.argv[3] === "zero-timer") {
  let g = await start("zero")
  await act(host.key, { type: "next", token: g.token })
  await act(host.key, { type: "category", token: (await tv()).game.token, id: "wales" })
  g = (await tv()).game
  const began = Date.now()
  while ((await tv()).game.turn === g.turn) {
    assert.ok(Date.now() - began < 90_000, "the turn never ended")
    await sleep(1000)
  }
  const { history, scores } = (await tv()).game
  assert.equal(history[0].result, "timeout")
  assert.deepEqual(scores, [501, 501])
  console.log(`zero-timer: turn passed over after ${Math.round((Date.now() - began) / 1000)}s`)
  process.exit(0)
}

if (process.argv[3] === "zero") {
  const { categories } = JSON.parse(readFileSync(new URL("../lib/game/football.json", import.meta.url), "utf8"))
  const names = new Set(await (await fetch(`${where()}/football-names.json`)).json())
  for (const c of categories) for (const n of Object.keys(c.answers)) assert.ok(names.has(n), `${n} can't be typed in`)
  for (const id of ["wales", "arsenal", "england", "cardiff-city", "random"]) {
    let g = await start("zero")
    assert.equal(g.phase, "teams")
    await all((p) => act(p.key, { type: "next", token: g.token }))
    g = (await tv()).game
    assert.equal(g.phase, "category")
    assert.equal(g.menu.length, categories.length)
    await act(host.key, { type: "category", token: g.token, id: "constructor" })
    assert.equal((await tv()).game.phase, "category", "only real categories")
    await Promise.all([1, 2].map((i) => act(phones[i].key, { type: "category", token: g.token, id }))) // both at once
    g = (await tv()).game
    assert.equal(g.phase, "play")
    const { answers } = categories.find((c) => c.title === g.title)
    const list = Object.entries(answers)
    const expected = [501, 501]
    const used = new Set()
    const take = (test) => { const hit = list.find(([n, v]) => !used.has(n) && test(v)); if (hit) used.add(hit[0]); return hit }
    const say = async (name, who = byId(g.teams[g.turn][1])) => { await act(who.key, { type: "answer", token: g.token, name }); return (await tv()).game }
    // The other team can't answer for you
    assert.equal((await say(list[0][0], byId(g.teams[g.turn === 0 ? 1 : 0][0]))).history.length, 0)
    // Names that aren't answers
    for (const wrong of ["Nobody Atall", "constructor"]) {
      const t = g.turn
      g = await say(wrong)
      assert.equal(g.history.at(-1).result, "none")
      assert.equal(g.turn, t === 0 ? 1 : 0, "a wrong answer costs your turn")
    }
    const huge = take((v) => v > 180)
    if (huge) { g = await say(huge[0]); assert.equal(g.history.at(-1).result, "toobig"); assert.equal(g.history.at(-1).value, huge[1]) }
    let busted = false
    for (let i = 0; g.phase === "play"; i++) {
      assert.ok(i < 400, "game never ended")
      assert.deepEqual(g.missed, [], "answers aren't sent during play")
      const t = g.turn
      const left = expected[t]
      if (i === 2) { // skipped
        await act(host.key, { type: "force", token: g.token })
        g = (await tv()).game
        assert.equal(g.history.at(-1).result, "timeout")
        continue
      }
      if (!busted && left < 100) {
        const over = take((v) => v <= 180 && v > left + 10)
        if (over) { g = await say(over[0]); assert.equal(g.history.at(-1).result, "bust"); busted = true; assert.deepEqual(g.scores, expected); continue }
      }
      const [name, value] = take((v) => v <= 180 && v >= left && v <= left + 10) ?? take((v) => v <= Math.min(180, left - 1) && v >= 20) ?? take((v) => v <= left + 10)
      const before = g
      // Two team-mates lock in the same answer together
      await Promise.all([0, 1].map((n) => act(byId(before.teams[t][n]).key, { type: "answer", token: before.token, name })))
      g = (await tv()).game
      expected[t] -= value
      assert.equal(g.history.length, before.history.length + 1, "counted once")
      assert.deepEqual(g.scores, expected)
      if (g.phase === "play") {
        const again = await say(name)
        assert.equal(again.history.length, g.history.length, "nobody can be used twice")
        assert.equal(again.turn, g.turn, "and trying doesn't cost your turn")
      }
    }
    assert.equal(g.phase, "over")
    assert.ok(g.scores[g.winner] <= 0 && g.scores[g.winner] >= -10)
    assert.ok(g.missed.length > 0 && g.missed.every((m) => answers[m.name] === m.value && !used.has(m.name)))
    console.log(`zero: ${g.title}, ${g.history.length} turns, finished on ${g.scores[g.winner]}`)
  }
  // Everyone wanders off
  let g = await start("zero")
  await act(host.key, { type: "next", token: g.token })
  await act(host.key, { type: "category", token: (await tv()).game.token, id: "wales" })
  for (let i = 0; i < 6; i++) await act(host.key, { type: "force", token: (await tv()).game.token })
  assert.equal((await tv()).game, null, "it stops once nobody is answering")
  console.log("all good")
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
