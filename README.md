# rank-tracker

[![CI](https://github.com/XaroDXC/rank-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/XaroDXC/rank-tracker/actions/workflows/ci.yml)

Canonical rank-state, peak-tier and session LP delta engine extracted from [XARO Nexus](https://nexus.xaro.workers.dev), a live Cloudflare Workers stream overlay and bot platform used by ~24 active League of Legends streamers (self-reported live telemetry).

- **Pain solved:** Polling Riot APIs independently from overlays, Twitch commands and Discord bots burns rate limits and creates inconsistent LP deltas across season resets, placements and multi-tier apex ladders.
- **Outcome:** One canonical state transition engine computes accurate per-game LP deltas, season peaks and session totals across Master / Grandmaster / Challenger without external dependencies.

## Design rules

- **Game identity:** `wins + losses` identifies a game within a season. A delta is recorded only when two ranked snapshots are exactly one game apart.
- **Season resets:** A ranked snapshot below the last ranked game count starts a new season; the last ranked count is preserved through unranked polls so placements reset cleanly.
- **Session baselines:** Tracks starting ladder points, wins and losses using caller-supplied Unix timestamps. Sessions can reset at local midnight, after an inactivity gap, at stream start, or manually.
- **Apex ladder math:** Master, Grandmaster and Challenger share one continuous LP origin while tier peaks compare tiers separately.

## Run tests (Node.js 24+)

```bash
node --test
```

18 unit tests covering LP deltas, promotions, demotions, apex-tier math, unranked polls, season resets and session rollover.

## Live platform & portfolio

- Live service: [nexus.xaro.workers.dev](https://nexus.xaro.workers.dev)
- Interactive widget demo & architecture walkthrough: [daniel-arnaut.pages.dev](https://daniel-arnaut.pages.dev/#shipped)
