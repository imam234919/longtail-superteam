# Long Tail — Solana Long-Tail Token Discovery & Analytics

Entry for **Long Tail: a CoinGecko API Hackathon on Solana** (Superteam Earn, $31,250 USDC, closes **2026-12-15 23:59 UTC**).
Track: *Analytics, Data & Media*.

## What it does

`longtail` scans the **entire Solana-ecosystem category on CoinGecko** (750+ tokens, smallest caps first) and surfaces the true long tail: micro-caps whose **on-chain market activity is disproportionate to their size**. It then renders a ranked markdown + JSON report.

Scoring signals (`src/score.ts`):

| Signal | Meaning |
|---|---|
| Turnover anomaly | 24h volume / market cap, scored as a robust z-score (MAD-based) vs the whole Solana category median |
| ATL recovery | price recovered off all-time low (log-scaled) |
| ATH headroom | how far below all-time high (upside room) |
| Supply unlocked | circulating / total supply (low dilution risk) |
| Micro-cap | market cap < $5M |
| Mindshare cross-check | token currently in CoinGecko `/search/trending` gets flagged 🔥 |

## Stack

TypeScript (Node ≥ 20), zero runtime dependencies, CoinGecko **public API** (`/coins/markets?category=solana-ecosystem`, `/coins/{id}/ohlc`, `/search/trending`). Set `COINGECKO_API_KEY` to use a demo/pro key and lift rate limits.

## Run

```bash
npm install
npm run report          # writes reports/longtail-<ts>.md + .json + latest.md
npm run report -- --pages 3 --top 15
npm start -- top        # stdout table
npm test                # node:test unit tests for the scoring engine
npm run build           # tsc -> dist/
```

## Verified output (2026-12-13 UTC run)

750 Solana-ecosystem tokens scanned in one run; report at `reports/latest.md`. Top finds include extreme-turnover micro-caps (e.g. FCELON: $151K daily volume on a $1.8K market cap) — exactly the long-tail activity that large dashboards hide below the top-100 cutoff.

## Files

- `src/coingecko.ts` — CoinGecko client (rate-limit-aware, paginated, polite backoff)
- `src/score.ts` — scoring engine (pure, unit-tested)
- `src/cli.ts` — `report` / `top` commands, markdown+JSON report writer
- `test/score.test.ts` — node:test unit tests (2 passing)
- `reports/` — generated deliverables
