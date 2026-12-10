# Overnight data research (branch `data-research`)

Goal: rebuild the removed data (see docs/DATA.md "Reliable data only") from **official sources only**.
Two agents: a **researcher** writes candidates, a **checker** re-reads each source and passes or fails it.
Nothing here is used by the app until a human approves it and it is moved into `src/data/facts/`.

## The one rule: official sources only

Accepted: national statistics offices (e.g. ONS, SCB, BFS, NSI, Statistics Estonia, CSB Latvia, Statistics Lithuania, NSO Malta, SURS, Statistics Iceland, CYSTAT, RZS Serbia, BHAS, MONSTAT, MAKSTAT, INSTAT, ASK Kosovo, NBS Moldova, Ukrstat, CBS NL, DST Denmark), central banks, government ministries and agencies, Eurostat, OECD, UN agencies, World Bank, WMO / national weather services, and the official publication of a recognised index (World Happiness Report, EIU Democracy Index, Global Peace Index, EF EPI) — taken from the publisher's own site.

Not accepted: Numbeo, Expatistan, Wikipedia, blogs, news articles retelling a figure (go to the original), property portals, removal-company price guides, AI summaries, estimates or own calculations beyond simple unit conversion (stated in `basis`).

If no official figure exists: record the task as `not-found` with a short note. Never fill in a guess.

## Tasks (in priority order)

1. **Flat price €/m²** — id `price:<city>`, same shape as `price:amsterdam` in src/data/facts/housing.json (perM2, currency, year, note). Prefer the official city/region figure for dwellings (new or all), latest year. Cities: stockholm, zurich, sofia, nicosia, tallinn, riga, vilnius, valletta, ljubljana, reykjavik.
2. **Rent per m² a month** — id `rent:<city>`, shape like `rent:budapest` (perM2, currency, fxPerEur, basis). Cities: copenhagen, chisinau. Official rent statistics only.
3. **Average gross wage** (country, annual or monthly, latest year, local currency) — id `wage:<city>`: london (UK), belgrade, sarajevo, podgorica, skopje, tirana, pristina, chisinau, kyiv. Value: {amount, period: "month"|"year", currency, year, basis}.
4. **Living items** — replace the unverified leads in src/data/facts/living.json with official sources, same id and value shape: child-benefit:Netherlands (SVB), index:sunshine (national weather services / WMO normals, every city in the current lead), index:happiness, index:democracy, index:peace, index:english, index:electricity, trip-home, one-off:moving. trip-home and one-off:moving likely have no official source: try once (e.g. Eurostat/national HICP or a government cost guide), else `not-found`.
5. **Visa-free short visits** — only if time is left: official EU list (Regulation (EU) 2018/1806 annexes, EUR-Lex) for which nationalities need a Schengen visa. id `visa:schengen-annex`.

## Where to write: src/data/research/staging.json

`{ "about": "...", "facts": [ ... ] }`. One entry per task id:

```json
{
  "id": "price:stockholm",
  "claim": "plain English sentence",
  "value": { },
  "source": { "url": "...", "publisher": "...", "title": "..." },
  "quote": "exact text or table row copied from the source page",
  "checked": "YYYY-MM-DD",
  "sourceUpdated": "date the source shows, if any",
  "status": "unverified",
  "research": "found" | "not-found",
  "researchNote": "one line: how found, or why not found",
  "review": null
}
```

The checker fills `review`: `{ "verdict": "pass" | "fail", "note": "...", "date": "YYYY-MM-DD" }`.
A pass needs: official publisher, URL opens, quote is really on the page, value matches the quote, unit/year correct.

## Saving tokens

- Standard web search only; at most 3 searches and 3 page reads per task, then give up (`not-found`).
- Do not read the whole repo. Only the files named here.
- Save and commit after every few tasks: `git add src/data/research docs/RESEARCH-TASKS.md && git commit -m "Research: ..." && git push -u origin data-research`. Never touch main.
