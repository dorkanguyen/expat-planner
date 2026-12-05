/**
 * Eurostat price level indices, 2025 (EU27 = 100).
 * Dataset prc_ppp_ind_1 (PPPs and price level indices, COICOP 2018), updated 9 Jul 2026.
 * food = A0101 food and non-alcoholic beverages; fun = mean of A0109 recreation, sport and culture
 * and A0111 restaurants and accommodation; other = A01 actual individual consumption.
 * UK: Eurostat publishes only A01 for 2025, so it is used for all three.
 * Keyed by the world-atlas numeric ISO code used in cities.ts. National, not per city.
 */
export const PLI_YEAR = 2025;
export const PLI_URL = "https://ec.europa.eu/eurostat/databrowser/view/prc_ppp_ind_1/default/table";

export const PLI: Record<string, { food: number; fun: number; other: number; country: string }> = {
  "348": { food: 95.2, fun: 77.5, other: 71.6, country: "HU" },
  "040": { food: 109.5, fun: 118.8, other: 119.0, country: "AT" },
  "276": { food: 102.4, fun: 108.3, other: 109.1, country: "DE" },
  "528": { food: 99.4, fun: 116.3, other: 120.4, country: "NL" },
  "056": { food: 104.5, fun: 112.1, other: 118.1, country: "BE" },
  "100": { food: 92.6, fun: 60.9, other: 60.0, country: "BG" },
  "191": { food: 105.5, fun: 85.0, other: 76.3, country: "HR" },
  "196": { food: 100.1, fun: 84.8, other: 91.6, country: "CY" },
  "203": { food: 89.8, fun: 75.9, other: 82.0, country: "CZ" },
  "208": { food: 120.5, fun: 141.4, other: 140.2, country: "DK" },
  "233": { food: 109.8, fun: 96.9, other: 97.8, country: "EE" },
  "246": { food: 107.5, fun: 124.2, other: 126.1, country: "FI" },
  "250": { food: 106.8, fun: 109.2, other: 106.4, country: "FR" },
  "300": { food: 105.3, fun: 84.5, other: 84.0, country: "EL" },
  "372": { food: 115.5, fun: 116.2, other: 139.6, country: "IE" },
  "380": { food: 101.1, fun: 101.9, other: 98.0, country: "IT" },
  "428": { food: 107.5, fun: 88.2, other: 80.6, country: "LV" },
  "440": { food: 103.0, fun: 80.0, other: 81.4, country: "LT" },
  "442": { food: 122.4, fun: 119.5, other: 148.0, country: "LU" },
  "470": { food: 112.9, fun: 90.6, other: 95.8, country: "MT" },
  "616": { food: 89.5, fun: 76.8, other: 71.1, country: "PL" },
  "620": { food: 102.0, fun: 78.1, other: 85.3, country: "PT" },
  "642": { food: 79.8, fun: 61.4, other: 58.9, country: "RO" },
  "703": { food: 83.2, fun: 89.8, other: 81.4, country: "SK" },
  "705": { food: 101.0, fun: 88.6, other: 91.1, country: "SI" },
  "724": { food: 95.3, fun: 88.7, other: 91.1, country: "ES" },
  "752": { food: 109.9, fun: 125.3, other: 128.4, country: "SE" },
  "826": { food: 128.2, fun: 128.2, other: 128.2, country: "UK" },
  "756": { food: 155.9, fun: 166.3, other: 181.0, country: "CH" },
  "578": { food: 133.1, fun: 144.0, other: 138.4, country: "NO" },
  "352": { food: 155.8, fun: 170.9, other: 183.7, country: "IS" },
  "688": { food: 97.1, fun: 67.8, other: 62.5, country: "RS" },
  "070": { food: 85.8, fun: 61.0, other: 55.7, country: "BA" },
  "499": { food: 86.5, fun: 66.5, other: 61.0, country: "ME" },
  "807": { food: 74.8, fun: 50.2, other: 49.7, country: "MK" },
  "008": { food: 103.8, fun: 58.9, other: 65.7, country: "AL" },
};
