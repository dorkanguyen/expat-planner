# Official data sources for new countries

Where to find each figure the app needs, from official sources only (statistics offices, central banks,
governments, Eurostat, OECD, UN, ILO, World Bank, European Commission). Use it when adding a country.
Nothing here is in the app yet: every figure still goes through `staging.json` and review (see SOURCING.md).

A city is shown only when these four are sourced: **rent, flat price, tax, average wage**. Start with them.

Coverage marks: **EU** = EU-27, usually also EFTA and candidate countries; **OECD** = 38 OECD members;
**world** = most countries. "Check" = coverage or the exact table must be confirmed before use.

## 1. Must-have (the city shows only with all four)

### Average wage
| Source | Coverage | What it gives |
| --- | --- | --- |
| Eurostat `earn_nt_net` | EU, EFTA, some candidates | Annual gross and net earnings of a full-time worker (already used) |
| Eurostat `earn_ses_*` (Structure of Earnings Survey) | EU | Earnings by occupation and region (4-yearly, latest 2022) |
| OECD Average annual wages (`AV_AN_WAGE`) | OECD | Average annual wage per full-time worker |
| ILOSTAT, mean nominal monthly earnings (`EAR_4MTH_SEX_ECO_CUR_NB`) | world | Mean monthly earnings, local currency |
| National statistics offices | per country | Often by city/region and by occupation (e.g. Destatis, Statistik Austria, INSEE, CBS, ONS ASHE, Statistics Canada, ABS, BLS OEWS for US metro areas and occupations) |

Job-specific pay (to fix "job title is ignored"): Eurostat SES by ISCO occupation, ONS ASHE, BLS OEWS, Destatis Verdiensterhebung.

### Income tax and social contributions
| Source | Coverage | What it gives |
| --- | --- | --- |
| Eurostat `earn_nt_net` | EU, EFTA | Net pay at 50–167% of the average wage (already used) |
| OECD Taxing Wages | OECD | Tax and contributions at 67/100/167% of the average wage (already used) |
| European Commission, Taxes in Europe Database (TEDB) | EU | Rates and rules of each tax |
| National tax authority (e.g. NAV, BMF, HMRC, IRS, CRA, ATO) | per country | The law itself: bands, allowances, contributions |

Outside the EU and OECD there is no official comparison table: use each tax authority's own page. PwC Worldwide Tax Summaries is not official.

### Rent
| Source | Coverage | What it gives |
| --- | --- | --- |
| Eurostat `prc_colc_rents` | EU capitals and some others | Rent of a 1-bedroom flat (EU staff housing survey; above typical rents) — already used |
| Statistics offices and official rent registers | per country | Typical: Statistik Austria (Mikrozensus), Destatis / municipal Mietspiegel, INSEE + Observatoires locaux des loyers (France), CBS (NL), Statbel (BE), ONS Price Index of Private Rents (UK, by local authority), RTB Rent Index (IE), INE Portugal (median rent per m² of new leases, by municipality), Spanish Ministry of Housing Sistema Estatal de Referencia del Precio del Alquiler (€/m², by municipality), Agenzia delle Entrate OMI (IT, rent €/m² by zone), Statistics Finland, SCB (SE), SSB (NO), Statistics Denmark, SURS / GURS (SI) |
| Central banks | per country | NBP (PL, rent and price per m² in major cities), MNB housing market report (HU) |
| Outside Europe | per country | CMHC Rental Market Survey (CA, by city), US Census ACS median gross rent and HUD Fair Market Rents (US, by metro), state rental bond boards (AU, e.g. NSW Rent and Sales Report), Statistics Bureau Housing and Land Survey (JP) |

### Flat price per m²
Eurostat, OECD and BIS publish house price **indexes**, not prices: they cannot give €/m². Use levels from:
| Source | Coverage | What it gives |
| --- | --- | --- |
| ECB residential property price statistics (RESR) | euro area, check | Some countries also as price per m² |
| Statistics offices, land registries | per country | Statbel (BE, median price per municipality), INE (PT, median €/m² by municipality), INE (ES) / Ministry of Housing (€/m² valor tasado), Agenzia delle Entrate OMI (IT, €/m² by zone), ČSÚ (CZ), NSI (BG, average €/m² by city), SURS (SI), Maa-amet (EE, transaction €/m²), Statistics Finland (€/m² by city), Statistics Austria, NBP (PL), KSH (HU), ONS / HM Land Registry (UK, per dwelling) |
| Allowed estimate | per country | Official price per dwelling ÷ official average floor area (CLAUDE.md rule; label as an estimate) |

## 2. Housing details

| Need | Source |
| --- | --- |
| Mortgage rate | ECB MFI interest rates (`MIR`, euro area, already used); otherwise the national central bank: MNB, NBP, ČNB ARAD, BNR, BNB, Riksbank / SCB, Danmarks Nationalbank, Norges Bank / SSB, SNB, Bank of England Bankstats, Bank of Canada, RBA table F6, Bank of Japan, Federal Reserve |
| Transfer tax on buying | European Commission TEDB; national tax authority |
| Down payment limit | National central bank's macroprudential rules (LTV limit); ESRB overview of macroprudential measures (EU) |
| Tax on rental income | National tax authority (as NAV for Hungary); TEDB for EU basics |
| Tax on selling a flat | National tax authority |
| Rental deposit limit | The tenancy law, via the national legislation portal (N-Lex for EU countries) |
| Upkeep of a flat | Eurostat `nama_10_co3_p3` CP043 (EU, already used); OECD national accounts by COICOP (OECD) |

## 3. Living costs

| Need | Source |
| --- | --- |
| Overall price level | Eurostat price level indices `prc_ppp_ind` (EU, already used); World Bank ICP / PPP (world) |
| Household spending by category | Eurostat `nama_10_co3_p3` (EU); OECD national accounts (OECD); Eurostat Household Budget Survey `hbs_*` |
| Electricity and gas prices | Eurostat `nrg_pc_204` (electricity), `nrg_pc_202` (gas), households |
| Public transport | City transport operator's official fare page (monthly pass) |
| Health insurance, child benefit, family benefits | European Commission MISSOC comparative tables (EU, EEA, Switzerland); national social security pages elsewhere |
| Childcare | OECD Family Database (net childcare costs); national pages |
| Inflation, rent growth | Eurostat HICP `prc_hicp_*` incl. actual rentals (EU, already used); national CPI elsewhere |
| Exchange rates | ECB reference rates; IMF / World Bank for other currencies |

## 4. Work, visa, quality of life

| Need | Source |
| --- | --- |
| Work permit, visas | EU Immigration Portal (European Commission); each country's immigration authority |
| Quality of life in cities | European Commission (DG REGIO) "Quality of Life in European Cities" survey (83 cities); Eurostat City statistics (`urb_*`, check which variables have data) |
| Safety | UNODC homicide data (world); Eurostat crime statistics `crim_*` |
| Air quality | European Environment Agency (EEA) |
| Wellbeing, life satisfaction | OECD Better Life Index / How's Life?; Eurostat `ilc_pw01` |
| Unemployment, jobs | Eurostat `lfst_r_*` (by region); ILOSTAT; national labour offices |

## Order of work for a new country

1. Average wage and tax (Eurostat or OECD covers most of Europe and the OECD in one go).
2. Rent and flat price per city (country by country; the slowest part).
3. Mortgage rate, transfer tax, rental tax, deposit limit (one page each per country).
4. The rest per the tables above. Without a source a figure is not shown ("no reliable data").
