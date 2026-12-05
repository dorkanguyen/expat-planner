const n0 = (n: number) => Math.round(Math.abs(n)).toLocaleString("en-GB");
export const eur = (n: number) => `€${n0(n)}`;
export const signedEur = (n: number) => `${n < 0 ? "−" : "+"}${eur(n)}`;
export const plainEur = (n: number) => `${n < 0 ? "−" : ""}${eur(n)}`;
export const huf = (n: number) => `${Math.round(n).toLocaleString("en-GB")} HUF`;
export const ratio = (n: number) => n.toFixed(1);
export const m2 = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)} m²`;
export const monthLabel = (m: number) => (m === 0 ? "moving day" : `month ${m}`);
/** thousands separator for plain numbers */
export const num = (n: number) => Math.round(n).toLocaleString("en-GB");
