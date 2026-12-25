/** Affichage clair ou sombre. « auto » suit le réglage de l'appareil. */
export type Mode = "auto" | "jour" | "nuit";
const CLE = "app.mode";

export function lireMode(): Mode {
  let m: string | null = null;
  try {
    m = localStorage.getItem(CLE);
  } catch {
    // navigation privée : on suit l'appareil
  }
  return m === "jour" || m === "nuit" ? m : "auto";
}
export function appliquerMode(m: Mode) {
  if (m === "auto") delete document.documentElement.dataset.mode;
  else document.documentElement.dataset.mode = m;
}
export function choisirMode(m: Mode) {
  try {
    localStorage.setItem(CLE, m);
  } catch {
    // le choix vaut pour cette visite
  }
  appliquerMode(m);
}
export const estNuit = (m: Mode) => (m === "auto" ? matchMedia("(prefers-color-scheme: dark)").matches : m === "nuit");
