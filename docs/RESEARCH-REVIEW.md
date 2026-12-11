# Research review (2026-12-11)

Final review of all files in `src/data/research/` on branch `data-research`. No data file was changed. Method: Python checks over every entry, plus 14 pages re-read from the source.

## 1. Summary counts

| File | Entries | Found | Not found | Pass | Fail | Unreviewed |
|---|---|---|---|---|---|---|
| staging.json | 251 | 132 | 119 | 128 | 4 | 0 |
| staging-languages.json | 130 | 81 (53 `lang`, 28 `lang-jobs`) | 49 | n/a | n/a | 81 (no checker pass yet) |
| staging-advice.json | 31 | 31 | 0 | n/a | n/a | 31 |
| candidates.json | 128 ids, 152 sources | - | - | reliability: 19 high, 57 medium, 76 low | | |
| candidates-languages.json | 49 ids, 32 sources | - | - | reliability: 6 high, 19 medium, 7 low | | |

staging.json pass by type: price 50 (1 fail, 54 not-found), rent 39 (2 fail, 56 not-found), wage 35 (1 fail, 3 not-found), index 3 (3 not-found), child-benefit 1, trip-home / one-off / visa not-found.
All 128 passes have URL, publisher and quote. No duplicate ids in any file.

## 2. Ready to use in the app

Cities with BOTH rent and price passed in staging.json (31). The tax country is in `tax.json` for every one of them. Wage is NOT in staging for any of these countries (staging wages cover only non-EU cities); they would use the Eurostat wage the app already uses (Norway: Eurostat 2023; UAE: no wage at all).

| Country | Cities |
|---|---|
| Portugal | Porto, Braga, Coimbra, Faro, Funchal, Aveiro |
| Italy | Rome, Turin, Bologna, Florence, Naples, Genoa |
| France | Lyon, Toulouse, Bordeaux, Nantes, Lille, Nice, Montpellier, Rennes |
| Germany | Hamburg, Cologne, Stuttgart, Dresden |
| Finland | Espoo, Tampere, Turku |
| Norway | Bergen, Trondheim |
| Croatia | Rijeka |
| UAE | Dubai (freehold units only; no wage source) |

Cautions on this list (rent and price are not like for like, so a city's rent-to-price ratio is only indicative):
- Rent basis differs: Hamburg, Frankfurt, Stuttgart, Dresden, Leipzig, Nuremberg are rent indexes (Mietspiegel); Cologne, Dusseldorf are asking rents; French cities use the ministry "Carte des loyers" model of advertised rents (Lyon: observatory median of all leases); Sweden, Finland rents include rent-controlled and subsidised stock; Bergen, Trondheim cover 2-room flats only; Italian rents are new leases registered in 2025.
- Years differ: Portugal rent is H2 2024 but price is Q2 2026; Cologne price is 2023; Bergen, Trondheim price is 2024.
- Not ready (one side missing): rent only: Barcelona, Dusseldorf, Frankfurt, Gothenburg, Leipzig, Malmo, Nuremberg. Price only: Brno, Debrecen, Gdansk, Katowice, Krakow, Ljubljana, Lodz, Lublin, Nicosia, Ostrava, Padua, Poznan, Split, Szeged, Tallinn, Verona, Wroclaw, Zurich. (Marseille and Strasbourg each have one fail; Lodz rent failed.) Several price-only cities (Ljubljana, Nicosia, Tallinn, Zurich) have a rent in the older app `housing.json`, but DATA.md says those rents were removed as not official, so they still lack an official rent.
- Wage for the new countries: none of Portugal, Italy, France, Germany, Finland, Norway, Croatia is in staging wage; they rely on the app's existing Eurostat wage.

## 3. Problems

Severity: high = breaks the data rules or gives a wrong or misleading number; medium = usable only with a fix or label; low = tidy-up.

| # | id | file | issue | severity | suggested fix |
|---|---|---|---|---|---|
| 1 | all 81 `lang:*` and `lang-jobs:*` found entries | staging-languages.json | No checker review at all (`review: null`); cannot be used under "pass" rule | high | Run data-checker on the file before use |
| 2 | 31 notes (all) | staging-advice.json | Sources are expat guides/portals (frenchentree, portugalist, expat.com, housinganywhere, simplegermany), not official. Fine for tips, but they are not facts and must not enter facts/ | medium | Keep as clearly labelled tips; prefer city/government pages where they exist |
| 3 | hamburg price | staging.json | `price:hamburg` quote is from the report PDF, but the cited web page (URL ends "...immobilienmarktbericht-hamburg-2023") does not contain 6.283 (re-read: not on the page; page covers 2024 figures for other segments). Value could be real but the URL does not show it | medium | Point `source.url` to the PDF itself that holds table 3.3 |
| 4 | price:krakow, wroclaw, gdansk, poznan, lodz, katowice, lublin, debrecen, szeged, brno, ostrava, zurich, bergen, trondheim, dubai; rent:dubai | staging.json | Currency not EUR and `fxPerEur` missing/null | medium | Add fx (ECB annual average for the data year) with `fxSource`, as done for Bergen rent |
| 5 | rent:bergen, rent:trondheim | staging.json | 2-room flats only, not all dwellings; price covers multi-dwelling freehold only | medium | Keep the basis label visible in the UI, or drop until all-dwelling rent exists |
| 6 | rent:toulouse, bordeaux, nantes, lille, nice, montpellier, rennes, strasbourg | staging.json | "Carte des loyers 2025" is a model of advertised rents (derived from portal listings), published by the ministry; passes the publisher rule, but is not a rent statistic | medium | Label "model estimate of asking rent"; consider excluding if the user wants strict statistics |
| 7 | rent:cologne, rent:dusseldorf | staging.json | Asking (advertised) rents from city statistics, probably portal-based | medium | Confirm the original data source or fail under "no portals" |
| 8 | rent:gothenburg, malmo | staging.json | All rented dwellings incl. rent-controlled stock (2024-25 average), far below market rent for newcomers | medium | Label as "average of all rented flats" |
| 9 | rent:espoo, tampere, turku | staging.json | All rental dwellings incl. subsidised; note says obs count 69250 is wrong (actual 25037) | medium | Fix the basis text; label as above |
| 10 | rent:porto, braga, faro, coimbra, aveiro, funchal | staging.json | Rent is H2 2024 (INE), price is Q2 2026; 18-month gap | low | Use newer INE rent release if published, otherwise show the year |
| 11 | price:cologne | staging.json | Year 2023 (oldest price); 2024-25 report exists | low | Update to latest Gutachterausschuss report |
| 12 | price:aveiro | staging.json | Mixed houses and flats while other Portuguese prices are flats only | low | Label, or find flats-only |
| 13 | price:nicosia, price:brno, price:ostrava, price:rome etc | staging.json | District-level (Nicosia district, okres) or OMI valuations, not city transaction prices | low | Keep scope in note (already stated) |
| 14 | wage:capetown | staging.json | Year 2020, older than 2022 (ILO) | medium | Replace with Stats SA QLFS or newer ILO year |
| 15 | wage:santiago | staging.json | Year 2023; CLP 18.2 M a year | low | Update if a 2024-25 figure exists |
| 16 | wage:belgrade | staging.json | One month (Dec 2025), not an annual average; verified only through search text | medium | Use the 2025 annual average from SORS |
| 17 | wage:sarajevo | staging.json | H1 2025 only | low | Use full-year when published |
| 18 | wage:lagos, cairo, bangalore | staging.json | ILO national figures very low in EUR (about 45, 110, 240 per month): plausible for the sources but not comparable with city salaries; wages are national for all non-capital cities | medium | Show as "national average wage" and warn on comparison |
| 19 | wage:london | staging.json | UK median (not mean) full-time pay, not London | low | Label (basis already says so) |
| 20 | wage:singapore, london | staging.json | Median vs mean is mixed across the wage list | low | Show the statistic type per country |
| 21 | wage:* (ILO, 8 entries) | staging.json | ILOSTAT is UN agency data but several are mean vs median, gross vs net unclear | low | Record statistic type in `basis` |
| 22 | child-benefit:Netherlands | staging.json | Pass based on search text only; SVB page returns 403 to bots (re-check also 403) | medium | Re-open in a normal browser once |
| 23 | rent:frankfurt | staging.json | Pass partly via news (hessenschau) search text; frankfurt.de 403 to bots | medium | Re-open in a browser or find the Mietspiegel PDF |
| 24 | wage:belgrade | staging.json | (weak pass, see 16) quote only seen through search; my re-fetch did confirm it | low | none needed after #16 |
| 25 | rent:marseille, price:strasbourg, rent:lodz, wage:kyiv | staging.json | Failed on review (non-official publisher, no year, portal data, inferred mapping) | high | Keep out of the app; do not move |
| 26 | rent:dubai | staging.json | Freehold units only, AED/m2 a year /12; no wage source for UAE | medium | Label "freehold only"; needs a Dubai Statistics Centre wage before the city can show |
| 27 | lang:Kosovo, lang:India | staging-languages.json | Official language read from a Polish Sejm library copy and an Assam state-government copy | medium | Re-source from the Kosovo Assembly / India Legislative Dept sites |
| 28 | lang:* with WIPO Lex / FAOLEX / UNODC hosts | staging-languages.json | UN agencies host the national constitutions (acceptable as UN publisher, but not the national site) | low | Accept; note the host |
| 29 | lang-jobs:* | staging-languages.json | OECD analysis of 2021 job-ad data (older than 2022) | low | Accept as dated; show the year |
| 30 | lang:Norway, UK, Japan, Australia, New Zealand, others (12 not-found) | staging-languages.json | No official language source (403 blocks, no statute) | low | Fill from candidates-languages.json only with approval |
| 31 | amsterdam-language, amsterdam-work, espoo-/tampere-/turku-kotikunta | staging-advice.json | Only 1 source each (rule: at least 2) | medium | Add a second source or drop |
| 32 | 12 notes: amsterdam (3 + 2 above), zurich-register, nicosia-damp, hamburg-anmeldung, cologne-anmeldung, espoo/tampere/turku | staging-advice.json | No `postDate` | medium | Add publication date or drop |
| 33 | 7 Otodom/idealista/NVM rents, 7 Polish and Dutch city rents etc | candidates.json | Quote is search-summary text ("via search summary"): 51 candidate sources carry this note | medium | Keep out of the app; they are leads only |
| 34 | rent:toronto, rent:vancouver, rent:sanfrancisco | candidates.json | Rated "high" (Statistics Canada, Census) but read only through search summary; asking rent of 2-bedroom flat in Canada is not per m2 | medium | Downgrade to medium until the page is read |
| 35 | rent:dubai (DLD) | candidates.json | Rated "high" but quote is a search summary of an unrelated total | low | Superseded by passed staging entry |
| 36 | 58 of 128 candidate ids | candidates.json | Every source is low reliability (Numbeo, portals, blogs) | low | Do not use; keep as leads |
| 37 | wage:dubai | candidates.json | Expatica quote, low, review could not find it | low | Do not use |

Counts by severity: high 2 rows (#1, #25), medium 17 rows, low 18 rows (37 rows total; rows group several ids).

## 4. Scripted checks done

- Source URL and publisher present on all 132 found staging entries, 81 found language entries, 31 advice notes and every candidate source.
- Publishers of the 128 passes: all are statistics offices, ministries, municipal statistics or valuation committees, Eurostat, OECD, ILOSTAT, Dubai Land Department, Singapore MOM, SVB, EF EPI, World Happiness Report. Ones to be aware of: Urbalyon OLL (state-approved local rent observatory), Statistik Stadt Zurich open data, Grad Rijeka market report (national system), Data.gouv.fr copies of DVF/ministry files. None is a portal or news site.
- Units: rent per m2 per MONTH on every pass (annual figures are divided by 12 and say so in `basis`, e.g. Rome 162.2 / 12 = 13.52; Bergen 3200 / 12); wages carry `period` and `currency`.
- Outliers with the entry's own fx, else rough fx: no rent outside 3-60 EUR/m2 (range 6.6 Leipzig to 22.8 Bergen); no price outside 500-25,000 EUR/m2 (range 1,659 Padua to 18,772 Zurich). Zurich is the highest and matches a median of CHF 17,646.
- Stale years (before 2022): only wage:capetown (2020). All price and rent years are 2023-2026.
- Duplicates: none.
- Weak passes (search/snippet only): child-benefit:Netherlands, rent:frankfurt, wage:belgrade.

## 5. Spot-check by re-fetch

| id | result |
|---|---|
| wage:london (ONS) | Confirmed: median gross annual earnings 39,039 GBP, April 2025 |
| price:brno (CZSO) | Confirmed: okres Brno-mesto 88 333 Kc/m2, 2024 |
| price:stuttgart | Confirmed: resale flats about 4,250 EUR/m2 |
| rent:stuttgart | Confirmed: 11.83 EUR/m2 kalt (stored value 11.8) |
| wage:singapore (MOM) | Confirmed: P50 5,775 SGD, 2025, full-time employed residents (median, includes employer CPF) |
| wage:belgrade (SORS) | Confirmed: 169 921 RSD gross, December 2025 (one month) |
| price:cologne (PDF) | Confirmed: used condominiums about 4.160 EUR/m2 (year 2023, 8.3% fall) |
| price:tallinn (PDF p.4) | Confirmed: 2971 EUR/m2, Q1 2026 resale |
| price:ljubljana (PDF p.43) | Confirmed: TAO Ljubljana 1.365 / 4.430 / 5.050 / 5.800 |
| wage:pristina (ASK PDF) | Confirmed: 713 euro gross in 2025 |
| wage:sarajevo (BHAS PDF) | Confirmed: 2 388 KM, Jan-Jun 2025 |
| price:split (MPGI PDF p.17) | Confirmed: Split 4.068 EUR/m2, 2025 (highest median) |
| price:dubai (DLD PDF p.3, 15) | Confirmed: AED 20,666 per sq.m |
| rent:dubai (DLD PDF p.17, 19) | Confirmed: AED 1,141 per sq.m per annum, freehold residential |
| price:hamburg | Not confirmed on the cited web page (6.283 not shown; figure may be in the linked PDF) |
| wage:skopje (MAKSTAT) | Could not re-check: PxWeb page is dynamic, value not rendered |
| rent:frankfurt | Could not re-check: frankfurt.de returns 403 |
| child-benefit:Netherlands | Could not re-check: svb.nl returns 403 |

14 of 17 confirmed, 1 not shown on page, 3 could not be re-checked (access). No wrong value found.

## 6. Recommendations

1. Move the 31 ready cities only after the user accepts the rent comparability caveats (section 2), and only with the basis label and year shown.
2. Run the data-checker on staging-languages.json (81 entries) before any use; replace the Kosovo and India hosts.
3. Fix `price:hamburg` URL, add fx to the 16 non-EUR entries, replace wage:capetown and wage:belgrade (annual).
4. Treat staging-advice.json as tips, not facts; add second sources and post dates or drop the 15 weak notes.
5. Do not use candidates.json for the app; 58 ids have only low-reliability sources and 51 sources are search-summary text. Downgrade the three "high" North American entries until read directly.
6. For missing data (not-found: 56 rents, 54 prices) the next round should target national statistics offices directly (Statistics Sweden, Statistics Denmark, Statistics Netherlands, INE Spain, GUS rents) rather than portals.
7. Wages for EU cities stay with the app's Eurostat source; add Dubai Statistics Centre for the UAE.
