/** Profile pictures. The drawings themselves are in components/game/pictures.tsx. */
export const PICTURE_SETS = {
  Christmas: {
    santa: "Santa", reindeer: "Reindeer", snowman: "Snowman", pudding: "Christmas pudding", elf: "Elf",
    penguin: "Penguin", gingerbread: "Gingerbread", sprout: "Brussels sprout", robin: "Robin", tree: "Christmas tree",
  },
  "From the valley": {
    troll: "Friendly troll", wanderer: "Wandering fox", toadstool: "Grumpy toadstool", ghost: "Lantern ghost",
    monster: "Sea monster", hedgehog: "Shy hedgehog", moon: "Sleepy moon", lighthouse: "Lighthouse",
  },
  Welsh: {
    dragon: "Welsh dragon", sheep: "Sheep", daffodil: "Daffodil", leek: "Leek", corgi: "Corgi", lady: "Lady in a Welsh hat",
  },
  "Just for fun": {
    duck: "Rubber duck", avocado: "Avocado", alien: "Alien", disco: "Disco ball", cactus: "Cactus", cat: "Cool cat",
  },
} as const

type Sets = typeof PICTURE_SETS
export type PictureId = { [S in keyof Sets]: keyof Sets[S] }[keyof Sets]

const ids = new Set<string>(Object.values(PICTURE_SETS).flatMap((set) => Object.keys(set)))
export const isPicture = (id: unknown): id is PictureId => typeof id === "string" && ids.has(id)
