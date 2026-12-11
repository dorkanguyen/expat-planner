# What Expat planner calculates from, and how accurate it is

*State: December 2026, based on the code on `main` (engine.ts, tax.ts, cities.ts, life.ts, profile.ts and the fact files in `src/data/facts/`).*

## Reliable data only (December 2026)

The app uses **only verified figures from reliable sources**. Unverified facts stay in `src/data/facts/` as leads for a rebuild, but `fact()` never returns them.

- **Cities shown:** only those whose rent, flat price, tax and average wage are all sourced. Now 19: Budapest, Vienna, Munich, Amsterdam, Berlin, Brussels, Zagreb, Prague, Helsinki, Paris, Athens, Dublin, Milan, Luxembourg, Lisbon, Bucharest, Bratislava, Madrid, Oslo.
- **Removed for now:** the 30 demo world cities and the map's borrowed demo colours; Copenhagen, Chișinău and Warsaw (rent not from an official source); London and the Balkan/Moldovan/Ukrainian capitals (no official average wage in the data); Stockholm, Zurich, Sofia, Nicosia, Tallinn, Riga, Vilnius, Valletta, Ljubljana, Reykjavík (no sourced flat price).
- **Not counted:** moving costs, trips home, Dutch child benefit (no reliable source yet).
- **Not shown:** happiness and sunshine (map lenses and life-score item), short-visit visa rules (community dataset).
- **Developer pay:** Euro Top Tech city medians where published; elsewhere your pay scaled by the Eurostat average wage, never an estimate.

Sections below describe the full model; where they mention a removed item, it applies once it is rebuilt from a reliable source.

## In short

- **Tax and net pay are the strongest part.** For Budapest, Vienna, Munich, Berlin and Amsterdam the 2026 statutory rules are coded, so the expected error is ±1–3%. The 10 verified European cities use a simplified banded model (about ±3–8%). Tax for the other European cities and the 30 demo world cities is only an approximation.
- **Living costs are the weakest part.** Groceries, going out and "other" start from a Budapest basket (estimate) scaled by Eurostat price levels, applied to your own home spending. Expected error ±15–30%.
- **The 5-year projection rests on assumptions, not data**: wage growth, inflation, the forint exchange rate and returns. The three scenarios (optimistic, realistic, pessimistic) show this uncertainty, but they are not a probability band.
- **The extra map lenses are for orientation.** Happiness, sunshine and distance do not change the money result.

## Data tiers

| Tier | Meaning | Which cities | Grade in the app |
|---|---|---|---|
| **precise** | Own, law-based tax engine. Costs checked by hand. | Budapest, Vienna, Munich, Amsterdam | A |
| **verified** | Named sources for tax, rent and developer pay; the rest is estimated. | London, Berlin, Dublin, Prague, Warsaw, Bratislava, Zurich, Copenhagen, Stockholm, Paris | B (A–D per item) |
| **approx** | Generic banded tax model with estimated parameters, costs from price levels. | Other European cities | D |
| **mock** (demo) | Invented but realistic-sized numbers, only to fill the world map. | 30 world cities | D, labelled "Demo" |

Grades: **A** = official source or law, **B** = reliable market data, **C** = small-sample or unofficial data, **D** = estimate.

---

## Value by value

### 1. Gross pay

| Case | Source | Accuracy |
|---|---|---|
| Your own pay (Profile tab) | You enter it. Otherwise the KSH average gross wage, Jan–Aug 2026: **760,000 Ft** | Exact if you type it |
| Developer abroad | Euro Top Tech median (Dec 2026), junior / mid / senior. 19–101 data points per city; missing levels are estimated. | **C**, about ±10–20%. Small samples, so outliers weigh a lot. |
| Non-developer abroad | Your pay ÷ home average wage × destination average wage. Average wage: Hungary = KSH, elsewhere **Eurostat** (`earn_nt_net`, 2025; CH/NO/IS 2023), fixed in euros. Where Eurostat has nothing (UK, non-EU Europe): an estimated multiplier × the Eurostat Hungarian average. | **A–B**, national average, no split by occupation. D with the multiplier. |
| Scenario pay factor | None: no credible source was found for a newcomer pay discount, so pay is the same in every scenario. | — |

### 2. Net pay, income tax and contributions (tax.ts)

| Country | What is calculated | Source, year | Accuracy |
|---|---|---|---|
| HU | Income tax 15%, social security 18.5%, under-25 exemption (up to 715,765 Ft), mothers' relief, family relief (20k/40k/66k Ft per child) | Szja tv., 2026 | **A**, ±1% |
| AT | Bands 0% → 55% (from €13,539), social security 18.07% with a cap (€6,930/month), 14 salaries, 6% tax on the 13th and 14th with the €620 exemption and €2,100 Freigrenze | EStG / ASVG, 2026 | **A**, ±1–2%. Allowances (e.g. Pendlerpauschale) are missing. |
| DE (Munich, Berlin) | §32a 2026 formula, RV 9.3%, AV 1.3%, KV 8.75%, PV 1.8% (+0.6% childless), contribution ceilings, Soli | EStG §32a, 2026 | **A**, ±1–2%. Single (tax class I). Church tax only via the hidden-cost hunter. |
| NL | Box 1: 35.75/37.56/49.5%, general and labour credits, 30% ruling (threshold €48,013; €36,497 for a master's under 30) | Belastingdienst, 2026 | **A**, ±2% |
| 10 verified cities | `approxNetAnnual` or a sourced tax fact: banded contributions, banded tax, tax-free part, credits and surcharges | PwC / KPMG / official sites, 2026 (per item in the app) | **A–C**, about ±3–8%. Stockholm and Zurich are weaker (municipal tax, calibrated bands). |
| Approximate and demo cities | The same function with estimated parameters | Estimate | **D**, ±10–20% |

Tax is **never calculated by the AI**, always by this deterministic code.

### 3. Rent

- **Formula:** the city rent (`cost.rent`) refers to a **45 m²** flat and is scaled to your flat size: `rent / 45 × m²`.
- **At home:** if you enter your own rent, that is used.
- **Sources:** sourced rent facts per city (Eurostat, Pararius, KSH, ONS, Daft.ie, IBB, Bolighub, Otodom… shown per item in the app); estimates elsewhere.
- **Growth:** in Hungary the 10-year Eurostat HICP actual-rentals average (in forints, converted to euros with the forint's drift); abroad by scenario.
- **Accuracy:** B–C, ±10–15%. Asking rents are usually above signed contracts, and districts vary a lot.

### 4. Utilities and living costs by category

| Category | How | Accuracy |
|---|---|---|
| Utilities | Eurostat electricity and gas prices 2026 H1 × estimated consumption, scaled by m², with inflation | C, ±20% |
| Groceries, transport, going out, other | **Your home spending × (destination price level / home price level)**, Eurostat price levels per category; transport from monthly pass prices | **B–D**, ±15–30%. "Other" is the least certain. |
| Health insurance | Included in social contributions in most countries; NL: the mandatory basic premium (sourced fact) | B–C |
| Trips home | Trips per year × people × average European return flight per person (fact `trip-home`, unverified study) / 12 | D, ±30–50% |

Inflation and the other scenario parameters come from 10 years of Eurostat/ECB data (fact `scenarios` in `src/data/facts/living.json`): realistic = average, optimistic/pessimistic = average ± one standard deviation in the direction that helps or hurts a move.

### 5. Flat prices (€/m²) and buying

- **€/m²:** Deloitte Property Index where available (B, ±10%); estimates elsewhere (D).
- **Purchase costs:** transfer tax and agent per country (facts `transfer-tax:*`), 6% where there is no data.
- **"How many m² could you buy":** wealth / (price × (20% down payment + purchase costs)). It shows the down payment you would have, not how much credit you would get.
- **Monthly cost of an owned home:** 80% mortgage, the per-country mortgage rate (facts `mortgage:*`: ECB, central banks, Deloitte), 25 years, plus upkeep. **Only interest and upkeep count as cost**; principal repayment is treated as wealth.

### 6. One-off costs

| Item | Amount |
|---|---|
| Moving | €2,500 (removal price guide, unverified) |
| Deposit | 3 months' rent (it comes back, so it is not a loss) |
| Home purchase | Price × purchase costs, only when owning |
| Double rent, job-search gap, language course | **Not counted**: no credible source was found |

### 7. Wealth and break-even (simulation)

- Monthly steps over **60 months**, starting today (month 0) at your savings; moving costs land in month 1. Savings = net pay + child benefit − spending. Wealth earns the scenario return each month.
- **Break-even:** the first month after which the destination stays ahead of staying home.
- The forint starts from a fixed **370 Ft/€** (ECB, 4 Dec 2026: 369.65) and drifts by scenario.

### 8. Life score and lenses (life.ts)

- **Life score:** 13 items in five areas (Work, Money, Home, Everyday, Wellbeing). Each item is ranked among all cities (0–100), items are averaged into areas, and areas into one score with your priority weights.
- **Happiness:** World Happiness Report 2026, **national** value. Accurate data, but not city-level.
- **Sunshine:** rounded climate average (hours/year) per city, ±10%.
- **Distance:** great-circle (haversine), exact.

---

## Weakest points (by priority)

1. **Living-cost price levels (groceries, going out, other).** The whole spending side rests on them.
2. **Non-developer pay.** One national average per country, no split by occupation.
3. **Fixed exchange rates** (370 Ft/€ and Kč, zł, kr., £, CHF).
4. **The approximate tax models are not tested against official calculators.** The precise engines have tests; the other cities do not.
5. **Scenario parameters** are historical averages, not a probability band.
6. **Developer pay** is small-sample crowdsourcing (19–101 points per city).
7. **The 30 demo world cities**: illustrations only.
8. **Housing**: creditworthiness is not checked.

## Ideas for a properly built backend

1. **Every number as a data record with its source.** Value, unit, source URL, date fetched, grade (A–D), low and high estimate. Much of this already lives in `src/data/facts/`; the rest should move there too, so an update is not a code change.
2. **Golden tests for the tax models.** For 5–10 pay levels per country, record the official pay calculator result (BMF Brutto-Netto-Rechner, Belastingdienst, NAV…) and have CI check we are within ±1%.
3. **Live data with scheduled refresh:** ECB exchange rates with a daily cache; the Eurostat API for price levels and earnings by occupation; a weekly or monthly cron that opens a PR with the changes.
4. **Bands instead of point values.** With low and high values for every parameter, a simple Monte Carlo (e.g. 1,000 runs) could give a 10/50/90% band for wealth and break-even.
5. **Existing tax engines.** OpenFisca or EUROMOD, at least for validation.

If we start with one thing: **points 1 and 2** give the most. It becomes clear where every number comes from, and that net pay is right.

## Hidden cost hunter (src/lib/data/hidden.ts)

On the city card, the "Hidden cost hunter" asks 2–3 clickable questions (pet, car, nursery, church membership). Each answer switches on a normal cost item with its source and grade. The items go into the monthly and one-off costs, so they show on the map and in the time machine, and they are counted for the home city the same way.

- **Amounts only come from the `hidden.ts` data file.** Church tax is calculated by the engine as a share of the main earner's income tax (Bavaria 8%, Berlin 9%).
- **The AI** (`/api/hidden`) only decides which questions to ask, explains the items in one sentence, and gives at most 2 "also check" tips, without amounts. Without a key, a rule-based fallback runs.
- **Grades:** yearly fees and levies get A–B (Serafe, ORF, Rundfunkbeitrag, TV licence, dog tax in Zurich, Vienna, Munich and Berlin, vignette). The mandatory dog insurance premium and the Zurich dog course price are own estimates (D). The Zurich nursery price is the lower end of a C-grade national range.
- **Where we have no data, we say so ("no data") and do not count it.**
- **Example:** a dog in Zurich costs about €17/month in tax (CHF 190/year), about €7/month mandatory insurance and about €430 once for the course.
