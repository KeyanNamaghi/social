// Turns data/football.json (collected from Wikipedia) into what Down to Zero needs:
//   lib/game/football.json      the answers for each category, kept on the server
//   public/football-names.json  every player's name, for suggestions as you type
// Usage: node scripts/football-data.mjs
import { readFileSync, writeFileSync } from "node:fs"

const { players, collected, source } = JSON.parse(readFileSync("data/football.json", "utf8"))

const CLUBS = `Arsenal F.C.|Aston Villa F.C.|AFC Bournemouth|Blackburn Rovers F.C.|Bolton Wanderers F.C.|Brentford F.C.|Brighton & Hove Albion F.C.|Burnley F.C.|Cardiff City F.C.|Chelsea F.C.|Coventry City F.C.|Crystal Palace F.C.|Derby County F.C.|Everton F.C.|Fulham F.C.|Ipswich Town F.C.|Leeds United F.C.|Leicester City F.C.|Liverpool F.C.|Manchester City F.C.|Manchester United F.C.|Middlesbrough F.C.|Newcastle United F.C.|Norwich City F.C.|Nottingham Forest F.C.|Portsmouth F.C.|Sheffield United F.C.|Sheffield Wednesday F.C.|Southampton F.C.|Stoke City F.C.|Sunderland A.F.C.|Swansea City A.F.C.|Tottenham Hotspur F.C.|West Bromwich Albion F.C.|West Ham United F.C.|Wolverhampton Wanderers F.C.`.split("|")
const COUNTRIES = "Wales|England|Scotland|Northern Ireland|Republic of Ireland|Argentina|Belgium|Brazil|Denmark|France|Germany|Italy|Netherlands|Nigeria|Norway|Portugal|Spain|Sweden".split("|")

// "Danny Ward (footballer, born 1993)" is just "Danny Ward", unless there are two of them.
const plain = (title) => title.replace(/ \(.*\)$/, "")
const shared = new Map()
for (const p of players) shared.set(plain(p.title), (shared.get(plain(p.title)) ?? 0) + 1)
const nameOf = (title) =>
  shared.get(plain(title)) === 1 ? plain(title) : title.replace(/\((?:association )?footballer,? ?/, "(").replace(/ footballer\)/, ")").replace(" ()", "")
const names = players.map((p) => nameOf(p.title))
if (new Set(names).size !== names.length) throw new Error("Two players ended up with the same name")

const collect = (valuesFor) => {
  const answers = {}
  players.forEach((p, i) => {
    const total = valuesFor(p).reduce((sum, n) => sum + (n ?? 0), 0)
    if (total > 0) answers[names[i]] = total
  })
  return answers
}
// Wikipedia links the same club as "Cardiff City F.C.", "Cardiff City FC" or just "Cardiff City".
const bare = (club) => club.replace(/ A?\.?F\.?C\.?$/, "").replace(/^AFC /, "").replace(" and ", " & ")
const slug = (s) => s.toLowerCase().replace(/[^a-z]+/g, "-")
const categories = [
  ...CLUBS.map((club) => {
    const label = bare(club)
    return { id: slug(label), kind: "club", label, title: `League appearances for ${label}`, answers: collect((p) => p.spells.filter((s) => bare(s[0]) === label).map((s) => s[3])) }
  }),
  ...COUNTRIES.map((country) => ({
    id: slug(country), kind: "country", label: country, title: `Caps for ${/^(Netherlands|Republic)/.test(country) ? "the " : ""}${country}`,
    answers: collect((p) => p.caps.filter((c) => c[0] === country).map((c) => c[1])),
  })),
]
writeFileSync("lib/game/football.json", JSON.stringify({ source, collected, categories }))
writeFileSync("public/football-names.json", JSON.stringify([...names].sort((a, b) => a.localeCompare(b, "en"))))
for (const c of categories) {
  const v = Object.values(c.answers)
  console.log(c.label.padEnd(26), String(v.filter((n) => n <= 180).length).padStart(4), "answers,", v.filter((n) => n >= 40 && n <= 180).length, "worth 40+")
}
console.log(names.filter((n) => n.includes("(")).slice(0, 12))
