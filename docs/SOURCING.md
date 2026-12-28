# Sourcing rules

Every fact in the app has a source. No source, no fact.

## The rules

1. **Every fact gets a source.** Each rule, cost and requirement has a link to its source, the date it was checked, and a status: `verified` or `unverified`. Nothing goes into the app without a link.
2. **Published datasets over memory.** Where a dataset exists, use it. Examples: the [Passport Index dataset](https://github.com/ilyankou/passport-index-dataset) for visa-free travel, Eurostat and World Bank data for economic figures, governments' own immigration websites for visa rules.
3. **Read the live source.** Facts are gathered by opening the official page, not from a search snippet or memory. The exact sentence the fact rests on is stored as `quote`, so anyone can spot-check a row.
4. **Show the source in the app.** For example: "Source: European Commission – EU Immigration Portal, checked 2026-12-05". Unverified data is labelled as such.

## Status

| Status | Meaning |
| --- | --- |
| `verified` | The official page was opened on the `checked` date and the `quote` was found on it. |
| `unverified` | A link exists, but the value was not checked against an official page (for example a third-party dataset). |

## Fact format

Facts live in `src/data/facts/*.json`:

```json
{
  "id": "work-permit:Austria",
  "claim": "Non-EU citizens need a permit to work in Austria.",
  "value": true,
  "source": { "url": "https://…", "publisher": "European Commission – EU Immigration Portal", "title": "Employed worker in Austria" },
  "quote": "In general, to work in Austria, you must be in possession of the necessary residence title …",
  "checked": "2026-12-05",
  "status": "verified",
  "sourceUpdated": "1 April 2025"
}
```

`npm test` fails if any fact is missing a link (https), a checked date or a status.

## When there is no source

If no official source was found, the app makes no claim: it says it has no sourced rule yet and points the user to the official authority. It never falls back to a guess.

## Current coverage (work and visa rules)

- Free movement: EU, EEA (Iceland, Liechtenstein, Norway) and Switzerland – European Commission, Swiss SEM.
- EU Blue Card countries – European Commission.
- Work permit needed, per destination: all 27 EU countries (EU Immigration Portal; Denmark via nyidanmark.dk), UK, Switzerland, Norway, Iceland, Serbia, Montenegro, Bosnia and Herzegovina, Moldova.
- **No sourced rule yet:** North Macedonia, Albania, Kosovo, Ukraine, and the demo cities outside Europe.

## Current coverage (tax)

- Hungary, Austria, Germany, Netherlands: full 2026 tax engines from the national rules (NAV, BMF, WKO, Belastingdienst).
- Every other EU country, Norway, Iceland, Switzerland: **Eurostat** `earn_nt_net`, tax and employee social contributions for a single person at 50–167% of the average wage, interpolated.
- UK, USA, Canada, Japan, South Korea, Australia, New Zealand, Israel, Chile: **OECD Taxing Wages** 2025 (67%, 100%, 167% of the average wage). Chile is understated above about EUR 22,000 a year (beyond the data).
- Serbia, Bosnia and Herzegovina, Montenegro, North Macedonia, Albania, Kosovo, Moldova, Ukraine, Mexico, Colombia, Türkiye and the other demo countries: **PwC Worldwide Tax Summaries** (pages reviewed 2026), tax bands and employee contributions in local currency. Mexico, Colombia and Türkiye use PwC because expat salaries there are far above the OECD's range. Each fact lists what is simplified.
- Local currency → EUR: ECB 2025 annual averages; World Bank official exchange rates for currencies the ECB does not publish.
- All in `src/data/facts/tax.json`.

## Current coverage (visa)

- Visa-free short visits: Passport Index dataset (third-party, archived, data to 2025) – `unverified`. Rebuild with `scripts/build-visa-free.py`.

## Current coverage (housing) – batch 2a

- Rents (`rent:<city>`), each with its own source and basis:
  - Asking or new-lease rents: Budapest (ingatlan.com via economx), Vienna (ImmoScout24), Munich (City of Munich), Amsterdam (Pararius via NH Nieuws), Berlin (IBB), Dublin (Daft.ie Q1 2026), Warsaw (Otodom via Bankier), Prague (Deloitte Rent Index), Bratislava (Deloitte Rent Index, per flat), Zurich (Statistik Stadt Zürich, new leases), Paris (Ministry of Housing / ANIL rent map), Helsinki (Statistics Finland, new leases), Lisbon (INE new contracts via ECO), Luxembourg (Observatoire de l'Habitat), Milan (Immobiliare.it via Finanza.com), Madrid (Fotocasa, province), Bucharest (Storia), Sofia (alo.bg).
  - Not like-for-like: London (ONS, all property sizes), Stockholm (SCB, first-hand queue rents), Oslo (SSB, all leases), Brussels (Federia, all dwelling types). Copenhagen (Bolighub) is `unverified`: the site refuses automated readers.
  - No credible current source found yet: Athens, Zagreb, Tallinn, Riga, Vilnius, Ljubljana, Nicosia, Valletta, Reykjavík, Belgrade, Sarajevo, Podgorica, Skopje, Pristina, Chișinău, Kyiv (still use the old unsourced values).
- New-build price per m²: Deloitte Property Index 2026 city table (24 cities). Paris looks low (may cover a wider area).
- Transfer tax: Deloitte Property Index 2026 (18 countries); ranges use the lower end.
- Mortgage rate: ECB MFI interest rate statistics, Oct 2026 (21 euro-area countries); Deloitte 2025 (Hungary, Poland, Romania, Norway); Bank of England via AJ Bell (UK), ČNB via hyponamiru.cz (Czechia), Statistics Sweden, Danmarks Nationalbank (average of all housing debt), Swiss BWO reference rate (average of existing mortgages). Other countries still use the 4.5% default (unsourced).
- Down payment 20%: Hungary's legal loan-to-value limit (MNB decree 32/2014, 80% for forint mortgages). Other countries' limits differ and are not modelled.
- Upkeep of an owned flat: Eurostat household spending on maintenance and repair of the dwelling (nama_10_co3_p3, CP043), per person per year, latest year 2021–2025, 32 countries. Elsewhere the 1%-of-price default (unsourced).
- Rental deposit: legal maximum for Germany (BGB § 551, 3 months) and the Netherlands (Rijksoverheid, 2 months); not shown for other countries.
- All in `src/data/facts/housing.json`.

## Current coverage (living costs, scenarios, country data) – batches 3–6

- Budapest basket (groceries, leisure, other, energy): Eurostat household spending per person in Hungary (nama_10_co3_p3, 2022), uprated to 2025 with Hungarian HICP. National average, not Budapest-only.
- Utilities: Eurostat household spending on electricity, gas and fuels per person (CP045), latest year, uprated with each country's HICP (31 countries).
- Public transport: BKK monthly pass (8,950 Ft) × Eurostat price level of passenger transport services (country ÷ Hungary).
- Health insurance: Netherlands €157/month (Rijksoverheid). Elsewhere included in social contributions.
- Child benefit: Austria (oesterreich.gv.at), Germany (BMBFSFJ), Netherlands (unverified: SVB refuses automated readers). No child benefit elsewhere until sourced.
- Scenarios: Eurostat HICP, HICP actual rentals, average full-time salaries, ECB EUR/HUF and household deposit rates, 2016–2025. Realistic = 10-year average; optimistic/pessimistic = ± one standard deviation in the direction that helps/hurts a move. Hungarian rent growth = Hungarian HICP rentals 10-year average.
- Indexes (happiness, democracy, peace, English, electricity price): in `living.json` as `index:*`, status `unverified` (not re-read).
- Weaker sources, `unverified`: moving €2,500 (Move Abroad Index removal guide, lower end of €2,500–6,500) and trips home €228.50 per person return (Raisin study via NL Times, peak summer 2026).
- **Not counted (no credible source found):** language course, job-search gap, double rent, newcomer pay discount. Removed: sunshine and coffee lenses.
- Rent for Tallinn, Riga, Vilnius, Ljubljana, Nicosia, Valletta, Reykjavík, Belgrade, Sarajevo, Podgorica, Skopje, Pristina, Athens, Zagreb, Tirana: Eurostat `prc_colc_rents` 2025, 1-bedroom flat. The survey covers good-quality flats (used for EU staff housing), so it tends to sit above typical market rents (Budapest: €910 there vs €632 from ingatlan.com).
- Rent for Kyiv: LUN via Glavcom (Oct 2026); Chișinău: real-imobil.md median of active listings (`unverified`, may refer to one district).
- **Demo cities outside Europe (30):** 19 shown again, labelled *Demo*. Their rent is Numbeo's crowd-sourced average for a 1-bedroom flat in the city centre (`unverified`, fetched by script on 2026-12-05; Numbeo rate-limited the other 11: Cairo, Hong Kong, Shanghai, Tokyo, Seoul, Bangkok, Ho Chi Minh City, Kuala Lumpur, Sydney, Melbourne, Auckland, which show with the estimated rent from cities.ts); their salaries, taxes and other costs are still estimates. A city without a rent fact stays hidden; a test enforces it.

## Cities outside Europe (2026-12-28)

User decision: where no official figure exists, less verified data may be used, always labelled (`value.unofficial`, claim starting "Unofficial", listed in `rent-exceptions.test.ts`).
- Hong Kong: official (R&VD rent and price, C&SD wage).
- Istanbul: price TCMB (official); rent TCMB, monthly period inferred (unofficial). Wage OECD.
- Dubai: rent and price Dubai Land Department (official); wage Expatica citing FCSC (unofficial, no official average wage).
- São Paulo: FipeZAP rent and price (unofficial). Wage ILOSTAT.
- Santiago: Inciti/UC rent, Toctoc price, in UF (unofficial; UF rate Banco Central de Chile). Wage OECD. Chile's OECD tax figure leaves out the mandatory private pension (AFP), so net pay looks high.
- Bogotá: Fincaraíz-based rent, Camacol price via Portafolio (unofficial). Wage OECD.
- Tokyo: hidden again (review 2026-12-28): the official rent is per tatami of living-room area, and converting it to floor m² would be a rent estimate, which the data rules do not allow. Price from a private aggregation of MLIT data (unofficial). Wage MHLW.
- Vancouver: hidden again (review 2026-12-28): the Statistics Canada rent is for two-bedroom flats, which the app would read as a 45 m² flat; a one-bedroom rent (CMHC) is needed. Rent Statistics Canada; price = assessed value ÷ living area, Statistics Canada inputs (estimate). Wage OECD. Toronto left out: its assessed values date from 2016 and are far below market.
- Buenos Aires: rent and price from the city statistics office (Argenprop listings), wage ILOSTAT, all official.
- Toronto: hidden again for the same reason as Vancouver (two-bedroom rent). Rent Statistics Canada; price = TRREB condo sale price ÷ StatCan condo living area (unofficial estimate). Wage OECD.
- Mexico City: Inmuebles24 rent and price per m² (unofficial). Wage OECD.
- Rio de Janeiro (new city): FipeZAP rent and price (unofficial); wage ILOSTAT (Brazil); cost basket and salaries copied from São Paulo.
- Work rules for these countries are not sourced yet.
