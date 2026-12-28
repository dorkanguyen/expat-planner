@AGENTS.md

# Expat planner

Next.js app (laptop, 1366×700): where to move, what you'd earn, pay and keep. App text, code, comments and commits in English.

## Commands
- Dev (WSL on /mnt/c — Turbopack serves stale code): `WATCHPACK_POLLING=true npx next dev --webpack`
- Tests: `npm test` (vitest, ~15 s) · Lint: `npm run lint` (slow on /mnt/c; lint changed files: `npx eslint <files>`) · Build: `npm run build`

## Done means verified
- After any change in `src/`: run `npm test` and eslint on the changed files; keep working until both pass. A Stop hook enforces this (`.claude/hooks/verify.py`).
- New logic or data rule → add a test. Bigger change → `/code-review` before commit.

## Data rules (hard)
- Only verified data from official sources (statistics offices, central banks, governments, Eurostat/OECD/UN/ILO/World Bank). No portals, news, Numbeo, Wikipedia, estimates. `src/lib/__tests__/data-quality.test.ts` checks this.
- One allowed estimate (user decision 2026-12-11): where the official flat price exists only per dwelling, price per m² = official price per dwelling ÷ official average floor area of that dwelling type, both sourced; the fact carries both inputs in `value.derived` and the UI labels it an estimate.
- `fact()` returns only `status: "verified"` facts; a city shows only if rent, flat price, tax and average wage are all sourced.
- Research candidates live in `src/data/research/staging.json` (branch `data-research`), never used by the app until the user approves. Agents: `data-researcher`, `data-checker`; tasks in `docs/RESEARCH-TASKS.md`.

## UI rules
- Every tab fits one screen, no scrolling; plain sentences + big numbers; serious, not playful.
- Show UI ideas as a mockup first, code after approval.

## Git
- Never push to `main` directly (user decision 2026-12-28). Every change goes on its own branch and into `main` through a pull request (`gh pr create`); the user merges it.
- Commit and push the branch regularly. Research work stays on `data-research`.
