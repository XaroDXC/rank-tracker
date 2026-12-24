# rank-tracker

[![tests](https://github.com/XaroDXC/rank-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/XaroDXC/rank-tracker/actions/workflows/ci.yml)

Works out how much rank a League of Legends player won or lost in each game, using nothing but two snapshots of their profile.

```ts
import { nextState } from "./src/tracker.ts"

const before = { tier: "GOLD", division: "IV", lp: 95, wins: 3, losses: 2 } as const
const after  = { tier: "GOLD", division: "III", lp: 18, wins: 4, losses: 2 } as const

const first = nextState(null, before, 100, { mode: "never" })
nextState(first, after, 200, { mode: "never" }).deltas   // { 6: 23 }, game 6 gave +23
```

It comes from [XARO Nexus](https://nexus.xaro.workers.dev), my free toolkit for streamers. The overlay, the Twitch bot and the Discord bot used to ask the game's API separately. They kept hitting its limits and sometimes showed different numbers. Now they all read one result from this code.

## The awkward cases

- A promotion moves you to a new division, and the points still add up.
- If two games were played between snapshots, it doesn't guess which one gave what.
- A new season starts the count again.
- Master, Grandmaster and Challenger share one ladder.
- A stream session can reset at midnight, after a break, when the stream starts, or by hand.

## Run the tests

Node.js 24 or newer, nothing to install.

```bash
node --test
```

## Who wrote it

AI agents wrote the code. I decided what it should do and what counts as a failure, and a second AI model reviewed it.
