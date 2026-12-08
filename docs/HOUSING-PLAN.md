# Housing plan: the home flat and housing abroad

*Planned, not built yet (December 2026). Mockup first, then code.*

Today the model treats "own" as owning everywhere. `flatIncome: 0` in `engine.ts` is the unused hook for rental income.

## Two choices, combinable

**1. The home flat** (only if you own it)
- **Rent it out:** monthly rental income − tax on rental income − upkeep. A mortgage on it keeps running.
- **Sell it:** the price minus selling costs goes into savings.
- **Keep it empty:** upkeep only.

**2. Housing abroad**
- **Rent:** rent and deposit (today's default).
- **Buy with a mortgage:** down payment, transfer tax and agent, monthly payment. Principal counts as wealth, interest as cost.
- **Buy in cash:** the whole price leaves savings at once, then upkeep only.

Example combinations: "rent out Budapest, rent in Vienna"; "sell, buy in Vienna with a mortgage". The time machine shows wealth month by month for the chosen pair.

## Data needed (reliable sources only)

| Input | Status |
|---|---|
| Rental income | Same rent data the app already uses |
| Tax on rental income, per country | To source (official tax rules; Hungary: 15% personal income tax with a cost allowance) |
| Mortgage rates | Have (ECB, national central banks) |
| Minimum down payment | Hungary have (MNB decree); other countries to source |
| Transfer tax, selling costs | Partly have (Deloitte); rest to source |
| Vacancy months | Only if an official source exists; otherwise not counted |

## UI

Two new questions on the Profile tab, and the chosen housing pair visible on the city card. Mockup before code.
