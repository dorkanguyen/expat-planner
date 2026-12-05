# Expat planner – meggazdagodsz külföldön?

Magyar szemszögű „expat reality check”: egy mondatból az AI profilt készít, a determinisztikus motor valós 2026-os adó-, bér- és lakbéradatokból kiszámolja, mennyi pénzed lenne 5 év múlva Bécsben, Münchenben vagy Amszterdamban ahhoz képest, ha Budapesten maradsz.

## Mi működik
- **Világtérkép** valódi országhatárokkal (Natural Earth / world-atlas, offline SVG, festett hatás), „hamarosan” városokkal.
- **Európa-időgép**: 0–60 hónap lejátszás, a városok átszíneződnek aszerint, hogy előrébb vagy-e Budapesthez képest. A csúszka első állása a bruttó-mítosz.
- **Városlap**: vagyonverseny (forgatókönyv-sávval), megtérülési hónap, lakás-önerő m²-ben, havi költségbontás pipákkal, a számítás minden tétele forrással és A–D adatminőséggel. Minden pipa élőben újraszámol.
- **AI (Claude)**: profil egy mondatból, magyarázat a számokból, „mi lenne ha” kérdések, amelyek a motor paramétereit állítják. Az AI nem számol adót. Kulcs nélkül szabályalapú tartalék fut, a UI ezt jelzi.
- **Összevetés** és **Módszertan** oldal.

## Futtatás
```bash
npm install
npm run dev        # http://localhost:3000
npm test           # adó- és szimulációs tesztek
```
AI-hoz: `ANTHROPIC_API_KEY` környezeti változó (lokálisan `.env.local`, Vercelen Project Settings → Environment Variables). Opcionális: `AI_MODEL` (alapértelmezés: `claude-sonnet-5-5`).

## Deploy
Vercel → Add New Project → ezt a repót importálni → `ANTHROPIC_API_KEY` beállítása → Deploy.

## Felépítés
- `src/lib/sim/tax.ts` – HU/AT/DE/NL bruttó → nettó, 2026
- `src/lib/sim/engine.ts` – havi szimuláció 60 hónapra, 3 forgatókönyv, pipálható tételek
- `src/lib/data/cities.ts` – városadatok forrásokkal
- `src/app/api/*` – Claude-hívások (profil, magyarázat, mi lenne ha)

Tájékoztató eszköz, nem adó- vagy pénzügyi tanácsadás.
