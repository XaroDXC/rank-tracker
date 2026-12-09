import assert from "node:assert/strict"
import { test } from "node:test"
import { gamesPlayed, ladderPoints, rankScore } from "../src/rank.ts"
import type { Rank } from "../src/rank.ts"
import { nextState } from "../src/tracker.ts"
import type { SessionOptions } from "../src/tracker.ts"

const never = { mode: "never" } as const

function gold(wins: number, lp: number, losses = 0): Rank {
  return { tier: "GOLD", division: "IV", lp, wins, losses }
}

test("the first ranked snapshot initializes the peak and baseline", () => {
  const rank = gold(3, 60, 2)
  assert.deepEqual(nextState(null, rank, 100, never), {
    rank, rankAt: 100, seenGames: 5, playedAt: null, deltas: null,
    peak: { tier: "GOLD", division: "IV", lp: 60 }, peakScore: 300_060,
    baseline: { at: 100, points: 1_260, wins: 3, losses: 2 },
  })
})

test("one win records a delta across a division promotion", () => {
  const first = nextState(null, gold(3, 95, 2), 100, never)
  const next = nextState(first, { ...gold(4, 18, 2), division: "III" }, 200, never)
  assert.deepEqual(next.deltas, { 6: 23 })
  assert.equal(next.playedAt, 200)
})

test("two games between polls preserve the existing deltas", () => {
  const first = nextState(null, gold(3, 40), 100, never)
  const second = nextState(first, gold(4, 60), 200, never)
  const next = nextState(second, gold(5, 61, 1), 300, never)
  assert.deepEqual(next.deltas, { 4: 20 })
  assert.equal(next.playedAt, 300)
})

test("a smaller ranked count resets the season baseline, peak and deltas", () => {
  const first = nextState(null, gold(3, 40), 100, never)
  const second = nextState(first, gold(4, 60), 200, never)
  const next = nextState(second, gold(1, 10), 300, never)
  assert.deepEqual(next.baseline, { at: 300, points: 1_210, wins: 1, losses: 0 })
  assert.deepEqual(next.peak, { tier: "GOLD", division: "IV", lp: 10 })
  assert.equal(next.peakScore, 300_010)
  assert.equal(next.deltas, null)
  assert.equal(next.playedAt, 300)
  assert.equal(next.seenGames, 1)
})

test("unranked polls preserve the ranked count for a later season reset", () => {
  const challenger: Rank = { tier: "CHALLENGER", lp: 300, wins: 99, losses: 50 }
  const first = nextState(null, challenger, 100, never)
  const ranked = nextState(first, { ...challenger, lp: 320, wins: 100 }, 200, never)
  const unranked = nextState(ranked, null, 300, never)
  const stillUnranked = nextState(unranked, null, 400, never)
  assert.equal(stillUnranked.seenGames, 150)
  assert.equal(stillUnranked.playedAt, 300)
  assert.deepEqual(stillUnranked.peak, { tier: "CHALLENGER", division: "", lp: 320 })
  assert.deepEqual(stillUnranked.deltas, { 150: 20 })

  const next = nextState(stillUnranked, gold(1, 10), 500, never)
  assert.deepEqual(next.peak, { tier: "GOLD", division: "IV", lp: 10 })
  assert.deepEqual(next.baseline, { at: 500, points: 1_210, wins: 1, losses: 0 })
  assert.equal(next.deltas, null)
})

test("the peak can improve at the same game count and survives a later loss", () => {
  const first = nextState(null, gold(3, 40), 100, never)
  const improved = nextState(first, gold(3, 61), 200, never)
  assert.equal(improved.peakScore, 300_061)
  assert.equal(improved.playedAt, null)
  assert.equal(improved.deltas, null)

  const next = nextState(improved, gold(3, 42, 1), 300, never)
  assert.deepEqual(next.peak, { tier: "GOLD", division: "IV", lp: 61 })
  assert.deepEqual(next.deltas, { 4: -19 })
})

test("a gap starts a session only on a count change strictly past the threshold", () => {
  const gap = { mode: "gap", gapHours: 1 } as const
  const first = nextState(null, gold(3, 40), 100, gap)
  const played = nextState(first, gold(4, 60), 200, gap)
  const atThreshold = nextState(played, gold(5, 80), 3_800, gap)
  assert.deepEqual(atThreshold.baseline, first.baseline)

  const idle = nextState(atThreshold, gold(5, 80), 7_401, gap)
  assert.deepEqual(idle.baseline, first.baseline)
  const next = nextState(idle, gold(6, 95), 7_402, gap)
  assert.deepEqual(next.baseline, { at: 7_402, points: 1_280, wins: 5, losses: 0 })
})

test("an unset last-played time acts like zero for gap resets", () => {
  const gap = { mode: "gap", gapHours: 1 } as const
  const first = nextState(null, gold(3, 40), 4_000, gap)
  const next = nextState(first, null, 4_001, gap)
  assert.equal(next.playedAt, 4_001)
  assert.deepEqual(next.baseline, { at: 4_001, points: 1_240, wins: 3, losses: 0 })
})

test("a manual or stream epoch leaves an equal baseline in place", () => {
  const first = nextState(null, gold(3, 40), 100, never)
  const modes: SessionOptions[] = [
    { mode: "manual", resetAt: 100 },
    { mode: "stream", startedAt: 100, gapHours: 1 },
  ]
  for (const mode of modes) {
    assert.deepEqual(nextState(first, gold(4, 60), 4_000, mode).baseline, first.baseline)
  }
})

test("a stream epoch resets the baseline, and an unknown start uses the gap", () => {
  const first = nextState(null, gold(3, 40), 100, never)
  const rank = gold(3, 50)
  const live = nextState(first, rank, 200, { mode: "stream", startedAt: 150, gapHours: 1 })
  assert.deepEqual(live.baseline, { at: 200, points: 1_250, wins: 3, losses: 0 })

  const gap = nextState(live, gold(4, 60), 4_000, { mode: "stream", gapHours: 1 })
  assert.deepEqual(gap.baseline, { at: 4_000, points: 1_250, wins: 3, losses: 0 })
})

test("day mode uses the offset at local midnight on a DST change day", () => {
  const midnight = Date.parse("2026-03-28T23:00:00Z") / 1_000
  const now = Date.parse("2026-03-29T10:00:00Z") / 1_000
  const day = { mode: "day", timeZone: "Europe/Berlin" } as const
  const before = nextState(null, gold(3, 40), midnight - 1, day)
  const at = nextState(null, gold(3, 40), midnight, day)
  assert.equal(nextState(before, gold(3, 50), now, day).baseline?.at, now)
  assert.equal(nextState(at, gold(3, 50), now, day).baseline?.at, midnight)
})

test("an invalid time zone falls back to UTC midnight", () => {
  const first = nextState(null, gold(3, 40), 86_399, never)
  const next = nextState(first, gold(3, 50), 86_401, { mode: "day", timeZone: "Invalid" })
  assert.equal(next.baseline?.at, 86_401)
})

test("a missing remembered count falls back to the previous rank", () => {
  const first = nextState(null, gold(3, 40), 100, never)
  const reset = nextState({ ...first, seenGames: -1 }, gold(1, 10), 200, never)
  assert.equal(reset.peakScore, 300_010)
  assert.equal(reset.playedAt, 200)
})

test("a stale baseline can restart independently of a season reset", () => {
  const first = nextState(null, gold(3, 40), 100, never)
  const stale = { ...first, baseline: { at: 100, points: 1_500, wins: 4, losses: 2 } }
  const next = nextState(stale, gold(4, 60), 200, never)
  assert.deepEqual(next.baseline, { at: 200, points: 1_240, wins: 3, losses: 0 })
  assert.deepEqual(next.deltas, { 4: 20 })
})

test("a zero prior poll timestamp is treated as missing", () => {
  const first = nextState(null, gold(3, 40), 0, never)
  const next = nextState(first, gold(4, 60), 100, never)
  assert.equal(next.playedAt, null)
  assert.equal(next.deltas, null)
})

test("apex tiers count from Master zero LP but have separate peak scores", () => {
  const master = { tier: "MASTER", lp: 500 } as const
  const grandmaster = { tier: "GRANDMASTER", lp: 100 } as const
  assert.equal(ladderPoints({ ...master, lp: 0 }), 2_800)
  assert.equal(ladderPoints(grandmaster), 2_900)
  assert.equal(ladderPoints({ tier: "CHALLENGER", lp: 100 }), 2_900)
  assert.ok(rankScore(grandmaster) > rankScore(master))
})

test("rank arithmetic retains the division fallback and 32-bit coercion", () => {
  const rank = { tier: "GOLD", lp: 2 ** 32 + 10.5, wins: 3.9, losses: 2.9 } as const
  assert.equal(ladderPoints(rank), 1_210)
  assert.equal(rankScore(rank), 300_010)
  assert.equal(gamesPlayed(rank), 5)
  assert.equal(ladderPoints(null), null)
  assert.equal(rankScore(null), -1)
})

test("only the latest 20 game deltas are retained without mutating prior state", () => {
  let state = nextState(null, gold(0, 0), 100, never)
  for (let game = 1; game <= 20; game++) {
    state = nextState(state, gold(game, game), 100 + game, never)
  }
  const priorDeltas = state.deltas
  assert.ok(priorDeltas)
  Object.freeze(priorDeltas)
  const next = nextState(Object.freeze(state), gold(21, 21), 121, never)
  assert.equal(priorDeltas[1], 1)
  assert.deepEqual(next.deltas, Object.fromEntries(
    Array.from({ length: 20 }, (_, index) => [index + 2, 1]),
  ))
})
