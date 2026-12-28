import { LIVE_CITIES, type LiveCityId } from "./cities";
import { fact } from "../facts";

/** World Happiness Report 2026, life evaluation 0–10 (2023–25 average), by country ISO code.
 *  Source: Happier Lives Institute summary, 19 Mar 2026. */
export const HAPPINESS: Record<string, number> = fact<{ byIso: Record<string, number> }>("index:happiness")?.value.byIso ?? {};

/** Mean annual sunshine hours by city (rounded climate normals, unverified). */
export const SUN: Record<string, number> = fact<Record<string, number>>("index:sunshine")?.value ?? {};

/** Straight-line distance in km */
export function distanceKm(a: LiveCityId, b: LiveCityId) {
  const A = LIVE_CITIES[a], B = LIVE_CITIES[b];
  const r = Math.PI / 180;
  const dLat = (B.lat - A.lat) * r, dLon = (B.lon - A.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(A.lat * r) * Math.cos(B.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Airport/city code for the tickets and the departures board */
export const CODE: Record<LiveCityId, string> = {
  budapest: "BUD", vienna: "VIE", munich: "MUC", amsterdam: "AMS", berlin: "BER", brussels: "BRU", sofia: "SOF", zagreb: "ZAG",
  nicosia: "NIC", prague: "PRG", copenhagen: "CPH", tallinn: "TLL", helsinki: "HEL", paris: "PAR", athens: "ATH", dublin: "DUB",
  milan: "MIL", riga: "RIX", vilnius: "VNO", luxembourg: "LUX", valletta: "MLA", warsaw: "WAW", lisbon: "LIS", bucharest: "BUH",
  bratislava: "BTS", ljubljana: "LJU", madrid: "MAD", stockholm: "STO", london: "LON", zurich: "ZRH", oslo: "OSL", reykjavik: "REK",
  belgrade: "BEG", sarajevo: "SJJ", podgorica: "TGD", skopje: "SKP", tirana: "TIA", pristina: "PRN", chisinau: "KIV", kyiv: "IEV",
  newyork: "NYC", sanfrancisco: "SFO", seattle: "SEA", toronto: "YTO", vancouver: "YVR", mexicocity: "MEX", saopaulo: "SAO", riodejaneiro: "RIO",
  buenosaires: "BUE", bogota: "BOG", santiago: "SCL", dubai: "DXB", telaviv: "TLV", istanbul: "IST", capetown: "CPT", nairobi: "NBO",
  lagos: "LOS", cairo: "CAI", casablanca: "CAS", bangalore: "BLR", singapore: "SIN", hongkong: "HKG", shanghai: "SHA", tokyo: "TYO",
  seoul: "SEL", bangkok: "BKK", hochiminh: "SGN", kualalumpur: "KUL", sydney: "SYD", melbourne: "MEL", auckland: "AKL",
  porto: "OPO", braga: "BGZ", coimbra: "CBP", faro: "FAO", funchal: "FNC", aveiro: "AVE", rome: "ROM", turin: "TRN",
  bologna: "BLQ", florence: "FLR", naples: "NAP", genoa: "GOA", lyon: "LYS", toulouse: "TLS", bordeaux: "BOD", nantes: "NTE",
  lille: "LIL", nice: "NCE", montpellier: "MPL", rennes: "RNS", cologne: "CGN", stuttgart: "STR", dresden: "DRS", espoo: "ESP",
  tampere: "TMP", turku: "TKU", bergen: "BGO", trondheim: "TRD", rijeka: "RJK",
};
