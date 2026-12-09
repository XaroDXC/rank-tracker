import { gamesPlayed, ladderPoints, rankScore } from "./rank.ts"
import type { Rank, RankedPosition } from "./rank.ts"

export type SessionOptions =
  | { readonly mode: "never" }
  | { readonly mode: "manual"; readonly resetAt?: number }
  | { readonly mode: "day"; readonly timeZone?: string }
  | { readonly mode: "gap"; readonly gapHours: number }
  | { readonly mode: "stream"; readonly startedAt?: number; readonly gapHours: number }

type Baseline = {
  readonly at: number
  readonly points: number | null
  readonly wins: number
  readonly losses: number
}
type GameDeltas = Readonly<Partial<Record<number, number>>>

export type TrackerState = {
  readonly rank: Rank | null
  readonly rankAt: number
  readonly seenGames: number
  readonly playedAt: number | null
  readonly deltas: GameDeltas | null
  readonly peak: RankedPosition | null
  readonly peakScore: number | null
  readonly baseline: Baseline | null
}

function timeZoneOffset(milliseconds: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(milliseconds))
  const { year, month, day, hour, minute, second } = Object.fromEntries(
    parts.map(({ type, value }) => [type, Number(value)] as const),
  )
  const localAsUtc = Date.UTC(year, month - 1, day, hour % 24, minute, second)
  return localAsUtc - Math.floor(milliseconds / 1_000) * 1_000
}

function dayStart(nowSeconds: number, timeZone: string): number {
  try {
    const dayMilliseconds = 86_400_000
    const nowMilliseconds = nowSeconds * 1_000
    const local = nowMilliseconds + timeZoneOffset(nowMilliseconds, timeZone)
    const midnight = local - ((local % dayMilliseconds) + dayMilliseconds) % dayMilliseconds
    const guess = midnight - timeZoneOffset(midnight, timeZone)
    return Math.floor((midnight - timeZoneOffset(guess, timeZone)) / 1_000)
  } catch {
    return nowSeconds - nowSeconds % 86_400
  }
}

function sessionEpoch(nowSeconds: number, options: SessionOptions): number {
  switch (options.mode) {
    case "manual": return options.resetAt || 0
    case "day": return dayStart(nowSeconds, options.timeZone || "UTC")
    case "stream": return Number(options.startedAt) || 0
    default: return 0
  }
}

function baselineAt(rank: Rank | null, at: number): Baseline {
  return { at, points: ladderPoints(rank), wins: (rank?.wins ?? 0) | 0, losses: (rank?.losses ?? 0) | 0 }
}

function recordDelta(deltas: GameDeltas | null, game: number, delta: number): GameDeltas {
  const entries = Object.entries({ ...deltas, [game]: delta })
  entries.sort(([first], [second]) => Number(second) - Number(first))
  return Object.fromEntries(entries.slice(0, 20))
}

export function nextState(
  previous: TrackerState | null,
  snapshot: Rank | null,
  nowSeconds: number,
  options: SessionOptions,
): TrackerState {
  const previousRank = previous?.rank ?? null
  const previousGames = gamesPlayed(previousRank)
  const currentGames = gamesPlayed(snapshot)
  const storedGames = previous?.seenGames ?? -1
  const seenGames = storedGames >= 0 ? storedGames : previousGames
  const seasonReset = snapshot !== null && seenGames > 0 && currentGames < seenGames
  const gamesChanged = Boolean(previous?.rankAt) && !seasonReset && previousGames !== currentGames
  const playedAt = previous?.playedAt ?? null

  let deltas = previous?.deltas ?? null
  if (seasonReset) {
    deltas = null
  } else if (gamesChanged && previousRank && snapshot && currentGames === previousGames + 1) {
    const delta = (ladderPoints(snapshot) ?? 0) - (ladderPoints(previousRank) ?? 0)
    deltas = recordDelta(deltas, currentGames, delta)
  }

  let peak = previous?.peak ?? null
  let peakScore = previous?.peakScore ?? null
  const score = rankScore(snapshot)
  if (snapshot && (seasonReset || score > (peakScore ?? -1))) {
    peak = { tier: snapshot.tier, division: snapshot.division || "", lp: snapshot.lp }
    peakScore = score
  }

  const epoch = sessionEpoch(nowSeconds, options)
  const usesGap = options.mode === "gap" || (options.mode === "stream" && !Number(options.startedAt))
  const gapElapsed = usesGap && gamesChanged && (playedAt || 0) < nowSeconds - options.gapHours * 3_600
  let baseline = previous?.baseline ?? null
  const belowBaseline = previousRank && snapshot && baseline && currentGames < gamesPlayed(baseline)
  if (seasonReset || !baseline || (baseline.at || 0) < epoch || gapElapsed || belowBaseline) {
    baseline = baselineAt(gamesChanged && previousRank ? previousRank : snapshot, nowSeconds)
  }

  return {
    rank: snapshot,
    rankAt: nowSeconds,
    seenGames: snapshot ? currentGames : seenGames,
    playedAt: seasonReset || gamesChanged ? nowSeconds : playedAt,
    deltas,
    peak,
    peakScore,
    baseline,
  }
}
