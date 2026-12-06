# Expat planner

**Would you be better off abroad?** Expat planner compares your life in your home city with 70 cities around the world. It starts from a profile of you: your job, salary, family, savings and flat. From that it works out how much money you would have after five years, how you would live there, and which cities fit what matters to you.

The numbers come from a deterministic engine with 2026 tax rules, salaries, rents and price levels, each with a source. Claude helps fill in your profile and hunt for hidden costs, but it never does the maths.

> An information tool, not tax or financial advice.

## The tabs

| Tab | What it does |
|---|---|
| **Map** | A world map of all cities. Play the 0–60 month timeline and watch cities turn green or red depending on whether you would be ahead of staying at home. Switch lenses (money, overall life, happiness, savings, flat size, sunshine, coffee, distance). Click a city for its card: break-even month, money after five years, and hidden costs. |
| **Profile** | Everything about you on one screen: from/to city, age, family, job, salary, savings, home and monthly spending. Type a sentence or drop your CV and Claude fills the fields in; you can keep or undo the changes. |
| **Community** | A post-it wall of practical tips per city (rent, paperwork, language, everyday life). Notes marked *Demo* are built from the app's sourced facts (rent, deposits, taxes, right to work…), each with its source link. |
| **Ranking** | *Where should I go?* Set five priorities (money, home, everyday costs, wellbeing, work) and see your top 5 European cities re-sort live. Click a city to compare it with your home city in 3D column charts, with details for every item. |
| **How we calculate** | A button on the map opens the formulas, scenarios and every linked source, graded A–D. |

## Getting started

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
```

Other scripts:

```bash
npm test           # tax, simulation, ranking and hidden-cost tests (vitest)
npm run lint       # eslint
npm run build      # production build
```

### Claude (optional)

The app works without an API key: rule-based fallbacks fill the profile and the hidden-cost list, and the UI says so. To use Claude, create `.env.local`:

```bash
ANTHROPIC_API_KEY=sk-ant-...
# optional, default: claude-haiku-5-5 (fastest; thinking is switched off)
AI_MODEL=claude-haiku-5-5
```

When the app runs inside a claude.ai artifact preview, it asks Claude on the viewer's own account instead (`src/lib/ai/artifact.ts`), so no key is needed there.

## How it works

1. **Profile** (`src/lib/sim/profile.ts`): who you are and what you spend. A typical person from your home city is the default.
2. **Engine** (`src/lib/sim/engine.ts`): a month-by-month simulation over 60 months for every city, in three scenarios (optimistic, realistic, pessimistic). It covers gross to net pay, rent and living costs, one-off moving costs, savings and returns, and trips home.
3. **Taxes** (`src/lib/sim/tax.ts`): statutory 2026 rules for Hungary, Austria, Germany and the Netherlands, and a banded model for other countries.
4. **Life scores** (`src/lib/life.ts`): 16 items in five areas. Each item is ranked among all cities (0–100, 100 = best for you), items are averaged into areas, and areas into one score with your priority weights (`rankCities`). The map's *Overall life* lens and the Ranking tab use the same score.

### Data quality

Each city has a data tier, and every line item carries a source and a grade from A (official source or law) to D (estimate):

| Tier | Cities |
|---|---|
| **precise** | Budapest, Vienna, Munich, Amsterdam |
| **verified** | London, Berlin, Dublin, Prague, Warsaw, Bratislava, Zurich, Copenhagen, Stockholm, Paris |
| **approx** | The other European cities |
| **mock** | 30 world cities with realistic but invented numbers, shown as *Demo* |

Living costs use Eurostat price levels. See [`docs/DATA.md`](docs/DATA.md) for every value, its source and its expected error.

## Project structure

```
src/
  app/
    page.tsx              the single page; views are switched by the URL hash (#profile, #ranking…)
    api/profile/          Claude: sentence or CV → profile fields
    api/hidden/           Claude: hidden costs for a city
  views/                  Profile, Community, Ranking tabs; the method dialog
  components/
    Shell.tsx             map background, sheet and bottom navigation
    AppState.tsx          app state, saved in localStorage
    MapView.tsx           world map, timeline and city card
    Columns3D.tsx         3D column charts (Ranking tab)
    HiddenCosts.tsx       hidden-cost block on the city card
  lib/
    sim/                  profile, engine, tax (+ tests)
    data/                 cities, Eurostat prices, community notes, hidden costs
    ai/                   Claude client, artifact bridge, profile prompts
    life.ts               life scores and ranking
docs/
  DATA.md                 where every number comes from and how accurate it is
```

## Tech

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, d3-geo with world-atlas for the map, zod, the Anthropic SDK and vitest.

## Deploy

On Vercel: import the repository, set `ANTHROPIC_API_KEY` in *Project Settings → Environment Variables*, then deploy.
