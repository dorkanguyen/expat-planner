# Miből számol az Expat planner, és mennyire pontos?

*Állapot: 2026. december, a `main` ág kódja alapján (engine.ts, tax.ts, cities.ts, fun.ts, profile.ts).*

## Röviden

- **Az adó és a nettó bér a legerősebb rész.** Budapest, Bécs, München, Berlin és Amszterdam esetén a 2026-os törvényi szabályokat kódoltuk le, ezért itt a hiba várhatóan ±1–3%. A 10 ellenőrzött európai városban egyszerűsített sávos modell fut (kb. ±3–8%). A többi európai város és a 30 demó világváros adója csak közelítés.
- **A megélhetési költségek a leggyengébbek.** Ide tartozik az étel, a szórakozás és az „egyéb” kategória. Ezek kézzel becsült számok, és a hazai költésedet egy árarány szorozza fel. Várható hiba ±15–30%.
- **Az 5 éves előrejelzés feltevésekre épül, nem adatra.** Ilyen a bérnövekedés, az infláció, a forintárfolyam és a hozam. A három forgatókönyv (optimista, reális, pesszimista) ezt a bizonytalanságot mutatja meg, de nem valószínűségi sáv.
- **A szórakoztató lencsék csak tájékoztatók.** A boldogság, a napsütés és a kávé nem szól bele a pénzügyi eredménybe.

## Az adatszintek (4 tier)

| Szint | Jelentés | Melyik városok | Jegy az appban |
|---|---|---|---|
| **precise** (pontos) | Saját, törvény alapú adómotor. A költségeket kézzel egyeztettük. | Budapest, Bécs, München, Amszterdam | A |
| **verified** (ellenőrzött) | Az adóra, a bérleti díjra és a fejlesztői bérre van megnevezett forrás, a többi becslés. | London, Berlin, Dublin, Prága, Varsó, Pozsony, Zürich, Koppenhága, Stockholm, Párizs | B (tételenként A–D) |
| **approx** (közelítő) | Általános sávos adómodell becsült paraméterekkel, árszintből becsült költségek. | A többi európai város | D |
| **mock** (demó) | Kitalált, de nagyságrendben reális számok, csak a térkép kitöltésére. | 30 világváros | D, „Demó” felirattal |

Az appban minden tétel mellett látszik a forrás és a jegy (`itemsFor` az engine.ts-ben). A jegyek jelentése: **A** = hivatalos forrás vagy törvény, **B** = megbízható piaci adat, **C** = kis mintás vagy nem hivatalos adat, **D** = becslés.

---

## Értékenként

### 1. Bruttó bér

| Eset | Honnan | Pontosság |
|---|---|---|
| Saját bér (Profil fül) | Te adod meg. Ha nem, a KSH 2026. jan–aug. bruttó átlagbére: **760 000 Ft** | Pontos, ha te írod be |
| Fejlesztő külföldön | Euro Top Tech medián (2026. dec.), junior/medior/szenior szinten. Városonként 19–101 adatpont, a hiányzó szinteket becsültük. | **C**, a hiba kb. ±10–20%. A kis minta miatt egy-egy kiugró érték sokat torzít. |
| Nem fejlesztő külföldön | A hazai bér ÷ hazai átlagbér × a célország átlagbére. Az átlagbér: Magyarország = KSH (760 000 Ft), máshol **Eurostat** (`earn_nt_net`, 2025, CH/NO/IS 2023), euróban rögzítve, így az árfolyam nem mozgatja. Ahol nincs Eurostat-adat (UK, nem EU-s Európa), a régi becsült szorzó × az Eurostat magyar átlagbér. | **A–B**, országos átlag, foglalkozás szerinti bontás nélkül. Becsült szorzónál D. |
| Forgatókönyv-szorzó | Az elérhető bérre: optimista ×1,1, reális ×0,95, pesszimista ×0,8 | Feltevés |

### 2. Nettó bér, SZJA és járulékok (tax.ts)

| Ország | Mit számol | Forrás, év | Pontosság |
|---|---|---|---|
| HU | SZJA 15%, TB 18,5%, 25 év alattiak mentessége (715 765 Ft-ig), anyák kedvezménye, családi kedvezmény (20k/40k/66k Ft/gyerek) | Szja tv., 2026 | **A**, ±1% |
| AT | Sávok 0% → 55% (13 539 €-tól), SV 18,07% plafonnal (6 930 €/hó), 14 havi fizetés, a 13. és 14. havi 6%-os adója 620 € mentességgel és 2 100 € Freigrenze-vel | EStG / ASVG, 2026 | **A**, ±1–2%. A kedvezmények (pl. Pendlerpauschale) hiányoznak. |
| DE (München, Berlin) | §32a 2026-os képlet, RV 9,3%, AV 1,3%, KV 8,75%, PV 1,8% (+0,6% gyermektelen), BBG plafonok, Soli | EStG §32a, 2026 | **A**, ±1–2%. Egyedülálló (I. adóosztály), egyházi adó nélkül. |
| NL | Box 1: 35,75/37,56/49,5%, általános és munkavállalói jóváírás, 30%-os szabály (48 013 € küszöb, 30 év alatti mesterdiplomásnak 36 497 €) | Belastingdienst, 2026 | **A**, ±2% |
| 10 ellenőrzött város | `approxNetAnnual`: sávos járulék, sávos adó, adómentes rész, jóváírás és pótlék | PwC/KPMG/hivatalos oldalak, 2026 (tételenként az appban) | **A–C**, kb. ±3–8%. Stockholm és Zürich gyengébb (önkormányzati adó, kalibrált sávok). |
| Közelítő és demó városok | Ugyanaz a függvény, becsült paraméterekkel | Becslés | **D**, ±10–20% |

Az adót **sosem az AI számolja**, mindig ez a determinisztikus kód.

### 3. Lakbér

- **Képlet:** a városi bérleti díj (`cost.rent`) egy **45 m²**-es lakásra vonatkozik, ezt a te lakásméretedre arányosítjuk: `rent / 45 × m²`.
- **Otthon:** ha megadod a saját lakbéredet, azt használjuk.
- **Források:**
  - a pontos városoknál kézzel egyeztetett értékek (Budapest 220 000 Ft ≈ 595 €, Bécs 1 100 €, München 1 450 €, Amszterdam 1 650 €);
  - az ellenőrzött városoknál ONS, Daft.ie, IBB, Bolighub, Otodom stb. (az appban tételenként);
  - a többinél becslés.
- **Növekedés:** itthon évi 4,7%, külföldön 2/4/6% a forgatókönyvtől függően.
- **Pontosság:** B–C, ±10–15%. A kínálati árak általában magasabbak a tényleges szerződéseknél, és a kerületek közti szórás nagy.

### 4. Rezsi és megélhetés kategóriánként

| Kategória | Hogyan | Pontosság |
|---|---|---|
| Rezsi | A városi érték × (m² / 45), inflációval | C, ±20% |
| Étel, közlekedés, szórakozás, egyéb | **A te hazai költésed × (célváros ára / otthoni ár)**. Az árak kézzel becsült havi értékek. | **D**, ±15–30%. Az árarány a gyenge láncszem, és az „egyéb” kategória nagyon bizonytalan. |
| Egészségügy | Fix havi összeg (pl. Amszterdam 160 € kötelező biztosítás) | B–C |
| Hazautazás | Évi utak száma × (50 € + 0,07 €/km × távolság) / 12 | D, ±30–50%. Lineáris képlet, nem valódi jegyár. |

Az infláció itthon (euróban) 3/3,5/4%, külföldön 2/2,5/3% évente, forgatókönyvtől függően.

### 5. Lakásár (€/m²) és lakásvásárlás

- **€/m²:** a pontos városoknál Deloitte Property Index (Budapest 4 291, Bécs 6 711, München 11 200, Amszterdam 8 650 €/m²); a többinél becslés. Pontosság: B (±10%), máshol D.
- **Vételi járulékos költség (`buyCost`):** 4–10% (illeték, közvetítő). Ahol nincs adat, 6%.
- **„Hány m²-t tudnál venni”:** vagyon / (ár × (20% önerő + buyCost)). Ez azt mutatja, mennyi önerőd lenne, nem azt, hogy mennyi hitelt kapnál.
- **Saját lakás havi költsége:** 80%-os hitel, 4,5% kamat, 25 év, plusz évi 1% fenntartás. **Csak a kamatot és a fenntartást számoljuk költségnek**, a tőketörlesztést vagyonként kezeljük. A kamat országonként fix, pedig valójában eltér. Pontosság: D.

### 6. Egyszeri költségek

| Tétel | Összeg |
|---|---|
| Költözés | 2 000 €, 2 500 km felett 4 500 € |
| Dupla lakbér | 0/1/2 hónap, forgatókönyvtől függően |
| Kaució | 3 havi lakbér (ez visszajár, nem veszteség) |
| Munka nélküli hónapok | Hazai nettó × 0/2/4 hónap |
| Nyelvtanulás | 1 500 € vagy 2 500 €, ha a nyelvet nem beszéled |
| Lakásvásárlás | Ár × buyCost |

Mind feltevés (D), de nagyságrendben reálisak.

### 7. Vagyon és megtérülés (szimuláció)

- Havi lépésekkel, **60 hónapon** át fut: megtakarítás = nettó + családi pótlék − költések. A vagyon havonta kamatozik.
- **Megtérülés:** az a hónap, amikor a külföldi vagyon utoléri a hazait.
- **Forgatókönyvek** (engine.ts → `SCENARIOS`):

| Paraméter | Optimista | Reális | Pesszimista |
|---|---|---|---|
| Hazai bérnövekedés (Ft) | 6% | 8% | 10% |
| Külföldi bérnövekedés | 5% | 3% | 2% |
| Forint gyengülése/év | 3% | 1% | −2% |
| Megtakarítás hozama | 6% | 4% | 2% |
| Magyar kedvezmények vége | — | — | 3. év |

Ezek **szakmai becslések, nem forrásból valók**. A forint árfolyama fix **370 Ft/€**-ról indul (EKB, 2026. 12. 04.: 369,65).

### 8. Szórakoztató lencsék (fun.ts)

| Lencse | Forrás | Pontosság |
|---|---|---|
| Boldogság | World Happiness Report 2026, **országos** érték (HLI összefoglaló, 2026. 03. 19.) | Az adat pontos, de nem városi szintű |
| Napsütés | Kerekített éghajlati átlag (óra/év) városonként | ±10% |
| Kávé ára | max(0,8 €, 860 Ft (≈ 2,3 €) × célváros/budapesti étel-árarány) | D, levezetett érték, nem mért adat |
| Távolság | Légvonalban (haversine) | Pontos |

---

## A leggyengébb pontok (prioritás szerint)

1. **Megélhetési árarányok (étel, szórakozás, egyéb).** Kézzel becsült számok, és a teljes költési oldal ezekre épül.
2. **A nem fejlesztői bérek (`otherFactor`).** Egyetlen szorzó városonként, foglalkozás szerinti bontás nélkül.
3. **Fix árfolyam (370 Ft/€) és fix devizaárfolyamok** (Kč, zł, kr., £, CHF).
4. **A közelítő adómodellek nincsenek hivatalos kalkulátorhoz tesztelve.** A precise motorokra vannak tesztek, a többi városra nincsenek.
5. **A forgatókönyvek paraméterei** forrás nélküli feltevések, és nem adnak valószínűségi sávot.
6. **A fejlesztői bér** kis mintás crowdsourcing (19–101 adat/város).
7. **A 30 demó világváros**: a számok csak illusztrációk.
8. **Lakás**: egységes kamatláb minden országban, a hitelképességet nem vizsgáljuk.
9. **Apróbbak:** a hazautazás lineáris képlete, a levezetett kávéár, a kerekített napsütés, az országos boldogság-érték.

## Javaslatok egy tényleg jól kidolgozott backendhez

1. **Minden szám külön adatrekordba, forrással.** A számok kerüljenek ki a TS-kódból egy verziózott `params.json`-ba vagy egy kis adatbázisba (pl. Postgres vagy Supabase). Minden paraméternek legyen *érték, mértékegység, forrás URL, lekérés dátuma, jegy (A–D), alsó és felső becslés*. Így az app automatikusan tudja jelezni, mi régi vagy gyenge, és a frissítés nem kódmódosítás.
2. **Golden tesztek az adómodellekhez.** Országonként 5–10 bérszintre vegyük fel a hivatalos bérkalkulátor eredményét (BMF Brutto-Netto-Rechner, Belastingdienst, NAV stb.), és a CI ellenőrizze, hogy ±1%-on belül vagyunk. Ez az approx városokat is „verified” szintre emelheti.
3. **Élő adatforrások ütemezett frissítéssel:**
   - árfolyam az ECB-től (vagy a Frankfurter API-ról), napi cache-sel;
   - Eurostat API: összehasonlító árszintek (PLI) kategóriánként az étel és az egyéb költések árarányához, plusz bérstatisztikák (Structure of Earnings) foglalkozás szerint az `otherFactor` helyett;
   - egy heti vagy havi cron (pl. Vercel Cron vagy GitHub Action) frissítse a `params.json`-t, és nyisson PR-t a változásokról.
4. **Sávok pontértékek helyett.** Mivel minden paraméternek lenne alsó és felső értéke (1. pont), egy egyszerű Monte Carlo (pl. 1 000 futás) megadhatná a vagyon és a megtérülés 10/50/90%-os sávját. Ez őszintébb, mint a három kézi forgatókönyv.
5. **Kész adómotorok mérlegelése.** Az OpenFisca (FR és más országok modelljei) vagy az EUROMOD (EU-s adó-járulék modell) használata, legalább validálásra. Hosszú távon kevesebb saját adókódot kell karbantartani, de az integráció nagyobb munka, ezért hackathon után érdemes.

Ha egy dologgal kezdenénk: az **1. és a 2. pont** hozza a legtöbbet. Átlátható lesz, mi honnan jön, és bizonyítható, hogy a nettó bér jó.

## Rejtett költség vadász (src/lib/data/hidden.ts)

A városkártyán a „Hidden cost hunter” 2–3 kattintható kérdést tesz fel (háziállat, autó, óvoda/bölcsőde, egyházi tagság). Minden válasz egy normál költségtételt kapcsol be, forrással és jeggyel. A tételek a havi költségekbe és az egyszeri költségekbe mennek, így a térképen és az időgépben is látszanak, és ugyanúgy a hazai városra is számolódnak.

- **Az összegek csak a `hidden.ts` adatfájlból jönnek.** Az egyházi adót a motor számolja a jövedelemadó %-aként (Bajorország 8%, Berlin 9%).
- **Az AI** (`/api/hidden`) csak azt dönti el, mely kérdéseket tegye fel, egy mondatban megindokolja a tételeket, és legfeljebb 2 „ezt is nézd meg” tippet ad, összeg nélkül. Kulcs nélkül szabályalapú tartalék fut.
- **Jegyek:** az évi díjak és illetékek A–B jegyet kapnak (Serafe, ORF, Rundfunkbeitrag, TV licence, zürichi, bécsi, müncheni és berlini kutyaadó, vignetta). A kötelező kutyabiztosítás díja és a zürichi kutyás tanfolyam ára saját becslés (D). A zürichi bölcsőde ára C jegyű országos sáv alsó értéke.
- **Ahol nincs adatunk, azt kiírjuk („no data”), és nem számoljuk bele.**
- **Példa:** egy kutya Zürichben kb. 17 €/hó adó (CHF 190/év), kb. 7 €/hó kötelező biztosítás és kb. 430 € egyszeri tanfolyam.
