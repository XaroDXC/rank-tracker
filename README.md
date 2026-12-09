# Rank tracker

Given one account's latest rank snapshot, this module updates its season peak,
per-game LP changes, and session baseline. I cleaned it up from the rank card
of XARO Nexus (https://nexus.xaro.workers.dev), a stream overlay service.

Run `node --test` from this directory with Node.js 24.

- Wins plus losses identifies a game within a season. A delta is recorded when
  two ranked snapshots are exactly one game apart.
- A ranked snapshot below the last ranked game count starts a new season. The
  last ranked count is kept through unranked polls so placements can reset it.
- The baseline stores starting ladder points, wins, and losses for computing
  session totals. Timestamps are Unix seconds supplied by the caller. Sessions
  can restart at local midnight, after a game gap, at stream start, or manually.
- Master, Grandmaster, and Challenger share a ladder-points origin. The peak
  compares tiers separately.
