export const eur = (n: number) => `${Math.round(Math.abs(n)).toLocaleString("hu-HU")} €`;
export const signedEur = (n: number) => `${n < 0 ? "−" : "+"}${eur(n)}`;
export const plainEur = (n: number) => `${n < 0 ? "−" : ""}${eur(n)}`;
export const huf = (n: number) => `${Math.round(n).toLocaleString("hu-HU")} Ft`;
export const ratio = (n: number) => n.toFixed(1).replace(".", ",");
export const m2 = (n: number) => `${n.toFixed(n < 10 ? 1 : 0).replace(".", ",")} m²`;
export const monthLabel = (m: number) => (m === 0 ? "költözés napja" : `${m}. hónap`);
/** Névelő számok elé: az 1., az 5., az 50–59., egyébként a. Nagybetűs változat: A/Az. */
export const art = (n: number, cap = false) => {
  const az = n === 1 || n === 5 || (n >= 50 && n <= 59);
  return cap ? (az ? "Az" : "A") : az ? "az" : "a";
};
