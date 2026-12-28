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

## Round 2 (2026-12-10): retry with hints, then more countries

Same rules (official sources only, same entry format, checker after). Budget per task raised to 5 searches + 5 page reads. Upsert by id; a round-1 `not-found` may become `found`.

**R2-A. Retry not-found, with leads to try first**
- price:sofia — NSI Bulgaria "average market prices of dwellings" by district centre (BGN/m², quarterly).
- price:ljubljana — SURS prices of used flats, Ljubljana, EUR/m².
- price:zurich — Statistik Stadt Zürich / BFS, transaction or asking price per m².
- price:stockholm — SCB "bostadsrätter" average price per m² (Stockholm municipality/county).
- price:tallinn — Maa- ja Ruumiamet (Estonian Land Board) transaction statistics, EUR/m² Tallinn.
- price:riga — State Land Service (VZD) or CSB Latvia, EUR/m² Riga flats.
- price:vilnius — Registrų centras or Statistics Lithuania, EUR/m² Vilnius flats.
- price:reykjavik — HMS (Housing and Construction Authority) / Statistics Iceland, ISK/m² capital area.
- price:nicosia, price:valletta — Central Bank of Cyprus / CYSTAT; NSO Malta or Central Bank of Malta.
- rent:copenhagen — Statistics Denmark (DST) rent per m² tables (BOL / LEJ), Copenhagen municipality.
- wage:skopje — MAKSTAT average monthly gross wage, latest month/year.
- wage:kyiv — Ukrstat / State Statistics Service average monthly wage (Kyiv city or Ukraine).
- index:sunshine — national weather services' climate normals (1991–2020) per city; partial is fine: store only the cities you confirmed.
- index:peace — Institute for Economics & Peace (visionofhumanity.org) GPI report; index:democracy — EIU Democracy Index report (eiu.com).

**R2-B. More countries: the removed world cities**
For each city: `rent:<city>`, `price:<city>`, `wage:<city>` from the country's official statistics office or central bank (per m² only if the official source gives per m²; otherwise not-found — no dividing by assumed flat sizes).
Order: toronto, vancouver (Statistics Canada / CMHC), sydney, melbourne (ABS), auckland (Stats NZ), tokyo (Statistics Japan / MLIT), seoul (KOSIS / Korea Real Estate Board), singapore (URA / HDB / MOM), hongkong (Rating and Valuation Department / C&SD), newyork, sanfrancisco, seattle (BLS / Census), telaviv (CBS Israel), istanbul (TurkStat / CBRT), santiago, mexicocity, bogota, saopaulo, buenosaires, dubai, capetown, bangalore, kualalumpur, bangkok, hochiminh, shanghai, nairobi, lagos, cairo, casablanca.
Stop R2-B after about 120 page reads in total for round 2.

## Round 3 (2026-12-10): fill the gaps, then new cities

Same rules and format. Budget 5 searches + 5 page reads per task. Upsert by id. Do NOT touch entries with review "pass".

**R3-A. Gaps of existing cities — try these official leads first**
- hongkong: Rating and Valuation Department (rvd.gov.hk) "Property Market Statistics" — average rents and prices by class, HK$ per m². rent:hongkong, price:hongkong.
- singapore: URA private residential median rent / price per sq ft (psf → m²: ×10.7639, state it). rent:singapore, price:singapore.
- tokyo: Statistics Bureau of Japan, Retail Price Survey / Housing and Land Survey — rent per 3.3 m² (tsubo) or per m² for Tokyo ku-area. rent:tokyo. price:tokyo via MLIT / Real Estate Information Network (REINS is not official; Tokyo Kantei is not official).
- seoul: Korea Real Estate Board (R-ONE) average apartment price per m² Seoul. price:seoul.
- stockholm: SCB "Bostadsrätter, medelpris per kvm" (Mäklarstatistik is not official). price:stockholm.
- riga, vilnius, sofia, valletta, reykjavik: retry price; rent:copenhagen: DST table BOL106/"Lejeboliger husleje per m2"; wage:kyiv: Ukrstat.
- toronto/vancouver/sydney/melbourne/auckland/newyork etc.: rent only if the official source gives per m² (usually it does not → not-found fast, 1 search max).

**R3-B. New cities (only countries already in tax.json, so tax and wage exist)**
For each: `rent:<id>` and `price:<id>` per m², official only. Good official per-m² sources:
- Spain: MIVAU "valor tasado de vivienda libre" €/m² by municipality; rent: MIVAU "Sistema Estatal de Referencia del Precio del Alquiler" €/m². → barcelona, valencia, seville, malaga
- Portugal: INE "valor mediano das vendas por m²" and "renda mediana por m²" by municipality. → porto, braga, faro
- Poland: GUS average price per m² of dwellings (BDL); rent: not-found unless GUS has it. → krakow, wroclaw, gdansk, poznan
- Germany: city Gutachterausschuss reports / Mietspiegel (official, €/m²). → hamburg, frankfurt, cologne
- France: DVF via data.gouv.fr / Notaires-INSEE; rent: "Observatoires locaux des loyers" (official network, €/m²). → lyon, marseille, toulouse, bordeaux
- Italy: Agenzia Entrate OMI €/m² (price and rent ranges). → rome, turin, bologna, florence
- Netherlands: CBS average price (no m² → not-found if none). → rotterdam, utrecht, the hague
- Austria: Statistik Austria Wohnungsmieten €/m² by state; price €/m² (Häuser- und Wohnungspreise). → graz, salzburg, linz
- Czechia: CZSO prices of flats CZK/m². → brno
- Hungary: KSH lakáspiaci árak Ft/m² by city. → debrecen, szeged
- Romania: INS / ANCPI. → cluj
New-city entries also need `city: {name, country, lat, lon}` inside value (coordinates from the city's own official site or GeoNames).

## Round 4 (2026-12-11): finish half-done cities, then more cities

Same rules and format. Budget 5 searches + 5 page reads per task, overall cap ~170 page reads. Never touch entries with review "pass" (exception: rent:frankfurt — WEAK, from a news snippet; try to confirm on frankfurt.de / the official Mietspiegel PDF and replace the source; if impossible leave it).

**R4-A. Missing half of existing new cities**
- price: rome, turin, bologna, florence — Agenzia Entrate OMI "quotazioni immobiliari" compravendita €/m² (a city-wide figure; OMI "Statistiche regionali"/"Rapporto immobiliare residenziale" gives a municipal average price per m²). Same source family as their passed rents.
- price: hamburg, frankfurt — Gutachterausschuss Immobilienmarktbericht (average €/m² for Eigentumswohnungen).
- rent: krakow, wroclaw, gdansk, poznan — GUS / NBP (Narodowy Bank Polski "Baza cen nieruchomości mieszkaniowych" reports rents per m² for big cities; NBP is a central bank = official).
- price + rent: barcelona, valencia, seville, malaga — retry MIVAU; also INE Spain / Generalitat de Catalunya (Agència de l'Habitatge rent per m² from deposits) / Ajuntament de Barcelona statistics.
- rent: debrecen, szeged — KSH lakbér statistics (if per m² by city); brno — CZSO or Brno city statistics.
- rent: lyon, marseille — retry Observatoire local des loyers (OLL) city-wide figure on the observatory's own site.
- rotterdam, utrecht, the hague; graz, salzburg, linz; cluj — one more try each (1–2 searches), then not-found.

**R4-B. More cities (countries already in tax.json)** — rent + price per m², one official dataset per country, fetched once:
- France (DVF + Carte des loyers / OLL): nantes, lille, nice, montpellier, strasbourg, rennes
- Italy (OMI): naples, genoa, padua, verona
- Germany (Gutachterausschuss + Mietspiegel): stuttgart, dusseldorf, leipzig, dresden, nuremberg
- Portugal (INE): coimbra, aveiro, funchal
- Poland (GUS + NBP): lodz, katowice, lublin
- Finland (Statistics Finland: prices €/m² and rents €/m² by city): tampere, turku, espoo
- Norway (SSB: price per m², rent): bergen, trondheim
- Sweden (SCB): gothenburg, malmo
- Denmark (DST): aarhus
- Slovakia (NBS / ŠÚ SR €/m²): kosice
- Croatia (DZS €/m²): split, rijeka
- Czechia (CZSO): ostrava
New-city entries carry value.city {name, country, lat, lon}.

## Round 5 (2026-12-11): hard retries, bigger budget

Same rules and format; official sources only, never a guess or own estimate. Retry `not-found` entries only (never touch `pass` entries). **Budget raised: 10 searches + 10 page reads per task, overall cap ~250 page reads.** Append to `researchNote` with an `R5:` prefix.

Try harder than before:
- When a site blocks automated access, do not try to get around it: look for the same figure in an official open-data API (JSON/CSV/PX-Web), another official publisher (Eurostat/OECD), or record not-found.
- Use official APIs/data portals: Eurostat, OECD, ISTAT/OMI open data, INE Spain (API + MIVAU "valor tasado" €/m² by municipality), CBS StatLine, Statistik Austria / city statistics, Destatis + Gutachterausschuss reports, SCB/SSB/DST PX-Web, GUS BDL, KSH STADAT, CZSO, Statistics Canada, ABS, US Census/HUD, ONS, e-Stat Japan, HK Rating and Valuation Dept, Singapore URA/HDB, etc.
- A figure for the official municipality (not the metro) is best; a city-district average is allowed only if the source itself gives a city-wide figure.

**R5-A. Half-done cities (highest priority)**
- rent: krakow, wroclaw, gdansk, poznan, lodz, lublin, katowice (NBP rent per m² for big cities), debrecen, szeged (KSH), brno, ostrava (CZSO / city), lyon, marseille (OLL / Carte des loyers), chisinau, copenhagen, bergen, trondheim, aarhus.
- price: rome, turin, bologna, florence, naples, genoa, padua, verona (OMI), frankfurt, stuttgart, dusseldorf, dresden, leipzig, nuremberg (Gutachterausschuss), stockholm, gothenburg, malmo, aarhus, riga, vilnius, sofia, valletta, reykjavik.

**R5-B. Spain, Netherlands, Austria, others (both halves)**
- barcelona, valencia, seville, malaga; utrecht, rotterdam, thehague; graz, linz, salzburg; cluj, split, rijeka, kosice, aveiro, strasbourg.

**R5-C. World cities (only if budget is left)** — rent + price from national statistics/housing agencies: newyork, sanfrancisco, seattle, toronto, vancouver, sydney, melbourne, auckland, tokyo, seoul, singapore, hongkong. Plus wages: kyiv, dubai, shanghai, kualalumpur (national official figures).

## Languages (2026-12-11): official languages + how much the local language is needed

Separate file: **src/data/research/staging-languages.json**, same `{about, facts}` shape and entry format as staging.json. Same rule: official sources only.
Countries: every country in src/data/facts/tax.json (65, ids `tax:<Country>`).

Per country two entries:
1. `lang:<Country>` — official language(s). value `{ "official": ["..."], "regional": ["..."] }`. Source: constitution or official language law (government / parliament site), or the national statistics office. Not Wikipedia, not the CIA Factbook.
2. `lang-jobs:<Country>` — how often job ads ask for a language. value `{ "shares": [{ "language": "...", "pctOfAds": 0-100 }], "year": ..., "basis": "..." }`. Only from an official analysis of online job ads: **Cedefop Skills-OVATE / Skills Intelligence** (EU agency, online job advertisements by skill incl. languages), Eurostat experimental statistics on online job advertisements (WIH/OJA), or the national public employment service's own published statistics. Not job portals (LinkedIn, Indeed, Glassdoor), not recruiter surveys, not own counting of ads.
   If no such official figure exists for a country, write `not-found` and, if available, give the best official proxy in `researchNote` only (e.g. Eurobarometer "Europeans and their languages" share speaking English, Eurostat AES `edat_aes_l3*` foreign-language use) — do not put the proxy in `value`.

Budget: 5 searches + 5 page reads per country, total cap ~250 page reads. Fetch an EU-wide dataset once and reuse it for all EU countries.

## Expat advice (2026-12-11): real tips from people who moved

Not facts: these are seed notes for the Community tab (`SEED_NOTES` in src/lib/data/community.ts, type `Note`). Separate file **src/data/research/staging-advice.json**: `{ "about": "...", "notes": [ ... ] }`, each note
`{ "id": "<city>-<short>", "city": "<LiveCityId>", "topic": "housing"|"papers"|"work"|"language"|"friends", "text": "...", "source": { "label": "...", "url": "..." }, "agreeing": [ "url", ... ], "seen": "YYYY-MM-DD", "postDate": "YYYY-MM" }`.

Rules:
- Practical advice from people who actually moved there: expat forums, Reddit (r/expats, r/IWantOut, city/country subreddits), InterNations, Toytown Germany, city expat groups' public pages, official welcome/expat centres.
- Only tips that at least 2 independent posts agree on (list them in `agreeing`), or that an official guide confirms. Posts from 2023 or later.
- Write it in your own plain English, 1–2 short sentences, concrete ("Book the Anmeldung appointment the day you sign the lease; slots in Munich go 4–6 weeks out"). No copying, no usernames or personal details, no rumours, no political or nationality stereotypes.
- Any number in a tip must match the source; if unsure, leave the number out.
- Cities: budapest, vienna, munich, amsterdam, then the cities coming back: porto, braga, coimbra, faro, funchal, cologne, hamburg, bordeaux, toulouse, lille, montpellier, nantes, nice, rennes, espoo, tampere, turku, tallinn, ljubljana, zurich, nicosia. 1 tip per topic per city (5 per city) if real advice exists; skip a topic rather than invent.
- Budget: ~4 searches + 4 page reads per city, total cap ~200 page reads.

## Round 6 (2026-12-11): find SOMETHING for every open item, grade its reliability

Goal changes for this round only: for every item that has no passed official figure, find the **best available figure from any source** and record honestly where it comes from and how reliable it is. These are candidates for the user to judge; the app still uses only verified official data, so nothing here goes into src/data/facts/.

Open items: every entry in staging.json whose review verdict is not "pass" (128), and every `not-found` entry in staging-languages.json (49).

Write to **src/data/research/candidates.json** (never to staging.json / staging-languages.json): `{ "about": "...", "candidates": [ ... ] }`, one entry per open id, and more than one source per id is welcome:

```json
{
  "id": "price:stockholm",
  "sources": [
    {
      "value": { },
      "url": "...", "publisher": "...", "title": "...",
      "quote": "exact text/table row from the page",
      "date": "date the source shows",
      "kind": "official" | "semi-official" | "commercial" | "community" | "news",
      "reliability": "high" | "medium" | "low",
      "why": "one line: who publishes it, method (transactions / asking prices / survey / crowd-sourced), sample, age"
    }
  ],
  "best": 0,
  "note": "one line"
}
```

Reliability guide: **high** = official statistics, central bank, government, Eurostat/OECD/UN/World Bank. **medium** = official-adjacent or large professional datasets with a stated method (e.g. national notary/land registry associations, Global Property Guide citing registries, large property portals' published price indices with method notes, Knight Frank/Savills research). **low** = crowd-sourced (Numbeo, Expatistan), single listings, news retelling, blogs. Never leave an item empty: if nothing exists, write `sources: []` and a note on what was tried. Never invent or compute a figure beyond unit conversion (say so in `why`).

Budget: up to 6 searches + 6 page reads per id. If a site blocks automated access, respect it and use another source. Commit + push to data-research every ~15 ids.

## Round 7 (2026-12-11): finish half-done cities with official data

Official sources only again (top rules). Write to staging.json (upsert by id; never touch `pass` entries; append `R7:` to researchNote). Use src/data/research/candidates.json as leads (its high/medium sources may point to the official publisher). Respect site blocks. Budget 8 searches + 8 page reads per id.

**R7-A. Promote high candidates** (re-read the source, exact quote): price:padua, price:verona (OMI weighted city figure, "Tabella 26"/"Tabella 38" of the 2026 Veneto report), rent:bergen, rent:trondheim (SSB rental survey; state the dwelling-size basis).
**R7-B. Half-done cities, missing rent:** krakow, wroclaw, gdansk, poznan, lodz, lublin, katowice (GUS/NBP; if NBP blocks, try GUS BDL, Ministry of Development or city statistics), brno, ostrava (CZSO / city), debrecen, szeged (KSH), marseille (OLL with data year), split (DZS / ministry), dubai (Dubai Land Department / RERA).
**R7-C. Half-done cities, missing price:** frankfurt, dusseldorf, leipzig, nuremberg (Gutachterausschuss / city statistics / Destatis), gothenburg, malmo (SCB, Lantmäteriet), barcelona (INE / MIVAU / Generalitat), strasbourg (DVF / notaires de France — notaries are official in France).

## Round 8 (2026-12-11): the world's big cities

Same method as rounds 1–7 + round 6: per city find **rent** (`rent:<city>`), **flat price** (`price:<city>`) and, where the country has no official average wage yet, **wage** (`wage:<city>`, national figure is fine, say so).
1. Official source found → a staging entry (same format as staging.json, `status: "unverified"`, `review: null`, value.city {name, country, lat, lon}). Rent may be `perFlat` (state rooms/size) when the official source gives no per-m² figure — the app accepts `perFlat`. Non-EUR values carry `fxPerEur` + `fxSource` (ECB/World Bank annual average 2025).
2. No official source → a candidate (Round 6 format: sources with kind, reliability, why), so every city ends with something and its origin.
Respect site blocks; never invent or compute beyond unit conversion; budget 6 searches + 6 page reads per id.

Write to your region file only: `src/data/research/world-<region>.json` = `{ "about": "...", "facts": [staging entries], "candidates": [candidate entries] }`.

Cities (countries already in tax.json first; ids lower case, no spaces):
- **americas**: newyork, losangeles, chicago, houston, sanfrancisco, seattle, boston, miami, washington, toronto, montreal, vancouver, calgary, mexicocity, guadalajara, monterrey, saopaulo, riodejaneiro, buenosaires, cordoba, santiago, bogota, medellin
- **asiapacific**: tokyo, osaka, seoul, busan, shanghai, beijing, shenzhen, guangzhou, hongkong, singapore, bangkok, chiangmai, hochiminh, hanoi, kualalumpur, penang, bangalore, mumbai, delhi, hyderabad, sydney, melbourne, brisbane, perth, auckland, wellington
- **mea**: dubai, abudhabi, telaviv, jerusalem, istanbul, ankara, izmir, cairo, casablanca, rabat, marrakech, capetown, johannesburg, nairobi, lagos, abuja
- **resteurope** (non-EU in tax.json): london, manchester, edinburgh, zurich, geneva, oslo, reykjavik, belgrade, novisad, sarajevo, podgorica, skopje, tirana, pristina, chisinau, kyiv, lviv
Skip ids that already have a passed staging entry (check staging.json first).
Later (not this round): countries not yet in tax.json need a tax source before their cities can appear.

## Round 9 (2026-12-11): price per m² from price per dwelling (user-approved estimate)

Where the official price is only per dwelling (USA, UK, Israel, Australia, Mexico, Moldova, Canada), find two official inputs — price per dwelling and the average floor area of the same dwelling type (city > region > country) — in src/data/research/world-derived.json. The result (price ÷ area) is computed in code, not by the researcher, and is labelled an estimate in the app.

## Round 11 (2026-12-28): every big, popular city gets data — official first, then less verified

User goal: every bigger city, especially popular ones, should have rent, flat price and wage. **Order per item: first look for an official source (statistics office, central bank, ministry, land registry, OECD/ILO); only if none exists, record the best less-verified source.** Numbeo, Expatistan and other crowd-sourced sites are never used.

Where to write: the same `world-<region>.json` files (upsert by id, never touch `pass` entries, append `R11:` to researchNote).
- Official figure → a `found` entry (round-8 format), quote read on the page itself (not from a search summary).
- No official figure → a **candidate** (round-6 format: value, url, publisher, quote, date, kind, reliability high/medium/low, why). Prefer, in order: official-adjacent (land registry associations, state valuers, university institutes), professional research with a method (Knight Frank, Savills, JLL, CBRE, Colliers), large portals' published indices with method notes (e.g. Zillow, Zumper, Property Guru, 99acres, MagicBricks, DDproperty), then news citing one of those. Read the page itself where possible; if only a search summary was seen, say so in `quote`.
- Rent should be per m² a month, or per flat with rooms/size stated. Price should be per m²; if only per dwelling, also find the average floor area of the same dwelling type (official first, then less verified) and put both inputs in `world-derived.json` (price ÷ area is computed in code).
- Unit conversion only (sq ft, pyeong, tsubo); no other computing.

Budget: 8 searches + 8 page reads per id. Commit + push to data-research every ~10 ids.

**A. Cities already on the map without data (priority):**
- newyork, sanfrancisco, seattle, telaviv: floor area for the per-dwelling price (Census AHS / ACS, CBS Israel; else portal/professional average size).
- toronto: price per m² or a current per-dwelling price + area (CREA/TRREB, CMHC; Statistics Canada assessment values date from 2016 — not usable).
- sydney, melbourne: price per dwelling for the city (not state) + area, or per m² (ABS, Valuer-General, CoreLogic/Cotality, Domain).
- mexicocity: price per m² (SHF) or per dwelling + area; rent better than a portal if any exists.
- nairobi: price per m² for flats (KNBS, HassConsult); rent check.
- kualalumpur: rent (NAPIC, portal index) and price per m² (NAPIC / Brickz / PropertyGuru).
- seoul: rent (R-ONE / KOSIS monthly rent) — price already has a candidate.
- bangkok, hochiminh: rent (REIC, Ministry of Construction; else CBRE/Savills/portal).
- shanghai: rent (statistics bureau; else CREIS / portal).
- singapore: URA median rent and price for private non-landed homes (ura.gov.sg / data.gov.sg), or HDB resale and rent statistics — a level, not an index.
- bangalore: rent and price per m² (NHB RESIDEX gives indices; try Knight Frank/ANAROCK/MagicBricks for levels); wage if missing.
- auckland: price (Stats NZ, QV as state-owned valuer, REINZ median price + area).
- capetown, lagos, cairo, casablanca: price and rent from anything except Numbeo (Lightstone, FNB, Knight Frank, Bayut/Property Finder indices, Nigerian/Egyptian/Moroccan statistics, ANCFCC/Bank Al-Maghrib index levels).

**B. Popular cities not yet in the app (second, as budget allows):** losangeles, chicago, boston, miami, washington, montreal, beijing, shenzhen, taipei, mumbai, delhi, jakarta, manila, doha, riyadh, abudhabi, riodejaneiro, lima, brisbane, perth — rent, price (per m² or per dwelling + area) and wage. Use ids exactly as written; add `city: {name, country, lat, lon}` to the value. Round-10 results for osaka, calgary, wellington, jerusalem and the other US metros stay; only fill what is missing for them.

After the researchers, run the checker on every new `found` entry and on candidates marked `high`. Nothing reaches the app until the user approves; less-verified items go in labelled unofficial.

## Round 11b (2026-12-28): close the last gaps

Same rules as round 11 (official first, then graded candidate; never Numbeo or sites citing it).
- **tax:Taiwan** and **tax:Qatar** (tax.json format of existing country tax facts, e.g. tax:Japan / tax:United Arab Emirates): employee income tax and social contributions at the average wage; Taiwan — Ministry of Finance (NTA) rates and deductions, Bureau of Labor Insurance / NHI contributions, or OECD Taxing Wages if Taiwan is covered; Qatar — no personal income tax on salaries (General Tax Authority), say so with a quote. FX: TWD and QAR per EUR, 2025 annual average (central bank or World Bank PA.NUS.FCRF ÷ EUR per USD), unit conversion only.
- **wage:doha**: Qatar Planning and Statistics Authority (PSA) Labour Force Survey average monthly wage; else a candidate not citing Numbeo.
- **rent** for seoul (R-ONE / KOSIS average monthly rent with deposit stated), delhi, bangalore, jakarta, riyadh, kualalumpur, hochiminh, bangkok, mumbai: read the page itself; per m² or per flat with size.
- **price** for perth and auckland (city level: REIWA / Landgate, REINZ, QV Auckland), plus floor area if per dwelling.

## Round 12 (2026-12-28): tax on renting out and selling your flat at home, every home country

User goal: the app must work with any home city, not only Budapest. For every country below, find from the **tax authority or the law** (official only; if impossible, a graded candidate from PwC Worldwide Tax Summaries / KPMG / EY guides, labelled) how a resident individual is taxed when they:

1. **Rent out a flat** (long-term residential letting) — id `rental-tax:<country>` (country name exactly as in the list), value:
   `{ "regime": "flat" | "progressive", "rate": <flat rate, or null if progressive>, "taxableShare": <share of gross rent that is taxable after a fixed cost allowance, 1 if none>, "actualCostsDeductible": true|false, "socialContributions": <rate or 0>, "year": 2026 }`
   "progressive" = rental income is added to employment income and taxed at the normal income-tax rates (the app then uses the country's own tax rules). Quote the sentence that says so.
2. **Sell the flat** — id `sale-tax:<country>`, value:
   `{ "rate": <flat rate on the gain, or null if taxed with income>, "regime": "flat" | "progressive" | "exempt", "freeAfterYears": <years after which the gain is tax-free, or null>, "mainHomeExempt": true|false, "mainHomeRule": "one line", "year": 2026 }`

Format: like `rental-tax:Hungary` / `sale-tax:Hungary` in src/data/facts/housing.json (claim, value, source, quote — exact text from the official page, checked, status "unverified"). Write `found` entries into src/data/research/staging.json; candidates in round-6 format into src/data/research/candidates-tax.json. Budget 4 searches + 4 page reads per id. Commit + push every ~10 countries.

Countries (most popular first):
- **Europe:** Austria, Germany, Netherlands, Switzerland, United Kingdom, Ireland, France, Belgium, Luxembourg, Spain, Portugal, Italy, Malta, Cyprus, Greece, Denmark, Sweden, Norway, Finland, Iceland, Estonia, Latvia, Lithuania, Poland, Czechia, Slovakia, Slovenia, Croatia, Romania, Bulgaria, Serbia, Bosnia and Herzegovina, Montenegro, North Macedonia, Albania, Kosovo, Moldova, Ukraine.
- **Outside Europe:** USA, Canada, Australia, New Zealand, Japan, South Korea, Singapore, China (Hong Kong), China, United Arab Emirates, Türkiye, Israel, Brazil, Mexico, Argentina, Chile, Colombia, India, Thailand, Vietnam, Malaysia, South Africa, Kenya, Nigeria, Egypt, Morocco.
