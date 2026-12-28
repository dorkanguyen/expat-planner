import { LIVE_CITIES, type LiveCityId } from "@/lib/data/cities";
import { priceVsHome, worthAtHome } from "@/lib/data/eurostatCities";
import type { SimResult } from "@/lib/sim/engine";
import { eur } from "@/lib/ui/format";

const pct = (v: number) => (Math.round(v * 100) === 0 ? "about the same" : `${Math.abs(Math.round(v * 100))}% ${v > 0 ? "higher" : "lower"}`);

/** Price level against home, what the take-home pay is worth at home prices, and the workbook's cross-checks. */
export function PriceCheck({ res, id }: { res: SimResult; id: LiveCityId }) {
  const x = LIVE_CITIES[id].xlsx, h = LIVE_CITIES[res.home].xlsx;
  if (!x || !h) return null;
  const p = priceVsHome(x, h), home = LIVE_CITIES[res.home].name;
  const w = x.wageCheck, c = x.cityCheck;
  return (
    <section className="mt-3 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3.5 text-[12.5px] leading-snug text-fg-2">
      <h3 className="text-[13.5px] font-semibold text-fg">Prices</h3>
      <p className="mt-1">Everyday prices are {pct(p.total)} {Math.round(p.total * 100) === 0 ? "as" : "than"} in {home}{p.food !== null && <>; food: {pct(p.food)}</>}{p.restaurants !== null && <>; eating out and hotels: {pct(p.restaurants)}</>}.</p>
      <p className="mt-1">Your {eur(res.cities[id].month1.net)} take-home pay buys what <b className="text-fg">{eur(worthAtHome(res.cities[id].month1.net, x, h))}</b> would buy in {home}.</p>
      <p className="mt-1 text-[11px] text-dim">National price levels, 2025, housing included. Not added to the costs above. Eurostat{p.food !== null || p.restaurants !== null ? "; food and eating out: World Bank 2021, updated with inflation" : ""}.</p>
      <details className="mt-2">
        <summary className="cursor-pointer text-dim hover:text-fg-2">Do other sources agree?</summary>
        <ul className="mt-1.5 space-y-1.5">
          <li>National wage used: {eur(x.grossNational / 12)} gross a month.
            {w.unece !== null && <> UNECE 2024: {eur(w.unece)}.</>}
            {w.ilo !== null && <> ILO {w.iloYear}: {eur(w.ilo)}.</>}
            {w.note && <span className="block text-dim">{w.note}</span>}
          </li>
          <li>City pay compared with the country: {x.cityPayFactor.toFixed(2)}×.
            {c.oecdFactor !== null && <> OECD, output per job {c.year}: {c.oecdFactor.toFixed(2)}×.</>}
          </li>
          <li>Rent used: {eur(x.rentPerM2)} per m².{c.oecdRent !== null && <> OECD average {c.rentYear}: {eur(c.oecdRent)}.</>}
            {c.note && <span className="block text-dim">{c.note}</span>}
          </li>
        </ul>
      </details>
    </section>
  );
}
