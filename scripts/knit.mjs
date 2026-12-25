// Knits the Christmas jumper patterns into public/: the reindeer band, a slim zigzag band and plain stitches.
// Change the charts below, then run: node scripts/knit.mjs
import { writeFileSync } from "node:fs"

// X is cream, o is mustard, a dot is the background.
const DEER = ["X.X..X.X......", "XXX..XXX......", "..XXXX........", ".XXXX.........", "XXXXX........X", "...XXXXXXXXXX.", "...XXXXXXXXXX.", "...XXXXXXXXXX.", "...X.X....X.X.", "...X.X....X.X.", "...X.X....X.X."]
const TREE = ["....o....", "...ooo...", "..ooooo..", "...ooo...", "..ooooo..", ".ooooooo.", "..ooooo..", ".ooooooo.", "ooooooooo", "....X....", "....X...."]
const ZIG = ["X.......", ".X.....X", "..X...X.", "...X.X..", "....X..."]
const across = (s) => s.repeat(32 / s.length)
const [W, H] = [9, 7.5]
const INK = { ".": "#1c482f", X: "#f6efdc", o: "#dfb13f" }

// One stitch: two strands leaning in to meet at the bottom.
const stitch = `M.4 0q0 ${H * 0.55} ${W / 2 - 0.5} ${H * 1.15}v${-H * 0.62}q${-W * 0.18} ${-H * 0.5} ${-W / 2 + 0.5} ${-H * 0.53}ZM${W - 0.4} 0q0 ${H * 0.55} ${-W / 2 + 0.5} ${H * 1.15}v${-H * 0.62}q${W * 0.18} ${-H * 0.5} ${W / 2 - 0.5} ${-H * 0.53}Z`

function knit(rows) {
  const groups = Object.entries(INK).map(([mark, fill]) => {
    const uses = rows.flatMap((row, y) => [...row].flatMap((c, x) => (c === mark ? [`<use href="#s" x="${x * W}" y="${y * H}"/>`] : [])))
    return uses.length ? `<g fill="${fill}">${uses.join("")}</g>` : ""
  })
  const [w, h] = [rows[0].length * W, rows.length * H]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><path id="s" d="${stitch}"/></defs><rect width="${w}" height="${h}" fill="#0d2a1b"/>${groups.join("")}</svg>\n`
}

writeFileSync("public/knit-reindeer.svg", knit([
  across("oo.."), ...ZIG.map(across), across("...."),
  ...DEER.map((d, i) => `${d}....${TREE[i]}.....`),
  across("...."), ...[...ZIG].reverse().map(across), across("oo.."),
]))
writeFileSync("public/knit-zigzag.svg", knit([across("...."), ...ZIG, across("oo..").slice(0, 8)].map((r) => r.slice(0, 8))))
writeFileSync("public/knit-plain.svg", `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="12" fill="none" stroke="#851a25" stroke-linecap="round" stroke-width="5"><path d="M2.2 1.5 5.4 9M11.8 1.5 8.6 9M2.2 13.5 5.4 21M11.8 13.5 8.6 21M2.2-10.5 5.4-3M11.8-10.5 8.6-3"/></svg>\n`)
