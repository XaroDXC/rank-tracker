const tiers = [
  "IRON", "BRONZE", "SILVER", "GOLD", "PLATINUM", "EMERALD", "DIAMOND",
  "MASTER", "GRANDMASTER", "CHALLENGER",
] as const
const divisions = ["IV", "III", "II", "I"] as const
const masterIndex = tiers.indexOf("MASTER")

export type Tier = (typeof tiers)[number]
export type Division = (typeof divisions)[number]
export type RankedPosition = {
  readonly tier: Tier
  readonly division?: Division | ""
  readonly lp: number
}
export type Rank = RankedPosition & {
  readonly wins: number
  readonly losses: number
}

function divisionIndex(division: RankedPosition["division"]): number {
  return division ? Math.max(0, divisions.indexOf(division)) : 0
}

export function ladderPoints(rank: RankedPosition | null): number | null {
  if (!rank) return null
  const tier = tiers.indexOf(rank.tier)
  if (tier < 0) return null
  if (tier >= masterIndex) return masterIndex * 400 + (rank.lp | 0)
  return tier * 400 + divisionIndex(rank.division) * 100 + (rank.lp | 0)
}

export function rankScore(rank: RankedPosition | null): number {
  if (!rank) return -1
  const tier = tiers.indexOf(rank.tier)
  if (tier < 0) return -1
  // Peak comparisons still distinguish Master, Grandmaster and Challenger.
  const division = tier >= masterIndex ? 0 : divisionIndex(rank.division)
  return tier * 100_000 + division * 1_000 + (rank.lp | 0)
}

export function gamesPlayed(record: Pick<Rank, "wins" | "losses"> | null): number {
  return record ? (record.wins | 0) + (record.losses | 0) : 0
}
