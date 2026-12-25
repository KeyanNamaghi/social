# Family games night

Eight party games for one group in one room: **Imposter**, **Undercover Artist**, **Secret Agents**, **Forehead Words**, **Down to Zero**, **Most Likely To**, **On the Dial** and **Drawing Telephone**.
Phones are the controllers and a TV or laptop is the shared screen. 3 to 16 players.

## Play

```bash
npm install
npm run party
```

1. On the laptop, open http://localhost:3000/tv and put it on the TV.
2. Everyone scans the QR code (same wifi) and enters a name.
3. Anyone picks a game.

The laptop must allow incoming connections and stay awake. Many work laptops block incoming connections, so use a personal one.

## Good to know

- There is one shared game. On a laptop it is held in memory, so restarting clears players and scores.
- If someone's phone dies, they can rejoin with the same name. "Skip waiting" moves on without them.

## Host it on Vercel

Phones and the TV open a normal website, so nothing needs to connect to the laptop. The project needs:

- an Upstash Redis database (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` environment variables), which keeps the game for 24 hours after the last move
- a `PARTY_CODE` environment variable, the code people need to join

A weekly check-in (`crons` in `vercel.json`) keeps the free database from being deleted for inactivity. The site runs in `iad1` to sit next to the database.

Then open `/tv` on the big screen, enter the code, and everyone scans the QR code.

## Change things

- Words, questions and drawing ideas: `lib/game/content.ts`
- Rules, timers and scoring: `lib/game/engine.ts`
- Test every game with 8 pretend players: start the server on another port with `npx next start -p 3100`, then run `npm run simulate`

## Football stats

Down to Zero uses league appearances and international caps from [English Wikipedia](https://en.wikipedia.org/wiki/Category:Premier_League_players) contributors, collected on 25 December 2026 and adapted into `data/football.json`, `lib/game/football.json` and `public/football-names.json`. Those three files are available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). After editing the first one, run `node scripts/football-data.mjs` to rebuild the other two.
