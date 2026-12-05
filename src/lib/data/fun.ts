import { LIVE_CITIES, type LiveCityId } from "./cities";

/** World Happiness Report 2026, life evaluation 0–10 (2023–25 average), by country ISO code.
 *  Source: Happier Lives Institute summary, 19 Mar 2026. */
export const HAPPINESS: Record<string, number> = {
  "348": 5.937, "040": 6.845, "276": 6.882, "528": 7.223, "056": 6.926, "100": 5.703, "191": 6.009, "196": 6.126,
  "203": 6.821, "208": 7.539, "233": 6.41, "246": 7.764, "250": 6.586, "300": 5.697, "372": 6.928, "380": 6.574,
  "428": 6.365, "440": 6.704, "442": 7.063, "470": 6.436, "616": 6.768, "620": 6.029, "642": 6.629, "703": 6.255,
  "705": 6.868, "724": 6.54, "752": 7.255, "826": 6.694, "756": 7.018, "578": 7.242, "352": 7.54, "688": 6.691,
  "070": 6.381, "499": 6.139, "807": 5.719, "008": 5.662, XK: 6.91, "498": 5.851, "804": 4.658,
  "840": 6.816, "124": 6.741, "484": 6.972, "076": 6.634, "032": 6.43, "170": 6.04, "152": 6.302, "784": 6.821,
  "376": 7.187, "792": 5.3, "710": 5.009, "404": 4.674, "566": 4.788, "818": 3.862, "504": 4.646, "356": 4.536,
  "702": 6.585, "344": 5.569, "156": 6.074, "392": 6.13, "410": 6.04, "764": 6.296, "704": 6.428, "458": 6.005,
  "036": 6.916, "554": 6.995,
};

/** Annual sunshine hours, rounded climate normals (approximate, per city). */
export const SUN: Record<LiveCityId, number> = {
  budapest: 2000, vienna: 1900, munich: 1800, amsterdam: 1650, berlin: 1650, brussels: 1550, sofia: 2200, zagreb: 1900,
  nicosia: 3300, prague: 1650, copenhagen: 1650, tallinn: 1750, helsinki: 1850, paris: 1660, athens: 2800, dublin: 1450,
  milan: 1900, riga: 1800, vilnius: 1750, luxembourg: 1600, valletta: 2950, warsaw: 1600, lisbon: 2800, bucharest: 2100,
  bratislava: 1950, ljubljana: 1950, madrid: 2750, stockholm: 1800, london: 1480, zurich: 1550, oslo: 1700, reykjavik: 1300,
  belgrade: 2100, sarajevo: 1850, podgorica: 2500, skopje: 2300, tirana: 2550, pristina: 2050, chisinau: 2150, kyiv: 2000,
  newyork: 2550, sanfrancisco: 3050, seattle: 2150, toronto: 2050, vancouver: 1950, mexicocity: 2500, saopaulo: 1900,
  buenosaires: 2500, bogota: 1300, santiago: 2950, dubai: 3500, telaviv: 3300, istanbul: 2200, capetown: 3100,
  nairobi: 2500, lagos: 1800, cairo: 3450, casablanca: 3000, bangalore: 2550, singapore: 2000, hongkong: 1800,
  shanghai: 1800, tokyo: 1900, seoul: 2050, bangkok: 2600, hochiminh: 2500, kualalumpur: 2200, sydney: 2600,
  melbourne: 2200, auckland: 2000,
};

/** Straight-line distance in km */
export function distanceKm(a: LiveCityId, b: LiveCityId) {
  const A = LIVE_CITIES[a], B = LIVE_CITIES[b];
  const r = Math.PI / 180;
  const dLat = (B.lat - A.lat) * r, dLon = (B.lon - A.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(A.lat * r) * Math.cos(B.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Estimated price of a return trip home from the distance, EUR */
export const tripCostKm = (km: number) => Math.round(50 + 0.07 * km);

/** Estimated cappuccino price from the grocery price level (Budapest ≈ €2.2), EUR */
export const coffeePrice = (id: LiveCityId) => Math.max(0.8, 2.2 * (LIVE_CITIES[id].cost.food / LIVE_CITIES.budapest.cost.food));

/** Airport/city code for the tickets and the departures board */
export const CODE: Record<LiveCityId, string> = {
  budapest: "BUD", vienna: "VIE", munich: "MUC", amsterdam: "AMS", berlin: "BER", brussels: "BRU", sofia: "SOF", zagreb: "ZAG",
  nicosia: "NIC", prague: "PRG", copenhagen: "CPH", tallinn: "TLL", helsinki: "HEL", paris: "PAR", athens: "ATH", dublin: "DUB",
  milan: "MIL", riga: "RIX", vilnius: "VNO", luxembourg: "LUX", valletta: "MLA", warsaw: "WAW", lisbon: "LIS", bucharest: "BUH",
  bratislava: "BTS", ljubljana: "LJU", madrid: "MAD", stockholm: "STO", london: "LON", zurich: "ZRH", oslo: "OSL", reykjavik: "REK",
  belgrade: "BEG", sarajevo: "SJJ", podgorica: "TGD", skopje: "SKP", tirana: "TIA", pristina: "PRN", chisinau: "KIV", kyiv: "IEV",
  newyork: "NYC", sanfrancisco: "SFO", seattle: "SEA", toronto: "YTO", vancouver: "YVR", mexicocity: "MEX", saopaulo: "SAO",
  buenosaires: "BUE", bogota: "BOG", santiago: "SCL", dubai: "DXB", telaviv: "TLV", istanbul: "IST", capetown: "CPT", nairobi: "NBO",
  lagos: "LOS", cairo: "CAI", casablanca: "CAS", bangalore: "BLR", singapore: "SIN", hongkong: "HKG", shanghai: "SHA", tokyo: "TYO",
  seoul: "SEL", bangkok: "BKK", hochiminh: "SGN", kualalumpur: "KUL", sydney: "SYD", melbourne: "MEL", auckland: "AKL",
};
